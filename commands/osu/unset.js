const { SlashCommandBuilder } = require('discord.js');
const sqlLib = require('../../lib/sqlLib');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('unset')
        .setDescription('Unlink user\'s discord account from an osu!catch profile.'),

    aliases: ['osuunlink', 'unlink'],

    async execute(message, args) {
        if (args) {
            await getText(message, args);
        } else {
            await getSlash(message);
        }
    }
};

async function getText(message, args) {
    let user = await sqlLib.getLinkedUser(message.author.id);
    
    if(user == null) {
        return message.channel.send(`:x: You are not linked yet`);
    }
    else {
        let rm = await sqlLib.unlinkUser(message.author.id);
        if(rm) return message.channel.send(`:white_check_mark: Account unlinked`);
    }
}

async function getSlash(interaction) {
    let user = await sqlLib.getLinkedUser(interaction.user.id);
    
    if(user == null) {
        return interaction.reply(`:x: You are not linked yet`);
    }
    else {
        let rm = await sqlLib.unlinkUser(interaction.user.id);
        if(rm) return interaction.reply(`:white_check_mark: Account unlinked`);
    }
}