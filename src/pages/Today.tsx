import { Link } from 'react-router-dom';
import { useAllTasks, useAreas, useBusPurchases, useInboxCount, useProjects, useWorkDays } from '../db/hooks';
import { BriefcaseIcon, CalendarIcon, SlidersIcon, WitchHatIcon } from '../components/icons';
import { LOW_TICKETS, TICKETS_PER_OFFICE_DAY, statusInfo, ticketsLeft } from '../lib/worklog';
import { BrandLockup } from '../components/Brand';
import type { Task } from '../db/types';
import { addDays, dayKey, isOverdue, todayKey } from '../lib/dates';
import { isLive } from '../lib/tasks';
import { upcomingTasks } from '../lib/upcoming';
import { PageHeader } from '../components/PageHeader';
import { TaskList } from '../components/TaskList';

const byDue = (a: Task, b: Task) => (a.due_at! < b.due_at! ? -1 : a.due_at! > b.due_at! ? 1 : b.priority - a.priority);

export function Today() {
  const tasks = useAllTasks();
  const projects = useProjects();
  const areas = useAreas();
  const inboxCount = useInboxCount();
  if (!tasks || !projects || !areas) return null;

  const today = todayKey();
  const weekEnd = addDays(today, 7);
  const dated = tasks.filter((t) => isLive(t) && t.due_at).sort(byDue);
  const day = (t: Task) => dayKey(new Date(t.due_at!));

  const overdue = dated.filter((t) => !t.completed_at && isOverdue(t.due_at, t.due_has_time) && day(t) < today);
  const dueToday = dated.filter((t) => !t.completed_at && day(t) === today);
  const nextWeek = dated.filter((t) => !t.completed_at && day(t) > today && day(t) <= weekEnd);
  const upcoming = upcomingTasks(dated, projects, areas, weekEnd);

  const date = new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });

  return (
    <div>
      <PageHeader
        actions={
          // Phones reach the calendar and settings from here; desktop has them in the sidebar.
          <span className="flex gap-2 md:hidden">
            <Link to="/calendar" className="btn-outline min-h-10 px-3 text-sm">
              <CalendarIcon width={18} height={18} /> Calendar
            </Link>
            <Link to="/settings" className="btn-outline min-h-10 px-2.5" aria-label="Settings">
              <SlidersIcon width={20} height={20} />
            </Link>
          </span>
        }
        title={
          <>
            {/* the main page carries the brand on phones; desktop shows it in the sidebar */}
            <span className="flex md:hidden">
              <BrandLockup size={32} />
            </span>
            <span className="hidden md:inline">Today</span>
          </>
        }
      />
      <p className="px-4 pt-4 text-base text-fg-2 italic">{date}</p>
      <WorkToday />
      {inboxCount > 0 && (
        <Link to="/inbox" className="card mx-4 mt-4 flex min-h-14 items-center gap-3 border-2 border-accent px-4 py-3 hover:bg-surface-2">
          <WitchHatIcon />
          <span className="flex-1 text-base font-semibold">
            {inboxCount} waiting in Sorting
          </span>
          <span className="kicker">Sort ›</span>
        </Link>
      )}
      {overdue.length > 0 && <Section title="Overdue" tone="text-danger" tasks={overdue} />}
      <Section title="Today" tasks={dueToday} empty="Nothing due today." />
      <Section title="Next 7 days" tasks={nextWeek} empty="Nothing due this week." />
      <Section title="Upcoming" tasks={upcoming} showCount={false} empty="Nothing due after this week." />
    </div>
  );
}

/** Today's work log entry and bus tickets at a glance; opens the Work log. */
function WorkToday() {
  const days = useWorkDays();
  const purchases = useBusPurchases();
  if (!days || !purchases) return null;
  // Nothing to show until the work log is in use.
  if (days.length === 0 && purchases.length === 0) {
    return (
      <Link to="/work" className="mx-4 mt-3 flex min-h-11 items-center gap-2 text-base font-semibold text-fg-2 hover:text-fg">
        <BriefcaseIcon width={20} height={20} /> Work log ›
      </Link>
    );
  }
  const today = todayKey();
  const status = days.find((d) => d.day === today)?.status;
  const left = ticketsLeft(purchases, days, today);
  const low = left <= LOW_TICKETS;
  const trips = Math.max(0, Math.floor(left / TICKETS_PER_OFFICE_DAY));
  return (
    <Link
      to="/work"
      className={`card mx-4 mt-3 flex min-h-14 items-center gap-3 border-2 px-4 py-2.5 hover:bg-surface-2 ${low ? 'border-warn' : 'border-line'}`}
    >
      <BriefcaseIcon width={24} height={24} className="shrink-0 text-fg-2" />
      <span className="min-w-0 flex-1 text-base">
        <b className="text-fg">{status ? statusInfo(status).label : 'Not logged yet'}</b>
        <span className={`block text-sm tracking-wide uppercase ${low ? 'font-semibold text-warn' : 'text-fg-2'}`}>
          <b className={low ? '' : 'text-accent'}>{trips}</b> office day{trips === 1 ? '' : 's'} left{low ? ': buy a 10-pack' : ''}
        </span>
      </span>
      <span className="kicker">Work log ›</span>
    </Link>
  );
}

function Section({
  title,
  tasks,
  empty,
  tone = '',
  showCount = true,
}: {
  title: string;
  tasks: Task[];
  empty?: string;
  tone?: string;
  /** Off for capped lists, where the count would read as a total. */
  showCount?: boolean;
}) {
  return (
    <section className="mt-6">
      <h2 className={`section-title mx-4 ${tone}`}>
        {title} {showCount && tasks.length > 0 && <span className="text-sm font-semibold text-fg-2">{tasks.length}</span>}
      </h2>
      <TaskList tasks={tasks} empty={empty} />
    </section>
  );
}
