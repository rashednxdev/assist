import { isHostUser, moduleAccessGroup } from '@ibas/shared-constants';
import type { ModuleAccessGrant, ModuleStop } from '@ibas/shared-types';
import type { MeUser } from '@/lib/auth';
import type { NavGroup, NavItem } from '@/components/layout/nav-config';
import {
  moduleAccessNavItem,
  navGroups,
  userManageByGrantNavItem,
  userManageNavItem,
} from '@/components/layout/nav-config';

/** iBAS office workflow modules (seeded in setup-data). Kept for WORKFLOW nav checks only. */
export const OFFICE_MODULE_CODES = [
  'BUDGET_PREP',
  'BUDGET_EXEC',
  'ACCOUNTING',
  'GL',
  'BILL',
  'REPORTING',
  'HR',
  'ESERVICE',
] as const;

export type OfficeModuleCode = (typeof OFFICE_MODULE_CODES)[number];

export function isSuperAdmin(user: Pick<MeUser, 'is_super_admin' | 'user_type'> | null): boolean {
  return !!user && (user.is_super_admin || user.user_type === 'system_admin');
}

export function isPlatformAdmin(user: Pick<MeUser, 'is_super_admin' | 'user_type'> | null): boolean {
  return !!user && (isSuperAdmin(user) || user.user_type === 'admin');
}

export function hasActiveWorkflowRole(user: Pick<MeUser, 'workflow_roles'> | null): boolean {
  return !!user?.workflow_roles.some((r) => r.is_active);
}

function grantFor(
  grants: ModuleAccessGrant[],
  moduleCode: string,
): ModuleAccessGrant | undefined {
  return grants.find((g) => g.module_code === moduleCode);
}

/** Open after an admin grants Learning. Free live is open; paid package classes need enrollment. */
export const FREE_LEARNING_MODULE_CODES = ['QOTD', 'EXAM_ROUTINE', 'LIVE_STREAM'] as const;

export function isFreeLearningModule(code: string): boolean {
  return (FREE_LEARNING_MODULE_CODES as readonly string[]).includes(code);
}

export function findModuleStop(stops: ModuleStop[], code: string): ModuleStop | undefined {
  return stops.find((s) => s.module_code === code);
}

/** Centrally stopped for everyone unless this user's grant has bypass_stop. */
export function isModuleEffectivelyStopped(
  stops: ModuleStop[],
  grants: ModuleAccessGrant[],
  code: string,
): boolean {
  if (!findModuleStop(stops, code)) return false;
  return !grants.some((g) => g.module_code === code && g.can_read && g.bypass_stop);
}

export type LearningAccess =
  | { state: 'open' }
  | { state: 'stopped'; reason?: string }
  | { state: 'unpaid' }
  | { state: 'denied' };

/** Package tab that sells a module, or null when no package opens it. */
export function packageTabFor(code: string): 'exam_prep' | 'basic' | null {
  return moduleAccessGroup(code);
}

/**
 * Same order as the API: stopped → free → bought package → legacy (admin-marked paid + grant).
 * "unpaid" means the user should buy a package. Admins always open.
 */
export function learningModuleAccess(user: MeUser, code: string): LearningAccess {
  if (isPlatformAdmin(user)) return { state: 'open' };
  const grants = user.module_access ?? [];
  const stops = user.module_stops ?? [];
  if (isModuleEffectivelyStopped(stops, grants, code)) {
    return { state: 'stopped', reason: findModuleStop(stops, code)?.stopped_reason };
  }
  if (isHostUser(user)) return { state: 'open' };
  if (
    grants.some(
      (g) =>
        g.module_code === code &&
        (g.can_create || g.can_update || g.can_delete || g.can_publish || g.can_grade),
    )
  ) {
    return { state: 'open' };
  }
  const shell = grants.some(
    (g) =>
      g.can_read &&
      g.source !== 'package' &&
      (isFreeLearningModule(g.module_code) || packageTabFor(g.module_code) != null),
  );
  if (!shell) return { state: 'denied' };
  if (isFreeLearningModule(code)) return { state: 'open' };
  const mine = grants.filter((g) => g.module_code === code && g.can_read);
  if (mine.some((g) => g.source === 'package')) return { state: 'open' };
  if (packageTabFor(code)) return { state: 'unpaid' };
  return { state: 'denied' };
}

export function hasModuleRead(grants: ModuleAccessGrant[], moduleCode: string): boolean {
  return grantFor(grants, moduleCode)?.can_read === true;
}

export function hasModuleCreate(grants: ModuleAccessGrant[], moduleCode: string): boolean {
  const g = grantFor(grants, moduleCode);
  return g?.can_create === true || g?.can_update === true;
}

type QuestionsUser = Pick<MeUser, 'is_super_admin' | 'user_type' | 'module_access'> | null;

/** Admins, or users an admin allowed onto the Questions page (QUESTIONS grant with create/update). */
export function canManageQuestions(user: QuestionsUser): boolean {
  return isPlatformAdmin(user) || (!!user && hasModuleCreate(user.module_access ?? [], 'QUESTIONS'));
}

/** Trash / restore / permanent delete: admins, or a QUESTIONS grant with delete. */
export function canDeleteQuestions(user: QuestionsUser): boolean {
  return isPlatformAdmin(user) || grantFor(user?.module_access ?? [], 'QUESTIONS')?.can_delete === true;
}

export function hasOfficeModuleRead(grants: ModuleAccessGrant[]): boolean {
  return grants.some(
    (g) => g.can_read && OFFICE_MODULE_CODES.includes(g.module_code as OfficeModuleCode),
  );
}

export function canSeeNavItem(
  user: MeUser,
  grants: ModuleAccessGrant[],
  item: NavItem,
): boolean {
  if (isSuperAdmin(user)) return true;

  if (item.requireWorkflowRole && !hasActiveWorkflowRole(user)) return false;

  if (item.requireSuperAdmin && !isSuperAdmin(user)) return false;

  if (item.requirePlatformAdmin && !isPlatformAdmin(user)) return false;

  if (item.anyModuleCodes) {
    return isPlatformAdmin(user) || item.anyModuleCodes.some((code) => hasModuleRead(grants, code));
  }

  if (!item.moduleCode) return true;

  // Users administration is never available to applicant accounts.
  if (item.moduleCode === 'USER') {
    if (user.user_type === 'applicant') return false;
    if (isPlatformAdmin(user)) return true;
    return (
      hasModuleRead(grants, 'USER') ||
      hasModuleCreate(grants, 'USER')
    );
  }

  if (item.requireCreate) {
    return hasModuleCreate(grants, item.moduleCode);
  }

  if (item.moduleCode === 'WORKFLOW') {
    return hasModuleRead(grants, 'WORKFLOW') || hasOfficeModuleRead(grants);
  }

  return hasModuleRead(grants, item.moduleCode);
}

/** Primary route per module — only these use the module display name in the sidebar. */
const MODULE_PRIMARY_HREF: Record<string, string> = {
  BOOKS: '/books',
  QUESTIONS: '/questions',
  EXAM: '/exams',
  PAPER: '/papers',
  WORKFLOW: '/guided-tasks',
  PENSION: '/pension',
  USER: '/admin/users',
  SETUP: '/admin/setup/modules',
  AUDIT: '/admin/audit',
};

export function resolveNavLabel(item: NavItem, grants: ModuleAccessGrant[]): string {
  if (!item.moduleCode) return item.label;
  const grant = grantFor(grants, item.moduleCode);
  if (!grant) return item.label;
  if (MODULE_PRIMARY_HREF[item.moduleCode] === item.href) {
    return grant.module_name_en;
  }
  return item.label;
}

export function buildVisibleNav(
  user: MeUser,
  grants: ModuleAccessGrant[],
  groups: NavGroup[],
): NavGroup[] {
  return groups
    .map((group) => {
      if (group.adminOnly && !isSuperAdmin(user)) {
        const items = group.items
          .filter((item) => canSeeNavItem(user, grants, item))
          .map((item) => ({ ...item, label: resolveNavLabel(item, grants) }));
        if (items.length === 0) return null;
        return { ...group, items };
      }

      const items = group.items
        .filter((item) => canSeeNavItem(user, grants, item))
        .map((item) => ({ ...item, label: resolveNavLabel(item, grants) }));
      if (items.length === 0) return null;
      return { ...group, items };
    })
    .filter((g): g is NavGroup => g !== null);
}

/** Compose admin nav: User manage + Module access only when the role warrants them. */
export function adminNavGroupsFor(user: MeUser): NavGroup[] {
  const grants = user.module_access ?? [];
  const groups: NavGroup[] = navGroups.map((g) => ({
    title: g.title,
    adminOnly: g.adminOnly,
    items: [...g.items],
  }));
  const adminGroup = groups.find((g) => g.title === 'Administration');
  if (adminGroup) {
    const head: NavItem[] = [];
    if (isPlatformAdmin(user)) {
      head.push(userManageNavItem, moduleAccessNavItem);
    } else if (canSeeNavItem(user, grants, userManageByGrantNavItem)) {
      head.push(userManageByGrantNavItem);
    }
    adminGroup.items = [...head, ...adminGroup.items];
  }
  return buildVisibleNav(user, grants, groups);
}
