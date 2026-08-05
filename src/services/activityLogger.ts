/**
 * DOLE ENERGY LOG MONITORING SCANNER
 * Activity Audit Logger Service
 */

import { ActivityLog } from '../types/energy';
import { MockDb } from '../data/mockDb';

export function logActivity(
  userIdOrObject: string | Omit<ActivityLog, 'id' | 'created_at'>,
  userName?: string,
  action?: string,
  entityType?: string,
  metadata?: Record<string, any>,
  processingMethod?: 'Local OCR' | 'AI OCR' | 'Manual Entry' | 'System',
  status?: 'Success' | 'Failed'
): void {
  if (typeof userIdOrObject === 'object') {
    MockDb.addActivityLog(userIdOrObject);
  } else {
    MockDb.addActivityLog({
      user_id: userIdOrObject,
      user_name: userName || 'System User',
      action: action || 'ACTION',
      entity_type: entityType || 'GENERAL',
      metadata: metadata || {},
      processing_method: processingMethod || 'System',
      status: status || 'Success'
    });
  }
}
