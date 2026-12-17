// Offline service checks. No database or external clients.
const assert = require('node:assert/strict');
const { mock } = require('node:test');
const { randomBytes } = require('node:crypto');
const { User, Scan, Complaint } = require('../src/models');
const Inspection = require('../src/models/inspection.model');
const auth = require('../src/services/auth.service');
const visits = require('../src/services/inspection.service');
const cases = require('../src/services/case.service');
const complaints = require('../src/services/complaint.service');
const schema = require('../src/validators/workflow.validator');
const { signupSchema } = require('../src/validators/auth.validator');
const authorize = require('../src/middleware/authorize.middleware');

async function main() {
  const user = { name: 'Test officer', email: 'officer@example.com', role: 'inspector',
    password: randomBytes(16).toString('hex') };
  assert.ifError(signupSchema.validate(user).error);
  assert(signupSchema.validate({ ...user, role: 'admin' }).error);
  let account;
  mock.method(User, 'findOne', async () => account);
  mock.method(User, 'create', async data => (account = new User(data)));
  const application = await auth.signup(user);
  assert.equal(application.token, undefined);
  assert.equal(application.user.status, 'pending');
  await assert.rejects(auth.login(user), { code: 'APPROVAL_PENDING' });
  mock.method(User, 'findOneAndUpdate', async (filter, update, options) => {
    assert.deepEqual(filter, { _id: 'officer', role: 'inspector', status: 'pending' });
    assert.equal(options.projection, 'name email status createdAt');
    Object.assign(account, update.$set);
    return { status: account.status };
  });
  assert.equal((await auth.approveInspector('officer')).status, 'active');
  mock.method(require('jsonwebtoken'), 'sign', () => true);
  assert.equal((await auth.login(user)).user.status, 'active');
  const denied = { status(code) { assert.equal(code, 403); return this; }, json() {} };
  authorize(['admin'])({ user }, denied, assert.fail);
  console.log('PASS: inspector pending, no token, admin guard, approval and login');

  const visit = { companyName: 'Store', address: 'Road 1' };
  assert(schema.createInspection.validate({ ...visit, latitude: 95, longitude: 0 }).error);
  assert(schema.createInspection.validate({ ...visit, latitude: 1 }).error);
  assert.ifError(schema.createInspection.validate(visit).error);
  mock.method(Inspection, 'create', async data => ({ ...data, status: 'open', scans: [] }));
  const saved = await visits.create('owner', visit);
  mock.method(Scan, 'exists', async filter => filter.scannedBy === 'owner');
  mock.method(Inspection, 'updateOne', async (filter, update) => {
    assert.deepEqual(filter, { _id: 'visit', inspectorId: 'owner', status: 'open' });
    if (saved.status !== 'open') return { matchedCount: 0 };
    if (update.$addToSet) saved.scans = [...new Set([...saved.scans, update.$addToSet.scans])];
    else Object.assign(saved, update.$set);
    return { matchedCount: 1 };
  });
  mock.method(Inspection, 'findOne', filter => ({
    populate: async () => filter.inspectorId === saved.inspectorId ? saved : null,
  }));
  await assert.rejects(visits.detail('other', 'visit'), { statusCode: 404 });
  await assert.rejects(visits.link('other', 'visit', 'first'), { statusCode: 403 });
  for (const id of ['first', 'first', 'second']) await visits.link('owner', 'visit', id);
  assert.deepEqual(saved.scans, ['first', 'second']);
  await visits.close('owner', 'visit');
  await assert.rejects(visits.link('owner', 'visit', 'third'), { statusCode: 404 });
  console.log('PASS: optional GPS, visit ownership, two products, repeat link, closed visit');

  const data = { scanId: 'a'.repeat(24), productName: 'Tea', shopName: 'Local shop',
    issue: 'Price', description: 'Price looks wrong', address: 'Main road' };
  assert.ifError(schema.fileComplaint.validate(data).error);
  assert(schema.changeStatus.validate({ status: 'invalid' }).error);
  mock.method(Scan, 'findById', async () => ({ scannedBy: 'owner', overallStatus: 'compliant' }));
  mock.method(Complaint, 'create', async fields => new Complaint({ ...fields, raisedBy: account._id }));
  await assert.rejects(complaints.createComplaint('other', data), { statusCode: 403 });
  const report = await complaints.createComplaint('owner', data);
  assert.equal(report.status, 'submitted');
  mock.method(Complaint, 'findById', async () => report);
  mock.method(report, 'save', async () => {});
  await assert.rejects(complaints.updateComplaint('id', { status: 'resolved' }), { statusCode: 409 });
  for (const status of ['under-review', 'resolved']) {
    assert.equal((await complaints.updateComplaint('id', { status })).status, status);
  }
  let expected;
  mock.method(Complaint, 'countDocuments', async () => 0);
  mock.method(Complaint, 'find', filter => {
    assert.deepEqual(filter, expected);
    return { populate() { return this; }, sort() { return this; }, skip() { return this; }, limit() { return []; } };
  });
  for (const role of ['inspector', 'user', 'company', 'admin']) {
    expected = role === 'admin' ? {} : { raisedBy: 'owner' };
    await complaints.listComplaints({ role, userId: 'owner' }, {});
  }
  mock.method(Complaint, 'findOne', async filter => {
    assert.deepEqual(filter.$or, [{ raisedBy: 'other' }, { assignedInspectorId: 'other' }]);
    return null;
  });
  await assert.rejects(cases.createCase({ inspectorId: 'other', complaintId: 'id' }), { statusCode: 404 });
  console.log('PASS: complaint ownership, status stages, scoped lists, unrelated case refused');
}

main().catch(error => { console.error('Workflow check failed', error.name, error.stack.split('\n').find(line => line.includes('at ') && line.includes('verifyWorkflow'))); process.exitCode = 1; })
  .finally(() => mock.restoreAll());
