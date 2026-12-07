import type { User } from '@tt/shared';
import { and, eq } from 'drizzle-orm';
import type { Db } from '../db/client.ts';
import { projectMembers, projects } from '../db/schema/index.ts';
import { forbidden, notFound } from '../errors.ts';

export function requireAdmin(user: User): void {
  if (user.role !== 'admin') throw forbidden();
}

export interface ProjectAccess {
  /** Admins, members, and everyone for public projects. */
  canSee: boolean;
  /** Admins and the project's managers. */
  canManage: boolean;
}

/** What `user` may do with one project. Throws 404 if it doesn't exist OR the user can't see it. */
export async function projectAccess(db: Db, user: User, projectId: string): Promise<ProjectAccess> {
  const [row] = await db
    .select({
      isPublic: projects.isPublic,
      memberId: projectMembers.userId,
      isManager: projectMembers.isManager,
    })
    .from(projects)
    .leftJoin(
      projectMembers,
      and(eq(projectMembers.projectId, projects.id), eq(projectMembers.userId, user.id)),
    )
    .where(eq(projects.id, projectId));

  const isAdmin = user.role === 'admin';
  const canSee = !!row && (isAdmin || row.isPublic || row.memberId !== null);
  // 404, not 403, for private projects: don't confirm that a hidden project exists.
  if (!row || !canSee) throw notFound('Project not found');
  return { canSee, canManage: isAdmin || row.isManager === true };
}
