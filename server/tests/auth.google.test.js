import request from 'supertest';
import { app, createUser } from './helpers.js';
import { User } from '../src/models/User.js';
import { googleAuthDeps } from '../src/services/googleAuth.js';

const originalVerify = googleAuthDeps.verify;

function mockGoogleProfile(overrides = {}) {
  googleAuthDeps.verify = async () => ({
    sub: 'google-sub-1',
    email: 'gmail.user@gmail.com',
    email_verified: true,
    name: 'Gmail User',
    ...overrides,
  });
}

describe('Google auth', () => {
  afterEach(() => {
    googleAuthDeps.verify = originalVerify;
    delete process.env.GOOGLE_CLIENT_ID;
  });

  it('reports Google sign-in as disabled without a client ID', async () => {
    const res = await request(app).get('/api/auth/providers');
    expect(res.status).toBe(200);
    expect(res.body.data.google.enabled).toBe(false);
    expect(res.body.data.google.clientId).toBeNull();
  });

  it('reports the public Google client ID when configured', async () => {
    process.env.GOOGLE_CLIENT_ID = 'test-google-client-id.apps.googleusercontent.com';
    const res = await request(app).get('/api/auth/providers');
    expect(res.status).toBe(200);
    expect(res.body.data.google.enabled).toBe(true);
    expect(res.body.data.google.clientId).toBe(
      'test-google-client-id.apps.googleusercontent.com',
    );
  });

  it('rejects Google login when the server is not configured', async () => {
    const res = await request(app).post('/api/auth/google').send({ credential: 'token' });
    expect(res.status).toBe(422);
    expect(res.body.message).toMatch(/not configured/i);
  });

  it('rejects a missing Google credential', async () => {
    const res = await request(app).post('/api/auth/google').send({});
    expect(res.status).toBe(422);
  });

  it('creates a verified student from a Google credential', async () => {
    mockGoogleProfile();
    const res = await request(app).post('/api/auth/google').send({ credential: 'google-id-token' });
    expect(res.status).toBe(200);
    expect(res.body.data.token).toBeDefined();
    expect(res.body.data.user.email).toBe('gmailuser@gmail.com');
    expect(res.body.data.user.emailVerified).toBe(true);
    expect(res.body.data.user.googleId).toBeUndefined();

    const stored = await User.findOne({ email: 'gmailuser@gmail.com' }).select('+password');
    expect(stored.googleId).toBe('google-sub-1');
    expect(stored.password).toBeUndefined();
  });

  it('links Google to an existing email account', async () => {
    await createUser({
      name: 'Existing',
      email: 'gmailuser@gmail.com',
      password: 'password123',
      emailVerified: false,
    });
    mockGoogleProfile();

    const res = await request(app).post('/api/auth/google').send({ credential: 'google-id-token' });
    expect(res.status).toBe(200);
    expect(res.body.data.user.emailVerified).toBe(true);

    const stored = await User.findOne({ email: 'gmailuser@gmail.com' });
    expect(stored.googleId).toBe('google-sub-1');

    const passwordLogin = await request(app).post('/api/auth/login').send({
      email: 'gmail.user@gmail.com',
      password: 'password123',
    });
    expect(passwordLogin.status).toBe(200);
  });

  it('rejects password login for a Google-only account', async () => {
    mockGoogleProfile();
    await request(app).post('/api/auth/google').send({ credential: 'google-id-token' });

    const res = await request(app).post('/api/auth/login').send({
      email: 'gmailuser@gmail.com',
      password: 'password123',
    });
    expect(res.status).toBe(401);
    expect(res.body.message).toBe('Invalid email or password');
  });

  it('rejects an unverified Google email', async () => {
    mockGoogleProfile({ email_verified: false });
    const res = await request(app).post('/api/auth/google').send({ credential: 'google-id-token' });
    expect(res.status).toBe(401);
  });

  it('rejects a suspended Google account', async () => {
    await createUser({
      email: 'gmailuser@gmail.com',
      googleId: 'google-sub-1',
      accountStatus: 'suspended',
    });
    mockGoogleProfile();
    const res = await request(app).post('/api/auth/google').send({ credential: 'google-id-token' });
    expect(res.status).toBe(403);
  });
});
