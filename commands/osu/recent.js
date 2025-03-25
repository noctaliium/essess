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

    aliases: ['rs', 'rc'],

    async execute(message, args) {
        if (args) {
            await getText(message, args);
        } else {
            await getSlash(message);
        }
    }
};

async function getSlash(interaction) {
    let username = interaction.options.getString('username') ?? await sqlLib.getLinkedUser(interaction.user.id);
    
    if (username == null) {
        return interaction.reply(`:x: Please link your osu! profile first with /osuset (username).`);
    }

    const user = await osuApi.getUser({ u: username, m: 2 });
    console.log(user);

    if (user.length == 0) {
        return interaction.reply(':x: This user do not exist.');
    }

    const userRecent = await osuApi.getUserRecent({ u: username, m: 2, limit: 1 });
    if (userRecent.length == 0) {
        return interaction.reply(`**${user.name}** hasn't done anything in the past 24 hours.`);
    }

    const mods = userRecent[0].raw_mods & 338;

    const beatmap = await osuApi.getBeatmaps({ b: userRecent[0].beatmapId, m: 2, a: 1, mods: mods });

    const servInfo = await utils.fillServerInfoDb(beatmap, interaction);

    const embed = await generateEmbed(userRecent[0], beatmap[0], user);

    return interaction.reply({ embeds: [embed] });
}

async function getText(message, args) {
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

    const user = await osuApi.getUser({ u: username, m: 2 });
    if (user.length == 0) {
        return message.channel.send(':x: This user do not exist.');
    }

    const userRecent = await osuApi.getUserRecent({ u: username, m: 2, limit: 1 });
    if (userRecent.length == 0) {
        return message.channel.send(`**${user.name}** hasn't done anything in the past 24 hours.`);
    }

    const mods = userRecent[0].raw_mods & 338;

    const beatmap = await osuApi.getBeatmaps({ b: userRecent[0].beatmapId, m: 2, a: 1, mods: mods });

    const servInfo = await utils.fillServerInfoDb(beatmap, message);

    const embed = await generateEmbed(userRecent[0], beatmap[0], user);
    return message.channel.send({ embeds: [embed] });
}

async function generateEmbed(score, beatmap, user) {
    let beatmapThumbnailUrl = `https://b.ppy.sh/thumb/${beatmap.beatmapSetId}l.jpg`;

    const resp = await fetch(beatmapThumbnailUrl, {
        method: 'HEAD'
    });

    let rankEmote = await utils.getRankEmotes(score.rank);
    let enabledMods = await utils.getMods(score.raw_mods);

    let accuracy = await utils.getAccuracy(score.counts['300'], score.counts['100'], score.counts['50'], score.counts.miss, score.counts.katu);
    let ppValue = await utils.getPp(accuracy, beatmap.difficulty.rating, beatmap.difficulty.approach, beatmap.maxCombo, score.raw_mods, score.counts.miss, score.maxCombo);

    let now = Date.now();
    let playDate = new Date(score.raw_date);

    let profilePic = await utils.getProfilePictureUrl(user.id);

    let embed = new EmbedBuilder()
        .setColor('F8CC2A')
        .setAuthor({
            name: `${beatmap.title} [${beatmap.version}] + ${enabledMods} [${Math.round(beatmap.difficulty.rating * 100) / 100}★]`,
            iconURL: `${profilePic}`,
            url: `https://osu.ppy.sh/beatmapsets/${beatmap.beatmapSetId}#fruits/${beatmap.id}`
        })
        .setDescription(`
            **· ${rankEmote} - ${ppValue}pp -** ${Math.round(accuracy * 100) / 100}% - Miss: ${score.counts.miss}, Dropmiss: ${score.counts.katu}
            **·** ${score.score} - ${score.maxCombo}/${beatmap.maxCombo} - [${score.counts['300']}/${score.counts['100']}/${score.counts['50']}/${score.counts.miss}]
            
            *${time(playDate, TimestampStyles.RelativeTime)}, played by ${user.name}*
            `);

    if (resp.ok == true) {
        embed.setThumbnail(beatmapThumbnailUrl);
    }

    return embed;
}
