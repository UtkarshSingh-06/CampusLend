import mongoose from 'mongoose';
import { conflict } from './errors.js';

function isDuplicateKeyError(err) {
  if (!err) return false;
  if (err.code === 11000) return true;
  if (err.message?.includes('duplicate key')) return true;
  if (Array.isArray(err.writeErrors) && err.writeErrors.some((e) => e.code === 11000)) {
    return true;
  }
  if (err.cause && isDuplicateKeyError(err.cause)) return true;
  return false;
}

function isWriteConflictError(err) {
  if (!err) return false;
  const msg = err.message || '';
  return (
    msg.includes('Write conflict') ||
    msg.includes('TransientTransactionError') ||
    err.codeName === 'WriteConflict'
  );
}

/**
 * Run work inside a MongoDB transaction (requires replica set / mongos).
 */
export async function runInTransaction(work) {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } catch (err) {
    if (isDuplicateKeyError(err)) {
      throw conflict('Another active loan already exists for this item');
    }
    if (isWriteConflictError(err)) {
      throw conflict('Loan update conflict; retry the operation');
    }
    throw err;
  } finally {
    await session.endSession();
  }
}