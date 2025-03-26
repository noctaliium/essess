const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, time, TimestampStyles } = require('discord.js');
const sqlLib = require('../../lib/sqlLib');
const utils = require('../../lib/utils');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('topplay')
        .setDescription(' Show user\'s top pp plays.')
        .addStringOption(option => option.setName('username')
            .setDescription('Username or id of the player')
            .setRequired(false)),

    aliases: ['top', 'userbest', 'topc', 'topctb'],

    async execute(message, args) {
        const osuClient = message.client.osuClient;
        if (args) {
            await getText(message, args, osuClient);
        } else {
            await getSlash(message, osuClient);
        }
    }
};

async function getText(message, args, osuClient) {
    const userId = await utils.getTextUserId(message, args);
    if (userId.constructor.name === 'Message') return;

    try {
        const user = await osuClient.users.getUser(userId, { urlParams: { mode: "fruits" } });
        const userBest = await osuClient.users.getUserScores(user.id, 'best', { query: { mode: 'fruits', limit: 100 } });
        if (userBest.length == 0) {
            return message.channel.send(':x: This user does not have any plays in Catch The Beat!');
        }

        const scoresPerPage = 5;
        const totalPages = Math.ceil(userBest.length / scoresPerPage);
        let currentPage = 0;

        const buttons = new ActionRowBuilder()
        .addComponents(
            new ButtonBuilder()
                .setCustomId('prev5')
                .setEmoji('⏪')
                .setStyle(ButtonStyle.Primary)
                .setDisabled(currentPage === 0),
            new ButtonBuilder()
                .setCustomId('prev')
                .setEmoji('◀️')
                .setStyle(ButtonStyle.Primary)
                .setDisabled(currentPage === 0),
            new ButtonBuilder()
                .setCustomId('next')
                .setEmoji('▶️')
                .setStyle(ButtonStyle.Primary)
                .setDisabled(currentPage === totalPages - 1),
            new ButtonBuilder()
                .setCustomId('next5')
                .setEmoji('⏩')
                .setStyle(ButtonStyle.Primary)
                .setDisabled(currentPage === totalPages - 1)
        );
        
        const embedMessage = await message.channel.send({
            embeds: [await generateEmbed(user, userBest, currentPage, totalPages, scoresPerPage, osuClient)],
            components: [buttons],
        });

        const collector = embedMessage.createMessageComponentCollector({
                    filter: (interaction) => interaction.user.id === message.author.id,
                    time: 180000,
        });
        
        collector.on('collect', async (interaction) => {
            if (interaction.customId === 'prev' && currentPage > 0) {
                currentPage--;
            } else if (interaction.customId === 'next' && currentPage < totalPages - 1) {
                currentPage++;
            } else if (interaction.customId === 'prev5') {
                currentPage = 0;
            } else if (interaction.customId === 'next5') {
                currentPage = totalPages - 1;
            }

            buttons.components[0].setDisabled(currentPage === 0); // prev5
            buttons.components[1].setDisabled(currentPage === 0); // prev
            buttons.components[2].setDisabled(currentPage === totalPages - 1); // next
            buttons.components[3].setDisabled(currentPage === totalPages - 1); // next5

            await interaction.update({
                embeds: [await generateEmbed(user, userBest, currentPage, totalPages, scoresPerPage, osuClient)],
                components: [buttons],
            });
        });

        collector.on('end', () => {
            buttons.components.forEach(button => button.setDisabled(true));
            embedMessage.edit({ components: [buttons] });
        });

    } catch (error) {
        if (error.response1 && error.response1.status === 404) {
            return message.channel.send(':x: This user does not exist.');
        }
        console.log(error);
        return message.channel.send(':x: An error occurred.');
    }

}

async function getSlash(interaction, osuClient) {
    const username = await utils.getSlashUsername(interaction)

    try {
        const user = await osuClient.users.getUser(`${username}`, { urlParams: { mode: "fruits" } });
        const userBest = await osuClient.users.getUserScores(user.id, 'best', { query: { mode: 'fruits', limit: 100 } });
        if (userBest.length == 0) {
            return interaction.reply(':x: This user does not have any plays in Catch The Beat!');
        }

        const scoresPerPage = 5;
        const totalPages = Math.ceil(userBest.length / scoresPerPage);
        let currentPage = 0;

        const buttons = new ActionRowBuilder()
        .addComponents(
            new ButtonBuilder()
                .setCustomId('prev5')
                .setEmoji('⏪')
                .setStyle(ButtonStyle.Primary)
                .setDisabled(currentPage === 0),
            new ButtonBuilder()
                .setCustomId('prev')
                .setEmoji('◀️')
                .setStyle(ButtonStyle.Primary)
                .setDisabled(currentPage === 0),
            new ButtonBuilder()
                .setCustomId('next')
                .setEmoji('▶️')
                .setStyle(ButtonStyle.Primary)
                .setDisabled(currentPage === totalPages - 1),
            new ButtonBuilder()
                .setCustomId('next5')
                .setEmoji('⏩')
                .setStyle(ButtonStyle.Primary)
                .setDisabled(currentPage === totalPages - 1)
        );
        
        const embedMessage = await interaction.reply({
            embeds: [await generateEmbed(user, userBest, currentPage, totalPages, scoresPerPage, osuClient)],
            components: [buttons],
        });

        const collector = embedMessage.createMessageComponentCollector({
                    filter: (interaction) => interaction.user.id === interaction.user.id,
                    time: 180000,
        });
        
        collector.on('collect', async (interaction) => {
            if (interaction.customId === 'prev' && currentPage > 0) {
                currentPage--;
            } else if (interaction.customId === 'next' && currentPage < totalPages - 1) {
                currentPage++;
            } else if (interaction.customId === 'prev5') {
                currentPage = 0;
            } else if (interaction.customId === 'next5') {
                currentPage = totalPages - 1;
            }

            buttons.components[0].setDisabled(currentPage === 0); // prev5
            buttons.components[1].setDisabled(currentPage === 0); // prev
            buttons.components[2].setDisabled(currentPage === totalPages - 1); // next
            buttons.components[3].setDisabled(currentPage === totalPages - 1); // next5

            await interaction.update({
                embeds: [await generateEmbed(user, userBest, currentPage, totalPages, scoresPerPage, osuClient)],
                components: [buttons],
            });
        });

        collector.on('end', () => {
            buttons.components.forEach(button => button.setDisabled(true));
            embedMessage.edit({ components: [buttons] });
        });

    } catch (error) {
        if (error.response1 && error.response1.status === 404) {
            return interaction.reply(':x: This user does not exist.');
        }
        console.log(error);
        return interaction.reply(':x: An error occurred.');
    }
}

async function generateEmbed(user, userBest, currentPage, totalPages, scoresPerPage, osuClient) {
    const start = currentPage * scoresPerPage;
    const end = start + scoresPerPage;
    const pageScores = userBest.slice(start, end);

    let description = `**${user.statistics.pp}pp | ${user.statistics.hit_accuracy}% (#${user.statistics.global_rank} ${user.country.code}#${user.statistics.country_rank})**\n\n`;
    const content = await Promise.all(pageScores.map(async (score, i) => {
        let roundedPp = Math.round(score.pp * 100) / 100;
        let accuracy = Math.round((score.accuracy * 100) * 100) / 100;
        let modsString = score.mods.length > 0 ? score.mods.join("") : 'NM';
        let playDate = new Date(score.created_at);

        const beatmap = await osuClient.beatmaps.getBeatmapAttributes(score.beatmap.id, 'fruits');

        return `**${start + i + 1}. [${score.beatmapset.title} [${score.beatmap.version}]](${score.beatmap.url}) [${score.beatmap.difficulty_rating}★] + ${await utils.getModsEmotes(modsString)}**`+
               `\\- ${await utils.getRankEmotes(score.rank)} **▸ ${roundedPp}pp ▸** ${accuracy}% | ${time(playDate, TimestampStyles.RelativeTime)}\n`+
               `\\- ${await utils.formatNumber(score.score)} **▸ x${score.max_combo}/${beatmap.max_combo}** | Miss: ${score.statistics.count_miss}, Dropmiss: ${score.statistics.count_katu}`;
    }))

    description += content.join('\n\n');

    return new EmbedBuilder()
        .setThumbnail(user.avatar_url)
        .setColor("F8CC2A")
        .setTitle(`:flag_${user.country.code.toLowerCase()}: Top plays for ${user.username} in osu!catch`)
        .setDescription(description)
        .setURL(`https://osu.ppy.sh/users/${user.id}`)
        .setFooter({text: `Page ${currentPage + 1}/${totalPages}`})
}       