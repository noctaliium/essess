require('dotenv/config');
const { Api } = require('node-osu');

const osuApi = new Api(process.env.OSU_API, {
    notFoundAsError: false,
    completeScores: false,
    parseNumeric: false
});

module.exports = osuApi;
