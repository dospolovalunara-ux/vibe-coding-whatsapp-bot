const Database = require('better-sqlite3');
const fs = require('fs');
const path = require('path');
const config = require('./config');

fs.mkdirSync(path.dirname(config.dbPath), { recursive: true });

const db = new Database(config.dbPath);
db.pragma('journal_mode = WAL');

db.exec(`
CREATE TABLE IF NOT EXISTS participants (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  wa_number    TEXT NOT NULL UNIQUE,
  full_name    TEXT,
  city         TEXT,
  phone        TEXT,
  category     TEXT CHECK(category IN ('kt_employee','external','unknown')) DEFAULT 'unknown',
  status       TEXT CHECK(status IN ('new','collecting','registered')) DEFAULT 'new',
  state        TEXT,
  created_at   DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at   DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_participants_category ON participants(category);
CREATE INDEX IF NOT EXISTS idx_participants_city     ON participants(city);

CREATE TABLE IF NOT EXISTS messages (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  wa_number    TEXT NOT NULL,
  direction    TEXT CHECK(direction IN ('in','out')),
  body         TEXT,
  created_at   DATETIME DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_messages_wa ON messages(wa_number);
`);

module.exports = db;
