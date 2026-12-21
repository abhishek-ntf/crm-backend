import crypto from 'crypto';
import User from '../models/User.js';
import AppError from '../utils/AppError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { signToken, userPayload } from '../utils/token.js';
import { logActivity } from '../utils/logActivity.js';
import { production } from '../config/production.js';

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email }).select('+password');
  if (!user || !(await user.matchPassword(password))) throw new AppError('Invalid email or password', 401);
  logActivity(user._id, 'login', 'user', user._id, `${user.name} logged in`);
  res.json({ success: true, token: signToken(user._id), user: userPayload(user) });
});

export const me = asyncHandler(async (req, res) => res.json({ success: true, user: userPayload(req.user) }));

// Logout is stateless with JWT: the client discards the token. Endpoint kept for a consistent API.
export const logout = (req, res) => res.json({ success: true, message: 'Logged out' });

// Always returns the same response so emails cannot be enumerated.
// Buyers: plug in an email service (e.g. Nodemailer) where marked. In development the link is logged.
export const forgotPassword = asyncHandler(async (req, res) => {
  const user = await User.findOne({ email: req.body.email });
  if (user) {
    const token = user.createResetToken();
    await user.save({ validateBeforeSave: false });
    const link = `${process.env.CLIENT_URL?.split(',')[0] || 'http://localhost:5173'}/reset-password/${token}`;
    if (!production) console.log(`Password reset link for ${user.email}: ${link}`);
    // TODO(buyer): send `link` by email here.
  }
  res.json({ success: true, message: 'If that email exists, a reset link has been sent.' });
});

export const resetPassword = asyncHandler(async (req, res) => {
  const hashed = crypto.createHash('sha256').update(req.params.token).digest('hex');
  const user = await User.findOne({
    resetPasswordToken: hashed,
    resetPasswordExpire: { $gt: Date.now() },
  }).select('+resetPasswordToken +resetPasswordExpire');
  if (!user) throw new AppError('Reset link is invalid or expired', 400);
  user.password = req.body.password;
  user.resetPasswordToken = undefined;
  user.resetPasswordExpire = undefined;
  await user.save();
  res.json({ success: true, message: 'Password updated. You can now log in.' });
});
