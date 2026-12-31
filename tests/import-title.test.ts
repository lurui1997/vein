import test from 'node:test';
import assert from 'node:assert/strict';
import { isImportableDocument } from '../src/utils/importValidation.ts';

test('validates imported document titles before rendering or exporting', () => {
  const root = { id: 'r', text: 'Root', children: [] };
  for (const title of ['Backup', '', '思维导图', undefined, null]) {
    assert.equal(isImportableDocument({ title, root }), true);
  }
  assert.equal(isImportableDocument({ root }), true);
  for (const title of [{ text: 'Backup' }, ['Backup'], 42, false]) {
    assert.equal(isImportableDocument({ title, root }), false);
  }
});
