import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';
import { conflict, forbidden, unauthorized, unprocessable } from '../utils/errors.js';
import { createRawToken, hashToken } from '../utils/tokens.js';
import { sendPasswordResetEmail, sendVerificationEmail } from './mailer.js';
import {
  issueRefreshToken,
  revokeAllRefreshTokens,
  revokeRefreshToken,
  rotateRefreshToken,
} from './sessionService.js';
import { ensureDefaultOrganization, ensureMembership } from './tenantService.js';
import { verifyGoogleCredential } from './googleAuth.js';

const VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000;
const RESET_TTL_MS = 60 * 60 * 1000;

function signToken(userId) {
  return jwt.sign({ sub: userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '15m',
  });
}

async function issueEmailVerification(user) {
  const rawToken = createRawToken();
  user.emailVerificationTokenHash = hashToken(rawToken);
  user.emailVerificationExpires = new Date(Date.now() + VERIFICATION_TTL_MS);
  await user.save();
  try {
    await sendVerificationEmail(user.email, rawToken);
  } catch (err) {
    console.error('Failed to send verification email', err.code || err.message);
  }
}

async function attachDefaultMembership(user) {
  const org = await ensureDefaultOrganization();
  const membership = await ensureMembership(user._id, org._id, user.role || 'student');
  if (user.emailVerified && membership.verificationStatus !== 'verified') {
    membership.verificationStatus = 'verified';
    await membership.save();
  }
  return membership;
}

function assertAccountUsable(user) {
  if (user.accountStatus === 'suspended') {
    throw forbidden('Account suspended');
  }
  if (user.accountStatus === 'deactivated') {
    throw forbidden('Account deactivated');
  }
}

function assertEmailDomainAllowed(org, email) {
  if (!org.emailDomains?.length) return;
  const domain = String(email).split('@')[1];
  if (!org.emailDomains.includes(domain)) {
    throw unprocessable('Use your university email address to register');
  }
}

async function issueSession(user, userAgent) {
  const token = signToken(user._id);
  const refreshToken = await issueRefreshToken(user._id, userAgent);
  const safe = await User.findById(user._id);
  return { user: safe, token, refreshToken };
}

export async function register({ name, email, password }, userAgent) {
  const existing = await User.findOne({ email });
  if (existing) throw conflict('Email already registered');

  const org = await ensureDefaultOrganization();
  assertEmailDomainAllowed(org, email);

  try {
    const user = await User.create({
      name,
      email,
      password,
      role: 'student',
      accountStatus: 'active',
      emailVerified: false,
    });
    await attachDefaultMembership(user);
    await issueEmailVerification(user);
    return issueSession(user, userAgent);
  } catch (err) {
    if (err?.code === 11000) {
      throw conflict('Email already registered');
    }
    throw err;
  }
}

export async function login({ email, password }, userAgent) {
  const user = await User.findOne({ email }).select('+password');
  if (!user || !(await user.comparePassword(password))) {
    throw unauthorized('Invalid email or password');
  }
  assertAccountUsable(user);
  await attachDefaultMembership(user);
  return issueSession(user, userAgent);
}

export async function loginWithGoogle(credential, userAgent) {
  const profile = await verifyGoogleCredential(credential);
  const org = await ensureDefaultOrganization();
  assertEmailDomainAllowed(org, profile.email);

  let user = await User.findOne({
    $or: [{ googleId: profile.googleId }, { email: profile.email }],
  });

  if (!user) {
    try {
      user = await User.create({
        name: profile.name.slice(0, 80),
        email: profile.email,
        googleId: profile.googleId,
        role: 'student',
        accountStatus: 'active',
        emailVerified: true,
      });
    } catch (err) {
      if (err?.code !== 11000) throw err;
      user = await User.findOne({
        $or: [{ googleId: profile.googleId }, { email: profile.email }],
      });
    }
  }

  if (!user) throw unauthorized('Google sign-in failed');
  assertAccountUsable(user);

  if (!user.googleId) user.googleId = profile.googleId;
  if (!user.emailVerified) user.emailVerified = true;
  if (user.isModified()) await user.save();

  await attachDefaultMembership(user);
  return issueSession(user, userAgent);
}

export async function refreshSession(rawRefreshToken, userAgent) {
  const rotated = await rotateRefreshToken(rawRefreshToken, userAgent);
  const user = await User.findById(rotated.userId);
  if (!user || user.accountStatus !== 'active') {
    throw unauthorized('User not found');
  }
  return {
    user,
    token: signToken(user._id),
    refreshToken: rotated.refreshToken,
  };
}

export async function logoutSession(rawRefreshToken) {
  await revokeRefreshToken(rawRefreshToken);
}

export async function getProfile(userId) {
  const user = await User.findById(userId);
  if (!user) throw unauthorized('User not found');
  return user;
}

export async function verifyEmail(rawToken) {
  if (!rawToken || typeof rawToken !== 'string') {
    throw unprocessable('Verification token is required');
  }
  const user = await User.findOne({
    emailVerificationTokenHash: hashToken(rawToken),
    emailVerificationExpires: { $gt: new Date() },
  }).select('+emailVerificationTokenHash +emailVerificationExpires');

  if (!user) {
    throw unprocessable('Invalid or expired verification token');
  }

  user.emailVerified = true;
  user.emailVerificationTokenHash = undefined;
  user.emailVerificationExpires = undefined;
  await user.save();
  const { Membership } = await import('../models/Membership.js');
  await Membership.updateMany({ user: user._id }, { $set: { verificationStatus: 'verified' } });
  return User.findById(user._id);
}

export async function resendVerification(userId) {
  const user = await User.findById(userId).select(
    '+emailVerificationTokenHash +emailVerificationExpires',
  );
  if (!user) throw unauthorized('User not found');
  if (user.emailVerified) {
    return { alreadyVerified: true };
  }
  await issueEmailVerification(user);
  return { alreadyVerified: false };
}

export async function requestPasswordReset(email) {
  const user = await User.findOne({ email }).select(
    '+passwordResetTokenHash +passwordResetExpires',
  );
  if (!user) {
    return { accepted: true };
  }
  const rawToken = createRawToken();
  user.passwordResetTokenHash = hashToken(rawToken);
  user.passwordResetExpires = new Date(Date.now() + RESET_TTL_MS);
  await user.save();
  try {
    await sendPasswordResetEmail(user.email, rawToken);
  } catch (err) {
    console.error('Failed to send password reset email', err.code || err.message);
  }
  return { accepted: true };
}

export async function resetPassword(rawToken, password) {
  const user = await User.findOne({
    passwordResetTokenHash: hashToken(rawToken),
    passwordResetExpires: { $gt: new Date() },
  }).select('+password +passwordResetTokenHash +passwordResetExpires');

  if (!user) {
    throw unprocessable('Invalid or expired reset token');
  }

  user.password = password;
  user.passwordResetTokenHash = undefined;
  user.passwordResetExpires = undefined;
  await user.save();
  await revokeAllRefreshTokens(user._id);
  return { reset: true };
}

export async function updateNotificationPreferences(userId, prefs) {
  const user = await User.findById(userId);
  if (!user) throw unauthorized('User not found');
  if (typeof prefs.email === 'boolean') user.notificationPreferences.email = prefs.email;
  if (typeof prefs.inApp === 'boolean') user.notificationPreferences.inApp = prefs.inApp;
  await user.save();
  return user;
}
