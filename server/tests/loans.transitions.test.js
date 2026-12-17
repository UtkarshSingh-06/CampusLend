import request from 'supertest';
import { app, registerAndLogin } from './helpers.js';
import { Loan } from '../src/models/Loan.js';

const itemPayload = {
  title: 'Transition Test Item',
  description: 'For state machine tests',
  category: 'tools',
  condition: 'good',
};

async function seedLoanAtStatus(statusSteps) {
  const ownerToken = await registerAndLogin(request(app), {
    name: 'O',
    email: `o-tr-${Math.random()}@test.com`,
    password: 'password123',
  });
  const borrowerToken = await registerAndLogin(request(app), {
    name: 'B',
    email: `b-tr-${Math.random()}@test.com`,
    password: 'password123',
  });
  const item = await request(app)
    .post('/api/items')
    .set('Authorization', `Bearer ${ownerToken}`)
    .send(itemPayload);
  const itemId = item.body.data._id;
  const create = await request(app)
    .post('/api/loans')
    .set('Authorization', `Bearer ${borrowerToken}`)
    .send({ itemId });
  const loanId = create.body.data._id;

  for (const step of statusSteps) {
    const token = step.by === 'owner' ? ownerToken : borrowerToken;
    await request(app)
      .post(`/api/loans/${loanId}/${step.action}`)
      .set('Authorization', `Bearer ${token}`);
  }

  return { ownerToken, borrowerToken, loanId };
}

describe('Loan invalid transitions', () => {
  it.each([
    ['requested', 'borrowed', 'owner'],
    ['requested', 'returned', 'owner'],
    ['approved', 'returned', 'owner'],
    ['rejected', 'approve', 'owner'],
    ['returned', 'cancel', 'borrower'],
    ['cancelled', 'approve', 'owner'],
  ])('blocks %s -> %s', async (from, action, actor) => {
    const steps =
      from === 'requested'
        ? []
        : from === 'approved'
          ? [{ action: 'approve', by: 'owner' }]
          : from === 'rejected'
            ? [{ action: 'reject', by: 'owner' }]
            : from === 'returned'
              ? [
                  { action: 'approve', by: 'owner' },
                  { action: 'borrowed', by: 'owner' },
                  { action: 'returned', by: 'owner' },
                ]
              : [{ action: 'cancel', by: 'borrower' }];

    const { ownerToken, borrowerToken, loanId } = await seedLoanAtStatus(steps);
    const token = actor === 'owner' ? ownerToken : borrowerToken;
    const res = await request(app)
      .post(`/api/loans/${loanId}/${action}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(422);
  });
});

describe('Loan authorization edges', () => {
  it('borrower cannot approve or reject', async () => {
    const ownerToken = await registerAndLogin(request(app), {
      name: 'O2',
      email: `o2-${Math.random()}@test.com`,
      password: 'password123',
    });
    const borrowerToken = await registerAndLogin(request(app), {
      name: 'B2',
      email: `b2-${Math.random()}@test.com`,
      password: 'password123',
    });
    const item = await request(app)
      .post('/api/items')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send(itemPayload);
    const loan = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${borrowerToken}`)
      .send({ itemId: item.body.data._id });
    const loanId = loan.body.data._id;

    expect(
      (await request(app).post(`/api/loans/${loanId}/approve`).set('Authorization', `Bearer ${borrowerToken}`))
        .status,
    ).toBe(403);
    expect(
      (await request(app).post(`/api/loans/${loanId}/reject`).set('Authorization', `Bearer ${borrowerToken}`))
        .status,
    ).toBe(403);
  });

  it('returns 404 for loan id participant cannot view', async () => {
    const ownerToken = await registerAndLogin(request(app), {
      name: 'O3',
      email: `o3-${Math.random()}@test.com`,
      password: 'password123',
    });
    const borrowerToken = await registerAndLogin(request(app), {
      name: 'B3',
      email: `b3-${Math.random()}@test.com`,
      password: 'password123',
    });
    const strangerToken = await registerAndLogin(request(app), {
      name: 'S',
      email: `s-${Math.random()}@test.com`,
      password: 'password123',
    });
    const item = await request(app)
      .post('/api/items')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send(itemPayload);
    const loan = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${borrowerToken}`)
      .send({ itemId: item.body.data._id });

    expect(
      (await request(app)
        .get(`/api/loans/${loan.body.data._id}`)
        .set('Authorization', `Bearer ${strangerToken}`)).status,
    ).toBe(403);
  });

  it('blocks duplicate active request from same borrower', async () => {
    const ownerToken = await registerAndLogin(request(app), {
      name: 'O4',
      email: `o4-${Math.random()}@test.com`,
      password: 'password123',
    });
    const borrowerToken = await registerAndLogin(request(app), {
      name: 'B4',
      email: `b4-${Math.random()}@test.com`,
      password: 'password123',
    });
    const item = await request(app)
      .post('/api/items')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send(itemPayload);
    const itemId = item.body.data._id;
    await request(app).post('/api/loans').set('Authorization', `Bearer ${borrowerToken}`).send({ itemId });
    const dup = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${borrowerToken}`)
      .send({ itemId });
    expect(dup.status).toBe(409);
  });
});

describe('statusHistory audit trail', () => {
  it('records each transition with timestamp and actor', async () => {
    const { ownerToken, borrowerToken, loanId } = await seedLoanAtStatus([]);
    await request(app).post(`/api/loans/${loanId}/approve`).set('Authorization', `Bearer ${ownerToken}`);
    const doc = await Loan.findById(loanId);
    expect(doc.statusHistory.map((h) => h.status)).toEqual(['requested', 'approved']);
    expect(doc.statusHistory.every((h) => h.by && h.at)).toBe(true);
    expect(doc.requestedAt).toBeTruthy();
    expect(doc.approvedAt).toBeTruthy();
    expect(doc.dueDate).toBeTruthy();

    await request(app).post(`/api/loans/${loanId}/borrowed`).set('Authorization', `Bearer ${ownerToken}`);
    await request(app).post(`/api/loans/${loanId}/returned`).set('Authorization', `Bearer ${ownerToken}`);
    const final = await Loan.findById(loanId);
    expect(final.statusHistory.map((h) => h.status)).toEqual([
      'requested',
      'approved',
      'borrowed',
      'returned',
    ]);
    expect(final.returnedAt).toBeTruthy();
    expect(borrowerToken).toBeDefined();
  });
});