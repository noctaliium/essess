require('dotenv').config();
const axios = require('axios');
const { Client } = require('osu-web.js');

let osuClient = null;
let tokenExpiration = null;

async function initializeOsuClient() {
  if (osuClient && tokenExpiration > Date.now()) {
    return osuClient;
  }

  try {
    const response = await axios.post('https://osu.ppy.sh/oauth/token', {
      grant_type: 'client_credentials',
      client_id: process.env.OSU_CLIENT_ID,
      client_secret: process.env.OSU_CLIENT_SECRET,
      scope: 'public',
    });

    const token = response.data.access_token;
    tokenExpiration = Date.now() + (response.data.expires_in * 1000) - 60000; // Marge de 1 minute
    osuClient = new Client(token);

    // Custom call to get user's recent scores
    osuClient.getRecentUserScores = async (userId) => {
      try {
        const response = await axios.get(`https://osu.ppy.sh/api/v2/users/${userId}/scores/recent?legacy_only=0&include_fails=1&mode=fruits&limit=1`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });
        return response.data;
      } catch (error) {
        console.error('[ERROR] Error while getting user recent scores.');
        throw error;
      }
    }

    return osuClient;
  } catch (error) {
    console.error('Erreur lors de l\'initialisation du client osu! :', error);
    throw new Error('Impossible d\'initialiser le client osu!');
  }
}


function getOsuClient() {
  if (!osuClient) {
    throw new Error('Le client osu! n\'est pas encore initialisé !');
  }
  return osuClient;
}

module.exports = {
  initializeOsuClient,
  getOsuClient,
};