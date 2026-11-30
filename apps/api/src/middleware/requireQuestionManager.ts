import type { Response, NextFunction, RequestHandler } from 'express';
import type { AuthRequest } from './auth.js';
import { forbidden, unauthorized } from '../shared/errors/AppError.js';
import { UserModuleAccess } from '../domains/users/models/UserModuleAccess.model.js';

export type QuestionManagePermission = 'can_create' | 'can_update' | 'can_delete' | 'can_publish';

/** Opens the web Questions management page — same rule as its nav item (create or update). */
const PAGE_ACCESS: QuestionManagePermission[] = ['can_create', 'can_update'];

function isAdmin(user: AuthRequest['user']): boolean {
  return !!user && (user.is_super_admin || user.user_type === 'system_admin' || user.user_type === 'admin');
}

/**
 * Admin-granted QUESTIONS access (Admin → Users → module access). Unlike learner access this is a
 * staff grant, so it needs no package or payment; it does respect revocation and expiry.
 */
export async function hasQuestionsGrant(
  userId: string,
  permissions: QuestionManagePermission[] = PAGE_ACCESS,
): Promise<boolean> {
  const grant = await UserModuleAccess.exists({
    user_id: userId,
    module_code: 'QUESTIONS',
    is_active: true,
    $and: [
      { $or: permissions.map((p) => ({ [p]: true })) },
      { $or: [{ expires_at: null }, { expires_at: { $gt: new Date() } }] },
    ],
  });
  return Boolean(grant);
}

/** Admins, or users an admin allowed onto the Questions page — they manage questions like an admin. */
export async function isQuestionManager(user: AuthRequest['user']): Promise<boolean> {
  if (!user || user.status !== 'active') return false;
  return isAdmin(user) || hasQuestionsGrant(user.id);
}

/**
 * Admin-only question actions, opened to users whose QUESTIONS grant has any of `permissions`.
 * `fallback` keeps an existing gate working (e.g. the mobile Question Update module).
 */
export function requireQuestionManager(
  permissions: QuestionManagePermission[] = PAGE_ACCESS,
  fallback?: RequestHandler,
): RequestHandler {
  return async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    if (!req.user) {
      next(unauthorized());
      return;
    }
    if (req.user.status !== 'active') {
      next(forbidden('Account is not active'));
      return;
    }
    try {
      if (isAdmin(req.user) || (await hasQuestionsGrant(req.user.id, permissions))) {
        next();
        return;
      }
    } catch (err) {
      next(err);
      return;
    }
    if (fallback) {
      void fallback(req, res, next);
      return;
    }
    next(forbidden('You do not have access to this action. Ask an admin to grant Questions access.'));
  };
}

/** Lets question managers use a lookup route (e.g. book pickers in the question editor) behind another gate. */
export function orQuestionManager(gate: RequestHandler): RequestHandler {
  return async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (await isQuestionManager(req.user)) {
        next();
        return;
      }
    } catch (err) {
      next(err);
      return;
    }
    void gate(req, res, next);
  };
}
