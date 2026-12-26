import { body } from 'express-validator';

export const registerRules = [
  body('name').trim().notEmpty().isLength({ max: 80 }),
  body('email').isEmail().normalizeEmail(),
  body('password')
    .isLength({ min: 8, max: 72 })
    .withMessage('Password must be between 8 and 72 characters')
    .matches(/[A-Za-z]/)
    .withMessage('Password must include a letter')
    .matches(/[0-9]/)
    .withMessage('Password must include a number'),
];

export const loginRules = [
  body('email').isEmail().normalizeEmail(),
  body('password').notEmpty().isLength({ max: 72 }),
];

export const googleLoginRules = [body('credential').isString().trim().notEmpty()];

export const verifyEmailRules = [body('token').trim().notEmpty()];

export const forgotPasswordRules = [body('email').isEmail().normalizeEmail()];

export const resetPasswordRules = [
  body('token').trim().notEmpty(),
  body('password')
    .isLength({ min: 8, max: 72 })
    .matches(/[A-Za-z]/)
    .matches(/[0-9]/),
];
