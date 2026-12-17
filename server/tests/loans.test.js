import request from 'supertest';
import { app, registerAndLogin } from './helpers.js';
import { Item } from '../src/models/Item.js';

const sampleItem = {
  title: 'Shared Camera',
  description: 'For projects',
  category: 'camera',
  condition: 'good',
  imageUrl: 'https://example.com/cam.jpg',
};

async function setupOwnerBorrowerTwoRequesters() {
  const ownerToken = await registerAndLogin(request(app), {
    name: 'Owner',
    email: `owner-${Math.random()}@test.com`,
    password: 'password123',
  });
  const b1Token = await registerAndLogin(request(app), {
    name: 'B1',
    email: `b1-${Math.random()}@test.com`,
    password: 'password123',
  });
  const b2Token = await registerAndLogin(request(app), {
    name: 'B2',
    email: `b2-${Math.random()}@test.com`,
    password: 'password123',
  });

  const itemRes = await request(app)
    .post('/api/items')
    .set('Authorization', `Bearer ${ownerToken}`)
    .send(sampleItem);
  const itemId = itemRes.body.data._id;

  return { ownerToken, b1Token, b2Token, itemId };
}

describe('Loan lifecycle and authorization', () => {
  it('blocks owner from requesting own item', async () => {
    const { ownerToken, itemId } = await setupOwnerBorrowerTwoRequesters();
    const res = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ itemId });
    expect(res.status).toBe(403);
  });

  it('runs full happy path requested -> returned', async () => {
    const { ownerToken, b1Token, itemId } = await setupOwnerBorrowerTwoRequesters();

    const req = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${b1Token}`)
      .send({ itemId });
    expect(req.status).toBe(201);
    const loanId = req.body.data._id;

    expect((await request(app).post(`/api/loans/${loanId}/approve`).set('Authorization', `Bearer ${ownerToken}`)).status).toBe(200);
    const itemMid = await Item.findById(itemId);
    expect(itemMid.isAvailable).toBe(false);

    expect((await request(app).post(`/api/loans/${loanId}/borrowed`).set('Authorization', `Bearer ${ownerToken}`)).status).toBe(200);
    expect((await request(app).post(`/api/loans/${loanId}/returned`).set('Authorization', `Bearer ${ownerToken}`)).status).toBe(200);

    const itemEnd = await Item.findById(itemId);
    expect(itemEnd.isAvailable).toBe(true);
  });

  it('rejects invalid transition borrowed -> approved', async () => {
    const { ownerToken, b1Token, itemId } = await setupOwnerBorrowerTwoRequesters();
    const loan = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${b1Token}`)
      .send({ itemId });
    const loanId = loan.body.data._id;
    await request(app).post(`/api/loans/${loanId}/approve`).set('Authorization', `Bearer ${ownerToken}`);
    await request(app).post(`/api/loans/${loanId}/borrowed`).set('Authorization', `Bearer ${ownerToken}`);
    const res = await request(app)
      .post(`/api/loans/${loanId}/approve`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(res.status).toBe(422);
  });

  it('borrower can cancel requested; owner cannot', async () => {
    const { ownerToken, b1Token, itemId } = await setupOwnerBorrowerTwoRequesters();
    const loan = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${b1Token}`)
      .send({ itemId });
    const loanId = loan.body.data._id;
    expect(
      (await request(app).post(`/api/loans/${loanId}/cancel`).set('Authorization', `Bearer ${ownerToken}`))
        .status,
    ).toBe(403);
    expect(
      (await request(app).post(`/api/loans/${loanId}/cancel`).set('Authorization', `Bearer ${b1Token}`)).status,
    ).toBe(200);
  });

  it('blocks request when item unavailable or unlisted', async () => {
    const { b1Token, itemId } = await setupOwnerBorrowerTwoRequesters();
    await Item.findByIdAndUpdate(itemId, { isAvailable: false });
    expect(
      (await request(app)
        .post('/api/loans')
        .set('Authorization', `Bearer ${b1Token}`)
        .send({ itemId })).status,
    ).toBe(409);

    await Item.findByIdAndUpdate(itemId, { isAvailable: true, isListed: false });
    expect(
      (await request(app)
        .post('/api/loans')
        .set('Authorization', `Bearer ${b1Token}`)
        .send({ itemId })).status,
    ).toBe(422);
  });

  it('auto-rejects other pending requests when one is approved', async () => {
    const { ownerToken, b1Token, b2Token, itemId } = await setupOwnerBorrowerTwoRequesters();
    const l1 = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${b1Token}`)
      .send({ itemId });
    const l2 = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${b2Token}`)
      .send({ itemId });

    await request(app)
      .post(`/api/loans/${l1.body.data._id}/approve`)
      .set('Authorization', `Bearer ${ownerToken}`);

    const pending2 = await request(app)
      .get(`/api/loans/${l2.body.data._id}`)
      .set('Authorization', `Bearer ${b2Token}`);
    expect(pending2.body.data.status).toBe('rejected');
  });

  it('borrower cannot confirm handover or return', async () => {
    const { ownerToken, b1Token, itemId } = await setupOwnerBorrowerTwoRequesters();
    const loan = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${b1Token}`)
      .send({ itemId });
    const loanId = loan.body.data._id;
    await request(app).post(`/api/loans/${loanId}/approve`).set('Authorization', `Bearer ${ownerToken}`);

    expect(
      (await request(app).post(`/api/loans/${loanId}/borrowed`).set('Authorization', `Bearer ${b1Token}`))
        .status,
    ).toBe(403);

    await request(app).post(`/api/loans/${loanId}/borrowed`).set('Authorization', `Bearer ${ownerToken}`);

    expect(
      (await request(app).post(`/api/loans/${loanId}/returned`).set('Authorization', `Bearer ${b1Token}`))
        .status,
    ).toBe(403);
  });

  it('cancelling an approved loan frees availability when still listed', async () => {
    const { ownerToken, b1Token, itemId } = await setupOwnerBorrowerTwoRequesters();
    const loan = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${b1Token}`)
      .send({ itemId });
    const loanId = loan.body.data._id;
    await request(app).post(`/api/loans/${loanId}/approve`).set('Authorization', `Bearer ${ownerToken}`);
    await request(app).post(`/api/loans/${loanId}/cancel`).set('Authorization', `Bearer ${b1Token}`);

    const item = await Item.findById(itemId);
    expect(item.isAvailable).toBe(true);
  });

  it('re-listing after return makes item available when no active loan', async () => {
    const { ownerToken, b1Token, itemId } = await setupOwnerBorrowerTwoRequesters();
    const loan = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${b1Token}`)
      .send({ itemId });
    const loanId = loan.body.data._id;
    await request(app).post(`/api/loans/${loanId}/approve`).set('Authorization', `Bearer ${ownerToken}`);
    await Item.findByIdAndUpdate(itemId, { isListed: false });
    await request(app).post(`/api/loans/${loanId}/borrowed`).set('Authorization', `Bearer ${ownerToken}`);
    await request(app).post(`/api/loans/${loanId}/returned`).set('Authorization', `Bearer ${ownerToken}`);

    let item = await Item.findById(itemId);
    expect(item.isAvailable).toBe(false);

    await request(app)
      .patch(`/api/items/${itemId}/listed`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ isListed: true });

    item = await Item.findById(itemId);
    expect(item.isListed).toBe(true);
    expect(item.isAvailable).toBe(true);
  });

  it('concurrent approvals: exactly one succeeds', async () => {
    const { ownerToken, b1Token, b2Token, itemId } = await setupOwnerBorrowerTwoRequesters();

    const l1 = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${b1Token}`)
      .send({ itemId });
    const l2 = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${b2Token}`)
      .send({ itemId });

    const results = await Promise.all([
      request(app)
        .post(`/api/loans/${l1.body.data._id}/approve`)
        .set('Authorization', `Bearer ${ownerToken}`),
      request(app)
        .post(`/api/loans/${l2.body.data._id}/approve`)
        .set('Authorization', `Bearer ${ownerToken}`),
    ]);

    const ok = results.filter((r) => r.status === 200);
    expect(ok.length).toBe(1);
    const loser = results.find((r) => r.status !== 200);
    expect([409, 422]).toContain(loser.status);
  });
});

describe('Reviews', () => {
  it('allows one review per party after return', async () => {
    const { ownerToken, b1Token, itemId } = await setupOwnerBorrowerTwoRequesters();
    const loanRes = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${b1Token}`)
      .send({ itemId });
    const loanId = loanRes.body.data._id;
    await request(app).post(`/api/loans/${loanId}/approve`).set('Authorization', `Bearer ${ownerToken}`);
    await request(app).post(`/api/loans/${loanId}/borrowed`).set('Authorization', `Bearer ${ownerToken}`);
    await request(app).post(`/api/loans/${loanId}/returned`).set('Authorization', `Bearer ${ownerToken}`);

    const r1 = await request(app)
      .post('/api/reviews')
      .set('Authorization', `Bearer ${b1Token}`)
      .send({ loanId, rating: 5 });
    expect(r1.status).toBe(201);

    const dup = await request(app)
      .post('/api/reviews')
      .set('Authorization', `Bearer ${b1Token}`)
      .send({ loanId, rating: 4 });
    expect(dup.status).toBe(409);
  });
});