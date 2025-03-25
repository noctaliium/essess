const { Events } = require('discord.js');

module.exports = {
  name: Events.ClientReady,
  once: true,
  execute(client) {
    console.log(`Ready! Logged in as ${client.user.tag}`);
    if(client.osuClient) {
      console.log(`osu! client is ready.`);
    } else {
      console.log(`[WARNING] osu! client is not ready.`);
    }
  },
};
