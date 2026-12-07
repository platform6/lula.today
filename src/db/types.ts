// Mirrors the Postgres schema built by supabase/migrations/ (applied in order, starting with
// 20261020142431_init.sql).

export interface SyncMeta {
  user_id: string;
  created_at: string;
  updated_at: string;
}

export interface Row extends SyncMeta {
  id: string;
  deleted_at: string | null;
}

export interface Area extends Row {
  name: string;
  color: string | null;
  icon: string | null;
  position: string;
  archived_at: string | null;
}

export interface Project extends Row {
  area_id: string | null;
  name: string;
  color: string | null;
  description: string | null;
  due_date: string | null;
  is_inbox: boolean;
  /** The area's built-in task list; shown as the area itself, never as a project. */
  is_area_default: boolean;
  position: string;
  completed_at: string | null;
  archived_at: string | null;
  /** Shows a kanban board. Rows synced before this existed lack it; read with showsBoard(). */
  show_board?: boolean;
  /** Can be picked for time tracking and shows a time report. Read with tracksTime(). */
  track_time?: boolean;
}

export interface BoardColumn extends Row {
  project_id: string;
  name: string;
  is_done: boolean;
  position: string;
}

export type Priority = 0 | 1 | 2 | 3;

export type RepeatPreset = 'daily' | 'weekdays' | 'weekly' | 'monthly' | 'yearly' | 'custom';

/** A repeat rule (tasks.recurrence, jsonb). Date math lives in lib/recurrence.ts. */
export interface Recurrence {
  /** Which picker option made the rule; the rule fields are what count. */
  preset: RepeatPreset;
  unit: 'day' | 'week' | 'month' | 'year';
  every: number;
  /** Weekly rules: weekdays to land on, 0 = Sunday. */
  days?: number[];
  /** Monthly rules: the same day number, or the same weekday occurrence ("3rd Wednesday"). */
  month_mode?: 'day' | 'nth';
  /** Count the next one from the due date (fixed schedule) or from completion. */
  from: 'due' | 'done';
  /** Last date (YYYY-MM-DD) an occurrence may fall on. */
  until?: string | null;
  /** Total occurrences, when the series ends after a number of times. */
  count?: number | null;
  /** Occurrences completed or skipped so far. */
  done?: number;
}

export interface Task extends Row {
  project_id: string;
  column_id: string;
  title: string;
  notes: string | null;
  url: string | null;
  priority: Priority;
  due_at: string | null;
  due_has_time: boolean;
  completed_at: string | null;
  archived_at: string | null;
  position: string;
  /** Absent on rows synced before recurrence existed. */
  recurrence?: Recurrence | null;
  /** Dropped without being done; a cancelled task is also archived. */
  cancelled_at?: string | null;
}

export interface Step extends Row {
  task_id: string;
  text: string;
  is_done: boolean;
  position: string;
}

/** A file attached to a task; the file itself is in the private "attachments" storage bucket at `path`. */
export interface Attachment extends Row {
  task_id: string;
  name: string;
  mime_type: string | null;
  size: number;
  path: string;
}

export interface Label extends Row {
  name: string;
  color: string | null;
}

export interface TaskLabel extends SyncMeta {
  task_id: string;
  label_id: string;
  deleted_at: string | null;
}

export interface ColumnTemplate {
  name: string;
  is_done: boolean;
}

export interface Settings extends SyncMeta {
  default_columns: ColumnTemplate[];
  theme: 'dark' | 'light';
}

export type WorkStatus = 'office' | 'remote' | 'off' | 'holiday';

/** One day of the work log (date as YYYY-MM-DD); its id is derived from the date. */
export interface WorkDay extends Row {
  day: string;
  status: WorkStatus;
}

/** Bus tickets bought (a 10-pack, or the starting balance when tracking began), or a count correction (negative for expired or lost tickets). */
export interface BusPurchase extends Row {
  bought_on: string;
  tickets: number;
}

/** A tag for time entries (separate from task labels). */
export interface TimeTag extends Row {
  name: string;
  archived_at: string | null;
}

/** An extra field for time entries, defined in settings (e.g. Client). */
export interface TimeField extends Row {
  name: string;
  kind: 'text' | 'choice';
  choices: string[];
  position: string;
  archived_at: string | null;
  /** The realm whose entries show it (e.g. Game for Video games); none shows it everywhere. Missing on rows stored before realms had fields. */
  area_id?: string | null;
}

/** What a time entry was spent on within a project: a plain name, optionally tied to a card. */
export interface TimeTask extends Row {
  project_id: string | null;
  name: string;
  task_id: string | null;
  archived_at: string | null;
  /** Text color for its name (e.g. a game's); none shows the usual text color. Missing on rows stored before activities had colors. */
  color?: string | null;
}

/** Tracked time against a project (a realm's own list counts); no project means it's unsorted. */
export interface TimeEntry extends Row {
  started_at: string;
  /** Null while the timer is running. */
  ended_at: string | null;
  project_id: string | null;
  time_task_id: string | null;
  tag_ids: string[];
  description: string | null;
  /** Extra field values by TimeField id. */
  fields: Record<string, string>;
  /** Done during a commute. Missing on entries stored before it existed, so read it as false then. */
  commute?: boolean;
  /** Where the entry came from when it wasn't made in lula (e.g. 'import'). */
  source: string | null;
}

export interface TableRows {
  lists: ExperienceList;
  list_items: ListItem;
  areas: Area;
  projects: Project;
  board_columns: BoardColumn;
  tasks: Task;
  steps: Step;
  attachments: Attachment;
  labels: Label;
  task_labels: TaskLabel;
  settings: Settings;
  work_days: WorkDay;
  bus_purchases: BusPurchase;
  time_tags: TimeTag;
  time_fields: TimeField;
  time_tasks: TimeTask;
  time_entries: TimeEntry;
}

export type ListKind = 'general' | 'games' | 'concerts' | 'television';

export interface ExperienceList extends Row {
  name: string;
  kind: ListKind;
  description: string | null;
}

export interface ListItem extends Row {
  list_id: string;
  title: string;
  experienced_on: string | null;
  rating: number | null;
  notes: string | null;
  url: string | null;
  details: Record<string, string>;
}

export type SyncTable = keyof TableRows;

export interface OutboxEntry {
  seq?: number;
  table: SyncTable;
  key: string;
  /** The columns this write changed; absent for a whole-row write (a new or replaced row). */
  fields?: string[];
}
