const { SlashCommandBuilder } = require('discord.js');
const sqlLib = require('../../lib/sqlLib');
const osuApi = require('../../lib/osuApi');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('osuset')
        .setDescription('Link user\'s discord account to an osu!catch profile.')
        .addStringOption(option => option.setName('username')
            .setDescription('Username of the player')
            .setRequired(true)),

    aliases: ['osulink'],

    async execute(message, args) {
        if (args) {
            await osusetText(message, args);
        } else {
            await osusetSlash(message);
        }
    }
};

async function osusetSlash(interaction) {
    const arg = interaction.options.getString('username');
    let user = await osuApi.getUser({ u: arg, m: 2 });

    if (user.length == 0) {
        return interaction.reply(':x: This user do not exist.');
    }

    let username = await sqlLib.getLinkedUser(interaction.user.id);

    if (username == null) {
        let insert = await sqlLib.linkUser(interaction.user.id, user.id);
        if (insert) return interaction.reply(`:white_check_mark: Your osu! username has been set to **${user.name}**`);
    } else {
        let update = await sqlLib.updateLinkedUser(interaction.user.id, user.id);
        if (update) return interaction.reply(`:white_check_mark: Your osu! username has been updated to **${user.name}**`);
    }
}

async function osusetText(message, args) {
    if (args.length != 1) {
        return message.channel.send(`:x: Please use \`?osuset (username)\`.`);
    }

    let user = await osuApi.getUser({ u: args[0], m: 2 });

    if (user.length == 0) {
        return message.channel.send(':x: This user do not exist.');
    }

    let username = await sqlLib.getLinkedUser(message.author.id);

    if (username == null) {
        let insert = await sqlLib.linkUser(message.author.id, user.id);
        if (insert) return message.channel.send(`:white_check_mark: Your osu! username has been set to **${user.name}**`);
    } else {
        let update = await sqlLib.updateLinkedUser(message.author.id, user.id);
        if (update) return message.channel.send(`:white_check_mark: Your osu! username has been updated to **${user.name}**`);
    }
}
