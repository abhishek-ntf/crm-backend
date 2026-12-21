import Task from '../models/Task.js';
import User from '../models/User.js';
import Customer from '../models/Customer.js';
import AppError from '../utils/AppError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { logActivity } from '../utils/logActivity.js';
import { getPagination, pageMeta, escapeRegex } from '../utils/pagination.js';

const FIELDS = ['title', 'description', 'status', 'priority', 'dueDate', 'assignedTo', 'customer'];
const populate = [{ path: 'assignedTo', select: 'name avatar' }, { path: 'customer', select: 'name' }];

const clean = async (body) => {
  const data = {};
  for (const f of FIELDS) if (body[f] !== undefined) data[f] = body[f] === '' ? null : body[f];
  if (data.assignedTo && !(await User.exists({ _id: data.assignedTo }))) throw new AppError('Assignee not found', 400);
  if (data.customer && !(await Customer.exists({ _id: data.customer }))) throw new AppError('Customer not found', 400);
  return data;
};

export const listTasks = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);
  const filter = {};
  if (['pending', 'in-progress', 'completed'].includes(req.query.status)) filter.status = req.query.status;
  if (['low', 'medium', 'high'].includes(req.query.priority)) filter.priority = req.query.priority;
  if (typeof req.query.assignedTo === 'string' && /^[a-f\d]{24}$/i.test(req.query.assignedTo)) filter.assignedTo = req.query.assignedTo;
  if (req.query.search) filter.title = new RegExp(escapeRegex(String(req.query.search).trim()), 'i');
  const [data, total] = await Promise.all([
    Task.find(filter).populate(populate).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Task.countDocuments(filter),
  ]);
  res.json({ success: true, data, pagination: pageMeta(page, limit, total) });
});

export const getTask = asyncHandler(async (req, res) => {
  const task = await Task.findById(req.params.id).populate(populate);
  if (!task) throw new AppError('Task not found', 404);
  res.json({ success: true, data: task });
});

export const createTask = asyncHandler(async (req, res) => {
  const task = await Task.create({ ...(await clean(req.body)), createdBy: req.user._id });
  await task.populate(populate);
  logActivity(req.user._id, 'created', 'task', task._id, `Created task "${task.title}"`);
  res.status(201).json({ success: true, data: task });
});

export const updateTask = asyncHandler(async (req, res) => {
  const task = await Task.findByIdAndUpdate(req.params.id, await clean(req.body), {
    new: true, runValidators: true,
  }).populate(populate);
  if (!task) throw new AppError('Task not found', 404);
  logActivity(req.user._id, 'updated', 'task', task._id, `Updated task "${task.title}"`);
  res.json({ success: true, data: task });
});

export const deleteTask = asyncHandler(async (req, res) => {
  const task = await Task.findByIdAndDelete(req.params.id);
  if (!task) throw new AppError('Task not found', 404);
  logActivity(req.user._id, 'deleted', 'task', task._id, `Deleted task "${task.title}"`);
  res.json({ success: true, message: 'Task deleted' });
});
