import { jest } from '@jest/globals';
import request from 'supertest';
import { app, registerAndLogin } from './helpers.js';
import { Item } from '../src/models/Item.js';
import { Loan } from '../src/models/Loan.js';

const sampleItem = {
  title: 'Integrity Kit',
  description: 'For transaction tests',
  category: 'tools',
  condition: 'good',
};

async function ownerAndBorrower() {
  const ownerToken = await registerAndLogin(request(app), {
    name: 'Owner',
    email: `own-${Math.random()}@test.com`,
    password: 'password123',
  });
  const borrowerToken = await registerAndLogin(request(app), {
    name: 'Borrower',
    email: `bor-${Math.random()}@test.com`,
    password: 'password123',
  });
  const itemRes = await request(app)
    .post('/api/items')
    .set('Authorization', `Bearer ${ownerToken}`)
    .send(sampleItem);
  return { ownerToken, borrowerToken, itemId: itemRes.body.data._id };
}

describe('Item deletion integrity', () => {
  it('returns 409 when pending borrow requests exist', async () => {
    const { ownerToken, borrowerToken, itemId } = await ownerAndBorrower();
    await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${borrowerToken}`)
      .send({ itemId });
    const res = await request(app)
      .delete(`/api/items/${itemId}`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/pending/i);
  });

  it('returns 409 when a loan is in borrowed status', async () => {
    const { ownerToken, borrowerToken, itemId } = await ownerAndBorrower();
    const loan = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${borrowerToken}`)
      .send({ itemId });
    const loanId = loan.body.data._id;
    await request(app)
      .post(`/api/loans/${loanId}/approve`)
      .set('Authorization', `Bearer ${ownerToken}`);
    await request(app)
      .post(`/api/loans/${loanId}/borrowed`)
      .set('Authorization', `Bearer ${ownerToken}`);
    const res = await request(app)
      .delete(`/api/items/${itemId}`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/active/i);
    expect(await Loan.countDocuments({ item: itemId, status: 'borrowed' })).toBe(1);
    expect(await Item.findById(itemId)).not.toBeNull();
  });

  it('returns 409 when an active loan exists', async () => {
    const { ownerToken, borrowerToken, itemId } = await ownerAndBorrower();
    const loan = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${borrowerToken}`)
      .send({ itemId });
    await request(app)
      .post(`/api/loans/${loan.body.data._id}/approve`)
      .set('Authorization', `Bearer ${ownerToken}`);
    const res = await request(app)
      .delete(`/api/items/${itemId}`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/active/i);
    expect(await Loan.countDocuments({ item: itemId, status: 'approved' })).toBe(1);
  });

  it('allows delete when only terminal loan history remains', async () => {
    const { ownerToken, borrowerToken, itemId } = await ownerAndBorrower();
    const loan = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${borrowerToken}`)
      .send({ itemId });
    const loanId = loan.body.data._id;
    await request(app)
      .post(`/api/loans/${loanId}/approve`)
      .set('Authorization', `Bearer ${ownerToken}`);
    await request(app)
      .post(`/api/loans/${loanId}/borrowed`)
      .set('Authorization', `Bearer ${ownerToken}`);
    await request(app)
      .post(`/api/loans/${loanId}/returned`)
      .set('Authorization', `Bearer ${ownerToken}`);
    const res = await request(app)
      .delete(`/api/items/${itemId}`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(res.status).toBe(204);
    expect(await Item.findById(itemId)).toBeNull();
  });
});

describe('Transactional loan transitions', () => {
  it('rolls back item reservation when approval save fails', async () => {
    const { ownerToken, borrowerToken, itemId } = await ownerAndBorrower();
    const loanRes = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${borrowerToken}`)
      .send({ itemId });
    const loanId = loanRes.body.data._id;

    const saveSpy = jest.spyOn(Loan.prototype, 'save').mockImplementationOnce(function failSave() {
      return Promise.reject(Object.assign(new Error('simulated save failure'), { name: 'MongoError' }));
    });

    const approve = await request(app)
      .post(`/api/loans/${loanId}/approve`)
      .set('Authorization', `Bearer ${ownerToken}`);

    saveSpy.mockRestore();
    expect(approve.status).toBeGreaterThanOrEqual(500);
    const item = await Item.findById(itemId);
    expect(item.isAvailable).toBe(true);
    const loan = await Loan.findById(loanId);
    expect(loan.status).toBe('requested');
  });

  it('rolls back availability release when return save fails', async () => {
    const { ownerToken, borrowerToken, itemId } = await ownerAndBorrower();
    const loanRes = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${borrowerToken}`)
      .send({ itemId });
    const loanId = loanRes.body.data._id;
    await request(app)
      .post(`/api/loans/${loanId}/approve`)
      .set('Authorization', `Bearer ${ownerToken}`);
    await request(app)
      .post(`/api/loans/${loanId}/borrowed`)
      .set('Authorization', `Bearer ${ownerToken}`);

    const saveSpy = jest.spyOn(Loan.prototype, 'save').mockImplementationOnce(function failSave() {
      return Promise.reject(new Error('simulated return save failure'));
    });

    const ret = await request(app)
      .post(`/api/loans/${loanId}/returned`)
      .set('Authorization', `Bearer ${ownerToken}`);

    saveSpy.mockRestore();
    expect(ret.status).toBeGreaterThanOrEqual(500);
    const item = await Item.findById(itemId);
    expect(item.isAvailable).toBe(false);
    expect((await Loan.findById(loanId)).status).toBe('borrowed');
  });

  it('concurrent approvals: exactly one succeeds', async () => {
    const ownerToken = await registerAndLogin(request(app), {
      name: 'Owner',
      email: `own2-${Math.random()}@test.com`,
      password: 'password123',
    });
    const b1 = await registerAndLogin(request(app), {
      name: 'B1',
      email: `b1-${Math.random()}@test.com`,
      password: 'password123',
    });
    const b2 = await registerAndLogin(request(app), {
      name: 'B2',
      email: `b2-${Math.random()}@test.com`,
      password: 'password123',
    });
    const itemRes = await request(app)
      .post('/api/items')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send(sampleItem);
    const itemId = itemRes.body.data._id;
    const l1 = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${b1}`)
      .send({ itemId });
    const l2 = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${b2}`)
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
    expect((await Item.findById(itemId)).isAvailable).toBe(false);
  });

  it('cancel vs approve race leaves a single consistent outcome', async () => {
    const { ownerToken, borrowerToken, itemId } = await ownerAndBorrower();
    const b2Token = await registerAndLogin(request(app), {
      name: 'B2',
      email: `b2c-${Math.random()}@test.com`,
      password: 'password123',
    });
    const loan1 = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${borrowerToken}`)
      .send({ itemId });
    const loan2 = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${b2Token}`)
      .send({ itemId });
    const id1 = loan1.body.data._id;
    const id2 = loan2.body.data._id;

    await Promise.all([
      request(app).post(`/api/loans/${id1}/approve`).set('Authorization', `Bearer ${ownerToken}`),
      request(app).post(`/api/loans/${id2}/cancel`).set('Authorization', `Bearer ${b2Token}`),
    ]);

    const active = await Loan.countDocuments({
      item: itemId,
      status: { $in: ['approved', 'borrowed'] },
    });
    expect(active).toBeLessThanOrEqual(1);
    const item = await Item.findById(itemId);
    if (active === 1) expect(item.isAvailable).toBe(false);
    else expect(item.isAvailable).toBe(true);
  });

  it('rolls back availability restore when cancellation save fails', async () => {
    const { ownerToken, borrowerToken, itemId } = await ownerAndBorrower();
    const loanRes = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${borrowerToken}`)
      .send({ itemId });
    const loanId = loanRes.body.data._id;
    await request(app)
      .post(`/api/loans/${loanId}/approve`)
      .set('Authorization', `Bearer ${ownerToken}`);

    const saveSpy = jest.spyOn(Loan.prototype, 'save').mockImplementationOnce(function failSave() {
      return Promise.reject(new Error('simulated cancel save failure'));
    });

    const cancel = await request(app)
      .post(`/api/loans/${loanId}/cancel`)
      .set('Authorization', `Bearer ${borrowerToken}`);
    saveSpy.mockRestore();

    expect(cancel.status).toBeGreaterThanOrEqual(500);
    expect((await Loan.findById(loanId)).status).toBe('approved');
    expect((await Item.findById(itemId)).isAvailable).toBe(false);
  });

  it('cancelling an approved loan restores availability when still listed', async () => {
    const { ownerToken, borrowerToken, itemId } = await ownerAndBorrower();
    const loanRes = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${borrowerToken}`)
      .send({ itemId });
    const loanId = loanRes.body.data._id;
    await request(app)
      .post(`/api/loans/${loanId}/approve`)
      .set('Authorization', `Bearer ${ownerToken}`);
    const cancel = await request(app)
      .post(`/api/loans/${loanId}/cancel`)
      .set('Authorization', `Bearer ${borrowerToken}`);
    expect(cancel.status).toBe(200);
    expect((await Loan.findById(loanId)).status).toBe('cancelled');
    expect((await Item.findById(itemId)).isAvailable).toBe(true);
  });

  it('rejects cancelling a borrowed loan with 422 and keeps availability', async () => {
    const { ownerToken, borrowerToken, itemId } = await ownerAndBorrower();
    const loanRes = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${borrowerToken}`)
      .send({ itemId });
    const loanId = loanRes.body.data._id;
    await request(app)
      .post(`/api/loans/${loanId}/approve`)
      .set('Authorization', `Bearer ${ownerToken}`);
    await request(app)
      .post(`/api/loans/${loanId}/borrowed`)
      .set('Authorization', `Bearer ${ownerToken}`);

    const cancel = await request(app)
      .post(`/api/loans/${loanId}/cancel`)
      .set('Authorization', `Bearer ${borrowerToken}`);
    expect(cancel.status).toBe(422);
    expect((await Loan.findById(loanId)).status).toBe('borrowed');
    expect((await Item.findById(itemId)).isAvailable).toBe(false);
  });

  it('re-lists as available after approved loan is cancelled', async () => {
    const { ownerToken, borrowerToken, itemId } = await ownerAndBorrower();
    const loanRes = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${borrowerToken}`)
      .send({ itemId });
    const loanId = loanRes.body.data._id;
    await request(app)
      .post(`/api/loans/${loanId}/approve`)
      .set('Authorization', `Bearer ${ownerToken}`);
    await request(app)
      .post(`/api/loans/${loanId}/cancel`)
      .set('Authorization', `Bearer ${borrowerToken}`);

    await request(app)
      .patch(`/api/items/${itemId}/listed`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ isListed: false });
    const relist = await request(app)
      .patch(`/api/items/${itemId}/listed`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ isListed: true });
    expect(relist.body.data.isListed).toBe(true);
    expect(relist.body.data.isAvailable).toBe(true);
  });

  it('borrower cancel vs owner approve on same loan stays consistent', async () => {
    const { ownerToken, borrowerToken, itemId } = await ownerAndBorrower();
    const loanRes = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${borrowerToken}`)
      .send({ itemId });
    const loanId = loanRes.body.data._id;

    const [approveRes, cancelRes] = await Promise.all([
      request(app)
        .post(`/api/loans/${loanId}/approve`)
        .set('Authorization', `Bearer ${ownerToken}`),
      request(app)
        .post(`/api/loans/${loanId}/cancel`)
        .set('Authorization', `Bearer ${borrowerToken}`),
    ]);

    const loan = await Loan.findById(loanId);
    const item = await Item.findById(itemId);
    expect(['cancelled', 'approved']).toContain(loan.status);
    if (loan.status === 'approved') {
      expect(item.isAvailable).toBe(false);
    } else {
      expect(loan.status).toBe('cancelled');
      expect(item.isAvailable).toBe(true);
    }
    expect(approveRes.status === 200 || cancelRes.status === 200).toBe(true);
  });

  it('rolls back full approval when auto-rejecting a competing request fails', async () => {
    const ownerToken = await registerAndLogin(request(app), {
      name: 'Owner',
      email: `own-ar-${Math.random()}@test.com`,
      password: 'password123',
    });
    const b1 = await registerAndLogin(request(app), {
      name: 'B1',
      email: `b1-ar-${Math.random()}@test.com`,
      password: 'password123',
    });
    const b2 = await registerAndLogin(request(app), {
      name: 'B2',
      email: `b2-ar-${Math.random()}@test.com`,
      password: 'password123',
    });
    const itemRes = await request(app)
      .post('/api/items')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send(sampleItem);
    const itemId = itemRes.body.data._id;
    const l1 = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${b1}`)
      .send({ itemId });
    await request(app).post('/api/loans').set('Authorization', `Bearer ${b2}`).send({ itemId });
    const loanId = l1.body.data._id;

    let saveCount = 0;
    const origSave = Loan.prototype.save;
    const saveSpy = jest.spyOn(Loan.prototype, 'save').mockImplementation(function (...args) {
      saveCount += 1;
      if (saveCount === 2) {
        return Promise.reject(new Error('simulated auto-reject save failure'));
      }
      return origSave.apply(this, args);
    });

    const approve = await request(app)
      .post(`/api/loans/${loanId}/approve`)
      .set('Authorization', `Bearer ${ownerToken}`);
    saveSpy.mockRestore();

    expect(approve.status).toBeGreaterThanOrEqual(500);
    expect((await Item.findById(itemId)).isAvailable).toBe(true);
    expect((await Loan.findById(loanId)).status).toBe('requested');
    expect(await Loan.countDocuments({ item: itemId, status: 'rejected' })).toBe(0);
  });

  it('unlisted items stay unavailable after return', async () => {
    const { ownerToken, borrowerToken, itemId } = await ownerAndBorrower();
    const loanRes = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${borrowerToken}`)
      .send({ itemId });
    const loanId = loanRes.body.data._id;
    await request(app)
      .post(`/api/loans/${loanId}/approve`)
      .set('Authorization', `Bearer ${ownerToken}`);
    await Item.findByIdAndUpdate(itemId, { isListed: false });
    await request(app)
      .post(`/api/loans/${loanId}/borrowed`)
      .set('Authorization', `Bearer ${ownerToken}`);
    await request(app)
      .post(`/api/loans/${loanId}/returned`)
      .set('Authorization', `Bearer ${ownerToken}`);
    const item = await Item.findById(itemId);
    expect(item.isListed).toBe(false);
    expect(item.isAvailable).toBe(false);
  });
});