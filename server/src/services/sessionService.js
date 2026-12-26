import { RefreshToken } from '../models/RefreshToken.js';
import { createRawToken, hashToken } from '../utils/tokens.js';
import { unauthorized } from '../utils/errors.js';

const REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const REFRESH_COOKIE = 'campuslend_refresh';

export function refreshCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/api/auth',
    maxAge: REFRESH_TTL_MS,
  };
}

export function readRefreshCookie(req) {
  const header = req.headers.cookie || '';
  const parts = header.split(';').map((part) => part.trim());
  for (const part of parts) {
    const [key, ...rest] = part.split('=');
    if (key === REFRESH_COOKIE) return decodeURIComponent(rest.join('='));
  }
  return null;
}

export async function issueRefreshToken(userId, userAgent = '') {
  const raw = createRawToken();
  await RefreshToken.create({
    user: userId,
    tokenHash: hashToken(raw),
    expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
    userAgent: String(userAgent).slice(0, 300),
  });
  return raw;
}

export async function rotateRefreshToken(rawToken, userAgent = '') {
  if (!rawToken) throw unauthorized('Refresh token missing');
  const current = await RefreshToken.findOne({ tokenHash: hashToken(rawToken) });
  if (!current || current.expiresAt < new Date()) {
    throw unauthorized('Invalid or expired refresh token');
  }
  if (current.revokedAt) {
    await RefreshToken.updateMany(
      { user: current.user, revokedAt: { $exists: false } },
      { $set: { revokedAt: new Date() } },
    );
    throw unauthorized('Refresh token reuse detected');
  }

  const nextRaw = createRawToken();
  const nextHash = hashToken(nextRaw);
  current.revokedAt = new Date();
  current.replacedByHash = nextHash;
  await current.save();
  await RefreshToken.create({
    user: current.user,
    tokenHash: nextHash,
    expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
    userAgent: String(userAgent).slice(0, 300),
  });
  return { userId: current.user, refreshToken: nextRaw };
}

export async function revokeRefreshToken(rawToken) {
  if (!rawToken) return;
  await RefreshToken.updateOne(
    { tokenHash: hashToken(rawToken), revokedAt: { $exists: false } },
    { $set: { revokedAt: new Date() } },
  );
}

export async function revokeAllRefreshTokens(userId) {
  await RefreshToken.updateMany(
    { user: userId, revokedAt: { $exists: false } },
    { $set: { revokedAt: new Date() } },
  );
}
