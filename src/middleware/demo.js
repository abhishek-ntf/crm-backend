import AppError from '../utils/AppError.js';

// When DEMO_MODE=true (public live demo), block actions that would lock others out
// or fill the server disk: password changes/resets and avatar uploads.
export const blockInDemo = (req, res, next) =>
  process.env.DEMO_MODE === 'true'
    ? next(new AppError('This action is disabled in the live demo', 403))
    : next();
