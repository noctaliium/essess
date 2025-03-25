const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const utils = require('../../lib/utils');
const sqlLib = require('../../lib/sqlLib');
const osuApi = require('../../lib/osuApi');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('profile2')
        .setDescription('Show user\'s osu!catch profile.')
        .addStringOption(option => option.setName('username')
            .setDescription('Username or id of the player')
            .setRequired(false)),
    
    aliases: ['test', 'pr2'],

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

    const user = await osuApi.getUser({ u: username, m: 2 });
    if (user.length == 0) {
        return interaction.reply(':x: This user do not exist.');
    }

    try {
        const user2 = await osuClient.users.getUser(username, {urlParams: { mode: 'fruits'}});
        console.log(user2);
        
    } catch (error) {
        console.log(error);
    }

    let embed = await generateEmbed(user);
    return interaction.reply({ embeds: [embed] });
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

    const user = await osuApi.getUser({ u: username, m: 2 });
    if (user.length == 0) {
        return message.channel.send(':x: This user do not exist.');
    }

    let embed = await generateEmbed(user);
    return message.channel.send({ embeds: [embed] });
}

async function generateEmbed(user) {
    let profilePic = await utils.getProfilePictureUrl(user.id);

    let color = "F8CC2A";

    const embed = new EmbedBuilder()
        .setTitle(`:flag_${user.country.toLowerCase()}: osu!ctb profile for ${user.name}`)
        .setThumbnail(profilePic)
        .setColor(color)
        .setDescription(`
        **\\- Rank:** #${user.pp.rank} (${user.country}#${user.pp.countryRank})
        **\\- Raw PP:** ${user.pp.raw}
        **\\- Accuracy:** ${Math.round(user.accuracy * 10000) / 10000}%
        **\\- Playcount:** ${user.counts.plays}

        **${await utils.getRankEmotes('XH')} ${user.counts.SSH} | ${await utils.getRankEmotes('X')} ${user.counts.SS} | ${await utils.getRankEmotes('SH')} ${user.counts.SH} | ${await utils.getRankEmotes('S')} ${user.counts.S}**

        **Lv${Math.round(user.level * 100) / 100}**
        `)
        .setFooter({ text: `Total playtime: ${await utils.secToDhms(user.secondsPlayed)}` })
        .setURL(`https://osu.ppy.sh/users/${user.id}`);

    return embed;
}
