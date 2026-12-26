import { OAuth2Client } from 'google-auth-library';
import validator from 'validator';
import { unauthorized, unprocessable } from '../utils/errors.js';

async function verifyWithGoogle(credential) {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) {
    throw unprocessable('Google sign-in is not configured');
  }
  const client = new OAuth2Client(clientId);
  try {
    const ticket = await client.verifyIdToken({
      idToken: credential,
      audience: clientId,
    });
    return ticket.getPayload();
  } catch {
    throw unauthorized('Google sign-in failed');
  }
}

export const googleAuthDeps = {
  verify: verifyWithGoogle,
};

export function googleSignInStatus() {
  const clientId = process.env.GOOGLE_CLIENT_ID || '';
  return {
    enabled: Boolean(clientId),
    clientId: clientId || null,
  };
}

export async function verifyGoogleCredential(credential) {
  if (!credential || typeof credential !== 'string') {
    throw unprocessable('Google credential is required');
  }
  const payload = await googleAuthDeps.verify(credential);
  if (!payload?.sub || !payload?.email) {
    throw unauthorized('Google sign-in failed');
  }
  if (payload.email_verified !== true) {
    throw unauthorized('Google email is not verified');
  }
  const email = validator.normalizeEmail(String(payload.email)) || String(payload.email).toLowerCase();
  return {
    googleId: payload.sub,
    email,
    name: payload.name || email.split('@')[0],
  };
}
