const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const utils = require('../../lib/utils');
const sqlLib = require('../../lib/sqlLib');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('profile')
        .setDescription('Show user\'s osu!catch profile.')
        .addStringOption(option => option.setName('username')
            .setDescription('Username or id of the player')
            .setRequired(false)),
    
    aliases: ['p', 'pr'],

    async execute(message, args) {
        const osuClient = message.client.osuClient;
        if (args) {
            await getText(message, args, osuClient);
        } else {
            await getSlash(message, osuClient);
        }
    }
};

async function getSlash(interaction, osuClient) {
    const username = await utils.getSlashUsername(interaction);

    try {
        const user = await osuClient.users.getUser(username, {urlParams: { mode: 'fruits'}});
        if (user.length == 0) {
            return interaction.reply(':x: This user do not exist.');
        }
        let embed = await generateEmbed(user);
        return interaction.reply({ embeds: [embed] });

    } catch (error) {
        if (error.response1 && error.response1.status === 404) {
            return interaction.reply(':x: This user do not exist.');
        }
        console.log(error);
        return interaction.reply(':x: An error occured.');
    }
}

async function getText(message, args, osuClient) {
    const userId = await utils.getTextUserId(message, args);
    if (userId.constructor.name === 'Message') return;
    
    try {
        const user = await osuClient.users.getUser(userId, {urlParams: { mode: 'fruits'}});
        if (user.length == 0) {
            return message.channel.send(':x: This user do not exist.');
        }
        let embed = await generateEmbed(user);
        return message.channel.send({ embeds: [embed] });

    } catch (error) {
        if (error.response1 && error.response1.status === 404) {
            return message.channel.send(':x: This user do not exist.');
        }
        console.log(error);
        return message.channel.send(':x: An error occured.');
    }
}

async function generateEmbed(user) {

    let color = "F8CC2A";

    let description = `
        **\\- Rank:** #${user.statistics.global_rank ?? 0} (${user.country.code ?? 0}#${user.statistics.country_rank ?? 0})
        **\\- Raw PP:** ${user.statistics.pp}
        **\\- Accuracy:** ${user.statistics.hit_accuracy}%
        **\\- Playcount:** ${user.statistics.play_count}

        **${await utils.getRankEmotes('XH')} ${user.statistics.grade_counts.ssh} | ${await utils.getRankEmotes('X')} ${user.statistics.grade_counts.ss} | ${await utils.getRankEmotes('SH')} ${user.statistics.grade_counts.sh} | ${await utils.getRankEmotes('S')} ${user.statistics.grade_counts.s}**

        **Lv${user.statistics.level.current}** (${user.statistics.level.progress}% to Lv${user.statistics.level.current + 1})
        `;

    const embed = new EmbedBuilder()
        .setTitle(`:flag_${user.country.code.toLowerCase()}: osu!ctb profile for ${user.username}`)
        .setThumbnail(user.avatar_url)
        .setColor(color)
        .setDescription(description)
        .setFooter({ text: `Total playtime: ${await utils.secToDhms(user.statistics.play_time)}` })
        .setURL(`https://osu.ppy.sh/users/${user.id}`);

    return embed;
}
