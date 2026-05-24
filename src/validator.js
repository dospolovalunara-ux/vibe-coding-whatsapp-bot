const CITIES = require('./cities');

function parseFullName(s) {
  if (!s) return null;
  // strip phone digits and common labels
  const cleaned = s
    .replace(/\+?\d[\d\s\-()]{7,}/g, ' ')
    .replace(/(?:ф\.?и\.?о\.?|город|телефон|номер|тел\.?)\s*[:\-]?/gi, ' ');
  const m = cleaned.match(/([А-ЯЁA-Z][а-яёa-zА-ЯЁA-Z\-]+(?:\s+[А-ЯЁA-Z][а-яёa-zА-ЯЁA-Z\-]+){1,3})/);
  if (!m) return null;
  const name = m[1].trim();
  // exclude city-only matches
  if (CITIES.some(c => c.toLowerCase() === name.toLowerCase())) return null;
  return name;
}

function parsePhone(s) {
  if (!s) return null;
  const d = s.replace(/\D/g, '');
  if (d.length === 11 && d.startsWith('8')) return '+7' + d.slice(1);
  if (d.length === 11 && d.startsWith('7')) return '+' + d;
  if (d.length === 10) return '+7' + d;
  if (d.length === 12 && d.startsWith('77')) return '+' + d;
  return null;
}

function parseCity(s) {
  if (!s) return null;
  const t = s.toLowerCase();
  for (const c of CITIES) {
    if (t.includes(c.toLowerCase())) return c;
  }
  return null;
}

function normalizeWaNumber(waId) {
  // waId like "77011234567@c.us"
  const d = String(waId).replace(/\D/g, '');
  if (d.length >= 11) return '+' + d.slice(0, d.length);
  return waId;
}

module.exports = { parseFullName, parsePhone, parseCity, normalizeWaNumber };
