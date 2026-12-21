import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { login, me, logout, forgotPassword, resetPassword } from '../controllers/auth.js';
import { protect } from '../middleware/auth.js';
import { blockInDemo } from '../middleware/demo.js';
import validate from '../middleware/validate.js';
import { loginRules, forgotRules, resetRules } from '../validators/auth.js';

const router = Router();
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many attempts, try again later' },
});

router.post('/login', limiter, loginRules, validate, login);
router.post('/forgot-password', limiter, forgotRules, validate, forgotPassword);
router.post('/reset-password/:token', limiter, blockInDemo, resetRules, validate, resetPassword);
router.post('/logout', protect, logout);
router.get('/me', protect, me);

export default router;
