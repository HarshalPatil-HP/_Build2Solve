import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom' });
try {
  const { default: client } = await server.ssrLoadModule('/src/services/apiClient.js');
  const { loadHistoryPage } = await server.ssrLoadModule('/src/services/history.js');
  globalThis.localStorage = { getItem: () => null };
  const scan = { _id: 'scan-1', productId: { name: 'Rice', category: 'food' },
    overallStatus: 'needs-review', analysis: { fields: [{ fieldName: 'genericName', value: 'Grain' }] } };
  const requests = [];
  let empty = true;
  client.defaults.adapter = async config => {
    requests.push(config.url);
    const page = Number(new URL(config.url, 'http://localhost').searchParams.get('page'));
    const rows = page === 1 ? Array.from({ length: 10 }, (_, i) => ({
      ...scan, _id: 'scan-' + i,
      ...(i === 1 ? { signoff: { allDeclarationsRead: true } } : {}),
    })) :
      [{ ...scan, _id: undefined, productId: null }, { _id: 'scan-12', productId: null }];
    const data = { data: empty ? [] : rows, page, totalCount: empty ? 0 : 12, totalPages: empty ? 1 : 2 };
    return { status: 200, config, data: { statusCode: 200, success: true, message: 'Success', data } };
  };
  assert.deepEqual(await loadHistoryPage(1), { rows: [], totalCount: 0, totalPages: 1 });
  empty = false;
  const first = await loadHistoryPage(1);
  assert.equal(first.rows.length, 10);
  assert.equal(first.totalPages, 2);
  assert.equal(first.totalCount, 12);
  assert.equal(first.rows[0].name, 'Rice');
  assert.equal(first.rows[0].overallStatus, 'needs-review');
  assert.equal(first.rows[0].declarationsRead, false);
  assert.equal(first.rows[1].declarationsRead, true);
  assert.equal(first.rows[1].overallStatus, 'needs-review');
  const second = await loadHistoryPage(2);
  assert.equal(second.rows.length, 2);
  assert.equal(second.rows[0].scanId, null);
  assert.equal(second.rows[0].name, 'Grain');
  assert.equal(second.rows[1].name, 'Product unavailable');
  assert.deepEqual(requests, ['/scans?page=1&limit=10', '/scans?page=1&limit=10', '/scans?page=2&limit=10']);
  client.defaults.adapter = async () => { throw new Error('History unavailable'); };
  assert.deepEqual(await loadHistoryPage(1), { error: 'History unavailable' });
  console.log('PASS: empty history, two API pages, populated and missing products, missing ID, needs-review and request error');
} finally {
  await server.close();
}
