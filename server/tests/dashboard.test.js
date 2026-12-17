import request from 'supertest';
import { app, registerAndLogin } from './helpers.js';

const sampleItem = {
  title: 'Stats Textbook',
  description: 'For analytics test',
  category: 'textbook',
  condition: 'good',
};

describe('Dashboard analytics', () => {
  it('returns analytics shape for authenticated user', async () => {
    const token = await registerAndLogin(request(app), {
      name: 'Dash',
      email: `dash-${Math.random()}@test.com`,
      password: 'password123',
    });
    const res = await request(app)
      .get('/api/dashboard/analytics')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.lending).toBeDefined();
    expect(res.body.data.reputation).toBeDefined();
    expect(res.body.data.reputation).toHaveProperty('completedLoans');
  });

  it('computes reputation and lending metrics after a completed loan', async () => {
    const ownerToken = await registerAndLogin(request(app), {
      name: 'Owner',
      email: `own-dash-${Math.random()}@test.com`,
      password: 'password123',
    });
    const borrowerToken = await registerAndLogin(request(app), {
      name: 'Borrower',
      email: `bor-dash-${Math.random()}@test.com`,
      password: 'password123',
    });

    const itemRes = await request(app)
      .post('/api/items')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send(sampleItem);
    const itemId = itemRes.body.data._id;

    const req = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${borrowerToken}`)
      .send({ itemId });
    const loanId = req.body.data._id;

    await request(app)
      .post(`/api/loans/${loanId}/approve`)
      .set('Authorization', `Bearer ${ownerToken}`);
    await request(app)
      .post(`/api/loans/${loanId}/borrowed`)
      .set('Authorization', `Bearer ${ownerToken}`);
    await request(app)
      .post(`/api/loans/${loanId}/returned`)
      .set('Authorization', `Bearer ${ownerToken}`);

    await request(app)
      .post('/api/reviews')
      .set('Authorization', `Bearer ${borrowerToken}`)
      .send({ loanId, rating: 5, comment: 'Great lender' });

    const ownerDash = await request(app)
      .get('/api/dashboard/analytics')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(ownerDash.status).toBe(200);
    expect(ownerDash.body.data.reputation.completedLoans).toBeGreaterThanOrEqual(1);
    expect(ownerDash.body.data.reputation.averageRating).toBe(5);
    expect(ownerDash.body.data.lending.mostRequestedItems.length).toBeGreaterThanOrEqual(1);
    expect(ownerDash.body.data.lending.mostRequestedItems[0].title).toBe('Stats Textbook');

    const borrowerDash = await request(app)
      .get('/api/dashboard/analytics')
      .set('Authorization', `Bearer ${borrowerToken}`);
    expect(borrowerDash.body.data.borrowing.some((r) => r.status === 'returned')).toBe(true);
    expect(borrowerDash.body.data.outstanding.asBorrower).toBe(0);
  });
});