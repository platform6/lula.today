import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { addBusPurchase, adjustBusTickets, setWorkDay } from '../db/actions';
import { useBusPurchases, useWorkDays } from '../db/hooks';
import type { WorkStatus } from '../db/types';
import { dayKey, todayKey } from '../lib/dates';
import { LOW_TICKETS, PACK_SIZE, TICKETS_PER_OFFICE_DAY, WORK_STATUSES, firstUnfilledDay, statusInfo, summarize, ticketsLeft } from '../lib/worklog';
import { PageHeader } from '../components/PageHeader';
import { BackIcon, ChevronRightIcon, DownIcon, GearIcon, PrinterIcon } from '../components/icons';

/** Where each day was worked, the in-office percentage, and bus tickets left. */
export function WorkLog() {
  const days = useWorkDays();
  const purchases = useBusPurchases();
  const today = todayKey();
  const [month, setMonth] = useState(() => {
    const d = new Date();
    return { y: d.getFullYear(), m: d.getMonth() };
  });
  const listRef = useRef<HTMLUListElement>(null);
  // the month the list was last scrolled for, so filling in a day doesn't jump it
  const scrolledFor = useRef<string | null>(null);
  const loaded = !!days && !!purchases;

  useEffect(() => {
    const list = listRef.current;
    const monthKey = `${month.y}-${month.m}`;
    if (!days || !list || scrolledFor.current === monthKey) return;
    scrolledFor.current = monthKey;
    const keys = Array.from(list.querySelectorAll<HTMLElement>('li[data-day]'), (li) => li.dataset.day!);
    const target = firstUnfilledDay(keys, new Set(days.map((d) => d.day)), todayKey());
    const li = target ? list.querySelector<HTMLElement>(`li[data-day="${target}"]`) : null;
    list.scrollTop = li ? li.offsetTop : 0;
  }, [days, loaded, month.y, month.m]);

  if (!days || !purchases) return null;

  const byDay = new Map(days.map((d) => [d.day, d.status]));
  const summary = summarize(days, month.y);
  const tickets = ticketsLeft(purchases, days, today);

  const daysInMonth = new Date(month.y, month.m + 1, 0).getDate();
  const monthDays = Array.from({ length: daysInMonth }, (_, i) => dayKey(new Date(month.y, month.m, i + 1)));
  const shift = (by: number) => {
    const d = new Date(month.y, month.m + by, 1);
    setMonth({ y: d.getFullYear(), m: d.getMonth() });
  };

  return (
    <div>
      <PageHeader
        title="Work log"
        actions={
          <Link to={`/work/print/${month.y}`} className="btn-outline min-h-10 px-3 text-sm">
            <PrinterIcon width={18} height={18} /> Print {month.y}
          </Link>
        }
      />
      <div className="mx-auto flex max-w-2xl flex-col gap-6 p-4">
        <BusTickets left={tickets} />

        <section>
          <h2 className="section-title">
            Today
            <span className="text-sm font-semibold text-fg-2">
              {new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}
            </span>
          </h2>
          <StatusPicker value={byDay.get(today)} onPick={(s) => void setWorkDay(today, s)} />
        </section>

        <section>
          <h2 className="section-title">{month.y}</h2>
          <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-5">
            {WORK_STATUSES.map((s) => (
              <div key={s.key} className="card px-3 py-2">
                <div className="text-xs text-fg-2">{s.short}</div>
                <div className="text-lg font-bold">{summary.counts[s.key]}</div>
              </div>
            ))}
            <div className="card px-3 py-2">
              <div className="text-xs text-fg-2">Total</div>
              <div className="text-lg font-bold">{summary.total}</div>
            </div>
          </div>
          <details className="group mt-3">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-sm text-base font-semibold">
              In-office percentage
              <DownIcon className="text-fg-2 transition-transform group-open:rotate-180" />
            </summary>
            <p className="mt-1 text-base">
              In office: <b className="text-xl text-accent">{summary.inOfficePct === null ? '—' : `${summary.inOfficePct.toFixed(2)}%`}</b>
              <span className="block text-sm text-fg-2">Office days as a share of office and remote days.</span>
            </p>
          </details>
        </section>

        <section>
          <div className="flex items-center justify-between gap-2 border-b border-line pb-2 text-base font-bold">
            <span>{new Date(month.y, month.m, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</span>
            <span className="flex gap-2">
              <button className="btn-outline min-h-10 w-10 px-0" onClick={() => shift(-1)} aria-label="Previous month">
                <BackIcon />
              </button>
              <button className="btn-outline min-h-10 w-10 px-0" onClick={() => shift(1)} aria-label="Next month">
                <ChevronRightIcon />
              </button>
            </span>
          </div>
          <ul ref={listRef} className="relative max-h-[60vh] divide-y divide-line overflow-y-auto">
            {monthDays.map((key) => {
              const status = byDay.get(key);
              const date = new Date(`${key}T00:00`);
              const weekend = date.getDay() === 0 || date.getDay() === 6;
              return (
                <li key={key} data-day={key} className="flex min-h-12 items-center gap-3 py-1">
                  <span className={`w-20 shrink-0 text-sm ${key === today ? 'font-bold text-accent' : weekend ? 'text-muted' : 'text-fg-2'}`}>
                    {date.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric' })}
                  </span>
                  <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: status ? statusInfo(status).color : 'transparent' }} />
                  <select
                    className="input min-h-10 py-1"
                    value={status ?? ''}
                    onChange={(e) => void setWorkDay(key, (e.target.value || null) as WorkStatus | null)}
                    aria-label={`Status for ${date.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}`}
                  >
                    <option value="">—</option>
                    {WORK_STATUSES.map((s) => (
                      <option key={s.key} value={s.key}>{s.label}</option>
                    ))}
                  </select>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </div>
  );
}

function StatusPicker({ value, onPick }: { value: WorkStatus | undefined; onPick: (s: WorkStatus | null) => void }) {
  return (
    <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
      {WORK_STATUSES.map((s) => {
        const on = value === s.key;
        return (
          <button
            key={s.key}
            aria-pressed={on}
            // tapping the chosen status again clears the day
            onClick={() => onPick(on ? null : s.key)}
            className={`btn min-h-12 border-2 text-sm ${on ? 'border-accent bg-accent/15 text-fg' : 'border-line-strong text-fg-2'}`}
          >
            <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: s.color }} />
            {s.short}
          </button>
        );
      })}
    </div>
  );
}

function BusTickets({ left }: { left: number }) {
  // 'buy' confirms a new pack; 'fix' corrects the count (expired or lost tickets)
  const [mode, setMode] = useState<'buy' | 'fix' | null>(null);
  const [actual, setActual] = useState(0);
  const shown = Math.max(0, left);
  const low = left <= LOW_TICKETS;
  const trips = Math.max(0, Math.floor(left / TICKETS_PER_OFFICE_DAY));
  return (
    <section className={`card flex flex-col gap-3 border-2 p-4 ${low ? 'border-warn' : 'border-line'}`}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex-1 text-lg font-bold">Bus tickets</h2>
        <span className="text-xs tracking-wide uppercase text-fg-2">
          <b className={low ? 'text-warn' : 'text-accent'}>{trips}</b> office day{trips === 1 ? '' : 's'} left
        </span>
        <button
          className="btn-ghost -my-2 -mr-2 min-h-10 w-10 px-0 text-fg-2"
          aria-label="Fix count"
          title="Fix count"
          aria-pressed={mode === 'fix'}
          onClick={() => {
            setActual(shown);
            setMode('fix');
          }}
        >
          <GearIcon width={20} height={20} />
        </button>
      </div>
      <p className="text-base">
        <b className="text-2xl">{shown}</b> ticket{shown === 1 ? '' : 's'} left
      </p>
      {low && (
        <p role="status" className="font-semibold text-warn">
          {left <= 0 ? 'Out of tickets: buy a new 10-pack.' : 'Last round trip: time to buy a new 10-pack.'}
        </p>
      )}
      {mode === 'buy' && (
        <div className="grid grid-cols-2 gap-2">
          <button className="btn-outline" onClick={() => setMode(null)}>
            Not yet
          </button>
          <button
            className="btn-primary"
            onClick={() => {
              void addBusPurchase();
              setMode(null);
            }}
          >
            Add {PACK_SIZE} tickets
          </button>
        </div>
      )}
      {mode === 'fix' && (
        <div className="flex flex-col gap-3">
          <p className="text-sm text-fg-2">How many usable tickets do you have? Use this for expired or lost tickets.</p>
          <div className="flex items-center justify-center gap-4">
            <button
              className="btn-outline min-h-12 min-w-12 text-xl"
              aria-label="One fewer ticket"
              disabled={actual <= 0}
              onClick={() => setActual((n) => Math.max(0, n - 1))}
            >
              −
            </button>
            <output aria-live="polite" className="min-w-12 text-center text-2xl font-bold">
              {actual}
            </output>
            <button className="btn-outline min-h-12 min-w-12 text-xl" aria-label="One more ticket" onClick={() => setActual((n) => n + 1)}>
              +
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button className="btn-outline" onClick={() => setMode(null)}>
              Cancel
            </button>
            <button
              className="btn-primary"
              disabled={actual === left}
              onClick={() => {
                void adjustBusTickets(actual - left);
                setMode(null);
              }}
            >
              Set to {actual}
            </button>
          </div>
        </div>
      )}
      {mode === null && (
        <button className="btn-outline" onClick={() => setMode('buy')}>
          Bought a {PACK_SIZE}-pack
        </button>
      )}
    </section>
  );
}
