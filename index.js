const { readdirSync } = require('fs');
const { join } = require('path');
const { Client, Collection, GatewayIntentBits } = require('discord.js');
const { initializeOsuClient, getOsuClient } = require('./lib/osuApiV2');
require('dotenv').config();


const client = new Client({ intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent
] });

client.commands = new Collection();
client.osuClient = null;

const foldersPath = join(__dirname, 'commands');
const commandFolders = readdirSync(foldersPath);

for (const folder of commandFolders) {
	const commandsPath = join(foldersPath, folder);
	const commandFiles = readdirSync(commandsPath).filter(file => file.endsWith('.js'));

	for (const file of commandFiles) {
		const filePath = join(commandsPath, file);
		const command = require(filePath); // Changed from `import` to `require`
		if ('data' in command && 'execute' in command) {
			client.commands.set(command.data.name, command);
		} else {
			console.log(`[WARNING] The command at ${filePath} is missing a required "data" or "execute" property.`);
		}
	}
}

const eventsPath = join(__dirname, 'events');
const eventFiles = readdirSync(eventsPath).filter(file => file.endsWith('.js'));

for (const file of eventFiles) {
	const filePath = join(eventsPath, file);
	const event = require(filePath); // Changed from `import` to `require`
	if (event.once) {
		client.once(event.name, (...args) => event.execute(...args));
	} else {
		client.on(event.name, (...args) => event.execute(...args));
	}
}

client.once('ready', async () => {
	try {
		client.osuClient = await initializeOsuClient();
		console.log("osu! client sucessfully initialized");		
	} catch (error) {
		console.error("[ERROR] Unable to initialize the osu! client.", error);
	}
})

client.login(process.env.DISCORD_TOKEN);
