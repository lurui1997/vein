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
