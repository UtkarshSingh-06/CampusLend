import { createApp } from '../src/app.js';
import { User } from '../src/models/User.js';
import { getTestOutbox } from '../src/services/mailer.js';

export const app = createApp();

export async function createUser(overrides = {}) {
  const defaults = {
    name: 'Test User',
    email: `user-${Math.random().toString(36).slice(2)}@test.com`,
    password: 'password123',
    emailVerified: true,
    role: 'student',
    accountStatus: 'active',
  };
  const doc = await User.create({ ...defaults, ...overrides });
  return doc;
}

function tokenFromOutbox(email) {
  const message = [...getTestOutbox()].reverse().find((entry) => entry.to === email);
  if (!message) {
    throw new Error(`No verification email for ${email}`);
  }
  const match = message.text.match(/token=([a-f0-9]+)/i);
  if (!match) {
    throw new Error('Verification email did not include a token');
  }
  return match[1];
}

export async function registerAndLogin(agent, { name, email, password }) {
  const reg = await agent.post('/api/auth/register').send({ name, email, password });
  expect(reg.status).toBe(201);
  const token = tokenFromOutbox(email);
  const verified = await agent.post('/api/auth/verify-email').send({ token });
  expect(verified.status).toBe(200);
  return reg.body.data.token;
}
