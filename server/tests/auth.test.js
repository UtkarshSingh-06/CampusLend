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
});