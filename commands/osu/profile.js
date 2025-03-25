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
    let username = interaction.options.getString('username') ?? await sqlLib.getLinkedUser(interaction.user.id);

    if (username == null) {
        return interaction.reply(`:x: Please link your osu! profile first with /osuset (username).`);
    }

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
    if (args.length > 1) {
        return message.channel.send(':x: Please only enter 1 username.');
    }

    let username = await sqlLib.getLinkedUser(message.author.id);
    if (username == null) {
        return message.channel.send(`:x: Please link your osu! profile first with ??osuset (username).`);
    }

    if (args.length == 1) {
        username = args[0];
    }

    try {
        const user = await osuClient.users.getUser(username, {urlParams: { mode: 'fruits'}});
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
        **\\- Rank:** #${user.statistics.global_rank} (${user.country.code}#${user.statistics.country_rank})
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
