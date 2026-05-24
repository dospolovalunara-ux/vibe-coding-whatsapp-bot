const ExcelJS = require('exceljs');
const repo = require('./repo');

const HEADERS = [
  { header: 'ФИО',        key: 'full_name', width: 30 },
  { header: 'Телефон',    key: 'phone',     width: 18 },
  { header: 'Город',      key: 'city',      width: 18 },
  { header: 'Тип участия',key: 'category',  width: 18 },
  { header: 'Дата',       key: 'created_at',width: 20 },
];

function catLabel(c) {
  return c === 'kt_employee' ? 'Бесплатно (КТ)'
       : c === 'external'    ? 'Платно'
       : 'Не определена';
}

async function buildFlat({ category, city } = {}) {
  const rows = repo.listParticipants({ category, city }).filter(r => r.status === 'registered');
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Участники');
  ws.columns = HEADERS;
  rows.forEach(r => ws.addRow({ ...r, category: catLabel(r.category) }));
  ws.getRow(1).font = { bold: true };
  return wb;
}

async function buildByCity({ category } = {}) {
  const rows = repo.listParticipants({ category }).filter(r => r.status === 'registered');
  const wb = new ExcelJS.Workbook();
  const grouped = {};
  for (const r of rows) {
    const c = r.city || 'Без города';
    (grouped[c] ||= []).push(r);
  }
  const summary = wb.addWorksheet('Сводка');
  summary.columns = [
    { header: 'Город', key: 'city', width: 25 },
    { header: 'Всего',  key: 'cnt', width: 10 },
  ];
  summary.getRow(1).font = { bold: true };

  for (const [cityName, list] of Object.entries(grouped)) {
    summary.addRow({ city: cityName, cnt: list.length });
    const ws = wb.addWorksheet(cityName.slice(0, 31));
    ws.columns = HEADERS;
    list.forEach(r => ws.addRow({ ...r, category: catLabel(r.category) }));
    ws.getRow(1).font = { bold: true };
  }
  return wb;
}

module.exports = { buildFlat, buildByCity, catLabel };
