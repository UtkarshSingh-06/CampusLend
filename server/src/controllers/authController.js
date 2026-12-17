import * as authService from '../services/authService.js';
import { sendSuccess } from '../utils/apiResponse.js';

export async function register(req, res) {
  const result = await authService.register(req.body);
  sendSuccess(res, result, 201);
}

export async function login(req, res) {
  const result = await authService.login(req.body);
  sendSuccess(res, result);
}

export async function me(req, res) {
  sendSuccess(res, { user: req.user });
}

export async function logout(_req, res) {
  sendSuccess(res, { message: 'Logged out (client should discard token)' });
}