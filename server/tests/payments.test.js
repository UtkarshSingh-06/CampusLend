import request from 'supertest';
import { app, registerAndLogin } from './helpers.js';

async function createPaidListing(token) {
  const item = await request(app)
    .post('/api/items')
    .set('Authorization', `Bearer ${token}`)
    .send({
      title: 'Deposit camera',
      description: 'Needs a deposit',
      category: 'camera',
      condition: 'good',
      depositAmount: 25,
      rentalFee: 5,
    });
  expect(item.status).toBe(201);
  expect(item.body.data.depositAmount).toBe(25);
  return item.body.data;
}

describe('Payments', () => {
  it('blocks handover until the borrower pays, then refunds the deposit on return', async () => {
    const ownerToken = await registerAndLogin(request(app), {
      name: 'Pay Owner',
      email: 'pay-owner@test.com',
      password: 'password123',
    });
    const borrowerToken = await registerAndLogin(request(app), {
      name: 'Pay Borrower',
      email: 'pay-borrower@test.com',
      password: 'password123',
    });
    const item = await createPaidListing(ownerToken);
    const loan = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${borrowerToken}`)
      .send({ itemId: item._id });
    expect(loan.status).toBe(201);

    await request(app)
      .post(`/api/loans/${loan.body.data._id}/approve`)
      .set('Authorization', `Bearer ${ownerToken}`);

    const blocked = await request(app)
      .post(`/api/loans/${loan.body.data._id}/borrowed`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(blocked.status).toBe(409);

    const checkout = await request(app)
      .post(`/api/payments/loans/${loan.body.data._id}/checkout`)
      .set('Authorization', `Bearer ${borrowerToken}`);
    expect(checkout.status).toBe(201);
    expect(checkout.body.data.amountCents).toBe(3000);
    expect(checkout.body.data.provider).toBe('local');

    const declined = await request(app)
      .post(`/api/payments/${checkout.body.data._id}/confirm`)
      .set('Authorization', `Bearer ${borrowerToken}`)
      .send({ cardNumber: '4000000000000002', cvc: '123' });
    expect(declined.status).toBe(422);

    const paid = await request(app)
      .post(`/api/payments/${checkout.body.data._id}/confirm`)
      .set('Authorization', `Bearer ${borrowerToken}`)
      .send({ cardNumber: '4242424242424242', cvc: '123' });
    expect(paid.status).toBe(200);
    expect(paid.body.data.status).toBe('paid');

    const borrowed = await request(app)
      .post(`/api/loans/${loan.body.data._id}/borrowed`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(borrowed.status).toBe(200);

    const returned = await request(app)
      .post(`/api/loans/${loan.body.data._id}/returned`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(returned.status).toBe(200);
    expect(returned.body.data.paymentStatus).toBe('partially_refunded');
  });

  it('does not let a stranger start checkout', async () => {
    const ownerToken = await registerAndLogin(request(app), {
      name: 'Owner Two',
      email: 'pay-owner-2@test.com',
      password: 'password123',
    });
    const borrowerToken = await registerAndLogin(request(app), {
      name: 'Borrower Two',
      email: 'pay-borrower-2@test.com',
      password: 'password123',
    });
    const strangerToken = await registerAndLogin(request(app), {
      name: 'Stranger',
      email: 'pay-stranger@test.com',
      password: 'password123',
    });
    const item = await createPaidListing(ownerToken);
    const loan = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${borrowerToken}`)
      .send({ itemId: item._id });
    await request(app)
      .post(`/api/loans/${loan.body.data._id}/approve`)
      .set('Authorization', `Bearer ${ownerToken}`);

    const checkout = await request(app)
      .post(`/api/payments/loans/${loan.body.data._id}/checkout`)
      .set('Authorization', `Bearer ${strangerToken}`);
    expect(checkout.status).toBe(403);
  });
});
