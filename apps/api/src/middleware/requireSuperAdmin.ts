import type { Response, NextFunction } from 'express';
import type { AuthRequest } from './auth.js';
import { forbidden, unauthorized } from '../shared/errors/AppError.js';

/** Super tier only: `is_super_admin` or `system_admin` (not regular `admin`). */
export function requireSuperAdmin(req: AuthRequest, _res: Response, next: NextFunction): void {
  if (!req.user) {
    next(unauthorized());
    return;
  }
  if (req.user.status !== 'active') {
    next(forbidden('Account is not active'));
    return;
  }
  if (req.user.is_super_admin || req.user.user_type === 'system_admin') {
    next();
    return;
  }
  next(forbidden('Super admin access required'));
}
