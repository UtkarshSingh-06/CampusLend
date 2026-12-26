import request from 'supertest';
import { app, registerAndLogin } from './helpers.js';
import { Item } from '../src/models/Item.js';

const sampleItem = {
  title: 'Linear Algebra',
  description: 'Intro textbook',
  category: 'textbook',
  condition: 'good',
  imageUrl: 'https://example.com/book.jpg',
};

describe('Items CRUD', () => {
  let ownerToken;
  let otherToken;

  beforeEach(async () => {
    const agent = request(app);
    ownerToken = await registerAndLogin(agent, {
      name: 'Owner',
      email: 'owner-items@test.com',
      password: 'password123',
    });
    otherToken = await registerAndLogin(request(app), {
      name: 'Other',
      email: 'other-items@test.com',
      password: 'password123',
    });
  });

  it('lists only listed items on public catalogue', async () => {
    const create = await request(app)
      .post('/api/items')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send(sampleItem);
    const id = create.body.data._id;
    await request(app)
      .patch(`/api/items/${id}/listed`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ isListed: false });

    const list = await request(app).get('/api/items');
    expect(list.body.data.find((i) => i._id === id)).toBeUndefined();
  });

  it('creates and lists items', async () => {
    const create = await request(app)
      .post('/api/items')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send(sampleItem);
    expect(create.status).toBe(201);

    const list = await request(app).get('/api/items');
    expect(list.status).toBe(200);
    expect(list.body.data.length).toBe(1);
    expect(list.body.meta.total).toBe(1);
  });

  it('filters by category and pagination', async () => {
    await request(app)
      .post('/api/items')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send(sampleItem);
    await request(app)
      .post('/api/items')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ ...sampleItem, title: 'Drill', category: 'tools' });

    const res = await request(app).get('/api/items?category=tools&limit=1&page=1');
    expect(res.body.data.every((i) => i.category === 'tools')).toBe(true);
  });

  it('owner can update item via PATCH', async () => {
    const create = await request(app)
      .post('/api/items')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send(sampleItem);
    const id = create.body.data._id;
    const res = await request(app)
      .patch(`/api/items/${id}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ title: 'Updated via PATCH', category: 'lab' });
    expect(res.status).toBe(200);
    expect(res.body.data.title).toBe('Updated via PATCH');
    expect(res.body.data.category).toBe('lab');
  });

  it('only owner can update or delete', async () => {
    const create = await request(app)
      .post('/api/items')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send(sampleItem);
    const id = create.body.data._id;

    const forbidden = await request(app)
      .patch(`/api/items/${id}`)
      .set('Authorization', `Bearer ${otherToken}`)
      .send({ title: 'Hacked' });
    expect(forbidden.status).toBe(403);

    const ok = await request(app)
      .patch(`/api/items/${id}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ title: 'Updated Title' });
    expect(ok.body.data.title).toBe('Updated Title');
  });

  it('creates item without imageUrl (category art on client)', async () => {
    const withoutPhoto = { ...sampleItem };
    delete withoutPhoto.imageUrl;
    const create = await request(app)
      .post('/api/items')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send(withoutPhoto);
    expect(create.status).toBe(201);
    expect(create.body.data.imageUrl).toBeFalsy();
  });

  it('strips placeholder picsum imageUrl on create', async () => {
    const res = await request(app)
      .post('/api/items')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ ...sampleItem, imageUrl: 'https://picsum.photos/seed/x/400/300' });
    expect(res.status).toBe(201);
    expect(res.body.data.imageUrl).toBeFalsy();
  });

  it('rejects invalid imageUrl protocol', async () => {
    const res = await request(app)
      .post('/api/items')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ ...sampleItem, imageUrl: 'ftp://example.com/x.jpg' });
    expect(res.status).toBe(422);
  });

  it('ignores client-supplied owner and availability fields on create', async () => {
    const res = await request(app)
      .post('/api/items')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        ...sampleItem,
        owner: '507f1f77bcf86cd799439011',
        isListed: false,
        isAvailable: false,
      });
    expect(res.status).toBe(201);
    expect(res.body.data.isListed).toBe(true);
    expect(res.body.data.isAvailable).toBe(true);
    expect(res.body.data.owner.email).toBeUndefined();
    expect(res.body.data.owner.name).toBe('Owner');
  });

  it('omits owner email from public item payloads', async () => {
    const create = await request(app)
      .post('/api/items')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send(sampleItem);
    const id = create.body.data._id;

    const detail = await request(app).get(`/api/items/${id}`);
    expect(detail.status).toBe(200);
    expect(detail.body.data.owner.email).toBeUndefined();
    expect(detail.body.data.owner.name).toBe('Owner');

    const list = await request(app).get('/api/items');
    expect(list.body.data[0].owner.email).toBeUndefined();
  });

  it('hides unlisted items from strangers and anonymous users', async () => {
    const create = await request(app)
      .post('/api/items')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send(sampleItem);
    const id = create.body.data._id;
    await request(app)
      .patch(`/api/items/${id}/listed`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ isListed: false });

    expect((await request(app).get(`/api/items/${id}`)).status).toBe(404);
    expect(
      (await request(app).get(`/api/items/${id}`).set('Authorization', `Bearer ${otherToken}`)).status,
    ).toBe(404);

    const ownerView = await request(app)
      .get(`/api/items/${id}`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(ownerView.status).toBe(200);
    expect(ownerView.body.data.isListed).toBe(false);
  });

  it('owner can toggle isListed without loan overwriting', async () => {
    const create = await request(app)
      .post('/api/items')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send(sampleItem);
    const id = create.body.data._id;
    await Item.findByIdAndUpdate(id, { isAvailable: false });

    const unlist = await request(app)
      .patch(`/api/items/${id}/listed`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ isListed: false });
    expect(unlist.body.data.isListed).toBe(false);
    expect(unlist.body.data.isAvailable).toBe(false);

    const relist = await request(app)
      .patch(`/api/items/${id}/listed`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ isListed: true });
    expect(relist.body.data.isListed).toBe(true);
    // No active loan in DB — re-listing should make the item borrowable again
    expect(relist.body.data.isAvailable).toBe(true);
  });
});