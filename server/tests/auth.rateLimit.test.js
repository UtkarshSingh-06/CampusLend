import request from 'supertest';

describe('Authentication rate limiting', () => {
  afterEach(() => {
    delete process.env.AUTH_RATE_LIMIT_ENABLED;
    delete process.env.AUTH_RATE_LIMIT_MAX;
    delete process.env.AUTH_RATE_LIMIT_WINDOW_MS;
  });

  it('returns 429 after the auth limit is exceeded', async () => {
    process.env.AUTH_RATE_LIMIT_ENABLED = 'true';
    process.env.AUTH_RATE_LIMIT_MAX = '3';
    process.env.AUTH_RATE_LIMIT_WINDOW_MS = '60000';

    const { createApp } = await import('../src/app.js');
    const limitedApp = createApp();

    const attempt = () =>
      request(limitedApp).post('/api/auth/login').send({
        email: 'nobody@test.com',
        password: 'password123',
      });

    expect((await attempt()).status).toBe(401);
    expect((await attempt()).status).toBe(401);
    expect((await attempt()).status).toBe(401);
    const blocked = await attempt();
    expect(blocked.status).toBe(429);
    expect(blocked.body.success).toBe(false);
  });
});
