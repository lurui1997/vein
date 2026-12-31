import './helpers/load.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import { isImportableDocument } from '../src/utils/importValidation.ts';

test('stored document validation rejects entries without a usable tree', () => {
  const good = { id: 'd', title: 'Ok', root: { id: 'r', text: 'Root', children: [] } };
  const stored = [good, { id: 'bad', title: 'Broken' }, null, { root: { text: 'No children' } }];
  const valid = stored.filter((doc) => isImportableDocument(doc));
  assert.deepEqual(valid, [good]);
});
