require('dotenv').config();
const path = require('path');

module.exports = {
  adminUser: process.env.ADMIN_USER || 'admin',
  adminPass: process.env.ADMIN_PASS || 'changeme',
  port: parseInt(process.env.PORT || '3000', 10),
  dbPath: process.env.DB_PATH || path.resolve(__dirname, '../data/bot.db'),
  waSessionPath: process.env.WA_SESSION_PATH || path.resolve(__dirname, '../data/wa-session'),
  logLevel: process.env.LOG_LEVEL || 'info',
};
