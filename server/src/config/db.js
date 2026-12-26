import mongoose from 'mongoose';

export async function connectDB(uri) {
  mongoose.set('strictQuery', true);
  await mongoose.connect(uri);
  const { Loan } = await import('../models/Loan.js');
  const { Membership } = await import('../models/Membership.js');
  const { RefreshToken } = await import('../models/RefreshToken.js');
  const { User } = await import('../models/User.js');
  await Promise.all([
    Loan.syncIndexes(),
    Membership.syncIndexes(),
    RefreshToken.syncIndexes(),
    User.syncIndexes(),
  ]);
}

export async function pingDB() {
  if (mongoose.connection.readyState !== 1) return false;
  await mongoose.connection.db.admin().ping();
  return true;
}

export async function disconnectDB() {
  await mongoose.disconnect();
}