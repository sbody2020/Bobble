import type { Bobble } from '@/src/features/bobbles/types';
import type { Task } from '@/src/features/tasks/types';
import { bobbleItemKey, taskItemKey } from '@/src/features/mind-map/theme-overrides';
import type {
  ThemeBrainMap,
  ThemeMapConnection,
  ThemeMapLoop,
  ThemeMapOverrides,
  ThemeMapPosition,
  ThemeMapTheme,
} from '@/src/features/mind-map/types';

const STOP_WORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'from',
  'that',
  'this',
  'have',
  'need',
  'needs',
  'your',
  'you',
  'are',
  'was',
  'were',
  'will',
  'just',
  'about',
  'into',
  'then',
  'than',
  'them',
  'they',
  'our',
  'out',
  'get',
  'got',
  'can',
  'not',
  'but',
  'all',
  'any',
  'had',
  'has',
  'its',
  'too',
  'also',
  'still',
  'want',
  'make',
  'made',
  'some',
  'more',
  'when',
  'what',
  'how',
]);

const THEME_DEFS: {
  id: string;
  title: string;
  keywords: string[];
  backgroundColor: string;
  lineColor: string;
}[] = [
  {
    id: 'family',
    title: 'Family',
    keywords: [
      'family',
      'kid',
      'kids',
      'child',
      'children',
      'school',
      'uniform',
      'uniforms',
      'pickup',
      'parent',
      'mum',
      'mom',
      'dad',
      'son',
      'daughter',
      'weekend',
    ],
    backgroundColor: '#EDE9FE',
    lineColor: '#C4B5FD',
  },
  {
    id: 'health',
    title: 'Health',
    keywords: [
      'health',
      'dentist',
      'doctor',
      'gym',
      'fitness',
      'sleep',
      'workout',
      'medical',
      'appointment',
      'medicine',
      'run',
      'running',
    ],
    backgroundColor: '#DCFCE7',
    lineColor: '#86EFAC',
  },
  {
    id: 'travel',
    title: 'Travel',
    keywords: [
      'travel',
      'trip',
      'flight',
      'hotel',
      'holiday',
      'vacation',
      'bali',
      'pack',
      'packing',
      'airport',
      'passport',
    ],
    backgroundColor: '#DBEAFE',
    lineColor: '#93C5FD',
  },
  {
    id: 'home',
    title: 'Home',
    keywords: [
      'home',
      'house',
      'clean',
      'cleaning',
      'groceries',
      'grocery',
      'repair',
      'rent',
      'kitchen',
      'laundry',
      'bins',
    ],
    backgroundColor: '#FEF9C3',
    lineColor: '#FDE047',
  },
  {
    id: 'work',
    title: 'Work',
    keywords: [
      'work',
      'job',
      'meeting',
      'office',
      'client',
      'email',
      'deadline',
      'project',
      'boss',
      'shift',
    ],
    backgroundColor: '#FCE7F3',
    lineColor: '#F9A8D4',
  },
  {
    id: 'money',
    title: 'Money',
    keywords: ['money', 'bill', 'bills', 'budget', 'pay', 'invoice', 'bank', 'tax', 'rent'],
    backgroundColor: '#FFEDD5',
    lineColor: '#FDBA74',
  },
  {
    id: 'ideas',
    title: 'Ideas',
    keywords: ['idea', 'ideas', 'maybe', 'someday'],
    backgroundColor: '#EDE9FE',
    lineColor: '#C4B5FD',
  },
  {
    id: 'reflections',
    title: 'Reflections',
    keywords: ['feel', 'feeling', 'reflect', 'grateful', 'anxious', 'tired'],
    backgroundColor: '#FCE7F3',
    lineColor: '#F9A8D4',
  },
];

const FALLBACK_THEME = {
  id: 'notes',
  title: 'Notes',
  backgroundColor: '#EDE9FE',
  lineColor: '#C4B5FD',
};

const POSITIONS: ThemeMapPosition[] = ['top', 'left', 'right', 'bottom-left', 'bottom-right'];

const CUSTOM_COLORS = [
  { backgroundColor: '#EDE9FE', lineColor: '#C4B5FD' },
  { backgroundColor: '#DCFCE7', lineColor: '#86EFAC' },
  { backgroundColor: '#DBEAFE', lineColor: '#93C5FD' },
  { backgroundColor: '#FEF9C3', lineColor: '#FDE047' },
  { backgroundColor: '#FCE7F3', lineColor: '#F9A8D4' },
];

export type DateRange = { start: Date; end: Date } | null;

function tokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((token) => token.length > 2 && !STOP_WORDS.has(token));
}

function bobbleText(bobble: Bobble) {
  const bullets = bobble.summary?.bullets?.map((bullet) => `${bullet.label} ${bullet.value}`) ?? [];
  return [bobble.title, bobble.transcript, bobble.summary?.intro, ...bullets].filter(Boolean).join(' ');
}

function taskText(task: Task) {
  return [task.title, task.notes].filter(Boolean).join(' ');
}

function scoreTheme(text: string, keywords: string[]) {
  const haystack = ` ${text.toLowerCase()} `;
  return keywords.reduce((score, keyword) => {
    return haystack.includes(` ${keyword} `) || haystack.includes(keyword) ? score + 1 : score;
  }, 0);
}

function pickThemeId(text: string, category?: Bobble['category']) {
  let bestId = FALLBACK_THEME.id;
  let bestScore = 0;
  for (const theme of THEME_DEFS) {
    const score = scoreTheme(text, theme.keywords);
    if (score > bestScore) {
      bestScore = score;
      bestId = theme.id;
    }
  }
  if (bestScore > 0) return bestId;
  if (category === 'ideas') return 'ideas';
  if (category === 'reflections') return 'reflections';
  return FALLBACK_THEME.id;
}

function resolveThemeId(themeId: string, overrides: ThemeMapOverrides) {
  let current = themeId;
  const seen = new Set<string>();
  while (overrides.merges[current] && !seen.has(current)) {
    seen.add(current);
    current = overrides.merges[current];
  }
  return current;
}

function themeMeta(themeId: string, overrides: ThemeMapOverrides) {
  const custom = overrides.customThemes.find((theme) => theme.id === themeId);
  const defined = THEME_DEFS.find((theme) => theme.id === themeId);
  const fallback = themeId === FALLBACK_THEME.id ? FALLBACK_THEME : undefined;
  const color = CUSTOM_COLORS[Math.abs(hash(themeId)) % CUSTOM_COLORS.length];
  return {
    id: themeId,
    title: overrides.names[themeId] ?? custom?.title ?? defined?.title ?? fallback?.title ?? themeId,
    backgroundColor: defined?.backgroundColor ?? fallback?.backgroundColor ?? color.backgroundColor,
    lineColor: defined?.lineColor ?? fallback?.lineColor ?? color.lineColor,
  };
}

function hash(value: string) {
  return value.split('').reduce((total, char) => total + char.charCodeAt(0), 0);
}

function inRange(iso: string | undefined, range: DateRange) {
  if (!range) return true;
  if (!iso) return false;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return false;
  return date >= range.start && date < range.end;
}

function startOfWeek(date: Date) {
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  start.setDate(start.getDate() - start.getDay());
  return start;
}

function similarKey(title: string) {
  return tokens(title).slice(0, 4).join(' ') || title.trim().toLowerCase();
}

function formatDue(dueAt?: string | null) {
  if (!dueAt) return '';
  const date = new Date(dueAt);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
}

export function buildThemeBrainMap(input: {
  bobbles: Bobble[];
  tasks: Task[];
  overrides: ThemeMapOverrides;
  range?: DateRange;
}): ThemeBrainMap {
  const range = input.range ?? null;
  const bobbles = input.bobbles.filter(
    (bobble) => !bobble.archived && bobble.status !== 'failed' && inRange(bobble.createdAt, range)
  );
  const bobbleIds = new Set(bobbles.map((bobble) => bobble._id));
  const tasks = input.tasks.filter((task) => {
    if (task.bobble && bobbleIds.has(task.bobble)) return true;
    return inRange(task.createdAt, range);
  });

  const bobbleTheme = new Map<string, string>();
  for (const bobble of bobbles) {
    const assigned =
      input.overrides.itemThemes[bobbleItemKey(bobble._id)] ??
      pickThemeId(bobbleText(bobble), bobble.category);
    bobbleTheme.set(bobble._id, resolveThemeId(assigned, input.overrides));
  }

  const grouped = new Map<
    string,
    { bobbles: Bobble[]; tasks: Task[] }
  >();

  const ensure = (themeId: string) => {
    const current = grouped.get(themeId) ?? { bobbles: [], tasks: [] };
    grouped.set(themeId, current);
    return current;
  };

  for (const bobble of bobbles) {
    ensure(bobbleTheme.get(bobble._id) ?? FALLBACK_THEME.id).bobbles.push(bobble);
  }

  for (const task of tasks) {
    const fromBobble = task.bobble ? bobbleTheme.get(task.bobble) : undefined;
    const assigned =
      input.overrides.itemThemes[taskItemKey(task._id)] ??
      fromBobble ??
      pickThemeId(taskText(task));
    ensure(resolveThemeId(assigned, input.overrides)).tasks.push(task);
  }

  const mentionCounts = new Map<string, { title: string; count: number; themeId: string }>();
  const bumpMention = (title: string, themeId: string) => {
    const key = similarKey(title);
    if (!key) return;
    const current = mentionCounts.get(key);
    if (current) {
      current.count += 1;
      return;
    }
    mentionCounts.set(key, { title, count: 1, themeId });
  };

  for (const bobble of bobbles) {
    bumpMention(bobble.title, bobbleTheme.get(bobble._id) ?? FALLBACK_THEME.id);
  }
  for (const task of tasks) {
    const themeId =
      input.overrides.itemThemes[taskItemKey(task._id)] ??
      (task.bobble ? bobbleTheme.get(task.bobble) : undefined) ??
      pickThemeId(taskText(task));
    bumpMention(task.title, resolveThemeId(themeId, input.overrides));
  }

  const loops: ThemeMapLoop[] = [...mentionCounts.values()]
    .filter((item) => item.count >= 2)
    .sort((a, b) => b.count - a.count)
    .slice(0, 6)
    .map((item) => ({
      id: similarKey(item.title),
      title: item.title,
      mentions: item.count,
      themeId: item.themeId,
    }));

  const loopingThemeIds = new Set(loops.map((loop) => loop.themeId));

  const themes: ThemeMapTheme[] = [...grouped.entries()]
    .map(([themeId, group]) => {
      const meta = themeMeta(themeId, input.overrides);
      const openTasks = group.tasks.filter((task) => !task.done);
      const nextTask =
        [...openTasks].sort((a, b) => {
          const aDue = a.dueAt ? new Date(a.dueAt).getTime() : Number.POSITIVE_INFINITY;
          const bDue = b.dueAt ? new Date(b.dueAt).getTime() : Number.POSITIVE_INFINITY;
          return aDue - bDue;
        })[0] ?? null;
      const bobbleTitles = group.bobbles.map((bobble) => bobble.title).slice(0, 2);
      const summary =
        bobbleTitles.length > 0
          ? `${bobbleTitles.join(' and ')} keep landing here.`
          : `${openTasks.length} open ${openTasks.length === 1 ? 'task' : 'tasks'} sit in this theme.`;
      const nextStep = nextTask
        ? nextTask.dueAt
          ? `${nextTask.title} · ${formatDue(nextTask.dueAt)}`
          : nextTask.title
        : group.bobbles[0]
          ? `Revisit ${group.bobbles[0].title}.`
          : 'Nothing open in this theme.';

      return {
        id: meta.id,
        title: meta.title,
        summary,
        nextStep,
        nextTaskId: nextTask?._id,
        openCount: openTasks.length,
        looping: loopingThemeIds.has(themeId),
        bobbles: group.bobbles
          .slice()
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
          .map((bobble) => ({
            id: bobble._id,
            title: bobble.title,
            createdAt: bobble.createdAt,
            durationSec: bobble.durationSec,
          })),
        tasks: group.tasks.map((task) => ({
          id: task._id,
          title: task.title,
          notes: task.notes,
          dueAt: task.dueAt,
          done: task.done,
          bobbleId: task.bobble,
        })),
        connectedThemeIds: [],
        position: 'top' as ThemeMapPosition,
        backgroundColor: meta.backgroundColor,
        lineColor: meta.lineColor,
      };
    })
    .filter((theme) => theme.bobbles.length > 0 || theme.tasks.length > 0)
    .sort((a, b) => b.openCount + b.bobbles.length - (a.openCount + a.bobbles.length));

  const tokenIndex = new Map<string, Set<string>>();
  for (const theme of themes) {
    const themeTokens = new Set(
      [...theme.bobbles.map((bobble) => bobble.title), ...theme.tasks.map((task) => task.title)].flatMap(
        tokens
      )
    );
    for (const token of themeTokens) {
      const owners = tokenIndex.get(token) ?? new Set<string>();
      owners.add(theme.id);
      tokenIndex.set(token, owners);
    }
  }

  const connections: ThemeMapConnection[] = [];
  const connected = new Map<string, Set<string>>();
  for (const owners of tokenIndex.values()) {
    const ids = [...owners];
    if (ids.length < 2) continue;
    for (let i = 0; i < ids.length; i += 1) {
      for (let j = i + 1; j < ids.length; j += 1) {
        const from = ids[i];
        const to = ids[j];
        const key = [from, to].sort().join(':');
        if (connections.some((connection) => [connection.fromThemeId, connection.toThemeId].sort().join(':') === key)) {
          continue;
        }
        connections.push({ fromThemeId: from, toThemeId: to });
        const fromSet = connected.get(from) ?? new Set<string>();
        fromSet.add(to);
        connected.set(from, fromSet);
        const toSet = connected.get(to) ?? new Set<string>();
        toSet.add(from);
        connected.set(to, toSet);
      }
    }
  }

  const visible = themes.slice(0, 5).map((theme, index) => ({
    ...theme,
    position: POSITIONS[index] ?? 'top',
    connectedThemeIds: [...(connected.get(theme.id) ?? [])],
  }));
  const extraThemes = themes.slice(5).map((theme) => ({
    ...theme,
    connectedThemeIds: [...(connected.get(theme.id) ?? [])],
  }));

  const weekStart = startOfWeek(new Date());
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekStart.getDate() + 7);
  const weekBobbles = input.bobbles.filter(
    (bobble) => !bobble.archived && inRange(bobble.createdAt, { start: weekStart, end: weekEnd })
  );
  const weekDone = input.tasks.filter(
    (task) => task.done && task.completedAt && inRange(task.completedAt, { start: weekStart, end: weekEnd })
  );
  const topWeekThemes = themes
    .filter((theme) =>
      theme.bobbles.some((bobble) => inRange(bobble.createdAt, { start: weekStart, end: weekEnd }))
    )
    .slice(0, 2)
    .map((theme) => theme.title);
  const insightTitle =
    topWeekThemes.length === 0
      ? 'Your map is quiet this week.'
      : topWeekThemes.length === 1
        ? `${topWeekThemes[0]} took most of the space.`
        : `${topWeekThemes[0]} and ${topWeekThemes[1].toLowerCase()} took most of the space.`;

  return {
    themes: visible,
    extraThemes,
    loops,
    connections: connections.filter(
      (connection) =>
        visible.some((theme) => theme.id === connection.fromThemeId) &&
        visible.some((theme) => theme.id === connection.toThemeId)
    ),
    insight: {
      title: insightTitle,
      detail: `${weekBobbles.length} Bobble${weekBobbles.length === 1 ? '' : 's'} captured, ${weekDone.length} task${weekDone.length === 1 ? '' : 's'} done, ${loops.length} thought${loops.length === 1 ? '' : 's'} still looping.`,
    },
  };
}

export function searchThemeBrainMap(map: ThemeBrainMap, query: string) {
  const needle = query.trim().toLowerCase();
  if (!needle) return [];
  const results: { id: string; title: string; subtitle: string; themeId?: string; bobbleId?: string; taskId?: string }[] =
    [];

  for (const theme of [...map.themes, ...map.extraThemes]) {
    if (theme.title.toLowerCase().includes(needle) || theme.summary.toLowerCase().includes(needle)) {
      results.push({
        id: `theme:${theme.id}`,
        title: theme.title,
        subtitle: 'Theme',
        themeId: theme.id,
      });
    }
    for (const bobble of theme.bobbles) {
      if (bobble.title.toLowerCase().includes(needle)) {
        results.push({
          id: `bobble:${bobble.id}`,
          title: bobble.title,
          subtitle: theme.title,
          themeId: theme.id,
          bobbleId: bobble.id,
        });
      }
    }
    for (const task of theme.tasks) {
      if (task.title.toLowerCase().includes(needle) || task.notes?.toLowerCase().includes(needle)) {
        results.push({
          id: `task:${task.id}`,
          title: task.title,
          subtitle: theme.title,
          themeId: theme.id,
          taskId: task.id,
        });
      }
    }
  }

  return results.slice(0, 20);
}

export function findTheme(map: ThemeBrainMap, themeId: string) {
  return [...map.themes, ...map.extraThemes].find((theme) => theme.id === themeId) ?? null;
}
