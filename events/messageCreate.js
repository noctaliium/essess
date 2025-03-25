const { Events } = require('discord.js');

module.exports = {
  name: Events.MessageCreate,
  async execute(message) {
    // Ignore messages from bots
    if (message.author.bot) return;

    // Check if the message starts with "?"
    if (!message.content.startsWith("?")) return;

    // Extract the command name
    const args = message.content.slice(1).trim().split(/ +/);
    const commandName = args.shift().toLowerCase();

    // Get the command from the bot's command collection
    let command = message.client.commands.get(commandName);

    // Alias check
    if (!command) {
      command = message.client.commands.find(cmd => cmd.aliases && cmd.aliases.includes(commandName));
    }

    if (!command) {
      console.error(`No command matching ${commandName} was found.`);
      return;
    }

    try {
      await command.execute(message, args);
    } catch (error) {
      console.error(error);
      await message.reply("There was an error while executing this command!");
    }
  },
};
