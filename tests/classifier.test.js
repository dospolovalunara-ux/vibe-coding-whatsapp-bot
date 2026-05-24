const test = require('node:test');
const assert = require('node:assert');
const { classify } = require('../src/classifier');
const { parseFullName, parsePhone, parseCity } = require('../src/validator');

test('classify KT', () => {
  assert.strictEqual(classify('Я сотрудник Казахтелеком'), 'kt_employee');
  assert.strictEqual(classify('работаю в КТ'),             'kt_employee');
  assert.strictEqual(classify('да, сотрудник'),            'kt_employee');
});

test('classify external', () => {
  assert.strictEqual(classify('нет'), 'external');
  assert.strictEqual(classify('не сотрудник'), 'external');
});

test('classify unknown', () => {
  assert.strictEqual(classify('привет'), 'unknown');
});

test('parsePhone variants', () => {
  assert.strictEqual(parsePhone('+7 701 123 45 67'), '+77011234567');
  assert.strictEqual(parsePhone('87011234567'),      '+77011234567');
  assert.strictEqual(parsePhone('77011234567'),      '+77011234567');
  assert.strictEqual(parsePhone('7011234567'),       '+77011234567');
});

test('parseFullName', () => {
  assert.strictEqual(parseFullName('Иванов Иван Иванович'), 'Иванов Иван Иванович');
  assert.strictEqual(parseFullName('Ivanov Ivan'),          'Ivanov Ivan');
  assert.strictEqual(parseFullName('+77011234567'),         null);
});

test('parseCity', () => {
  assert.strictEqual(parseCity('живу в алматы'),  'Алматы');
  assert.strictEqual(parseCity('город Астана'),   'Астана');
  assert.strictEqual(parseCity('нью-йорк'),       null);
});
