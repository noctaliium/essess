const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const utils = require('../../lib/utils');
const osuApi = require('../../lib/osuApi');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('ppcalc')
        .setDescription('Calculate pp value for a given beatmap.')
        .addStringOption(option => option.setName('beatmap')
            .setDescription('URL or ID of the beatmap (ex: https://osu.ppy.sh/beatmaps/12345 or 12345)')
            .setRequired(true)),
    aliases: ['pp'],
    async execute(interaction, args) {
        const isInteraction = args ? false : true;
        const user = isInteraction ? interaction.user : interaction.author;


        if(!args) {
            await interaction.deferReply();
        }

        const osuClient = interaction.client.osuClient;
        let beatmapInput = 0;

        if(args) {
            if (args.length > 1) {
                return interaction.channel.send(':x: Please only enter 1 beatmap.');
            }
            if (args.length == 1) {
                beatmapInput = args[0];
            }
        } else {
            beatmapInput = interaction.options.getString('beatmap');
        }

        let beatmapId = beatmapInput;
        if (beatmapInput.includes('/')) {
            const parts = beatmapInput.split('/');
            beatmapId = parts[parts.length - 1];
        }

        if (isNaN(beatmapId)) {
            return interaction.editReply(':x: Please enter a valid beatmap URL or ID.');
        }

        try {
            const beatmap = await osuClient.beatmaps.getBeatmap(beatmapId, { query: { mode: 'fruits' } });
            if (!beatmap) {
                return interaction.editReply(':x: This beatmap does not exist or is not available.');
            }

            let currentMods = 0;

            const embed = await generateEmbed(beatmap, currentMods, beatmapId, osuClient);
            const buttons = new ActionRowBuilder()
                .addComponents(
                    new ButtonBuilder().setCustomId('HR').setLabel('HR').setStyle(ButtonStyle.Secondary),
                    new ButtonBuilder().setCustomId('HD').setLabel('HD').setStyle(ButtonStyle.Secondary),
                    new ButtonBuilder().setCustomId('DT').setLabel('DT').setStyle(ButtonStyle.Secondary),
                    new ButtonBuilder().setCustomId('EZ').setLabel('EZ').setStyle(ButtonStyle.Secondary),
                    new ButtonBuilder().setCustomId('HT').setLabel('HT').setStyle(ButtonStyle.Secondary)
                );

            const secondRow = new ActionRowBuilder()
                .addComponents(
                    new ButtonBuilder().setCustomId('FL').setLabel('FL').setStyle(ButtonStyle.Secondary),
                    new ButtonBuilder().setCustomId('reset').setLabel('Reset').setStyle(ButtonStyle.Danger)
                );

            let message;
            if(args) {
                message = await interaction.channel.send({ embeds: [embed], components: [buttons, secondRow],})
            } else {
                message = await interaction.editReply({
                embeds: [embed],
                components: [buttons, secondRow],
            });
            }

            console.log(interaction);
            

            const collector = message.createMessageComponentCollector({
                filter: (i) => i.user.id === user.id,
                time: 180000,
            });

            collector.on('collect', async (interaction) => {
                const mod = interaction.customId;

                if (mod === 'reset') {
                    currentMods = 0;
                } else {
                    currentMods = toggleMod(currentMods, mod);
                }

                const updatedEmbed = await generateEmbed(beatmap, currentMods, beatmapId, osuClient);
                await interaction.update({
                    embeds: [updatedEmbed],
                    components: [buttons, secondRow],
                });
            });

            collector.on('end', () => {
                buttons.components.forEach(button => button.setDisabled(true));
                secondRow.components.forEach(button => button.setDisabled(true));
                message.edit({ components: [buttons, secondRow] });
            });

        } catch (error) {
            if (error.response1 && error.response1.status === 404) {
                if(args) {
                  return interaction.channel.send(':x: This beatmap do not exist.');  
                }
                return interaction.editReply(':x: This beatmap do not exist.');
            }
            return interaction.editReply(':x: An error occurred while calculating pp.');
        }
    },
};

async function generateEmbed(beatmap, mods = 0, beatmapId, osuClient) {
    const beatmapThumbnailUrl = `https://b.ppy.sh/thumb/${beatmap.beatmapset_id}l.jpg`;
    const color = 'F8CC2A';
    const moddedStats = await getModdedDifficulty(beatmap, mods);

    const attributes = await osuApi.getBeatmaps({b: beatmapId, m:2, a:1, mods: (mods & 338)})
    const starRating = attributes ? attributes[0].difficulty.rating : beatmap.difficulty_rating;
    const emote = await utils.getDifficultyEmotes(starRating);

    const modsString = mods === 0 ? 'NM' : await utils.getMods(mods);

    return new EmbedBuilder()
        .setTitle(`${emote} ${beatmap.beatmapset.artist} - ${beatmap.beatmapset.title} [${beatmap.version}]`)
        .setURL(beatmap.url)
        .setThumbnail(beatmapThumbnailUrl)
        .setColor(color)
        .setDescription(`
            **► Star Rating:** ${parseFloat(starRating).toFixed(2)}★
            **► Approach Rate:** ${parseFloat(moddedStats.ar).toFixed(2)}
            **► Circle Size:** ${moddedStats.cs.toFixed(1)}
            **► Health Drain:** ${moddedStats.hp.toFixed(1)}
            **► Max Combo:** ${beatmap.max_combo}x

            **> ${modsString} - Full Combo**
        `)
        .addFields(
            { name: '100%', value: `${await utils.getPp(100, starRating, moddedStats.ar, beatmap.max_combo, mods, 0, -1, true)}pp`, inline: true },
            { name: '99.5%', value: `${await utils.getPp(99.5, starRating, moddedStats.ar, beatmap.max_combo, mods, 0, -1, true)}pp`, inline: true },
            { name: '99%', value: `${await utils.getPp(99, starRating, moddedStats.ar, beatmap.max_combo, mods, 0, -1, true)}pp`, inline: true }
        )
        .setFooter({ text: `Total playcount: ${beatmap.playcount} | ♥ ${beatmap.beatmapset.favourite_count}` });
}

function toggleMod(currentMods, mod) {
    const modValues = {
        HR: 16,
        HD: 8,
        DT: 64,
        EZ: 2,
        HT: 256,
        FL: 1024
    };

    const modValue = modValues[mod];
    if (!modValue) return currentMods;

    let newMods = currentMods;

    if (mod === 'HT') {
        newMods &= ~64;
        newMods = (newMods & modValue) ? newMods & ~modValue : newMods | modValue;
    } else if (mod === 'DT') {
        newMods &= ~256;
        newMods = (newMods & modValue) ? newMods & ~modValue : newMods | modValue;
    } else if (mod === 'EZ') {
        newMods &= ~16;
        newMods = (newMods & modValue) ? newMods & ~modValue : newMods | modValue;
    } else if (mod === 'HR') {
        newMods &= ~2;
        newMods = (newMods & modValue) ? newMods & ~modValue : newMods | modValue;
    } else {
        newMods = (newMods & modValue) ? newMods & ~modValue : newMods | modValue;
    }

    return newMods;
}

async function getModdedDifficulty(beatmap, mods) {
    let ar = beatmap.ar;
    let cs = beatmap.cs;
    let hp = beatmap.drain;
    let ms = 0;

    // HR
    if (mods & 16) {
        ar = Math.min(ar * 1.4, 10);
        cs = Math.min(cs * 1.3, 10);
        hp = Math.min(hp * 1.4, 10);
    }

    if (mods & 2) {
        ar /= 2;
        cs /= 2;
        hp /= 2;
    }

    if (mods & 256) {
        if (ar > 5) {
            ms = 400 + (11 - ar) * 200;
        } else {
            ms = 1600 + (5 - ar) * 160;
        }
        if (ms < 600) ar = 10;
        else if (ms < 1200) ar = (11 - (ms - 300) / 150).toFixed(2);
        else ar = (5 - (ms - 1200) / 120).toFixed(2);
    }

    if (mods & 64) {
        if (ar > 5) {
            ms = 200 + (11 - ar) * 100;
        } else {
            ms = 800 + (5 - ar) * 80;
        }
        if (ms < 300) ar = 11;
        else if (ms < 1200) ar = (11 - (ms - 300) / 150).toFixed(2);
        else ar = (5 - (ms - 1200) / 120).toFixed(2);
    }

    return { ar, cs, hp };
}