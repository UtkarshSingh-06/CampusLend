import { body, query } from 'express-validator';
import { ITEM_CATEGORIES, ITEM_CONDITIONS } from '../config/constants.js';
import { isValidItemImageUrl } from './imageUrlValidator.js';

const optionalImageUrl = body('imageUrl')
  .optional({ values: 'falsy' })
  .trim()
  .custom((value) => {
    if (!isValidItemImageUrl(value)) {
      throw new Error('imageUrl must be http(s) or an uploaded /uploads/ path');
    }
    return true;
  });

export const createItemRules = [
  body('title').trim().notEmpty().isLength({ max: 120 }),
  body('description').trim().notEmpty().isLength({ max: 2000 }),
  body('category').isIn(ITEM_CATEGORIES),
  body('condition').isIn(ITEM_CONDITIONS),
  optionalImageUrl,
  body('imageUrls').optional().isArray({ max: 6 }),
  body('depositAmount').optional().isFloat({ min: 0, max: 500 }),
  body('rentalFee').optional().isFloat({ min: 0, max: 500 }),
];

/** PATCH: allow empty string to remove a custom photo */
export const updateItemRules = [
  body('title').optional().trim().notEmpty().isLength({ max: 120 }),
  body('description').optional().trim().notEmpty().isLength({ max: 2000 }),
  body('category').optional().isIn(ITEM_CATEGORIES),
  body('condition').optional().isIn(ITEM_CONDITIONS),
  body('imageUrl')
    .optional()
    .custom((value) => {
      if (!isValidItemImageUrl(value)) {
        throw new Error('imageUrl must be http(s) or an uploaded /uploads/ path');
      }
      return true;
    }),
  body('depositAmount').optional().isFloat({ min: 0, max: 500 }),
  body('rentalFee').optional().isFloat({ min: 0, max: 500 }),
];

export const listItemsRules = [
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 50 }),
  query('category').optional().isIn(ITEM_CATEGORIES),
  query('condition').optional().isIn(ITEM_CONDITIONS),
  query('availableOnly').optional().isIn(['true', 'false']),
  query('sort').optional().isIn(['newest', 'oldest']),
  query('q').optional().isString().isLength({ max: 120 }),
];