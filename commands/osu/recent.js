const { SlashCommandBuilder, EmbedBuilder, time, TimestampStyles } = require('discord.js');
const osuApi = require('../../lib/osuApi');
const sqlLib = require('../../lib/sqlLib');
const utils = require('../../lib/utils');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('recent')
        .setDescription('Show user\'s most recent osu!catch score')
        .addStringOption(option => option.setName('username')
            .setDescription('Username or id of the player')
            .setRequired(false)),

    aliases: ['rs', 'rc', 'r'],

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

        const userRecent = await osuClient.getRecentUserScores(user.id)
    
        if (userRecent.length == 0) {
            return interaction.reply(`**${user.username}** hasn't done anything in the past 24 hours.`);
        }

        const modsValue = await utils.getModsValue(userRecent[0].mods.length > 0 ? userRecent[0].mods.join("") : 'NM')
        const mods = modsValue & 338;

        const beatmap = await osuApi.getBeatmaps({ b: userRecent[0].beatmap.id, m: 2, a: 1, mods: mods });

        // To stock which beatmap have been seen last in a channel (to work with the compare command)
        const servInfo = await utils.fillServerInfoDb(beatmap, interaction);

        const embed = await generateEmbed(userRecent[0], beatmap[0]);
    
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
        return message.channel.send(`:x: Please link your osu! profile first with \`?osuset (username)\`.`);
    }

    if (args.length == 1) {
        username = args[0];
    }

    try {
        const user = await osuClient.users.getUser(username, {urlParams: { mode: 'fruits'}});
        if (user.length == 0) {
            return message.channel.send(':x: This user do not exist.');
        }

        const userRecent = await osuClient.getRecentUserScores(user.id)
    
        if (userRecent.length == 0) {
            return message.channel.send(`**${user.username}** hasn't done anything in the past 24 hours.`);
        }

        const modsValue = await utils.getModsValue(userRecent[0].mods.length > 0 ? userRecent[0].mods.join("") : 'NM')
        const mods = modsValue & 338;

        const beatmap = await osuApi.getBeatmaps({ b: userRecent[0].beatmap.id, m: 2, a: 1, mods: mods });

        // To stock which beatmap have been seen last in a channel (to work with the compare command)
        const servInfo = await utils.fillServerInfoDb(beatmap, message);

        const embed = await generateEmbed(userRecent[0], beatmap[0]);
    
        return message.channel.send({ embeds: [embed] });


    } catch (error) {
        if (error.response1 && error.response1.status === 404) {
            return message.channel.send(':x: This user do not exist.');
        }
        console.log(error);
        return message.channel.send(':x: An error occured.');
    }
}

async function generateEmbed(score, beatmap) {

    // Might be in the object already
    let beatmapThumbnailUrl = `https://b.ppy.sh/thumb/${score.beatmap.beatmapset_id}l.jpg`;
    const resp = await fetch(beatmapThumbnailUrl, {
        method: 'HEAD'
    });

    let modsString = score.mods.length > 0 ? score.mods.join("") : 'NM';

    let mods = await utils.getModsValue(modsString);

    let modsEmote = await utils.getModsEmotes(modsString);
    let rankEmote = await utils.getRankEmotes(score.rank);

    let accuracy = Math.round((score.accuracy * 100) * 100) / 100;
    let ppValue = Math.round(score.pp * 100) / 100;
    
    // api v2 don't send the pp value for non passed scores, so if pp = 0, we have to set it ourselves
    if(!score.pp) {
        ppValue = await utils.getPp(accuracy, beatmap.difficulty.rating, beatmap.difficulty.approach, beatmap.maxCombo, mods, score.statistics.count_miss, score.max_combo);
    } 
    

    let playDate = new Date(score.created_at);

    let profilePic = score.user.avatar_url;

    let embed = new EmbedBuilder()
        .setColor('F8CC2A')
        .setAuthor({
            name: `${score.beatmapset.title} [${score.beatmap.version}] | [${Math.round(beatmap.difficulty.rating*100)/100}★]`,
            iconURL: `${profilePic}`,
            url: `${score.beatmap.url}`
        })
        .setDescription(`
            **· ${rankEmote} - ${ppValue}pp**/${await utils.getMaxPp(beatmap, mods)}pp - ${accuracy}% + ${modsEmote}
            **·** ${await utils.formatNumber(score.score)} - ${score.max_combo}/${beatmap.maxCombo} - Miss: ${score.statistics.count_miss}, Dropmiss: ${score.statistics.count_katu}
            **·** Played ${time(playDate, TimestampStyles.RelativeTime)} ${score.rank == 'F' ? `| (Map ${await utils.getMapPercentage(score, beatmap)}% completed) `: "" }
            `)
        .setFooter({text: `Beatmap by ${score.beatmapset.creator} | ID: ${beatmap.id} | Played by ${score.user.username}`});

    if (resp.ok == true) {
        embed.setThumbnail(beatmapThumbnailUrl);
    }

    return embed;
}