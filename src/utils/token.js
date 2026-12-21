import jwt from 'jsonwebtoken';

export const signToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '7d' });

export const userPayload = (u) => ({
  _id: u._id, name: u.name, email: u.email, role: u.role, phone: u.phone, avatar: u.avatar,
});
