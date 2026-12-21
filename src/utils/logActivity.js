import ActivityLog from '../models/ActivityLog.js';

export const logActivity = (user, action, entity, entityId, description) =>
  ActivityLog.create({ user, action, entity, entityId, description }).catch(() => {});
