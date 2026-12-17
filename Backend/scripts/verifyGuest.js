const assert = require('node:assert/strict');
const { guestAccess, guestFilter, claimGuest } = require('../src/services/guestScan');
const { Scan } = require('../src/models');

async function main() {
  const id = 'a'.repeat(24);
  const req = { ip: 'local', params: { id }, headers: {} };
  const res = {
    cookie(name, value, options) {
      assert(options.httpOnly && options.sameSite === 'strict');
      req.headers.cookie = name + '=' + value;
    },
    clearCookie() {}, json() {},
  };
  guestAccess(req, res, assert.ifError);
  assert.equal(guestFilter(req), null);
  req.saveGuestCookie(id);
  const filter = guestFilter(req);
  assert(filter.guestDigest === req.user.guestDigest);
  assert(filter.createdAt.$gt > new Date(Date.now() - 3601000));
  assert.equal(guestFilter({ ...req, params: { id: 'b'.repeat(24) } }), null);
  let owner = null;
  Scan.findOneAndUpdate = async (where, update) => {
    if (owner || where.guestDigest !== filter.guestDigest) return null;
    assert.equal(where.scannedBy, null);
    assert.equal(where.scannerRole, 'guest');
    assert.equal(update.$unset.guestDigest, 1);
    owner = update.$set.scannedBy;
    return {};
  };
  Scan.exists = async where => owner === where.scannedBy;
  req.user = { userId: 'first', role: 'user' };
  await assert.rejects(claimGuest({ ...req, headers: {} }, res), { statusCode: 403 });
  await claimGuest(req, res);
  await claimGuest(req, res);
  assert.equal(owner, 'first');
  req.user.userId = 'other';
  await assert.rejects(claimGuest(req, res), { statusCode: 403 });
  console.log('PASS: guest cookie scope, expiry filter, claim, retry and second-account rejection');
}
main().catch(() => { console.error('Guest verification failed'); process.exitCode = 1; });
