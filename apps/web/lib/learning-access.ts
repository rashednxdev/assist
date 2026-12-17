import { EXAM_PREP_MODULE_CODES, isHostUser } from '@ibas/shared-constants';
import type { MeUser } from '@/lib/auth';
import { isPlatformAdmin } from '@/lib/capabilities';

/**
 * Codes that open the web Home hub / product routes.
 * Salary is separate and always available to signed-in users.
 */
export const LEARNING_ACCESS_CODES = [
  ...EXAM_PREP_MODULE_CODES,
  'QOTD',
  'EXAM_ROUTINE',
  'LIVE_STREAM',
  'QUESTION_EDIT',
] as const;

export type LearningAccessCode = (typeof LEARNING_ACCESS_CODES)[number];

/** Signed-in landing page (formerly `/learning`). */
export const LEARNING_HOME = '/home';
export const HOME_PATH = LEARNING_HOME;
export const SALARY_HOME = '/salary';

/** Paths every signed-in user may open without Home/product grant. */
const PUBLIC_SIGNED_IN_PREFIXES = ['/salary', '/settings', '/packages', '/forms'] as const;

/** Product routes — require grant (or platform admin / content staff). `/learning` kept for legacy redirects. */
const LEARNING_ROUTE_PREFIXES = [
  '/home',
  '/learning',
  '/books',
  '/questions',
  '/exams',
  '/papers',
  '/qotd',
  '/exam-week',
  '/exam-routine',
  '/marathon',
  '/user-questions',
  '/live',
  '/live-room',
  '/progress',
] as const;

function pathMatches(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

export function isLearningAccessCode(code: string): boolean {
  return (LEARNING_ACCESS_CODES as readonly string[]).includes(code);
}

/**
 * Learning hub and Learning routes: platform admin, content staff, or an explicit
 * can_read grant / package entitlement on any Learning code.
 */
export function hasLearningWebAccess(
  user: Pick<MeUser, 'is_super_admin' | 'user_type' | 'module_access'> | null | undefined,
): boolean {
  if (!user) return false;
  if (isPlatformAdmin(user) || isHostUser(user)) return true;
  const grants = user.module_access ?? [];
  return grants.some((g) => {
    if (g.source === 'package') return false;
    if (!isLearningAccessCode(g.module_code)) return false;
    if (g.can_create || g.can_update || g.can_delete || g.can_publish || g.can_grade) return true;
    return g.can_read === true;
  });
}

/** Signed-in user with Salary only (no Learning grant). */
export function isSalaryOnlyUser(
  user: Pick<MeUser, 'is_super_admin' | 'user_type' | 'module_access'> | null | undefined,
): boolean {
  return !!user && !hasLearningWebAccess(user);
}

/** Host live nav/page: LIVE_STREAM create/update/publish, or platform admin. */
export function canHostLive(
  user: Pick<MeUser, 'is_super_admin' | 'user_type' | 'module_access'> | null | undefined,
): boolean {
  if (!user) return false;
  if (isPlatformAdmin(user) || isHostUser(user)) return true;
  return (user.module_access ?? []).some(
    (g) => g.module_code === 'LIVE_STREAM' && (g.can_create || g.can_update || g.can_publish),
  );
}

/** Every signed-in user lands on Home after login; access to each module is checked on its own page. */
export function homePathFor(
  _user?: Pick<MeUser, 'is_super_admin' | 'user_type' | 'module_access'> | null,
): string {
  return LEARNING_HOME;
}

export function isPublicSignedInPath(pathname: string): boolean {
  return PUBLIC_SIGNED_IN_PREFIXES.some((p) => pathMatches(pathname, p));
}

export function isLearningRoute(pathname: string): boolean {
  return LEARNING_ROUTE_PREFIXES.some((p) => pathMatches(pathname, p));
}

/** A Learning module screen, not the hub. Back returns to the previous module, as on mobile. */
export function isLearningModulePath(pathname: string): boolean {
  if (pathname === LEARNING_HOME) return false;
  return isLearningRoute(pathname);
}

/** @deprecated Use isPublicSignedInPath */
export function salaryOnlyAllows(pathname: string): boolean {
  return isPublicSignedInPath(pathname);
}
