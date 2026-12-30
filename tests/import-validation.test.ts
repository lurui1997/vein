import test from 'node:test';
import assert from 'node:assert/strict';
import { isImportableDocument } from '../src/utils/importValidation.ts';

test('accepts valid nested backups, including empty node text', () => {
  assert.equal(isImportableDocument({
    title: 'Backup',
    root: { id: 'r', text: '', children: [
      { id: 'a', text: 'Child', children: [], note: 'Note', tags: ['work'] }
    ] }
  }), true);
});

test('rejects malformed documents and nested nodes', () => {
  for (const value of [
    null, [], {},
    { root: { text: 'Root' } },
    { root: { text: 'Root', children: [null] } },
    { root: { text: 'Root', children: [{ text: 'Child' }] } },
    { root: { text: 3, children: [] } },
    { root: { text: 'Root', children: [], tags: 'work' } },
    { root: { text: 'Root', children: [], note: 4 } }
  ]) {
    assert.equal(isImportableDocument(value), false);
  }
});

test('accepts supported priorities and rejects priorities that break marker rendering', () => {
  const doc = (priority: unknown) => ({
    title: 'Backup',
    root: { id: 'r', text: 'Root', children: [{ id: 'a', text: 'Child', children: [], priority }] }
  });
  for (const priority of [undefined, null, 1, 2, 3, 4, 5]) {
    assert.equal(isImportableDocument(doc(priority)), true);
  }
  for (const priority of [0, 6, -1, 1.5, '1', true, {}, []]) {
    assert.equal(isImportableDocument(doc(priority)), false);
  }
});

test('validates imported node links and visual style overrides', () => {
  const doc = (extra: Record<string, unknown>) => ({
    title: 'Backup',
    root: { id: 'r', text: 'Root', children: [{ id: 'a', text: 'Child', children: [], ...extra }] }
  });
  assert.equal(isImportableDocument(doc({
    link: 'https://example.com',
    style: { fill: '#fff', textColor: '#000', shape: 'rounded', fontWeight: 'bold' }
  })), true);
  assert.equal(isImportableDocument(doc({ style: {} })), true);
  for (const extra of [
    { link: {} },
    { style: 'red' },
    { style: [] },
    { style: { fill: {} } },
    { style: { shape: 'unknown' } },
    { style: { fontWeight: 700 } }
  ]) {
    assert.equal(isImportableDocument(doc(extra)), false);
  }
});
