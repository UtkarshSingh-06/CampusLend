import request from 'supertest';
import { app, registerAndLogin } from './helpers.js';

describe('Validation and error responses', () => {
  it('returns 422 for invalid registration payload', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: '',
      email: 'not-an-email',
      password: 'short',
    });
    expect(res.status).toBe(422);
    expect(res.body.success).toBe(false);
  });

  it('returns 404 for unknown item id', async () => {
    const token = await registerAndLogin(request(app), {
      name: 'V',
      email: `v-${Math.random()}@test.com`,
      password: 'password123',
    });
    const res = await request(app)
      .get('/api/items/507f1f77bcf86cd799439011')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(404);
  });

  it('returns 422 when review submitted before return', async () => {
    const ownerToken = await registerAndLogin(request(app), {
      name: 'RO',
      email: `ro-${Math.random()}@test.com`,
      password: 'password123',
    });
    const borrowerToken = await registerAndLogin(request(app), {
      name: 'RB',
      email: `rb-${Math.random()}@test.com`,
      password: 'password123',
    });
    const item = await request(app)
      .post('/api/items')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        title: 'Review gate',
        description: 'x',
        category: 'other',
        condition: 'good',
      });
    const loan = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${borrowerToken}`)
      .send({ itemId: item.body.data._id });
    const loanId = loan.body.data._id;
    await request(app).post(`/api/loans/${loanId}/approve`).set('Authorization', `Bearer ${ownerToken}`);

    const early = await request(app)
      .post('/api/reviews')
      .set('Authorization', `Bearer ${borrowerToken}`)
      .send({ loanId, rating: 5 });
    expect(early.status).toBe(422);
  });
});