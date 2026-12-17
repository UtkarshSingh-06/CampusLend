import { body } from 'express-validator';

export const createReviewRules = [
  body('loanId').isMongoId(),
  body('rating').isInt({ min: 1, max: 5 }),
  body('comment').optional().trim().isLength({ max: 1000 }),
];