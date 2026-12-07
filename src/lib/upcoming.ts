import type { Area, Project, Task } from '../db/types';
import { byPosition } from './position';
import { dayKey } from './dates';

export const UPCOMING_COUNT = 5;

/**
 * The next few open tasks due after `afterDay` (a YYYY-MM-DD key), for Today's Upcoming section.
 * Ranked by due day, then priority (high first), then the realm's place in the Realms order,
 * then due time and the task's own list position. Tasks whose realm is unknown come after the
 * realms on the same day and priority. `areas` is expected in Realms order.
 */
export function upcomingTasks(
  tasks: Task[],
  projects: Project[],
  areas: Area[],
  afterDay: string,
  count = UPCOMING_COUNT,
): Task[] {
  const realmRank = new Map(areas.map((a, i) => [a.id, i]));
  const projectRealm = new Map(projects.map((p) => [p.id, p.area_id]));
  const rank = (t: Task): number => {
    const area = projectRealm.get(t.project_id);
    return (area ? realmRank.get(area) : undefined) ?? areas.length;
  };
  const day = (t: Task) => dayKey(new Date(t.due_at!));

  return tasks
    .filter((t) => t.due_at && !t.completed_at && day(t) > afterDay)
    .map((t) => ({ t, day: day(t), realm: rank(t) }))
    .sort(
      (a, b) =>
        (a.day < b.day ? -1 : a.day > b.day ? 1 : 0) ||
        b.t.priority - a.t.priority ||
        a.realm - b.realm ||
        (a.t.due_at! < b.t.due_at! ? -1 : a.t.due_at! > b.t.due_at! ? 1 : 0) ||
        byPosition(a.t, b.t),
    )
    .slice(0, count)
    .map((x) => x.t);
}
