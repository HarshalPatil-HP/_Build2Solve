const { randomBytes, createHash } = require('node:crypto');
const { Scan } = require('../models');
const { ApiError } = require('../utils');

const digest = value => createHash('sha256').update(value).digest('hex');
const cookie = id => 'guest_' + id;
const options = { httpOnly: true, sameSite: 'strict', secure: process.env.NODE_ENV === 'production', path: '/api/scans' };
const lifetime = 60 * 60 * 1000;

// Guest reads cost OCR and provider quota. Limit before accepting multipart bytes.
const attempts = new Map();
function guestAccess(req, res, next) {
  const now = Date.now();
  for (const [ip, entry] of attempts) if (entry.until <= now) attempts.delete(ip);
  const entry = attempts.get(req.ip) || { count: 0, until: now + 600000 };
  attempts.set(req.ip, entry);
  if (++entry.count > 6) return next(new ApiError(429, 'Try again in ten minutes.', 'GUEST_LIMIT'));
  const proof = randomBytes(32).toString('hex');
  req.user = { role: 'guest', userId: null, guestDigest: digest(proof) };
  req.saveGuestCookie = id => res.cookie(cookie(id), proof, { ...options, maxAge: lifetime });
  next();
}

// A scan ID alone cannot authorize viewing or claiming a guest's photo.
function guestFilter(req) {
  const id = req.params.id;
  const prefix = cookie(id) + '=';
  const proof = req.headers.cookie?.split(/;\s*/).find(part => part.startsWith(prefix))?.slice(prefix.length);
  if (!/^[a-f0-9]{24}$/.test(id) || !/^[a-f0-9]{64}$/.test(proof || '')) return null;
  return { _id: id, scannerRole: 'guest', scannedBy: null, guestDigest: digest(proof),
    createdAt: { $gt: new Date(Date.now() - lifetime) } };
}

async function claimGuest(req, res) {
  if (!/^[a-f0-9]{24}$/.test(req.params.id)) throw new ApiError(400, 'Invalid scan ID', 'INVALID_ID');
  const filter = guestFilter(req);
  const owner = { scannedBy: req.user.userId, scannerRole: req.user.role };
  const claimed = filter && await Scan.findOneAndUpdate(filter, { $set: owner, $unset: { guestDigest: 1 } });
  if (!claimed && !await Scan.exists({ _id: req.params.id, scannedBy: owner.scannedBy })) {
    throw new ApiError(403, 'Guest scan expired or belongs to another browser. Scan again.', 'GUEST_EXPIRED');
  }
  res.clearCookie(cookie(req.params.id), options);
  res.json({ success: true });
}
module.exports = { guestAccess, guestFilter, claimGuest };
