const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const utils = require('../../lib/utils');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('misscount')
        .setDescription('Count user\'s average miss and dropmiss in their top 100 pp plays.')
        .addStringOption(option => option.setName('username')
            .setDescription('Username or id of the player')
            .setRequired(false)),

    aliases: ['missavg', 'avgmiss', 'mc'],

    async execute(message, args) {
        const osuClient = message.client.osuClient;
        if (args) {
            await getText(message, args, osuClient);
        } else {
            await getSlash(message, osuClient);
        }
    }
};

async function getText(message, args, osuClient) {
    const userId = await utils.getTextUserId(message, args);
    if (userId.constructor.name === 'Message') return;

    try {
        const user = await osuClient.users.getUser(userId, { urlParams: { mode: "fruits" } });
        const userBest = await osuClient.users.getUserScores(user.id, 'best', { query: { mode: 'fruits', limit: 100 } });
        if (userBest.length == 0) {
            return message.channel.send(':x: This user does not have any plays in Catch The Beat!');
        }

        const embed = await generateEmbed(user, userBest);
        return message.channel.send({ embeds: [embed] })

    } catch (error) {
        if (error.response1 && error.response1.status === 404) {
            return message.channel.send(':x: This user does not exist.');
        }
        console.log(error);
        return message.channel.send(':x: An error occurred.');
    }
}

async function getSlash(interaction, osuClient) {
    const username = await utils.getSlashUsername(interaction);
    
    try {
        const user = await osuClient.users.getUser(username, { urlParams: { mode: "fruits" } });
        const userBest = await osuClient.users.getUserScores(user.id, 'best', { query: { mode: 'fruits', limit: 100 } });
        if (userBest.length == 0) {
            return interaction.reply(':x: This user does not have any plays in Catch The Beat!');
        }

        const embed = await generateEmbed(user, userBest);
        return interaction.reply({ embeds: [embed] })

    } catch (error) {
        if (error.response1 && error.response1.status === 404) {
            return interaction.reply(':x: This user does not exist.');
        }
        console.log(error);
        return interaction.reply(':x: An error occurred.');
    }
}

async function generateEmbed(user, userBest) {

    const missArray = [];
    const dropmissArray = [];

    for(let i = 0; i < userBest.length; i++) {
        let score = userBest[i];
        if(score.statistics.count_miss > 0) {
            missArray.push(parseInt(score.statistics.count_miss))
        }
        if(score.statistics.count_katu > 0) {
            dropmissArray.push(parseInt(score.statistics.count_katu))
        }
    }

    const avgMiss = (missArray.reduce((a, b) => (a+b)) / 100);
    const avgDrop = (dropmissArray.reduce((a, b) => (a+b)) / 100);
    
    return new EmbedBuilder()
        .setTitle(`Average drop/miss for ${user.username}`)
        .setURL(`https://osu.ppy.sh/users/${user.id}`)
        .setThumbnail(user.avatar_url)
        .setColor('#F8CC2A')
        .setDescription(`
            >> Out of the whole top ${userBest.length} plays:
                **Avg. Miss:** ${avgMiss.toFixed(2)}
                **Avg. Drop:** ${avgDrop.toFixed(2)}

            >> Out of the **${missArray.length} non-fc** plays:
                **Avg. Miss:** ${(missArray.reduce((a,b) => (a+b)) / missArray.length).toFixed(2)}
                **Avg. Drop:** ${(dropmissArray.reduce((a,b) => (a+b)) / dropmissArray.length).toFixed(2)}
        `);
}