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
  console.log('PASS: one worker per panel set, separate sessions, cleanup on error');
}
main().finally(() => mock.restoreAll());
