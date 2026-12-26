import request from 'supertest';
import { app, registerAndLogin } from './helpers.js';

describe('Auth', () => {
  it('registers and returns token', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Auth User',
      email: 'auth@test.com',
      password: 'password123',
    });
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.token).toBeDefined();
    expect(res.body.data.user.email).toBe('auth@test.com');
    expect(res.body.data.user.emailVerified).toBe(false);
    expect(res.body.data.user.role).toBe('student');
    expect(res.body.data.user.emailVerificationTokenHash).toBeUndefined();
  });

  it('rejects passwords without a letter and number', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Weak',
      email: 'weak-policy@test.com',
      password: 'password',
    });
    expect(res.status).toBe(422);
  });

  it('rejects duplicate email', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'A',
      email: 'dup@test.com',
      password: 'password123',
    });
    const res = await request(app).post('/api/auth/register').send({
      name: 'B',
      email: 'dup@test.com',
      password: 'password123',
    });
    expect(res.status).toBe(409);
  });

  it('logs in with valid credentials', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Login User',
      email: 'login@test.com',
      password: 'password123',
    });
    const res = await request(app).post('/api/auth/login').send({
      email: 'login@test.com',
      password: 'password123',
    });
    expect(res.status).toBe(200);
    expect(res.body.data.token).toBeDefined();
  });

  it('returns 401 for bad password', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Bad',
      email: 'bad@test.com',
      password: 'password123',
    });
    const res = await request(app).post('/api/auth/login').send({
      email: 'bad@test.com',
      password: 'wrongpass',
    });
    expect(res.status).toBe(401);
  });

  it('protects /me without token', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
  });

  it('returns profile with token', async () => {
    const agent = request(app);
    const token = await registerAndLogin(agent, {
      name: 'Me',
      email: 'me@test.com',
      password: 'password123',
    });
    const res = await agent.get('/api/auth/me').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.user.email).toBe('me@test.com');
  });

  it('rejects passwords longer than 72 characters', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Long',
      email: 'long-pw@test.com',
      password: 'a'.repeat(73),
    });
    expect(res.status).toBe(422);
  });

  it('maps concurrent duplicate registration to 409', async () => {
    const payload = {
      name: 'Race',
      email: 'race-auth@test.com',
      password: 'password123',
    };
    const [a, b] = await Promise.all([
      request(app).post('/api/auth/register').send(payload),
      request(app).post('/api/auth/register').send({ ...payload, name: 'Race Two' }),
    ]);
    const statuses = [a.status, b.status].sort();
    expect(statuses).toEqual([201, 409]);
    expect([a.body.message, b.body.message].some((m) => /already registered/i.test(m))).toBe(true);
    expect(JSON.stringify([a.body, b.body])).not.toMatch(/E11000/);
  });
});