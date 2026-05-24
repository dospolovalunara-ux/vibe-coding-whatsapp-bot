const KT_KEYWORDS = [
  'казахтелеком', 'казахтел', 'казтелеком', 'katelecom',
  'kazakhtelecom', 'telecom.kz', '@kt.kz',
  'сотрудник кт', 'работаю в кт', 'я из кт', 'из казахтелеком',
  'kazakh telecom', 'kt employee', 'сотрудник казахтелеком',
];

const YES_RE  = /\b(да|yes|сотрудник|я сотрудник|конечно|ага|угу)\b/i;
const NO_RE   = /\b(нет|no|not|external|внешний|не сотрудник|не работаю)\b/i;

function classify(text) {
  if (!text) return 'unknown';
  const t = text.toLowerCase();
  if (KT_KEYWORDS.some(k => t.includes(k))) return 'kt_employee';
  if (NO_RE.test(t))  return 'external';
  if (YES_RE.test(t)) return 'kt_employee';
  return 'unknown';
}

module.exports = { classify };
