import 'dotenv/config';
import mongoose from 'mongoose';
import User from '../models/User.js';
import Customer from '../models/Customer.js';
import Task from '../models/Task.js';
import ActivityLog from '../models/ActivityLog.js';
import { PRODUCTION } from '../config/production.js';

if (PRODUCTION && !process.argv.includes('--force')) {
  console.error('Refusing to seed in production without --force (this deletes existing data).');
  process.exit(1);
}

const DEMO_ADMIN = { name: 'Demo Admin', email: 'admin@example.com', password: 'Admin@123', role: 'admin' };
const DEMO_STAFF = { name: 'Sarah Miller', email: 'staff@example.com', password: 'Staff@123', role: 'staff' };

const people = [
  ['Olivia Bennett', 'Northwind Traders'], ['Liam Carter', 'Bluepeak Labs'], ['Emma Rodriguez', 'Sunrise Dental'],
  ['Noah Patel', 'Orbit Logistics'], ['Ava Thompson', 'Greenleaf Studio'], ['William Nguyen', 'Atlas Fitness'],
  ['Sophia Kim', 'Lumen Analytics'], ['James Wilson', 'Harbor Coffee Co.'], ['Isabella Garcia', 'Pixel Forge'],
  ['Benjamin Lee', 'Summit Realty'], ['Mia Anderson', 'Cobalt Systems'], ['Lucas Martin', 'Redwood Legal'],
  ['Charlotte Davis', 'Nimbus Cloud'], ['Henry Clark', 'Oakline Furniture'], ['Amelia Lewis', 'Bright Minds Academy'],
  ['Alexander Hall', 'Vertex Motors'], ['Harper Young', 'Silverline Travel'], ['Daniel Allen', 'Quartz Finance'],
  ['Evelyn King', 'Meadow Organics'], ['Michael Scott', 'Dunder Paper Supply'], ['Abigail Wright', 'Helix Biotech'],
  ['Ethan Baker', 'Ironclad Security'], ['Ella Turner', 'Maple Bakery'], ['Jack Hughes', 'Zenith Print'],
  ['Grace Morgan', 'Coral Bay Resort'],
].map(([name, company]) => ({ name, company }));

// months-ago per customer: gives a realistic, uneven growth curve on the dashboard chart
const MONTH_OFFSETS = [11, 11, 10, 9, 9, 8, 8, 8, 7, 6, 6, 5, 5, 5, 4, 4, 3, 3, 3, 2, 2, 1, 1, 1, 0];
const statuses = ['active', 'active', 'lead', 'inactive', 'active', 'lead'];
const monthsAgo = (m, day = 5) => {
  const d = new Date();
  d.setUTCMonth(d.getUTCMonth() - m, day);
  d.setUTCHours(10, 0, 0, 0);
  return d;
};
const daysFromNow = (n) => new Date(Date.now() + n * 86400000);

const run = async () => {
  await mongoose.connect(process.env.MONGO_URI);
  await Promise.all([User.deleteMany(), Customer.deleteMany(), Task.deleteMany(), ActivityLog.deleteMany()]);

  const admin = await User.create(DEMO_ADMIN);
  const staff = await User.create(DEMO_STAFF);

  const customers = await Customer.insertMany(
    people.map((p, i) => {
      const created = monthsAgo(MONTH_OFFSETS[i % MONTH_OFFSETS.length], 3 + ((i * 7) % 22));
      const slug = p.name.toLowerCase().replace(/[^a-z]+/g, '.');
      return {
        ...p,
        email: `${slug}@example.com`,
        phone: `+1 555 01${String(10 + i).padStart(2, '0')}`,
        address: `${100 + i * 7} Market Street, Springfield`,
        status: statuses[i % statuses.length],
        notes: i % 3 === 0 ? 'Prefers email contact. Interested in the annual plan.' : '',
        createdBy: i % 2 ? admin._id : staff._id,
        createdAt: created,
        updatedAt: created,
      };
    }),
    { timestamps: false }
  );

  const taskDefs = [
    ['Send onboarding pack', 'pending', 'high', 2], ['Follow-up call', 'in-progress', 'medium', 1],
    ['Prepare quarterly proposal', 'in-progress', 'high', 4], ['Update contract terms', 'pending', 'medium', 7],
    ['Schedule product demo', 'completed', 'low', -3], ['Collect feedback survey', 'completed', 'medium', -6],
    ['Renewal reminder', 'pending', 'high', 3], ['Invoice reconciliation', 'completed', 'high', -10],
    ['Add new lead to newsletter', 'completed', 'low', -2], ['Review support tickets', 'in-progress', 'medium', 5],
    ['Plan account review meeting', 'pending', 'low', 10], ['Send pricing sheet', 'completed', 'medium', -1],
    ['Resolve billing question', 'pending', 'high', 0], ['Prepare case study', 'in-progress', 'low', 14],
    ['Confirm shipping details', 'completed', 'medium', -4],
  ];
  const tasks = await Task.insertMany(
    taskDefs.map(([title, status, priority, due], i) => ({
      title, status, priority,
      description: `Demo task for ${customers[i].name}.`,
      dueDate: daysFromNow(due),
      assignedTo: i % 2 ? staff._id : admin._id,
      customer: customers[i]._id,
      createdBy: admin._id,
    }))
  );

  const logs = [
    ...customers.slice(-5).map((c) => ({ user: admin._id, action: 'created', entity: 'customer', entityId: c._id, description: `Added customer ${c.name}` })),
    ...tasks.slice(0, 4).map((t) => ({ user: staff._id, action: 'created', entity: 'task', entityId: t._id, description: `Created task "${t.title}"` })),
    { user: admin._id, action: 'login', entity: 'user', entityId: admin._id, description: 'Demo Admin logged in' },
  ];
  const now = Date.now();
  await ActivityLog.insertMany(logs.map((l, i) => ({ ...l, createdAt: new Date(now - i * 3600000 * 3), updatedAt: new Date(now - i * 3600000 * 3) })), { timestamps: false });

  console.log(`Seeded: 2 users, ${customers.length} customers, ${tasks.length} tasks, ${logs.length} activities`);
  console.log(`\nDemo admin login\n  Email:    ${DEMO_ADMIN.email}\n  Password: ${DEMO_ADMIN.password}`);
  console.log(`Demo staff login\n  Email:    ${DEMO_STAFF.email}\n  Password: ${DEMO_STAFF.password}`);
  await mongoose.disconnect();
};

run().catch((e) => { console.error('Seed failed:', e.message); process.exit(1); });
