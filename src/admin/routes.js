const express = require('express');
const path = require('path');
const basicAuth = require('basic-auth');
const config = require('../config');
const repo = require('../repo');
const { buildFlat, buildByCity, catLabel } = require('../export');

function auth(req, res, next) {
  const u = basicAuth(req);
  if (!u || u.name !== config.adminUser || u.pass !== config.adminPass) {
    res.set('WWW-Authenticate', 'Basic realm="admin"');
    return res.status(401).send('Auth required');
  }
  next();
}

const router = express.Router();
router.use(auth);

router.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'ui.html'));
});

router.get('/api/participants', (req, res) => {
  const { category, city, from, to } = req.query;
  const rows = repo.listParticipants({ category, city, from, to })
    .map(r => ({ ...r, category_label: catLabel(r.category) }));
  res.json({ rows, cities: repo.listCities() });
});

router.get('/api/export.xlsx', async (req, res) => {
  const { category, city } = req.query;
  const wb = await buildFlat({ category, city });
  res.setHeader('Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition',
    'attachment; filename="participants.xlsx"');
  await wb.xlsx.write(res);
  res.end();
});

router.get('/api/export-by-city.xlsx', async (req, res) => {
  const { category } = req.query;
  const wb = await buildByCity({ category });
  res.setHeader('Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition',
    'attachment; filename="participants_by_city.xlsx"');
  await wb.xlsx.write(res);
  res.end();
});

module.exports = router;
