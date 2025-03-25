const { SlashCommandBuilder } = require('discord.js');
const osuApi = require('../../lib/osuApi');
const sqlLib = require('../../lib/sqlLib');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('1miss')
        .setDescription('Count the number of 1miss play in user\'s top 100 pp plays.')
        .addStringOption(option => option.setName('username')
            .setDescription('Username or id of the player')
            .setRequired(false)),
    
    aliases: ['onemiss'],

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

    const user = await osuApi.getUser({u: username, m: 2});
    if(user.length == 0) {
        return interaction.reply(':x: This user do not exist.');
    }

    const userBest = await osuApi.getUserBest({u: username, m: 2, limit: 100});

    let oneMissCount = 0;
    for(let i = 0; i < userBest.length; i++) {
        let score = userBest[i];
        if(parseInt(score.counts.miss) === 1) {
            oneMissCount++;
        }
    }

    if(oneMissCount == 0) {
        msg = `**${user.name}** do not have any 1 miss play in his Top PP plays.`
    } else {
        msg = `**${user.name}** has **${oneMissCount}x** 1miss play(s) in his Top PP plays.`;
    }

    return interaction.reply(msg);

}

async function getText(message, args, osuClient) {
    if(args.length > 1) {
        return message.channel.send(':x: Please only enter 1 username.');
    }

    let username = await sqlLib.getLinkedUser(message.author.id);
    if(username == null) {
        return message.channel.send(`:x: Please link your osu! profile first with \`${prefix}osuset (username)\`.`);
    }

    if(args.length == 1) {
        username = args[0];
    }

    const user = await osuApi.getUser({u: username, m: 2});
    if(user.length == 0) {
        return message.channel.send(':x: This user do not exist.');
    }

    const userBest = await osuApi.getUserBest({u: username, m: 2, limit: 100});

    let oneMissCount = 0;
    for(let i = 0; i < userBest.length; i++) {
        let score = userBest[i];
        if(parseInt(score.counts.miss) === 1) {
            oneMissCount++;
        }
    }

    if(oneMissCount == 0) {
        msg = `**${user.name}** do not have any 1 miss play in his Top PP plays.`
    } else {
        msg = `**${user.name}** has **${oneMissCount}x** 1miss play(s) in his Top PP plays.`;
    }

    return message.channel.send(msg);
}

