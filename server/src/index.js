import dotenv from 'dotenv';
dotenv.config();

import { createApp } from './app.js';
import { connectDB } from './config/db.js';

const PORT = process.env.PORT || 5001;

async function start() {
  if (!process.env.JWT_SECRET) {
    console.error('JWT_SECRET is required');
    process.exit(1);
  }
  await connectDB(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/campuslend');
  const app = createApp();
  app.listen(PORT, () => {
    console.log(`CampusLend API listening on port ${PORT}`);
  });
}

start().catch((err) => {
  console.error(err);
  process.exit(1);
});