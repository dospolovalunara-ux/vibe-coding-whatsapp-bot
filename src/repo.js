const db = require('./db');

const upsertStmt = db.prepare(`
  INSERT INTO participants (wa_number, state)
  VALUES (@wa_number, @state)
  ON CONFLICT(wa_number) DO NOTHING
`);
const getByWa = db.prepare(`SELECT * FROM participants WHERE wa_number = ?`);
const updStmt = db.prepare(`
  UPDATE participants
  SET full_name=@full_name, city=@city, phone=@phone,
      category=@category, status=@status, state=@state,
      updated_at=CURRENT_TIMESTAMP
  WHERE id=@id
`);

const insMsg = db.prepare(`
  INSERT INTO messages (wa_number, direction, body) VALUES (?,?,?)
`);

function upsertParticipant(waNumber) {
  upsertStmt.run({ wa_number: waNumber, state: JSON.stringify({ step: 'START' }) });
  return getByWa.get(waNumber);
}

function save(p) {
  updStmt.run({
    id: p.id,
    full_name: p.full_name || null,
    city: p.city || null,
    phone: p.phone || null,
    category: p.category || 'unknown',
    status: p.status || 'new',
    state: typeof p.state === 'string' ? p.state : JSON.stringify(p.state || {}),
  });
}

function logMessage(waNumber, direction, body) {
  insMsg.run(waNumber, direction, body);
}

function listParticipants({ category, city, from, to } = {}) {
  const where = [];
  const params = [];
  if (category) { where.push('category = ?'); params.push(category); }
  if (city)     { where.push('city = ?');     params.push(city); }
  if (from)     { where.push('created_at >= ?'); params.push(from); }
  if (to)       { where.push('created_at <= ?'); params.push(to); }
  const sql = `
    SELECT id, wa_number, full_name, phone, city, category, status, created_at
    FROM participants
    ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
    ORDER BY created_at DESC
  `;
  return db.prepare(sql).all(...params);
}

function listCities() {
  return db.prepare(`SELECT DISTINCT city FROM participants WHERE city IS NOT NULL ORDER BY city`).all().map(r => r.city);
}

module.exports = {
  upsertParticipant, save, logMessage, listParticipants, listCities,
};
