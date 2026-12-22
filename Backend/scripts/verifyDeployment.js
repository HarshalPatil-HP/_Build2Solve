// Only listen on loopback. No database, credentials or remote calls.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { once } = require('node:events');
process.env.NODE_ENV = 'production';
const config = require('../src/config');
if (process.argv[2]) config.frontendDist = path.resolve(process.argv[2]);
const app = require('../src/app');

async function verify() {
  const html = fs.readFileSync(path.join(config.frontendDist, 'index.html'), 'utf8');
  const assets = path.join(config.frontendDist, 'assets');
  const scripts = fs.readdirSync(assets).filter(name => name.endsWith('.js'));
  assert(scripts.length > 0);
  for (const file of scripts) {
    assert(!fs.readFileSync(path.join(assets, file), 'utf8').includes('localhost:5000'), file);
  }
  const server = app.listen(0, '127.0.0.1');
  try {
    await once(server, 'listening');
    const get = route => fetch('http://127.0.0.1:' + server.address().port + route);
    for (const route of ['/', '/auth', '/scan', '/scan/abc/result', '/history', '/admin/dashboard']) {
      const res = await get(route);
      assert.equal(res.status, 200);
      assert((await res.text()) === html, route);
      assert(res.headers.get('content-security-policy').includes('https://res.cloudinary.com'));
    }
    assert.equal((await get('/assets/' + scripts[0])).status, 200);
    assert.equal((await (await get('/api/health')).json()).data.status, 'ok');
    const ready = await get('/api/health/ready');
    assert.equal(ready.status, 503);
    assert.equal(ready.headers.get('cache-control'), 'no-store');
    assert.deepEqual(await ready.json(), { ready: false });
    // Empty bodies fail validation before any database call.
    for (const [path, limit] of [['signup', 10], ['login', 30]]) {
      for (let i = 0; i <= limit; i++) {
        const response = await fetch('http://127.0.0.1:' + server.address().port + '/api/auth/' + path, {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}',
        });
        assert.equal(response.status, i === limit ? 429 : 400);
        if (i === limit) assert.equal((await response.json()).code, 'AUTH_LIMIT');
      }
    }
    console.log('PASS: readiness offline, private API caching, separate auth limits');
    const missing = await get('/api/unknown');
    assert.equal(missing.status, 404);
    assert.equal((await missing.json()).success, false);
    assert.equal((await get('/.env')).status, 404);
    console.log('PASS: production routing, static assets, API health, JSON 404, environment file blocked');
  } finally {
    server.close();
  }
}
verify().catch(error => {
  const line = error.stack?.match(/verifyDeployment\.js:(\d+)/)?.[1];
  console.error('Deployment check failed', error.name, error.code, 'line', line);
  process.exitCode = 1;
});
