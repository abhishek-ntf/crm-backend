import fs from 'fs';
import path from 'path';
import User from '../models/User.js';
import AppError from '../utils/AppError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { userPayload } from '../utils/token.js';
import { logActivity } from '../utils/logActivity.js';
import { uploadsDir } from '../middleware/upload.js';
import { uploadAvatarToCloudinary, deleteCloudinaryAvatar } from '../middleware/upload.js';

const removeOldAvatar = async (avatar, publicId) => {
  if (publicId) {
    await deleteCloudinaryAvatar(publicId);
  } else if (avatar?.startsWith('/uploads/')) {
    fs.unlink(path.join(uploadsDir, path.basename(avatar)), () => {});
  } else if (avatar?.includes('res.cloudinary.com')) {
    // Legacy/fallback cleanup for Cloudinary URLs that predate avatarPublicId.
    const match = avatar.match(/\/upload\/v\d+\/(.+?)(?:\.\w+)?$/);
    if (match?.[1]) await deleteCloudinaryAvatar(match[1]);
  }
};

export const updateProfile = asyncHandler(async (req, res) => {
  const { name, email, phone } = req.body;
  if (email !== req.user.email && (await User.exists({ email, _id: { $ne: req.user._id } })))
    throw new AppError('Email is already in use', 409);
  Object.assign(req.user, { name, email, phone: phone || '' });
  await req.user.save();
  logActivity(req.user._id, 'updated', 'user', req.user._id, `${req.user.name} updated their profile`);
  res.json({ success: true, user: userPayload(req.user) });
});

export const changePassword = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select('+password');
  if (!(await user.matchPassword(req.body.currentPassword))) throw new AppError('Current password is incorrect', 400);
  user.password = req.body.newPassword;
  await user.save();
  res.json({ success: true, message: 'Password changed successfully' });
});

export const updateAvatar = asyncHandler(async (req, res) => {
  if (!req.file) throw new AppError('Please choose an image', 400);
  const uploaded = await uploadAvatarToCloudinary(req.file);
  await removeOldAvatar(req.user.avatar, req.user.avatarPublicId);
  req.user.avatar = uploaded.url;
  req.user.avatarPublicId = uploaded.publicId;
  await req.user.save();
  res.json({ success: true, user: userPayload(req.user) });
});

export const removeAvatar = asyncHandler(async (req, res) => {
  await removeOldAvatar(req.user.avatar, req.user.avatarPublicId);
  req.user.avatar = '';
  req.user.avatarPublicId = '';
  await req.user.save();
  res.json({ success: true, user: userPayload(req.user) });
});

export const listUsers = asyncHandler(async (req, res) => {
  const data = await User.find().select('name email avatar role').sort({ name: 1 });
  res.json({ success: true, data });
});
