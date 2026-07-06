const { Client, RemoteAuth } = require('whatsapp-web.js');
const { RedisStore } = require('wwebjs-redis');
const Redis = require('ioredis');
const express = require('express');

const app = express();
app.use(express.json());

const redisClient = new Redis({
    host: process.env.REDIS_HOST || 'redis',
    port: 6379,
});

let store;
const sessions = new Map();

redisClient.on('ready', () => {
    store = new RedisStore({ redis: redisClient });
    console.log('[REDIS] Conectado. Preparado para gerenciar sessões.');
});

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));
const humanDelay = async () => {
    const delayMs = Math.floor(Math.random() * (12000 - 3000 + 1) + 3000);
    console.log(`[ANTI-BAN] Simulando digitação por ${delayMs}ms...`);
    await sleep(delayMs);
};

app.post('/api/whatsapp/start', async (req, res) => {
    const { tenant_id } = req.body;
    if (!tenant_id) return res.status(400).send('tenant_id obrigatório');

    if (sessions.has(tenant_id)) {
        return res.json({ message: 'Sessão já existe para este tenant.' });
    }

    const client = new Client({
        authStrategy: new RemoteAuth({
            clientId: `tenant_${tenant_id}`,
            store: store,
            backupSyncIntervalMs: 300000
        }),
        puppeteer: {
            args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage']
        }
    });

    client.on('qr', (qr) => {
        console.log(`[TENANT ${tenant_id}] Novo QR Code Gerado.`);
        redisClient.set(`tenant_${tenant_id}_qr`, qr, 'EX', 60);
    });

    client.on('ready', () => {
        console.log(`[TENANT ${tenant_id}] WhatsApp Conectado e Pronto!`);
    });

    client.initialize();
    sessions.set(tenant_id, client);
    
    res.json({ message: `Worker iniciado para tenant ${tenant_id}` });
});

app.post('/api/whatsapp/send', async (req, res) => {
    const { tenant_id, to, message } = req.body;
    const client = sessions.get(tenant_id);
    
    if (!client) return res.status(404).send('Cliente não inicializado');
    
    try {
        await humanDelay();
        await client.sendMessage(to, message);
        res.json({ status: 'sent' });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

const PORT = 3001;
app.listen(PORT, () => {
    console.log(`[WhatsApp Bridge] Servidor rodando na porta ${PORT}`);
});
