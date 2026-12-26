import request from 'supertest';
import { errorHandler } from '../src/middleware/errorHandler.js';
import { app } from './helpers.js';

function mockRes() {
  return {
    statusCode: 0,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

describe('errorHandler', () => {
  const originalEnv = process.env.NODE_ENV;

  afterEach(() => {
    process.env.NODE_ENV = originalEnv;
  });

  it('hides internal 500 messages in production', () => {
    process.env.NODE_ENV = 'production';
    const res = mockRes();
    errorHandler(new Error('secret database host'), {}, res, () => {});
    expect(res.statusCode).toBe(500);
    expect(res.body.message).toBe('Internal server error');
    expect(res.body.stack).toBeUndefined();
  });
});

describe('security headers', () => {
  it('allows Google Identity Services and popup sign-in', async () => {
    const res = await request(app).get('/api/health');
    expect(res.headers['cross-origin-opener-policy']).toBe('same-origin-allow-popups');
    expect(res.headers['content-security-policy']).toContain('https://accounts.google.com');
  });
});
