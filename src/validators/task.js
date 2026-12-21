import { body } from 'express-validator';

export const taskRules = [
  body('title').trim().notEmpty().withMessage('Title is required').isLength({ max: 120 }),
  body('description').optional().isLength({ max: 1000 }),
  body('status').optional().isIn(['pending', 'in-progress', 'completed']).withMessage('Invalid status'),
  body('priority').optional().isIn(['low', 'medium', 'high']).withMessage('Invalid priority'),
  body('dueDate').optional({ values: 'falsy' }).isISO8601().withMessage('Invalid due date'),
  body('assignedTo').optional({ values: 'falsy' }).isMongoId().withMessage('Invalid assignee'),
  body('customer').optional({ values: 'falsy' }).isMongoId().withMessage('Invalid customer'),
];
