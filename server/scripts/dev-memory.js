/**
 * Dev helper: in-memory MongoDB replica set + API (transactions enabled).
 */
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import dotenv from 'dotenv';

dotenv.config();

const PORT = process.env.PORT || 5001;

async function main() {
  process.env.JWT_SECRET = process.env.JWT_SECRET || 'dev-jwt-secret-change-in-production';
  process.env.CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173';

  const replset = await MongoMemoryReplSet.create({
    replSet: { count: 1, storageEngine: 'wiredTiger' },
  });
  await replset.waitUntilRunning();
  process.env.MONGODB_URI = replset.getUri();
  console.log('In-memory MongoDB (replica set) at', process.env.MONGODB_URI);

  const shutdown = async () => {
    await replset.stop();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  const { connectDB } = await import('../src/config/db.js');
  const { createApp } = await import('../src/app.js');
  const { Loan } = await import('../src/models/Loan.js');
  const { User } = await import('../src/models/User.js');

  await connectDB(process.env.MONGODB_URI);
  await Loan.syncIndexes();
  await User.syncIndexes();

  if (process.env.SEED_ON_START !== 'false') {
    const { seedDatabase, purgePlaceholderImages } = await import('./seed.js');
    await purgePlaceholderImages();
    await seedDatabase();
  }
  const app = createApp();
  app.listen(PORT, () => {
    console.log(`CampusLend API (memory DB) on http://localhost:${PORT}`);
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});