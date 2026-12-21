import { body } from 'express-validator';

export const loginRules = [
  body('email').isEmail().withMessage('Valid email is required').normalizeEmail(),
  body('password').notEmpty().withMessage('Password is required'),
];
export const forgotRules = [body('email').isEmail().withMessage('Valid email is required').normalizeEmail()];
export const resetRules = [
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
];
