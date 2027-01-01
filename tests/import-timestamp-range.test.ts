import test from 'node:test';
import assert from 'node:assert/strict';
import { isImportableDocument } from '../src/utils/importValidation.ts';

test('imported timestamps must be representable JavaScript dates', () => {
  for (const field of ['createdAt', 'updatedAt']) {
    const doc = (value: unknown) => ({
      title: 'Backup',
      root: { id: 'r', text: 'Root', children: [] },
      [field]: value,
    });
    for (const value of [undefined, null, 0, -1, Date.now(), -8.64e15, 8.64e15]) {
      assert.equal(isImportableDocument(doc(value)), true, String(value));
    }
    for (const value of [-8.64e15 - 2, 8.64e15 + 2, 1e20, Infinity, -Infinity, NaN]) {
      assert.equal(isImportableDocument(doc(value)), false, String(value));
    }
  }
});
