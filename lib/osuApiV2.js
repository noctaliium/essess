require('dotenv').config();
const axios = require('axios');
const { Client } = require('osu-web.js');

let osuClient = null;
let tokenExpiration = null;

// Fonction pour initialiser le client osu!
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
    return osuClient;
  } catch (error) {
    console.error('Erreur lors de l\'initialisation du client osu! :', error);
    throw new Error('Impossible d\'initialiser le client osu!');
  }
}

// Fonction synchrone pour obtenir le client après initialisation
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