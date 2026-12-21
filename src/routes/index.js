import { Router } from 'express';
import authRoutes from './auth.js';
import { protect } from '../middleware/auth.js';
import { blockInDemo } from '../middleware/demo.js';
import validate from '../middleware/validate.js';
import { uploadAvatar } from '../middleware/upload.js';
import { idRule, customerRules } from '../validators/customer.js';
import { taskRules } from '../validators/task.js';
import { profileRules, passwordRules } from '../validators/settings.js';
import * as customers from '../controllers/customers.js';
import * as tasks from '../controllers/tasks.js';
import * as settings from '../controllers/settings.js';
import { getStats } from '../controllers/dashboard.js';

const router = Router();
router.use('/auth', authRoutes);

router.use(['/dashboard', '/customers', '/tasks', '/users', '/settings'], protect); // all of these require a valid JWT

router.get('/dashboard/stats', getStats);

router.get('/customers/options', customers.customerOptions);
router.route('/customers').get(customers.listCustomers).post(customerRules, validate, customers.createCustomer);
router.route('/customers/:id')
  .get(idRule, validate, customers.getCustomer)
  .put(idRule, customerRules, validate, customers.updateCustomer)
  .delete(idRule, validate, customers.deleteCustomer);

router.route('/tasks').get(tasks.listTasks).post(taskRules, validate, tasks.createTask);
router.route('/tasks/:id')
  .get(idRule, validate, tasks.getTask)
  .put(idRule, taskRules, validate, tasks.updateTask)
  .delete(idRule, validate, tasks.deleteTask);

router.get('/users', settings.listUsers);
router.put('/settings/profile', profileRules, validate, settings.updateProfile);
router.put('/settings/password', blockInDemo, passwordRules, validate, settings.changePassword);
router.put('/settings/avatar', blockInDemo, uploadAvatar, settings.updateAvatar);
router.delete('/settings/avatar', blockInDemo, settings.removeAvatar);

export default router;
