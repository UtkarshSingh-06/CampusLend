import { createApp } from '../src/app.js';
import { User } from '../src/models/User.js';

export const app = createApp();

export async function createUser(overrides = {}) {
  const defaults = {
    name: 'Test User',
    email: `user-${Math.random().toString(36).slice(2)}@test.com`,
    password: 'password123',
  };
  const doc = await User.create({ ...defaults, ...overrides });
  return doc;
}

export async function registerAndLogin(agent, { name, email, password }) {
  const reg = await agent.post('/api/auth/register').send({ name, email, password });
  expect(reg.status).toBe(201);
  return reg.body.data.token;
}