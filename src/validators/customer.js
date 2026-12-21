import { body, param } from 'express-validator';

export const idRule = [param('id').isMongoId().withMessage('Invalid id')];
export const customerRules = [
  body('name').trim().notEmpty().withMessage('Name is required').isLength({ max: 100 }),
  body('email').isEmail().withMessage('Valid email is required').normalizeEmail(),
  body('phone').optional({ values: 'falsy' }).trim().isLength({ max: 30 }).withMessage('Phone is too long'),
  body('company').optional().trim().isLength({ max: 100 }),
  body('address').optional().trim().isLength({ max: 200 }),
  body('status').optional().isIn(['active', 'inactive', 'lead']).withMessage('Invalid status'),
  body('notes').optional().isLength({ max: 1000 }),
];
