const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');
const config = require('./config');
const repo = require('./repo');
const { handleMessage } = require('./fsm');
const { normalizeWaNumber } = require('./validator');

function startWA(logger) {
  const client = new Client({
    authStrategy: new LocalAuth({ dataPath: config.waSessionPath }),
    puppeteer: {
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    },
  });

  client.on('qr', (qr) => {
    logger.info('Сканируйте QR-код в WhatsApp:');
    qrcode.generate(qr, { small: true });
  });

  client.on('ready', () => logger.info('WhatsApp клиент готов'));
  client.on('auth_failure', (m) => logger.error({ m }, 'Auth failure'));
  client.on('disconnected', (r) => logger.warn({ r }, 'Disconnected'));

  client.on('message', async (msg) => {
    try {
      if (msg.from.endsWith('@g.us')) return; // skip groups
      const wa = normalizeWaNumber(msg.from);
      const text = (msg.body || '').trim();
      if (!text) return;

      repo.logMessage(wa, 'in', text);
      const replies = handleMessage(wa, text, wa);
      for (const r of replies) {
        await msg.reply(r);
        repo.logMessage(wa, 'out', r);
      }
    } catch (e) {
      logger.error({ err: e }, 'message handler error');
    }
  });

  client.initialize();
  return client;
}

module.exports = { startWA };
