import request from 'supertest';
import jwt from 'jsonwebtoken';
import { app, registerAndLogin, createUser } from './helpers.js';
import { getTestOutbox } from '../src/services/mailer.js';
import { Loan } from '../src/models/Loan.js';
import { Item } from '../src/models/Item.js';
import { Organization } from '../src/models/Organization.js';
import { Membership } from '../src/models/Membership.js';
import { expireUnpickedApprovals } from '../src/services/jobService.js';
import { ensureDefaultOrganization } from '../src/services/tenantService.js';

function cookieFrom(res) {
  const raw = res.headers['set-cookie'] || [];
  return raw.map((entry) => entry.split(';')[0]).join('; ');
}

function tokenFromMail(email, subjectPart) {
  const message = [...getTestOutbox()]
    .reverse()
    .find((entry) => entry.to === email && entry.subject.includes(subjectPart));
  const match = message?.text.match(/token=([a-f0-9]+)/i);
  if (!match) throw new Error(`No token mail for ${email}`);
  return match[1];
}

describe('Platform lifecycle', () => {
  it('rotates refresh tokens and detects reuse', async () => {
    const agent = request.agent(app);
    const register = await agent.post('/api/auth/register').send({
      name: 'Refresh User',
      email: 'refresh@test.com',
      password: 'password123',
    });
    expect(register.status).toBe(201);
    const firstCookie = cookieFrom(register);

    const refreshed = await agent.post('/api/auth/refresh').set('Cookie', firstCookie);
    expect(refreshed.status).toBe(200);
    expect(refreshed.body.data.token).toBeDefined();

    const reuse = await request(app).post('/api/auth/refresh').set('Cookie', firstCookie);
    expect(reuse.status).toBe(401);
  });

  it('logs out by revoking the refresh session', async () => {
    const agent = request.agent(app);
    const loginUser = await registerAndLogin(agent, {
      name: 'Logout User',
      email: 'logout@test.com',
      password: 'password123',
    });
    const logout = await agent.post('/api/auth/logout').set('Authorization', `Bearer ${loginUser}`);
    expect(logout.status).toBe(200);
    const refresh = await agent.post('/api/auth/refresh');
    expect(refresh.status).toBe(401);
  });

  it('resets a password with a single-use token', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Reset User',
      email: 'reset@test.com',
      password: 'password123',
    });
    const forgot = await request(app).post('/api/auth/forgot-password').send({
      email: 'reset@test.com',
    });
    expect(forgot.status).toBe(200);
    const token = tokenFromMail('reset@test.com', 'Reset');
    const reset = await request(app).post('/api/auth/reset-password').send({
      token,
      password: 'newpass123',
    });
    expect(reset.status).toBe(200);
    const reuse = await request(app).post('/api/auth/reset-password').send({
      token,
      password: 'newpass123',
    });
    expect(reuse.status).toBe(422);
    const login = await request(app).post('/api/auth/login').send({
      email: 'reset@test.com',
      password: 'newpass123',
    });
    expect(login.status).toBe(200);
  });

  it('hides items from another organization', async () => {
    const ownerToken = await registerAndLogin(request(app), {
      name: 'Org Owner',
      email: 'org-owner@test.com',
      password: 'password123',
    });
    const created = await request(app)
      .post('/api/items')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        title: 'Campus only drill',
        description: 'Tenant scoped',
        category: 'tools',
        condition: 'good',
      });
    expect(created.status).toBe(201);

    const otherOrg = await Organization.create({
      name: 'Other University',
      slug: 'other-university',
      status: 'active',
    });
    const outsider = await createUser({
      name: 'Outsider',
      email: 'outsider@other.test',
    });
    await Membership.create({
      user: outsider._id,
      organization: otherOrg._id,
      role: 'student',
      status: 'active',
      verificationStatus: 'verified',
    });
    const outsiderToken = jwt.sign({ sub: outsider._id }, process.env.JWT_SECRET, {
      expiresIn: '1h',
    });

    const list = await request(app)
      .get('/api/items')
      .set('Authorization', `Bearer ${outsiderToken}`)
      .set('x-organization-id', otherOrg._id.toString());
    expect(list.status).toBe(200);
    expect(list.body.data.find((item) => item._id === created.body.data._id)).toBeUndefined();

    const detail = await request(app)
      .get(`/api/items/${created.body.data._id}`)
      .set('Authorization', `Bearer ${outsiderToken}`)
      .set('x-organization-id', otherOrg._id.toString());
    expect(detail.status).toBe(404);
  });

  it('expires approved loans after the pickup deadline', async () => {
    const ownerToken = await registerAndLogin(request(app), {
      name: 'Pickup Owner',
      email: 'pickup-owner@test.com',
      password: 'password123',
    });
    const borrowerToken = await registerAndLogin(request(app), {
      name: 'Pickup Borrower',
      email: 'pickup-borrower@test.com',
      password: 'password123',
    });
    const item = await request(app)
      .post('/api/items')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        title: 'Pickup item',
        description: 'Needs pickup',
        category: 'other',
        condition: 'good',
      });
    const loan = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${borrowerToken}`)
      .send({ itemId: item.body.data._id });
    await request(app)
      .post(`/api/loans/${loan.body.data._id}/approve`)
      .set('Authorization', `Bearer ${ownerToken}`);

    await Loan.updateOne(
      { _id: loan.body.data._id },
      { $set: { pickupDeadline: new Date(Date.now() - 1000) } },
    );
    const expired = await expireUnpickedApprovals();
    expect(expired).toBe(1);
    const updated = await Loan.findById(loan.body.data._id);
    expect(updated.status).toBe('cancelled');
    const released = await Item.findById(item.body.data._id);
    expect(released.isAvailable).toBe(true);
  });

  it('supports saved items, notifications, messages, and reports', async () => {
    const ownerToken = await registerAndLogin(request(app), {
      name: 'Feature Owner',
      email: 'feature-owner@test.com',
      password: 'password123',
    });
    const borrowerToken = await registerAndLogin(request(app), {
      name: 'Feature Borrower',
      email: 'feature-borrower@test.com',
      password: 'password123',
    });
    const item = await request(app)
      .post('/api/items')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        title: 'Feature item',
        description: 'Social features',
        category: 'textbook',
        condition: 'good',
      });

    const saved = await request(app)
      .post(`/api/saved-items/${item.body.data._id}`)
      .set('Authorization', `Bearer ${borrowerToken}`);
    expect(saved.status).toBe(201);

    const me = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${ownerToken}`);
    const conversation = await request(app)
      .post('/api/conversations')
      .set('Authorization', `Bearer ${borrowerToken}`)
      .send({ participantId: me.body.data.user._id, itemId: item.body.data._id });
    expect(conversation.status).toBe(201);

    const message = await request(app)
      .post(`/api/conversations/${conversation.body.data._id}/messages`)
      .set('Authorization', `Bearer ${borrowerToken}`)
      .send({ body: 'Is this still available?' });
    expect(message.status).toBe(201);
    expect(message.body.data.sender.name).toBeTruthy();

    const ownerReply = await request(app)
      .post(`/api/conversations/${conversation.body.data._id}/messages`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ body: 'Yes, it is available this week.' });
    expect(ownerReply.status).toBe(201);

    const borrowerView = await request(app)
      .get(`/api/conversations/${conversation.body.data._id}/messages`)
      .set('Authorization', `Bearer ${borrowerToken}`);
    expect(borrowerView.status).toBe(200);
    expect(borrowerView.body.data.map((entry) => entry.body)).toEqual([
      'Is this still available?',
      'Yes, it is available this week.',
    ]);
    expect(borrowerView.body.data[0].sender._id).not.toBe(borrowerView.body.data[1].sender._id);

    const ownerView = await request(app)
      .get(`/api/conversations/${conversation.body.data._id}/messages`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(ownerView.body.data.map((entry) => entry.body)).toEqual(
      borrowerView.body.data.map((entry) => entry.body),
    );

    const notes = await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(notes.status).toBe(200);
    expect(notes.body.data.length).toBeGreaterThan(0);

    const report = await request(app)
      .post('/api/reports')
      .set('Authorization', `Bearer ${borrowerToken}`)
      .send({
        targetType: 'item',
        targetId: item.body.data._id,
        reason: 'Listing looks inaccurate',
      });
    expect(report.status).toBe(201);
  });

  it('lets a moderator review reports and blocks students from admin analytics', async () => {
    const studentToken = await registerAndLogin(request(app), {
      name: 'Plain Student',
      email: 'plain-student@test.com',
      password: 'password123',
    });
    const denied = await request(app)
      .get('/api/admin/analytics')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(denied.status).toBe(403);

    const org = await ensureDefaultOrganization();
    const moderator = await createUser({
      name: 'Mod',
      email: 'mod@test.com',
      role: 'moderator',
    });
    await Membership.create({
      user: moderator._id,
      organization: org._id,
      role: 'moderator',
      status: 'active',
    });
    const modToken = jwt.sign({ sub: moderator._id }, process.env.JWT_SECRET, { expiresIn: '1h' });
    const reports = await request(app)
      .get('/api/admin/reports')
      .set('Authorization', `Bearer ${modToken}`);
    expect(reports.status).toBe(200);
  });

  it('returns a database-aware health payload', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.data.db).toBe(true);
    expect(res.headers['x-request-id']).toBeDefined();
  });
});
