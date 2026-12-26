import { MongoMemoryReplSet } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { Loan } from '../src/models/Loan.js';
import { User } from '../src/models/User.js';
import { clearTestOutbox } from '../src/services/mailer.js';

let replset;

beforeAll(async () => {
  process.env.JWT_SECRET = 'test-jwt-secret';
  process.env.NODE_ENV = 'test';
  process.env.PAYMENT_PROVIDER = 'local';
  replset = await MongoMemoryReplSet.create({
    replSet: { count: 1, storageEngine: 'wiredTiger' },
  });
  await replset.waitUntilRunning();
  await mongoose.connect(replset.getUri());
  await Loan.syncIndexes();
  await User.syncIndexes();
});

afterEach(async () => {
  clearTestOutbox();
  const collections = mongoose.connection.collections;
  for (const key of Object.keys(collections)) {
    await collections[key].deleteMany({});
  }
});

afterAll(async () => {
  await mongoose.disconnect();
  if (replset) await replset.stop();
});