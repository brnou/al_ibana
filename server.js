const express = require('express');
const axios = require('axios');
const fs = require('fs');
require('dotenv').config();

const app = express();
app.use(express.json());

// Charger le catalogue depuis le fichier
let catalog = [];
try {
    const rawData = fs.readFileSync('./catalog.json', 'utf8');
    catalog = JSON.parse(rawData);
    console.log(`✅ Catalogue chargé avec ${catalog.length} offres.`);
} catch (error) {
    console.error("❌ Erreur lors du chargement de catalog.json:", error.message);
}

// Variables d'environnement GREEN-API
const ID_INSTANCE = process.env.ID_INSTANCE;
const API_TOKEN_INSTANCE = process.env.API_TOKEN_INSTANCE;
// Green API utilise souvent des sous-domaines spécifiques, ex: api.greenapi.com
const GREEN_API_URL = process.env.GREEN_API_URL || `https://api.greenapi.com/waInstance${ID_INSTANCE}`;

// Route de test pour garder le serveur éveillé (cron-job)
app.get('/ping', (req, res) => {
    res.send('Bot Al-Ibana Travel est en ligne 🟢');
});

// Route principale pour recevoir les webhooks de Green-API
app.post('/webhook', async (req, res) => {
    // 1. Répondre immédiatement à Green-API pour éviter les renvois (Timeout)
    res.sendStatus(200);

    try {
        const body = req.body;
        
        // 2. Vérifier s'il s'agit d'un message entrant de type texte
        if (
            body.typeWebhook === 'incomingMessageReceived' && 
            body.messageData && 
            body.messageData.typeMessage === 'textMessage'
        ) {
            const senderId = body.senderData.sender;
            const messageText = body.messageData.textMessageData.textMessage.toLowerCase().trim();

            // Ignorer les messages de groupes ou les statuts
            if (senderId.includes('@g.us') || senderId === 'status@broadcast') return;

            let replyMessage = "";

            // 3. Logique du Bot
            if (messageText === 'bonjour' || messageText === 'salut' || messageText === 'salam') {
                replyMessage = "👋 *Bienvenue chez Al-Ibana Travel & Tourism* !\n\nJe suis votre assistant virtuel. Que souhaitez-vous faire ?\n\n1️⃣ Tapez *catalogue* pour voir nos offres\n2️⃣ Tapez *contact* pour parler à un agent";
            } 
            else if (messageText === 'catalogue' || messageText === '1') {
                replyMessage = "✈️ *Notre Catalogue de Voyages* ✈️\n\n";
                catalog.forEach((item, index) => {
                    replyMessage += `${index + 1}. *${item.titre}* - ${item.prix}\n`;
                });
                replyMessage += "\n👉 Tapez *offre [numéro]* pour plus de détails (ex: *offre 1*).";
            } 
            else if (messageText.startsWith('offre')) {
                // Extraire le numéro tapé par l'utilisateur
                const match = messageText.match(/\d+/);
                if (match) {
                    const index = parseInt(match[0]) - 1;
                    if (catalog[index]) {
                        const offre = catalog[index];
                        replyMessage = `🌟 *${offre.titre}*\n\n💰 *Prix:* ${offre.prix}\n📅 *Durée:* ${offre.duree}\n📝 *Détails:* ${offre.description}\n\n👉 Pour réserver, tapez *reserver ${match[0]}*`;
                    } else {
                        replyMessage = "❌ Désolé, ce numéro d'offre n'existe pas. Tapez *catalogue* pour revoir la liste.";
                    }
                } else {
                    replyMessage = "Veuillez préciser le numéro de l'offre (ex: *offre 1*).";
                }
            } 
            else if (messageText.startsWith('reserver')) {
                replyMessage = "✅ *Demande de réservation reçue !*\n\nUn de nos agents va vous contacter d'ici peu sur ce numéro pour finaliser votre dossier. Merci de votre confiance !";
            } 
            else if (messageText === 'contact' || messageText === '2') {
                replyMessage = "📞 *Contactez-nous*\n\nNotre équipe est disponible :\n- Par téléphone : +XXX XX XX XX\n- En agence : [Votre adresse]\n\nUn agent va prendre le relais sur cette conversation.";
            } 
            else {
                // Message par défaut si non compris
                replyMessage = "🤖 Je n'ai pas bien compris. Tapez *bonjour* pour voir le menu principal.";
            }

            // 4. Envoyer la réponse via GREEN-API
            if (replyMessage !== "") {
                await sendWhatsAppMessage(senderId, replyMessage);
            }
        }
    } catch (error) {
        console.error("❌ Erreur de traitement:", error);
    }
});

// Fonction pour envoyer un message via Green-API
async function sendWhatsAppMessage(chatId, text) {
    try {
        const url = `${GREEN_API_URL}/sendMessage/${API_TOKEN_INSTANCE}`;
        await axios.post(url, {
            chatId: chatId,
            message: text
        });
        console.log(`✅ Message envoyé à ${chatId}`);
    } catch (error) {
        console.error("❌ Erreur d'envoi Green-API:", error.response ? error.response.data : error.message);
    }
}

// Démarrage du serveur
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`🚀 Serveur démarré sur le port ${PORT}`);
});
