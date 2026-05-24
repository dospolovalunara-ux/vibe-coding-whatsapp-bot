const { classify } = require('./classifier');
const { parseFullName, parsePhone, parseCity } = require('./validator');
const S = require('./scripts');
const repo = require('./repo');

function parseState(p) {
  try { return JSON.parse(p.state || '{}'); }
  catch { return { step: 'START' }; }
}

/**
 * Process incoming text from user.
 * Returns array of outgoing message strings (in order).
 */
function handleMessage(waNumber, text, fallbackPhone) {
  const replies = [];
  let p = repo.upsertParticipant(waNumber);
  const state = parseState(p);

  const step = state.step || 'START';

  if (step === 'DONE') {
    if (/изменить|edit|update/i.test(text)) {
      state.step = 'COLLECTING';
      p.status = 'collecting';
      p.state = state;
      repo.save(p);
      replies.push(S.askMissing(['ФИО', 'Город', 'Телефон']));
      return replies;
    }
    replies.push(S.alreadyRegistered);
    return replies;
  }

  if (step === 'START') {
    const cat = classify(text);
    if (cat === 'unknown') {
      state.step = 'ASK_CATEGORY';
      p.state = state;
      repo.save(p);
      replies.push(S.greetUnknown);
      return replies;
    }
    p.category = cat;
    state.step = 'COLLECTING';
    p.status = 'collecting';
    p.state = state;
    repo.save(p);
    replies.push(cat === 'kt_employee' ? S.ktIntro : S.externalIntro);
    // continue: maybe the same message already contains name/city/phone
    return [...replies, ...collect(p, text, fallbackPhone)];
  }

  if (step === 'ASK_CATEGORY') {
    const cat = classify(text);
    if (cat === 'unknown') {
      replies.push(S.askYesNo);
      return replies;
    }
    p.category = cat;
    state.step = 'COLLECTING';
    p.status = 'collecting';
    p.state = state;
    repo.save(p);
    replies.push(cat === 'kt_employee' ? S.ktIntro : S.externalIntro);
    return replies;
  }

  if (step === 'COLLECTING') {
    return collect(p, text, fallbackPhone);
  }

  return replies;
}

function collect(p, text, fallbackPhone) {
  const replies = [];
  const state = parseState(p);

  const name  = parseFullName(text) || p.full_name;
  const phone = parsePhone(text)    || p.phone || fallbackPhone || null;
  const city  = parseCity(text)     || p.city;

  p.full_name = name || null;
  p.phone     = phone || null;
  p.city      = city || null;

  const missing = [];
  if (!p.full_name) missing.push('ФИО');
  if (!p.city)      missing.push('Город');
  if (!p.phone)     missing.push('Телефон');

  if (missing.length > 0) {
    state.step = 'COLLECTING';
    p.state = state;
    repo.save(p);
    replies.push(S.askMissing(missing));
    return replies;
  }

  state.step = 'DONE';
  p.status = 'registered';
  p.state = state;
  repo.save(p);

  if (p.category === 'external') {
    replies.push(S.externalConfirm);
    replies.push(S.instruction);
  } else {
    replies.push(S.ktConfirm(p));
  }
  return replies;
}

module.exports = { handleMessage };
