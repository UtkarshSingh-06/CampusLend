import request from 'supertest';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { app, registerAndLogin } from './helpers.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const tinyPng = path.join(__dirname, 'fixtures/tiny.png');

describe('Image upload', () => {
  it('requires authentication', async () => {
    const res = await request(app).post('/api/uploads');
    expect(res.status).toBe(401);
  });

  it('stores image and returns /uploads URL', async () => {
    const token = await registerAndLogin(request(app), {
      name: 'Uploader',
      email: `up-${Math.random()}@test.com`,
      password: 'password123',
    });
    const res = await request(app)
      .post('/api/uploads')
      .set('Authorization', `Bearer ${token}`)
      .attach('image', tinyPng);

    expect(res.status).toBe(201);
    expect(res.body.data.url).toMatch(/^\/uploads\/.+\.png$/);

    const filePath = path.basename(res.body.data.url);
    const onDisk = path.join(path.resolve(__dirname, '../uploads'), filePath);
    expect(fs.existsSync(onDisk)).toBe(true);
  });

  it('accepts uploaded path when creating an item', async () => {
    const token = await registerAndLogin(request(app), {
      name: 'Lister',
      email: `list-${Math.random()}@test.com`,
      password: 'password123',
    });
    const up = await request(app)
      .post('/api/uploads')
      .set('Authorization', `Bearer ${token}`)
      .attach('image', tinyPng);

    const item = await request(app)
      .post('/api/items')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'With photo',
        description: 'Uploaded',
        category: 'other',
        condition: 'good',
        imageUrl: up.body.data.url,
      });
    expect(item.status).toBe(201);
    expect(item.body.data.imageUrl).toBe(up.body.data.url);
  });
});