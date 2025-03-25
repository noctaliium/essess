const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, time, TimestampStyles } = require('discord.js');
const osuApi = require('../../lib/osuApi');
const sqlLib = require('../../lib/sqlLib');
const utils = require('../../lib/utils');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('compare')
        .setDescription('Compare user\'s scores on the last beatmap displayed by Essess.')
        .addStringOption(option => option.setName('username')
            .setDescription('Username or id of the player')
            .setRequired(false)),

    aliases: ['c', 'comp'],

    async execute(message, args) {
        const osuClient = message.client.osuClient;
        const isReply = !!message.reference;
        const cmdToListen = ["recent", "compare", "score"]

        let beatmapId = null;

        // check if user want to compare with a specific map, if not get the last id from the database
        if(isReply) {
            const repliedMessage = await message.channel.messages.fetch(message.reference.messageId);
            if(repliedMessage.interaction && cmdToListen.includes(repliedMessage.interaction.commandName)) {
                const url = repliedMessage.embeds[0].data.author.url
                const match = url.match(/\/(\d+)$/);
                beatmapId = match ? parseInt(match[1], 10) : null;
            }
        }

        if(!beatmapId) {
            beatmapId = await sqlLib.getServerInfo(message.channel.id);
        }
        
        if (args) {
            await getText(message, args, osuClient, beatmapId);
        } else {
            await getSlash(message, osuClient, beatmapId);
        }
    }
};

async function getText(message, args, osuClient, beatmapId) {
    if(!beatmapId) {
        return message.channel.send(`:x: No scores to compare to, please use \`/recent\` or \`/score {beatmap URL}\`.`);
    }

    if (args.length > 1) {
        return message.channel.send(':x: Please only enter 1 username.');
    }

    let username = await sqlLib.getLinkedUser(message.author.id);
    if (username == null) {
        return message.channel.send(`:x: Please link your osu! profile first with \`?osuset (username)\`.`);
    }

    if (args.length == 1) {
        username = args[0];
    }

    try {
        const user = await osuClient.users.getUser(username, { urlParams: { mode: "fruits" } });
        const beatmap = await osuClient.beatmaps.getBeatmap(beatmapId);
        const scores = await osuClient.beatmaps.getBeatmapUserScores(beatmapId, user.id, { query: { mode: "fruits" } });

        if(scores.length == 0) {
            return message.channel.send(`:x: No play found for **${user.username}** on **${beatmap.beatmapset.title} [${beatmap.version}]**.`);
        }

        const scoresPerPage = 5;
        const totalPages = Math.ceil(scores.length / scoresPerPage);
        let currentPage = 0;

        const buttons = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder()
                    .setCustomId('prev')
                    .setEmoji('◀️')
                    .setStyle(ButtonStyle.Primary)
                    .setDisabled(currentPage === 0),
                new ButtonBuilder()
                    .setCustomId('next')
                    .setEmoji('▶️')
                    .setStyle(ButtonStyle.Primary)
                    .setDisabled(currentPage === totalPages -1)
            );

        const embedMessage = await message.channel.send({
            embeds: [await generateEmbed(user, scores, beatmap, currentPage, totalPages, scoresPerPage)],
            components: [buttons],
        });

        const collector = embedMessage.createMessageComponentCollector({
            filter: (interaction) => interaction.user.id === message.author.id,
            time: 180000,
        });

        collector.on('collect', async (interaction) => {
            if(interaction.customId === 'prev' && currentPage > 0) {
                currentPage--;
            } else if(interaction.customId === 'next' && currentPage < totalPages - 1) {
                currentPage++;
            }

            buttons.components[0].setDisabled(currentPage === 0);
            buttons.components[1].setDisabled(currentPage === totalPages - 1);

            await interaction.update({
                embeds: [await generateEmbed(user, scores, beatmap, currentPage, totalPages, scoresPerPage)],
                components: [buttons],
            });
        });

        collector.on('end', () => {
            buttons.components.forEach(button => button.setDisabled(true));
            embedMessage.edit({ components: [buttons] });
        })

    } catch (error) {
        if (error.response1 && error.response1.status === 404) {
            return message.channel.send(':x: This user do not exist.');
        }
        console.log(error);
        return message.channel.send(':x: An error occured.');
    }
}

async function getSlash(interaction, osuClient, beatmapId) {
    if(!beatmapId) {
        return interaction.reply(`:x: No scores to compare to, please use \`/recent\` or \`/score {beatmap URL}\`.`);
    }

    let username = interaction.options.getString('username') ?? await sqlLib.getLinkedUser(interaction.user.id);
    
    if (username == null) {
        return interaction.reply(`:x: Please link your osu! profile first with /osuset (username).`);
    }

    try {
        const user = await osuClient.users.getUser(username, { urlParams: { mode: "fruits" } });
        const beatmap = await osuClient.beatmaps.getBeatmap(beatmapId);
        const scores = await osuClient.beatmaps.getBeatmapUserScores(beatmapId, user.id, { query: { mode: "fruits" } });

        if(scores.length == 0) {
            return interaction.reply(`:x: No play found for **${user.username}** on **${beatmap.beatmapset.title} [${beatmap.version}]**.`);
        }

        const scoresPerPage = 5;
        const totalPages = Math.ceil(scores.length / scoresPerPage);
        let currentPage = 0;

        const buttons = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder()
                    .setCustomId('prev')
                    .setEmoji('◀️')
                    .setStyle(ButtonStyle.Primary)
                    .setDisabled(currentPage === 0),
                new ButtonBuilder()
                    .setCustomId('next')
                    .setEmoji('▶️')
                    .setStyle(ButtonStyle.Primary)
                    .setDisabled(currentPage === totalPages -1)
            );

        const embedMessage = await interaction.reply({
            embeds: [await generateEmbed(user, scores, beatmap, currentPage, totalPages, scoresPerPage)],
            components: [buttons],
        });

        const collector = embedMessage.createMessageComponentCollector({
            filter: (interaction) => interaction.user.id === interaction.user.id,
            time: 180000,
        });

        collector.on('collect', async (interaction) => {
            if(interaction.customId === 'prev' && currentPage > 0) {
                currentPage--;
            } else if(interaction.customId === 'next' && currentPage < totalPages - 1) {
                currentPage++;
            }

            buttons.components[0].setDisabled(currentPage === 0);
            buttons.components[1].setDisabled(currentPage === totalPages - 1);

            await interaction.update({
                embeds: [await generateEmbed(user, scores, beatmap, currentPage, totalPages, scoresPerPage)],
                components: [buttons],
            });
        });

        collector.on('end', () => {
            buttons.components.forEach(button => button.setDisabled(true));
            embedMessage.edit({ components: [buttons] });
        })

    } catch (error) {
        if (error.response1 && error.response1.status === 404) {
            return interaction.reply(':x: This user do not exist.');
        }
        console.log(error);
        return interaction.reply(':x: An error occured.');
    }
}

async function generateEmbed(user, scores, beatmap, page, totalPages, scoresPerPage) {
    const start = page * scoresPerPage;
    const end = start + scoresPerPage;
    const pageScores = scores.slice(start, end);

    let content = await Promise.all(pageScores.map(async (score, i) => {
        let roundedPp = Math.round(score.pp * 100) / 100;
        let accuracy = Math.round((score.accuracy * 100) * 100) / 100;
        let modsString = score.mods.length > 0 ? score.mods.join("") : 'NM';
        let playDate = new Date(score.created_at);

        return `**▸** ${await utils.getModsEmotes(modsString)} : ${await utils.getRankEmotes(score.rank)} - **${roundedPp}pp** - ${accuracy}% | ${time(playDate, TimestampStyles.RelativeTime)}` +
               `\n** ·** ${await utils.formatNumber(score.score)} - ${score.max_combo}/${beatmap.max_combo} - Miss: ${score.statistics.count_miss}, Dropmiss: ${score.statistics.count_katu}
               `;
    }));

    const description = content.join('\n');

    let embed = new EmbedBuilder()
        .setThumbnail(beatmap.beatmapset.covers.list)
        .setColor('F8CC2A')
        .setAuthor({
            name: `Top plays for ${user.username} on ${beatmap.beatmapset.title} [${beatmap.version}]`,
            iconURL: `${user.avatar_url}`,
            url: `${beatmap.url}`
        })
        .setDescription(description)
        .setFooter({text: `Page ${page + 1}/${totalPages} - ${scores.length} scores total | Beatmap by ${beatmap.owners[0].username}`})

    return embed;
}