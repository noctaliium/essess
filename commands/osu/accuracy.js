const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, time, TimestampStyles } = require('discord.js');
const sqlLib = require('../../lib/sqlLib');
const utils = require('../../lib/utils');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('accuracy')
        .setDescription('Give a list of user\'s best play to fix to increase their global accuracy faster.')
        .addStringOption(option => option.setName('username')
            .setDescription('Username or id of the player')
            .setRequired(false)),

    aliases: ['acc', 'accfix'],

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
        const user = await osuClient.users.getUser(`@${username}`, { urlParams: { mode: "fruits" } });
        const userBest = await osuClient.users.getUserScores(user.id, 'best', { query: { mode: 'fruits', limit: 100 } });
        if (userBest.length == 0) {
            return message.channel.send(':x: This user does not have any plays in Catch The Beat!');
        }

        const formatScores = await formatScoresFunc(userBest);
        const globalAcc = await utils.getGlobalAcc(formatScores);
        const accDiff = await getAllAccDifferences(formatScores, globalAcc);

        const scoresPerPage = 5;
        const totalPages = Math.ceil(accDiff.length / scoresPerPage);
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
                    .setDisabled(currentPage === totalPages - 1)
            );

        const embedMessage = await message.channel.send({
            embeds: [await generateEmbed(user, accDiff, formatScores, currentPage, totalPages, scoresPerPage, globalAcc)],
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
            }

            buttons.components[0].setDisabled(currentPage === 0);
            buttons.components[1].setDisabled(currentPage === totalPages - 1);

            await interaction.update({
                embeds: [await generateEmbed(user, accDiff, formatScores, currentPage, totalPages, scoresPerPage, globalAcc)],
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
    let username = interaction.options.getString('username') ?? await sqlLib.getLinkedUser(interaction.user.id);

    if (username == null) {
        return interaction.reply(`:x: Please link your osu! profile first with /osuset (username).`);
    }

    try {
        const user = await osuClient.users.getUser(username, { urlParams: { mode: "fruits" } });
        const userBest = await osuClient.users.getUserScores(user.id, 'best', { query: { mode: 'fruits', limit: 100 } });
        if (userBest.length == 0) {
            return interaction.reply(':x: This user does not have any plays in Catch The Beat!');
        }

        const formatScores = await formatScoresFunc(userBest);
        const globalAcc = await utils.getGlobalAcc(formatScores);
        const accDiff = await getAllAccDifferences(formatScores, globalAcc);

        const scoresPerPage = 5;
        const totalPages = Math.ceil(accDiff.length / scoresPerPage);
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
                    .setDisabled(currentPage === totalPages - 1)
            );

        const embedMessage = await interaction.reply({
            embeds: [await generateEmbed(user, accDiff, formatScores, currentPage, totalPages, scoresPerPage, globalAcc)],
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
            }

            buttons.components[0].setDisabled(currentPage === 0);
            buttons.components[1].setDisabled(currentPage === totalPages - 1);

            await interaction.update({
                embeds: [await generateEmbed(user, accDiff, formatScores, currentPage, totalPages, scoresPerPage, globalAcc)],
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

async function generateEmbed(user, accDiff, formatScores, currentPage, totalPages, scoresPerPage, currentGobalAcc) {
    const start = currentPage * scoresPerPage;
    const end = start + scoresPerPage;
    const pageScores = accDiff.slice(start, end);

    const content = await Promise.all(pageScores.map(async (scoreDiff, i) => {
        const score = formatScores.find(s => s.id === scoreDiff.map);
        const modsString = score.mods.length > 0 ? score.mods.join('') : 'NM';
        return `**${start + i + 1}. [${score.title} [${score.version}]](${score.mapUrl}) [${score.sr}★]**` +
               `- Current accuracy: ${score.accuracy.toFixed(2)}% | Miss: ${score.missCount}, Dropmiss: ${score.dropCount} | Mods: ${await utils.getModsEmotes(modsString)}\n` +
               `**► Potential gain: +${scoreDiff.diff.toFixed(4)}%** (new global accuracy: ${scoreDiff.newGlobalAcc.toFixed(2)}%)`;
    }));

    const description = content.join('\n\n');

    return new EmbedBuilder()
        .setTitle(`Current global accuracy for ${user.username}: ${Math.round(currentGobalAcc*100)/100}%`)
        .setThumbnail(user.avatar_url)
        .setDescription(description || ` **Congratulation, ${user.name} have nothing to fix, they SS'd every plays in their top 100 scores !**`)
        .setColor('#F8CC2A')
        .setFooter({ text: `Page ${currentPage + 1}/${totalPages} | ${accDiff.length} scores to fix` });
}

async function formatScoresFunc(scores) {
    let formatScores = [];

    for (let i = 0; i < scores.length; i++) {
        let score = scores[i];
        formatScores.push({
            id: score.beatmap.id,
            title: score.beatmapset.title,
            version: score.beatmap.version,
            mapUrl: score.beatmap.url,
            sr: score.beatmap.difficulty_rating,
            mods: score.mods,
            accuracy: score.accuracy * 100,
            missCount: score.statistics.count_miss,
            dropCount: score.statistics.count_katu
        });
    }

    return formatScores;
}

async function getAllAccDifferences(scores, gAcc) {
    let accDiffs = [];

    for (let i = 0; i < scores.length; i++) {
        let accD = await getAccDiff(scores, i, gAcc);
        if (accD.diff > 0) {
            accDiffs.push({ diff: accD.diff, map: scores[i].id, newGlobalAcc: accD.newGlobalAcc });
        }
    }

    accDiffs.sort((a, b) => b.diff - a.diff);
    return accDiffs.slice(0, 100);
}

async function getAccDiff(scores, index, gAcc) {
    let scoresCopy = JSON.parse(JSON.stringify(scores));
    scoresCopy[index].accuracy = 100;
    let newGlobalAcc = await utils.getGlobalAcc(scoresCopy);
    return { diff: newGlobalAcc - gAcc, newGlobalAcc: newGlobalAcc };
}