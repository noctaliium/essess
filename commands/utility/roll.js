const { SlashCommandBuilder } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('roll')
        .setDescription('Rolls a random number between 1 and the given number (default: 100).'),
    
    async execute(message, args) {
        const maxNumber = args[0] ? parseInt(args[0], 10) : 100;

        if (isNaN(maxNumber) || maxNumber < 1) {
            return message.reply("Please provide a number greater than 0.");
        }

        const randomNumber = Math.floor(Math.random() * maxNumber) + 1;
        await message.reply(`🎲 ${message.author} rolled **${randomNumber}**! (1-${maxNumber})`);
    }
};
