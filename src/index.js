const express = require('express');
const pino = require('pino');
const config = require('./config');
const adminRouter = require('./admin/routes');
const { startWA } = require('./waClient');

const logger = pino({
  level: config.logLevel,
  transport: { target: 'pino-pretty', options: { translateTime: 'HH:MM:ss' } },
});

const app = express();
app.use(express.json());
app.get('/health', (req, res) => res.json({ ok: true }));
app.use('/admin', adminRouter);

app.listen(config.port, () => {
  logger.info(`Admin: http://localhost:${config.port}/admin (user=${config.adminUser})`);
});

startWA(logger);

process.on('uncaughtException', (e) => logger.error({ err: e }, 'uncaughtException'));
process.on('unhandledRejection', (e) => logger.error({ err: e }, 'unhandledRejection'));
