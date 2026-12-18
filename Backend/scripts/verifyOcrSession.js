const assert = require('node:assert/strict');
const { mock } = require('node:test');
const { createOcrSession, runOcr } = require('../src/services/ocr.service');
let starts = 0;
let stops = 0;
mock.method(require('tesseract.js'), 'createWorker', async () => {
  starts++;
  return {
    async recognize(text) {
      if (!text) throw new Error('fixture');
      return { data: { text, blocks: [] } };
    },
    async terminate() { stops++; },
  };
});

async function main() {
  const session = createOcrSession();
  for (const text of ['front', 'back']) assert.equal((await session.read(text)).rawText, text);
  await session.close();
  await session.close();
  assert.deepEqual([starts, stops], [1, 1]);
  await assert.rejects(runOcr(''), /fixture/);
  assert.deepEqual([starts, stops], [2, 2]);
  const { readPanels } = require('../src/services/panelReader');
  const read = async (file, i, worker) => {
    const result = await worker.read(file);
    if (!i) await new Promise(resolve => setTimeout(resolve, 10));
    return result.rawText;
  };
  const panels = ['front', 'back', 'stamp', 'side'];
  const batches = await Promise.all([readPanels(panels, read, true), readPanels(panels, read, true)]);
  assert.deepEqual(batches, [panels, panels]);
  assert.deepEqual([starts, stops], [5, 5]);
  await assert.rejects(readPanels(['front', ''], read, true), /fixture/);
  assert.deepEqual([starts, stops], [7, 7]);
  console.log('PASS: ordered panels, one extra worker across requests, cleanup on error');
}
main().finally(() => mock.restoreAll());
