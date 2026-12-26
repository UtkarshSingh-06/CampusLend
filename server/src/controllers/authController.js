import * as authService from '../services/authService.js';
import { googleSignInStatus } from '../services/googleAuth.js';
import { sendSuccess } from '../utils/apiResponse.js';
import {
  REFRESH_COOKIE,
  readRefreshCookie,
  refreshCookieOptions,
} from '../services/sessionService.js';

function setRefreshCookie(res, refreshToken) {
  res.cookie(REFRESH_COOKIE, refreshToken, refreshCookieOptions());
}

function clearRefreshCookie(res) {
  res.clearCookie(REFRESH_COOKIE, { ...refreshCookieOptions(), maxAge: 0 });
}

export async function register(req, res) {
  const result = await authService.register(req.body, req.headers['user-agent']);
  setRefreshCookie(res, result.refreshToken);
  sendSuccess(res, { user: result.user, token: result.token }, 201);
}

export async function login(req, res) {
  const result = await authService.login(req.body, req.headers['user-agent']);
  setRefreshCookie(res, result.refreshToken);
  sendSuccess(res, { user: result.user, token: result.token });
}

export async function googleLogin(req, res) {
  const result = await authService.loginWithGoogle(req.body.credential, req.headers['user-agent']);
  setRefreshCookie(res, result.refreshToken);
  sendSuccess(res, { user: result.user, token: result.token });
}

export async function providers(_req, res) {
  sendSuccess(res, { google: googleSignInStatus() });
}

export async function refresh(req, res) {
  const result = await authService.refreshSession(
    readRefreshCookie(req),
    req.headers['user-agent'],
  );
  setRefreshCookie(res, result.refreshToken);
  sendSuccess(res, { user: result.user, token: result.token });
}

export async function me(req, res) {
  sendSuccess(res, { user: req.user });
}

export async function logout(req, res) {
  await authService.logoutSession(readRefreshCookie(req));
  clearRefreshCookie(res);
  sendSuccess(res, { message: 'Logged out' });
}

export async function verifyEmail(req, res) {
  const user = await authService.verifyEmail(req.body.token);
  sendSuccess(res, { user });
}

export async function resendVerification(req, res) {
  const result = await authService.resendVerification(req.user._id);
  sendSuccess(res, result);
}

export async function forgotPassword(req, res) {
  const result = await authService.requestPasswordReset(req.body.email);
  sendSuccess(res, result);
}

export async function resetPassword(req, res) {
  const result = await authService.resetPassword(req.body.token, req.body.password);
  sendSuccess(res, result);
}

export async function updatePreferences(req, res) {
  const user = await authService.updateNotificationPreferences(req.user._id, req.body);
  sendSuccess(res, { user });
}
