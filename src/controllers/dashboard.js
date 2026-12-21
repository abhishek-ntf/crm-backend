import Customer from '../models/Customer.js';
import Task from '../models/Task.js';
import ActivityLog from '../models/ActivityLog.js';
import asyncHandler from '../utils/asyncHandler.js';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const getStats = asyncHandler(async (req, res) => {
  const now = new Date();
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11, 1));

  const [totalCustomers, totalTasks, completedTasks, pendingTasks, inProgressTasks, growthRaw, before, activities] =
    await Promise.all([
      Customer.countDocuments(),
      Task.countDocuments(),
      Task.countDocuments({ status: 'completed' }),
      Task.countDocuments({ status: 'pending' }),
      Task.countDocuments({ status: 'in-progress' }),
      Customer.aggregate([
        { $match: { createdAt: { $gte: start } } },
        { $group: { _id: { y: { $year: '$createdAt' }, m: { $month: '$createdAt' } }, count: { $sum: 1 } } },
      ]),
      Customer.countDocuments({ createdAt: { $lt: start } }),
      ActivityLog.find().populate('user', 'name avatar').sort({ createdAt: -1 }).limit(8),
    ]);

  const map = new Map(growthRaw.map((g) => [`${g._id.y}-${g._id.m}`, g.count]));
  let running = before;
  const customerGrowth = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + i, 1));
    const added = map.get(`${d.getUTCFullYear()}-${d.getUTCMonth() + 1}`) || 0;
    running += added;
    return { month: `${MONTHS[d.getUTCMonth()]} ${String(d.getUTCFullYear()).slice(2)}`, added, total: running };
  });

  res.json({
    success: true,
    data: {
      totalCustomers, totalTasks, completedTasks, pendingTasks, inProgressTasks,
      customerGrowth, recentActivities: activities,
    },
  });
});
