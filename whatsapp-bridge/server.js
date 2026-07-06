const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');
const express = require('express');
const cors = require('cors');
const axios = require('axios');

const app = express();
app.use(cors());
app.use(express.json());

const FASTAPI_WEBHOOK_URL = 'http://localhost:8000/api/webhook/whatsapp';
const PORT = 3001;

// Initialize WhatsApp Client with LocalAuth to save session
const client = new Client({
    authStrategy: new LocalAuth(),
    puppeteer: {
        headless: true,
        args: [
            '--no-sandbox',
            '--disable-setuid-sandbox',
            '--disable-dev-shm-usage',
            '--disable-accelerated-2d-canvas',
            '--no-first-run',
            '--no-zygote',
            '--single-process',
            '--disable-gpu'
        ]
    }
});

client.on('qr', (qr) => {
    console.log('\n=========================================');
    console.log(' ESCANEIE O QR CODE COM O SEU WHATSAPP');
    console.log('=========================================\n');
    qrcode.generate(qr, { small: true });
});

client.on('ready', () => {
    console.log('✅ Garimpeiro WhatsApp Bot está conectado e pronto!');
});

// Listen for incoming messages
client.on('message', async (msg) => {
    // Apenas responde a contatos, ignora status/grupos
    if(msg.from === 'status@broadcast' || msg.from.includes('@g.us')) return;

    console.log(`[Mensagem Recebida] De: ${msg.from} | Texto: ${msg.body}`);

    try {
        // Envia Webhook para o FastAPI
        await axios.post(FASTAPI_WEBHOOK_URL, {
            senderId: msg.from, // Formato: 5511999999999@c.us
            message: msg.body,
            timestamp: msg.timestamp
        });
    } catch (error) {
        console.error('Erro ao enviar webhook para o FastAPI:', error.message);
    }
});

// API Endpoint para o Python enviar mensagens
app.post('/api/send', async (req, res) => {
    const { to, message } = req.body;
    
    if (!to || !message) {
        return res.status(400).json({ error: 'Faltando "to" ou "message"' });
    }

    try {
        // Envia mensagem
        await client.sendMessage(to, message);
        res.json({ success: true, message: 'Mensagem enviada com sucesso' });
    } catch (error) {
        console.error('Erro ao enviar mensagem:', error);
        res.status(500).json({ error: 'Erro ao enviar mensagem' });
    }
});

client.initialize();

app.listen(PORT, () => {
    console.log(`WhatsApp Bridge API rodando na porta ${PORT}`);
});
