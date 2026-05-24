# TRD — WhatsApp-бот Vibe Coding

## 1. Архитектура (MVP)

```
 ┌──────────────┐    QR-auth     ┌────────────────────┐
 │ WhatsApp     │ ◀────────────▶ │  whatsapp-web.js   │
 │ (user phone) │                │   (Node.js)        │
 └──────────────┘                │                    │
                                 │  ┌──────────────┐  │
                                 │  │ Dialog FSM   │  │
                                 │  └──────┬───────┘  │
                                 │         ▼          │
                                 │  ┌──────────────┐  │
                                 │  │ Classifier   │  │
                                 │  └──────┬───────┘  │
                                 │         ▼          │
                                 │  ┌──────────────┐  │
                                 │  │ Validator    │  │
                                 │  └──────┬───────┘  │
                                 │         ▼          │
                                 │  ┌──────────────┐  │
                                 │  │ Repository   │──┼──▶ SQLite (bot.db)
                                 │  └──────────────┘  │
                                 │                    │
                                 │  ┌──────────────┐  │
                                 │  │ Express API  │──┼──▶ Admin UI (/admin)
                                 │  │ + xlsx export│  │       Excel .xlsx
                                 │  └──────────────┘  │
                                 └────────────────────┘
```

## 2. Стек
| Слой | Технология | Причина |
|---|---|---|
| Runtime | Node.js 20 LTS | поддержка whatsapp-web.js |
| WhatsApp | `whatsapp-web.js` (Puppeteer) | без одобрения Meta, бесплатно на MVP |
| БД | SQLite (better-sqlite3) | ноль внешних зависимостей |
| Web | Express 4 | минимум кода |
| Excel | `exceljs` | xlsx + несколько листов |
| Frontend admin | HTML + vanilla JS + fetch | без сборки |
| Auth admin | Basic Auth (env-var) | хватает на MVP |
| Логи | pino | json-логи, ротация позже |

## 3. Структура проекта
```
whatsappbot/
├── package.json
├── .env.example
├── README.md
├── PRD.md
├── TRD.md
├── data/
│   └── bot.db            # SQLite (gitignore)
├── src/
│   ├── index.js          # entrypoint: WA client + Express
│   ├── config.js         # env, константы
│   ├── db.js             # схема + миграция + helpers
│   ├── repo.js           # CRUD участников / сообщений
│   ├── classifier.js     # KT vs external
│   ├── validator.js      # ФИО / город / телефон
│   ├── cities.js         # справочник городов KZ
│   ├── fsm.js            # state-машина диалога
│   ├── scripts.js        # тексты ответов (из PRD §9)
│   ├── waClient.js       # обёртка whatsapp-web.js
│   ├── admin/
│   │   ├── routes.js     # /admin API
│   │   └── ui.html       # таблица + фильтры + кнопки
│   └── export.js         # xlsx-выгрузки
└── tests/
    └── classifier.test.js
```

## 4. Схема БД (SQLite)

```sql
CREATE TABLE IF NOT EXISTS participants (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  wa_number    TEXT NOT NULL UNIQUE,        -- '+77011234567'
  full_name    TEXT,
  city         TEXT,
  phone        TEXT,                        -- нормализованный
  category     TEXT CHECK(category IN ('kt_employee','external','unknown')) DEFAULT 'unknown',
  status       TEXT CHECK(status IN ('new','collecting','registered')) DEFAULT 'new',
  state        TEXT,                        -- FSM-state json
  created_at   DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at   DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_participants_category ON participants(category);
CREATE INDEX idx_participants_city     ON participants(city);

CREATE TABLE IF NOT EXISTS messages (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  wa_number    TEXT NOT NULL,
  direction    TEXT CHECK(direction IN ('in','out')),
  body         TEXT,
  created_at   DATETIME DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_messages_wa ON messages(wa_number);
```

## 5. FSM (state-машина диалога)

States:
```
START         → ASK_CATEGORY
ASK_CATEGORY  → COLLECTING (после ответа да/нет или классификации по ключу)
COLLECTING    → COLLECTING (если не хватает полей)
COLLECTING    → DONE       (все поля валидны)
DONE          → DONE       (повторное сообщение: подтверждение записи)
```

Хранится в `participants.state` (JSON): `{ step, missing: [...], lastPrompt }`.

## 6. Классификатор категории

```js
const KT_KEYWORDS = [
  'казахтелеком','казахтел','казтелеком','katelecom','kazakhtelecom',
  'telecom.kz','@kt.kz','сотрудник кт','работаю в кт','я из кт',
  'kazakh telecom','kt employee'
];
function classify(text) {
  const t = text.toLowerCase();
  if (KT_KEYWORDS.some(k => t.includes(k))) return 'kt_employee';
  if (/\b(нет|not|external|внешний|не сотрудник)\b/.test(t)) return 'external';
  if (/\b(да|yes|сотрудник)\b/.test(t)) return 'kt_employee';
  return 'unknown';
}
```

## 7. Валидатор

```js
function parseFullName(s) {
  const m = s.match(/([А-ЯЁA-Z][а-яёa-z\-]+(?:\s+[А-ЯЁA-Z][а-яёa-z\-]+){1,3})/);
  return m ? m[1] : null;
}
function parsePhone(s) {
  const d = s.replace(/\D/g,'');
  if (d.length === 11 && d.startsWith('8')) return '+7'+d.slice(1);
  if (d.length === 11 && d.startsWith('7')) return '+'+d;
  if (d.length === 10) return '+7'+d;
  return null;
}
function parseCity(s, cities) {
  const t = s.toLowerCase();
  return cities.find(c => t.includes(c.toLowerCase())) || null;
}
```

## 8. Обработка входящего сообщения (псевдокод)

```
on message(from, body):
  msgRepo.log(from,'in',body)
  p = participantRepo.upsert(from)
  switch p.state.step:
    case 'START':
      cat = classify(body)
      if cat == 'unknown':
        reply(SCRIPT.greetUnknown); p.state = ASK_CATEGORY
      else:
        p.category = cat
        reply(cat=='kt_employee' ? SCRIPT.ktIntro : SCRIPT.externalIntro)
        p.state = COLLECTING
    case 'ASK_CATEGORY':
      cat = classify(body)
      if cat=='unknown': reply('Ответьте «да» или «нет»'); return
      p.category = cat
      reply(...intro...)
      p.state = COLLECTING
    case 'COLLECTING':
      fullName = parseFullName(body) || p.full_name
      phone    = parsePhone(body)    || p.phone || from
      city     = parseCity(body,CITIES) || p.city
      save(p)
      missing = []
      if !fullName: missing.push('ФИО')
      if !city:     missing.push('Город')
      if !phone:    missing.push('Телефон')
      if missing.length>0:
        reply(SCRIPT.askMissing(missing)); return
      p.status='registered'; save(p)
      if p.category=='external':
        reply(SCRIPT.externalConfirm)
        reply(SCRIPT.instruction)
      else:
        reply(SCRIPT.ktConfirm(p))
      p.state.step='DONE'
    case 'DONE':
      reply('Вы уже зарегистрированы. Если нужно изменить данные — напишите «изменить».')
```

## 9. Admin API

| Метод | Путь | Описание |
|---|---|---|
| GET | `/admin` | HTML-страница |
| GET | `/admin/api/participants?category=&city=&from=&to=` | JSON list |
| GET | `/admin/api/export.xlsx?category=&city=` | Скачать Excel (flat) |
| GET | `/admin/api/export-by-city.xlsx?category=` | Excel с листом на каждый город |
| POST | `/admin/api/participants/:id` | Правка записи (опционально) |

Auth: Basic (env `ADMIN_USER`, `ADMIN_PASS`).

## 10. Конфиг (.env)
```
ADMIN_USER=admin
ADMIN_PASS=changeme
PORT=3000
DB_PATH=./data/bot.db
WA_SESSION_PATH=./data/wa-session
LOG_LEVEL=info
```

## 11. Запуск
```
npm install
cp .env.example .env
npm start            # QR появится в консоли — отсканировать WhatsApp
# админ: http://localhost:3000/admin (Basic auth)
```

## 12. Деплой (после MVP)
- VPS Ubuntu 22.04, `pm2 start src/index.js --name vibe-bot`.
- Reverse-proxy nginx + TLS (Let's Encrypt) для админки.
- Бэкап `bot.db` cron'ом 1 раз в сутки.

## 13. Тестирование
- unit: classifier, validator, fsm-transitions (jest или node:test).
- ручной e2e: 2 диалога (КТ + внешний), проверить запись в БД и Excel.

## 14. Расширения (после MVP)
- WhatsApp Cloud API (стабильнее, дороже).
- Интеграция с Kaspi-эквайрингом.
- Google Sheets sync (gspread).
- Web-форма самообслуживания (когда WA лимитирует).
- Каз/англ локали.
