const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');
const express = require('express');

const app = express();
app.use(express.json());

let isRestarting = false;

const client = new Client({
  authStrategy: new LocalAuth({
    dataPath: '/var/www/wa-bot/.wwebjs_auth'
  }),
  puppeteer: {
    headless: true,
    executablePath: '/usr/bin/google-chrome',
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--disable-gpu',
      '--disable-software-rasterizer',
      '--single-process',
      '--no-zygote'
    ]
  }
});

/* ===== EVENT LOGGING ===== */

client.on('qr', qr => {
  console.log('📱 Scan QR ini dari WhatsApp HP');
  qrcode.generate(qr, { small: true });
});

client.on('authenticated', () => {
  console.log('✅ AUTHENTICATED (session tersimpan)');
});

client.on('auth_failure', msg => {
  console.error('❌ AUTH FAILURE:', msg);
});

client.on('ready', () => {
  console.log('🚀 BOT READY');
  console.log('INFO:', {
    wid: client.info?.wid?._serialized,
    pushname: client.info?.pushname
  });
});

client.on('change_state', state => {
  console.log('STATE:', state);
});

client.on('disconnected', async (reason) => {
  console.error('❌ DISCONNECTED:', reason);

  if (isRestarting) return;

  isRestarting = true;
  console.log('⏳ Restarting bot in 5 seconds...');

  setTimeout(async () => {
    try {
      await client.initialize();
    } catch (err) {
      console.error('❌ RESTART ERROR:', err);
    } finally {
      isRestarting = false;
    }
  }, 5000);
});

/* ===== API ===== */

app.get('/status', (req, res) => {
  res.json({
    ready: !!client.info,
    wid: client.info?.wid?._serialized || null,
    pushname: client.info?.pushname || null
  });
});

app.post('/send', async (req, res) => {
  const { number, message } = req.body;

  if (!number || !message) {
    return res.status(400).json({ error: 'number & message required' });
  }

  if (!client.info) {
    return res.status(503).json({ error: 'WhatsApp not ready' });
  }

  try {
    const chatId = number.includes('@c.us')
      ? number
      : number + '@c.us';

    await client.sendMessage(chatId, message);
    res.json({ success: true });
  } catch (err) {
    console.error('❌ SEND ERROR:', err);
    res.status(500).json({ error: 'failed to send message' });
  }
});

/* ===== START ===== */

(async () => {
  try {
    await client.initialize();
  } catch (err) {
    console.error('❌ INIT ERROR:', err);
  }
})();

app.listen(3000, () => {
  console.log('🌐 API running on port 3000');
});