import request from 'supertest';
import { app, createUser, registerAndLogin } from './helpers.js';
import jwt from 'jsonwebtoken';

const sampleItem = {
  title: 'Authz Camera',
  description: 'Ownership checks',
  category: 'camera',
  condition: 'good',
};

describe('Object-level authorization', () => {
  it('prevents a stranger from updating, deleting, or unlisting another user item', async () => {
    const ownerToken = await registerAndLogin(request(app), {
      name: 'Owner',
      email: `owner-az-${Date.now()}@test.com`,
      password: 'password123',
    });
    const strangerToken = await registerAndLogin(request(app), {
      name: 'Stranger',
      email: `stranger-az-${Date.now()}@test.com`,
      password: 'password123',
    });
    const created = await request(app)
      .post('/api/items')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send(sampleItem);
    const id = created.body.data._id;

    expect(
      (
        await request(app)
          .patch(`/api/items/${id}`)
          .set('Authorization', `Bearer ${strangerToken}`)
          .send({ title: 'Hijacked' })
      ).status,
    ).toBe(403);
    expect(
      (await request(app).delete(`/api/items/${id}`).set('Authorization', `Bearer ${strangerToken}`))
        .status,
    ).toBe(403);
    expect(
      (
        await request(app)
          .patch(`/api/items/${id}/listed`)
          .set('Authorization', `Bearer ${strangerToken}`)
          .send({ isListed: false })
      ).status,
    ).toBe(403);
  });

  it('prevents a third party from reading or acting on someone else loan', async () => {
    const ownerToken = await registerAndLogin(request(app), {
      name: 'Owner',
      email: `loan-owner-${Date.now()}@test.com`,
      password: 'password123',
    });
    const borrowerToken = await registerAndLogin(request(app), {
      name: 'Borrower',
      email: `loan-bor-${Date.now()}@test.com`,
      password: 'password123',
    });
    const strangerToken = await registerAndLogin(request(app), {
      name: 'Stranger',
      email: `loan-str-${Date.now()}@test.com`,
      password: 'password123',
    });
    const item = await request(app)
      .post('/api/items')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send(sampleItem);
    const loan = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${borrowerToken}`)
      .send({ itemId: item.body.data._id });
    const loanId = loan.body.data._id;

    expect(
      (await request(app).get(`/api/loans/${loanId}`).set('Authorization', `Bearer ${strangerToken}`))
        .status,
    ).toBe(403);
    expect(
      (
        await request(app)
          .post(`/api/loans/${loanId}/approve`)
          .set('Authorization', `Bearer ${strangerToken}`)
      ).status,
    ).toBe(403);
  });

  it('rejects students from administrative routes', async () => {
    const token = await registerAndLogin(request(app), {
      name: 'Student',
      email: `student-az-${Date.now()}@test.com`,
      password: 'password123',
    });
    const res = await request(app).get('/api/admin/ping').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(403);
  });

  it('allows an institution admin to reach the admin ping route', async () => {
    const admin = await createUser({
      name: 'Admin',
      email: `admin-az-${Date.now()}@test.com`,
      role: 'institution_admin',
    });
    const token = jwt.sign({ sub: admin._id }, process.env.JWT_SECRET, { expiresIn: '1h' });
    const res = await request(app).get('/api/admin/ping').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('ok');
  });
});
