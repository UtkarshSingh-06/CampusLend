import request from 'supertest';
import { app } from './helpers.js';
import { User } from '../src/models/User.js';
import { getTestOutbox } from '../src/services/mailer.js';
import { hashToken } from '../src/utils/tokens.js';

function latestToken(email) {
  const message = [...getTestOutbox()].reverse().find((entry) => entry.to === email);
  return message.text.match(/token=([a-f0-9]+)/i)[1];
}

describe('Email verification and account lifecycle', () => {
  it('blocks listing until email is verified, then allows it', async () => {
    const email = `verify-${Date.now()}@test.com`;
    const reg = await request(app).post('/api/auth/register').send({
      name: 'Verifier',
      email,
      password: 'password123',
    });
    const token = reg.body.data.token;

    const blocked = await request(app)
      .post('/api/items')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Blocked',
        description: 'Needs verification',
        category: 'other',
        condition: 'good',
      });
    expect(blocked.status).toBe(403);

    const verify = await request(app)
      .post('/api/auth/verify-email')
      .send({ token: latestToken(email) });
    expect(verify.status).toBe(200);
    expect(verify.body.data.user.emailVerified).toBe(true);

    const created = await request(app)
      .post('/api/items')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Allowed',
        description: 'Verified listing',
        category: 'other',
        condition: 'good',
      });
    expect(created.status).toBe(201);
  });

  it('rejects reused or expired verification tokens', async () => {
    const email = `expire-${Date.now()}@test.com`;
    await request(app).post('/api/auth/register').send({
      name: 'Expire',
      email,
      password: 'password123',
    });
    const raw = latestToken(email);
    expect((await request(app).post('/api/auth/verify-email').send({ token: raw })).status).toBe(200);
    expect((await request(app).post('/api/auth/verify-email').send({ token: raw })).status).toBe(422);

    const email2 = `expire2-${Date.now()}@test.com`;
    await request(app).post('/api/auth/register').send({
      name: 'Expire2',
      email: email2,
      password: 'password123',
    });
    const raw2 = latestToken(email2);
    await User.updateOne(
      { email: email2 },
      { emailVerificationExpires: new Date(Date.now() - 1000) },
    );
    expect((await request(app).post('/api/auth/verify-email').send({ token: raw2 })).status).toBe(
      422,
    );
    const stored = await User.findOne({ email: email2 }).select('+emailVerificationTokenHash');
    expect(stored.emailVerificationTokenHash).toBe(hashToken(raw2));
  });

  it('prevents suspended users from logging in or calling protected routes', async () => {
    const email = `suspend-${Date.now()}@test.com`;
    const reg = await request(app).post('/api/auth/register').send({
      name: 'Suspended',
      email,
      password: 'password123',
    });
    const token = reg.body.data.token;
    await User.updateOne({ email }, { accountStatus: 'suspended', emailVerified: true });

    const login = await request(app).post('/api/auth/login').send({
      email,
      password: 'password123',
    });
    expect(login.status).toBe(403);

    const me = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);
    expect(me.status).toBe(403);
  });

  it('lets a verified user resend only while unverified', async () => {
    const email = `resend-${Date.now()}@test.com`;
    const reg = await request(app).post('/api/auth/register').send({
      name: 'Resend',
      email,
      password: 'password123',
    });
    const token = reg.body.data.token;
    const firstCount = getTestOutbox().length;
    const resend = await request(app)
      .post('/api/auth/resend-verification')
      .set('Authorization', `Bearer ${token}`);
    expect(resend.status).toBe(200);
    expect(getTestOutbox().length).toBe(firstCount + 1);

    await request(app).post('/api/auth/verify-email').send({ token: latestToken(email) });
    const again = await request(app)
      .post('/api/auth/resend-verification')
      .set('Authorization', `Bearer ${token}`);
    expect(again.body.data.alreadyVerified).toBe(true);
  });
});
