import test from 'node:test';
import assert from 'node:assert/strict';
import type { MindDocument, MindNode } from '../src/types/mindmap.ts';
import './helpers/load.ts';
const { exportSvgToPng } = await import('../src/utils/exportImport.ts');

test('PNG export rejects invalid scales before creating an object URL', async (t) => {
  const create = t.mock.method(URL, 'createObjectURL', () => {
    throw new Error('unexpected resource allocation');
  });
  for (const scale of [0, -1, NaN, Infinity, -Infinity]) {
    await assert.rejects(exportSvgToPng('<svg/>', 'map.png', scale), RangeError);
  }
  assert.equal(create.mock.callCount(), 0);
  await assert.rejects(exportSvgToPng('<svg/>', 'map.png'), /unexpected resource allocation/);
  await assert.rejects(exportSvgToPng('<svg/>', 'map.png', 1.5), /unexpected resource allocation/);
  assert.equal(create.mock.callCount(), 2);
});
