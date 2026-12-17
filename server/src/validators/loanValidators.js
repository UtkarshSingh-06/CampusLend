import { body, query } from 'express-validator';

export const createLoanRules = [
  body('itemId').isMongoId(),
  body('message').optional().trim().isLength({ max: 500 }),
];

export const listLoansRules = [
  query('role').optional().isIn(['all', 'borrowing', 'lending']),
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 50 }),
];