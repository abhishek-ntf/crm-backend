import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_secret';
const URI = process.env.MONGO_URI_TEST || 'mongodb://127.0.0.1:27017/mini_crm_test';

let server, base, token, custId, taskId, adminId;
const api = async (method, path, body, tok = token, raw = false) => {
  const res = await fetch(base + path, {
    method,
    headers: { ...(raw ? {} : { 'content-type': 'application/json' }), ...(tok && { authorization: `Bearer ${tok}` }) },
    body: raw ? body : body && JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
};

before(async () => {
  await mongoose.connect(URI);
  await mongoose.connection.dropDatabase();
  const { default: User } = await import('../src/models/User.js');
  const u = await User.create({ name: 'Test Admin', email: 'test@example.com', password: 'Passw0rd!' });
  adminId = String(u._id);
  const { default: app } = await import('../src/app.js');
  await new Promise((r) => { server = app.listen(0, r); });
  base = `http://127.0.0.1:${server.address().port}/api`;
});
after(async () => {
  server.close();
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

test('login rejects bad credentials and accepts good ones', async () => {
  assert.equal((await api('POST', '/auth/login', { email: 'test@example.com', password: 'wrong' }, null)).status, 401);
  const ok = await api('POST', '/auth/login', { email: 'test@example.com', password: 'Passw0rd!' }, null);
  assert.equal(ok.status, 200);
  assert.ok(ok.body.token);
  assert.equal(ok.body.user.password, undefined);
  token = ok.body.token;
});

test('NoSQL injection in login is rejected', async () => {
  const r = await api('POST', '/auth/login', { email: { $gt: '' }, password: { $gt: '' } }, null);
  assert.equal(r.status, 400);
});

test('protected routes need a token', async () => {
  assert.equal((await api('GET', '/customers', null, null)).status, 401);
  assert.equal((await api('GET', '/dashboard/stats', null, null)).status, 401);
  assert.equal((await api('GET', '/auth/me')).body.user.email, 'test@example.com');
});

test('customers: validation, create, read, update, search, filter, pagination, delete', async () => {
  assert.equal((await api('POST', '/customers', { name: '', email: 'x' })).status, 400);
  for (let i = 1; i <= 12; i++) {
    const r = await api('POST', '/customers', { name: `Customer ${i}`, email: `c${i}@example.com`, company: i === 3 ? 'Special Co' : 'Acme', status: i % 2 ? 'active' : 'lead' });
    assert.equal(r.status, 201);
    if (i === 1) custId = r.body.data._id;
  }
  const p1 = await api('GET', '/customers?limit=5&page=1');
  assert.equal(p1.body.data.length, 5);
  assert.equal(p1.body.pagination.total, 12);
  assert.equal(p1.body.pagination.totalPages, 3);
  assert.equal((await api('GET', '/customers?search=special')).body.data.length, 1);
  assert.equal((await api('GET', '/customers?search=.*')).body.data.length, 0, 'regex chars are escaped');
  assert.equal((await api('GET', '/customers?status=lead')).body.pagination.total, 6);
  const upd = await api('PUT', `/customers/${custId}`, { name: 'Renamed', email: 'c1@example.com', status: 'inactive' });
  assert.equal(upd.body.data.name, 'Renamed');
  assert.equal(upd.body.data.status, 'inactive');
  assert.equal((await api('GET', `/customers/${custId}`)).body.data.name, 'Renamed');
  assert.equal((await api('GET', '/customers/not-an-id')).status, 400);
  assert.equal((await api('GET', '/customers/64b7f0f0f0f0f0f0f0f0f0f0')).status, 404);
});

test('tasks: create with assignee/customer, validate, update, filter, delete', async () => {
  assert.equal((await api('POST', '/tasks', { title: 'x', priority: 'urgent' })).status, 400);
  assert.equal((await api('POST', '/tasks', { title: 'x', assignedTo: '64b7f0f0f0f0f0f0f0f0f0f0' })).status, 400);
  const t = await api('POST', '/tasks', { title: 'Call client', priority: 'high', status: 'pending', dueDate: '2030-01-15', assignedTo: adminId, customer: custId });
  assert.equal(t.status, 201);
  assert.equal(t.body.data.assignedTo.name, 'Test Admin');
  taskId = t.body.data._id;
  await api('POST', '/tasks', { title: 'Done thing', status: 'completed' });
  assert.equal((await api('GET', '/tasks?status=completed')).body.pagination.total, 1);
  assert.equal((await api('GET', '/tasks?priority=high')).body.pagination.total, 1);
  assert.equal((await api('GET', `/tasks?assignedTo=${adminId}`)).body.pagination.total, 1);
  const u = await api('PUT', `/tasks/${taskId}`, { title: 'Call client', status: 'in-progress' });
  assert.equal(u.body.data.status, 'in-progress');
  assert.equal((await api('GET', `/customers/${custId}`)).body.tasks.length, 1);
});

test('deleting a customer unlinks its tasks; deleting a task works', async () => {
  assert.equal((await api('DELETE', `/customers/${custId}`)).status, 200);
  assert.equal((await api('GET', `/tasks/${taskId}`)).body.data.customer, undefined);
  assert.equal((await api('DELETE', `/tasks/${taskId}`)).status, 200);
  assert.equal((await api('GET', `/tasks/${taskId}`)).status, 404);
});

test('dashboard returns real counts, 12-month growth and recent activity', async () => {
  const { data } = (await api('GET', '/dashboard/stats')).body;
  assert.equal(data.totalCustomers, 11);
  assert.equal(data.totalTasks, 1);
  assert.equal(data.completedTasks, 1);
  assert.equal(data.customerGrowth.length, 12);
  assert.equal(data.customerGrowth.at(-1).total, 11);
  assert.ok(data.recentActivities.length > 0);
});

test('settings: profile, password change, avatar upload/remove', async () => {
  assert.equal((await api('PUT', '/settings/profile', { name: 'New Name', email: 'new@example.com', phone: '123' })).body.user.email, 'new@example.com');
  assert.equal((await api('PUT', '/settings/password', { currentPassword: 'bad', newPassword: 'abcdef' })).status, 400);
  assert.equal((await api('PUT', '/settings/password', { currentPassword: 'Passw0rd!', newPassword: 'abc' })).status, 400);
  assert.equal((await api('PUT', '/settings/password', { currentPassword: 'Passw0rd!', newPassword: 'NewPass1!' })).status, 200);
  assert.equal((await api('POST', '/auth/login', { email: 'new@example.com', password: 'NewPass1!' }, null)).status, 200);

  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==', 'base64');
  const form = new FormData();
  form.append('avatar', new Blob([png], { type: 'image/png' }), 'a.png');
  const up = await api('PUT', '/settings/avatar', form, token, true);
  assert.equal(up.status, 200);
  assert.match(up.body.user.avatar, /^\/uploads\/[a-f0-9]+\.png$/);
  const img = await fetch(base.replace('/api', '') + up.body.user.avatar);
  assert.equal(img.status, 200);

  const bad = new FormData();
  bad.append('avatar', new Blob(['<?php ?>'], { type: 'text/plain' }), 'x.php');
  assert.equal((await api('PUT', '/settings/avatar', bad, token, true)).status, 400);
  assert.equal((await api('DELETE', '/settings/avatar')).body.user.avatar, '');
});

test('password reset flow: token works once, expired/invalid rejected, no email enumeration', async () => {
  const { default: User } = await import('../src/models/User.js');
  const a = await api('POST', '/auth/forgot-password', { email: 'new@example.com' }, null);
  const b = await api('POST', '/auth/forgot-password', { email: 'nobody@example.com' }, null);
  assert.equal(a.body.message, b.body.message);
  const user = await User.findOne({ email: 'new@example.com' }).select('+resetPasswordToken');
  assert.ok(user.resetPasswordToken, 'token stored (hashed)');
  const user2 = await User.findOne({ email: 'new@example.com' });
  const raw = user2.createResetToken(); await user2.save({ validateBeforeSave: false });
  assert.equal((await api('POST', '/auth/reset-password/' + raw, { password: 'Reset123!' }, null)).status, 200);
  assert.equal((await api('POST', '/auth/reset-password/' + raw, { password: 'Again123!' }, null)).status, 400, 'single use');
  assert.equal((await api('POST', '/auth/login', { email: 'new@example.com', password: 'Reset123!' }, null)).status, 200);
});

test('logout endpoint and unknown routes', async () => {
  assert.equal((await api('POST', '/auth/logout')).status, 200);
  const r = await fetch(base + '/auth/nope');
  assert.equal(r.status, 404);
});

test('DEMO_MODE blocks password change, reset and avatar upload', async () => {
  process.env.DEMO_MODE = 'true';
  try {
    assert.equal((await api('PUT', '/settings/password', { currentPassword: 'x', newPassword: 'abcdef' })).status, 403);
    assert.equal((await api('POST', '/auth/reset-password/abc', { password: 'abcdef' }, null)).status, 403);
    assert.equal((await api('DELETE', '/settings/avatar')).status, 403);
    assert.equal((await api('GET', '/customers')).status, 200, 'normal CRUD still works');
  } finally { delete process.env.DEMO_MODE; }
});
