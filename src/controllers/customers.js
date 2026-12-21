import Customer from '../models/Customer.js';
import Task from '../models/Task.js';
import AppError from '../utils/AppError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { logActivity } from '../utils/logActivity.js';
import { getPagination, pageMeta, escapeRegex } from '../utils/pagination.js';

const FIELDS = ['name', 'email', 'phone', 'company', 'address', 'status', 'notes'];
const pick = (src) => Object.fromEntries(FIELDS.filter((f) => src[f] !== undefined).map((f) => [f, src[f]]));

export const listCustomers = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);
  const filter = {};
  if (['active', 'inactive', 'lead'].includes(req.query.status)) filter.status = req.query.status;
  if (req.query.search) {
    const rx = new RegExp(escapeRegex(String(req.query.search).trim()), 'i');
    filter.$or = [{ name: rx }, { email: rx }, { company: rx }, { phone: rx }];
  }
  const sortable = { name: 'name', createdAt: 'createdAt', status: 'status' };
  const sortKey = sortable[req.query.sortBy] || 'createdAt';
  const sortDir = req.query.order === 'asc' ? 1 : -1;
  const [data, total] = await Promise.all([
    Customer.find(filter).sort({ [sortKey]: sortDir }).skip(skip).limit(limit),
    Customer.countDocuments(filter),
  ]);
  res.json({ success: true, data, pagination: pageMeta(page, limit, total) });
});

// Lightweight list used by the task form dropdown
export const customerOptions = asyncHandler(async (req, res) => {
  const data = await Customer.find().select('name').sort({ name: 1 }).limit(500);
  res.json({ success: true, data });
});

export const getCustomer = asyncHandler(async (req, res) => {
  const customer = await Customer.findById(req.params.id).populate('createdBy', 'name');
  if (!customer) throw new AppError('Customer not found', 404);
  const tasks = await Task.find({ customer: customer._id })
    .populate('assignedTo', 'name').sort({ createdAt: -1 }).limit(20);
  res.json({ success: true, data: customer, tasks });
});

export const createCustomer = asyncHandler(async (req, res) => {
  const customer = await Customer.create({ ...pick(req.body), createdBy: req.user._id });
  logActivity(req.user._id, 'created', 'customer', customer._id, `Added customer ${customer.name}`);
  res.status(201).json({ success: true, data: customer });
});

export const updateCustomer = asyncHandler(async (req, res) => {
  const customer = await Customer.findByIdAndUpdate(req.params.id, pick(req.body), {
    new: true, runValidators: true,
  });
  if (!customer) throw new AppError('Customer not found', 404);
  logActivity(req.user._id, 'updated', 'customer', customer._id, `Updated customer ${customer.name}`);
  res.json({ success: true, data: customer });
});

export const deleteCustomer = asyncHandler(async (req, res) => {
  const customer = await Customer.findByIdAndDelete(req.params.id);
  if (!customer) throw new AppError('Customer not found', 404);
  await Task.updateMany({ customer: customer._id }, { $unset: { customer: 1 } });
  logActivity(req.user._id, 'deleted', 'customer', customer._id, `Deleted customer ${customer.name}`);
  res.json({ success: true, message: 'Customer deleted' });
});
