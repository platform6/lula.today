import { describe, expect, it } from 'vitest';
import type { Area, Priority, Project, Task } from '../db/types';
import { upcomingTasks } from './upcoming';

const base = { user_id: 'u', created_at: '', updated_at: '', deleted_at: null };
const area = (id: string, position: string) => ({ ...base, id, position, archived_at: null }) as unknown as Area;
const project = (id: string, area_id: string | null) => ({ ...base, id, area_id, position: 'a0' }) as unknown as Project;
const task = (
  id: string,
  due: string | null,
  { priority = 0, project_id = 'pA', position = 'a0', done = false }: { priority?: number; project_id?: string; position?: string; done?: boolean } = {},
) =>
  ({
    ...base,
    id,
    project_id,
    priority: priority as Priority,
    // local midnight, as a date-only due is stored
    due_at: due ? new Date(`${due}T00:00:00`).toISOString() : null,
    due_has_time: false,
    completed_at: done ? '2026-01-01T00:00:00Z' : null,
    archived_at: null,
    position,
  }) as unknown as Task;

// Realms in their Realms order: A first, then B.
const areas = [area('A', 'a0'), area('B', 'a1')];
const projects = [project('pA', 'A'), project('pB', 'B'), project('pNone', null)];
const ids = (ts: Task[]) => ts.map((t) => t.id);

describe('upcomingTasks', () => {
  it('takes only open dated tasks after the given day, soonest first, capped at 5', () => {
    const tasks = [
      task('in-week', '2026-01-08'),
      task('undated', null),
      task('done', '2026-01-09', { done: true }),
      task('d12', '2026-01-12'),
      task('d09', '2026-01-09'),
      task('d10', '2026-01-10'),
      task('d11', '2026-01-11'),
      task('d14', '2026-01-14'),
      task('d13', '2026-01-13'),
    ];
    expect(ids(upcomingTasks(tasks, projects, areas, '2026-01-08'))).toEqual(['d09', 'd10', 'd11', 'd12', 'd13']);
  });

  it('on the same day, puts higher priority first, then the earlier realm', () => {
    const tasks = [
      task('B-low', '2026-01-10', { priority: 1, project_id: 'pB' }),
      task('A-low', '2026-01-10', { priority: 1, project_id: 'pA' }),
      task('no-realm-low', '2026-01-10', { priority: 1, project_id: 'pNone' }),
      task('B-high', '2026-01-10', { priority: 3, project_id: 'pB' }),
    ];
    expect(ids(upcomingTasks(tasks, projects, areas, '2026-01-08'))).toEqual(['B-high', 'A-low', 'B-low', 'no-realm-low']);
  });

  it('follows the Realms order, not the realm ids', () => {
    const reordered = [area('B', 'a0'), area('A', 'a1')];
    const tasks = [task('A', '2026-01-10', { project_id: 'pA' }), task('B', '2026-01-10', { project_id: 'pB' })];
    expect(ids(upcomingTasks(tasks, projects, reordered, '2026-01-08'))).toEqual(['B', 'A']);
  });

  it('a sooner day beats a higher priority', () => {
    const tasks = [task('later-high', '2026-01-11', { priority: 3 }), task('sooner-none', '2026-01-10')];
    expect(ids(upcomingTasks(tasks, projects, areas, '2026-01-08'))).toEqual(['sooner-none', 'later-high']);
  });

  it('falls back to list position for otherwise equal tasks', () => {
    const tasks = [task('second', '2026-01-10', { position: 'a2' }), task('first', '2026-01-10', { position: 'a1' })];
    expect(ids(upcomingTasks(tasks, projects, areas, '2026-01-08'))).toEqual(['first', 'second']);
  });
});
