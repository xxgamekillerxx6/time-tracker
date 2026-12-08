import {
  createProjectInput,
  createTaskInput,
  memberInput,
  updateProjectInput,
  updateTaskInput,
  type Project,
} from '@tt/shared';
import { and, eq, isNotNull, or } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { projectAccess, requireAdmin } from '../auth/permissions.ts';
import { projectMembers, projects, tasks } from '../db/schema/index.ts';
import type { Deps } from '../deps.ts';
import { forbidden, notFound } from '../errors.ts';
import { idParams, memberParams } from './params.ts';

const projectColumns = {
  id: projects.id,
  name: projects.name,
  clientId: projects.clientId,
  color: projects.color,
  billable: projects.billable,
  isPublic: projects.isPublic,
  archived: projects.archived,
};

const taskColumns = {
  id: tasks.id,
  projectId: tasks.projectId,
  name: tasks.name,
  done: tasks.done,
  archived: tasks.archived,
};

export async function projectRoutes(app: FastifyInstance, { db }: Deps) {
  // ---------- projects ----------

  app.get('/projects', async (request): Promise<Project[]> => {
    const me = request.user;
    const isAdmin = me.role === 'admin';
    const rows = await db
      .select({
        ...projectColumns,
        memberId: projectMembers.userId,
        isManager: projectMembers.isManager,
      })
      .from(projects)
      // Join only MY membership row (if any) for each project.
      .leftJoin(
        projectMembers,
        and(eq(projectMembers.projectId, projects.id), eq(projectMembers.userId, me.id)),
      )
      // Admins see everything; others see public projects and the ones they're a member of.
      .where(
        isAdmin ? undefined : or(eq(projects.isPublic, true), isNotNull(projectMembers.userId)),
      )
      .orderBy(projects.name);
    return rows.map(({ memberId: _, isManager, ...p }) => ({
      ...p,
      canManage: isAdmin || isManager === true,
    }));
  });

  app.post('/projects', async (request, reply) => {
    requireAdmin(request.user);
    const input = createProjectInput.parse(request.body);
    const [project] = await db.insert(projects).values(input).returning(projectColumns);
    return reply.code(201).send({ ...project, canManage: true });
  });

  app.patch('/projects/:id', async (request) => {
    const { id } = idParams.parse(request.params);
    const access = await projectAccess(db, request.user, id);
    if (!access.canManage) throw forbidden();
    const input = updateProjectInput.parse(request.body);
    const [project] = await db
      .update(projects)
      .set(input)
      .where(eq(projects.id, id))
      .returning(projectColumns);
    return { ...project, canManage: true };
  });

  // ---------- members ----------

  app.get('/projects/:id/members', async (request) => {
    const { id } = idParams.parse(request.params);
    await projectAccess(db, request.user, id);
    return db
      .select({ userId: projectMembers.userId, isManager: projectMembers.isManager })
      .from(projectMembers)
      .where(eq(projectMembers.projectId, id));
  });

  // Managers may add and remove regular members; only admins may make or remove managers.
  app.put('/projects/:id/members/:userId', async (request, reply) => {
    const { id, userId } = memberParams.parse(request.params);
    const access = await projectAccess(db, request.user, id);
    if (!access.canManage) throw forbidden();
    const { isManager } = memberInput.parse(request.body ?? {});
    if (request.user.role !== 'admin' && (isManager || (await isProjectManager(id, userId)))) {
      throw forbidden();
    }
    await db
      .insert(projectMembers)
      .values({ projectId: id, userId, isManager })
      .onConflictDoUpdate({
        target: [projectMembers.projectId, projectMembers.userId],
        set: { isManager },
      });
    return reply.code(204).send();
  });

  app.delete('/projects/:id/members/:userId', async (request, reply) => {
    const { id, userId } = memberParams.parse(request.params);
    const access = await projectAccess(db, request.user, id);
    if (!access.canManage) throw forbidden();
    if (request.user.role !== 'admin' && (await isProjectManager(id, userId))) throw forbidden();
    await db
      .delete(projectMembers)
      .where(and(eq(projectMembers.projectId, id), eq(projectMembers.userId, userId)));
    return reply.code(204).send();
  });

  async function isProjectManager(projectId: string, userId: string): Promise<boolean> {
    const [row] = await db
      .select({ isManager: projectMembers.isManager })
      .from(projectMembers)
      .where(and(eq(projectMembers.projectId, projectId), eq(projectMembers.userId, userId)));
    return row?.isManager === true;
  }

  // ---------- tasks ----------

  app.get('/projects/:id/tasks', async (request) => {
    const { id } = idParams.parse(request.params);
    await projectAccess(db, request.user, id);
    return db.select(taskColumns).from(tasks).where(eq(tasks.projectId, id)).orderBy(tasks.name);
  });

  // Every task of every project you can see, in one request: the time entry pickers need them all.
  app.get('/tasks', async (request) => {
    const me = request.user;
    return db
      .select(taskColumns)
      .from(tasks)
      .innerJoin(projects, eq(projects.id, tasks.projectId))
      .leftJoin(
        projectMembers,
        and(eq(projectMembers.projectId, tasks.projectId), eq(projectMembers.userId, me.id)),
      )
      .where(
        me.role === 'admin'
          ? undefined
          : or(eq(projects.isPublic, true), isNotNull(projectMembers.userId)),
      )
      .orderBy(tasks.name);
  });

  app.post('/projects/:id/tasks', async (request, reply) => {
    const { id } = idParams.parse(request.params);
    if (!(await projectAccess(db, request.user, id)).canManage) throw forbidden();
    const input = createTaskInput.parse(request.body);
    const [task] = await db
      .insert(tasks)
      .values({ ...input, projectId: id })
      .returning(taskColumns);
    return reply.code(201).send(task);
  });

  app.patch('/tasks/:id', async (request) => {
    const { id } = idParams.parse(request.params);
    const [existing] = await db
      .select({ projectId: tasks.projectId })
      .from(tasks)
      .where(eq(tasks.id, id));
    if (!existing) throw notFound('Task not found');
    if (!(await projectAccess(db, request.user, existing.projectId)).canManage) throw forbidden();
    const input = updateTaskInput.parse(request.body);
    const [task] = await db.update(tasks).set(input).where(eq(tasks.id, id)).returning(taskColumns);
    return task;
  });
}
