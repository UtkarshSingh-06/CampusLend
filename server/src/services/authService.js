import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';
import { conflict, unauthorized } from '../utils/errors.js';

function signToken(userId) {
  return jwt.sign({ sub: userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
}

export async function register({ name, email, password }) {
  const existing = await User.findOne({ email });
  if (existing) throw conflict('Email already registered');

  const user = await User.create({ name, email, password });
  const token = signToken(user._id);
  return { user, token };
}

export async function login({ email, password }) {
  const user = await User.findOne({ email }).select('+password');
  if (!user || !(await user.comparePassword(password))) {
    throw unauthorized('Invalid email or password');
  }
  const token = signToken(user._id);
  const safe = await User.findById(user._id);
  return { user: safe, token };
}

export async function getProfile(userId) {
  const user = await User.findById(userId);
  if (!user) throw unauthorized('User not found');
  return user;
}