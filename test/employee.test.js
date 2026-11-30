// Model validation rules from spec.txt sections 2 and 4. No database needed:
// validate() runs the same checks save() does.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Types } = require('mongoose');
const Employee = require('../src/models/employee');

const valid = {
  name: 'Ana Souza',
  admissionDate: '2024-01-10',
  dismissalDate: '2024-06-30',
  workStart: '08:00',
  workEnd: '17:00',
  closingPeriodicity: 'Mensal',
};

// Resolves to the sorted list of fields that failed ([] when valid)
const invalidFields = (doc) =>
  doc.validate().then(() => [], (err) => Object.keys(err.errors).sort());

const create = (overrides) => invalidFields(new Employee({ ...valid, ...overrides }));

// Edit: a document loaded from the DB (as findById returns it), then only `changes` applied
const edit = (changes) => {
  const doc = Employee.hydrate({ _id: new Types.ObjectId(), ...valid });
  doc.set(changes);
  return invalidFields(doc);
};

test('valid employee, with and without dismissal date (2.3)', async () => {
  assert.deepEqual(await create({}), []);
  assert.deepEqual(await create({ dismissalDate: null }), []);
});

test('all required fields must be filled (4.2)', async () => {
  const errors = await invalidFields(new Employee({}));
  assert.deepEqual(errors, ['admissionDate', 'closingPeriodicity', 'name', 'workEnd', 'workStart']);
});

test('name is required and cannot contain numbers (2.1, 4.1)', async () => {
  assert.deepEqual(await create({ name: 'Ana 2' }), ['name']);
  assert.deepEqual(await create({ name: '   ' }), ['name']);
});

test('dismissal cannot be before admission; same day is allowed (2.3, 4.3)', async () => {
  assert.deepEqual(await create({ dismissalDate: '2024-01-09' }), ['dismissalDate']);
  assert.deepEqual(await create({ dismissalDate: '2024-01-10' }), []);
});

test('times must be HH:mm (2.4, 2.5)', async () => {
  assert.deepEqual(await create({ workStart: '8:00', workEnd: '24:00' }), ['workEnd', 'workStart']);
});

test('end cannot be before start; equal is allowed (4.4)', async () => {
  assert.deepEqual(await create({ workStart: '18:00' }), ['workEnd']);
  assert.deepEqual(await create({ workEnd: '08:00' }), []);
});

test('periodicity accepts only the five listed values (2.6)', async () => {
  for (const p of ['Mensal', 'Bimestral', 'Trimestral', 'Semestral', 'Anual']) {
    assert.deepEqual(await create({ closingPeriodicity: p }), [], p);
  }
  assert.deepEqual(await create({ closingPeriodicity: 'mensal' }), ['closingPeriodicity']);
  assert.deepEqual(await create({ closingPeriodicity: 'Quinzenal' }), ['closingPeriodicity']);
});

// Edits that change only one field of a pair: the unchanged field's validator must still run (3.3)
test('edit: only admission moved after the existing dismissal is rejected', async () => {
  assert.deepEqual(await edit({ admissionDate: '2024-07-15' }), ['dismissalDate']);
});

test('edit: only start moved after the existing end is rejected', async () => {
  assert.deepEqual(await edit({ workStart: '18:00' }), ['workEnd']);
});
