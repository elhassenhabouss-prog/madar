import { useState } from 'react';
import { addDays, toDay } from '../lib/dates';
import { go, setParam, useRoute } from '../lib/router';
import { useData, useDayLabel, useI18n } from '../lib/store';
import type { Task } from '../lib/types';
import { byDue, byOrder, QuickAdd, TaskGroup, type GroupDrop } from '../components/tasks';
import { Empty, Seg } from '../components/ui';

type Tab = 'all' | 'inbox' | 'week' | 'completed';
type Group = 'date' | 'priority' | 'project';

export default function Tasks() {
  const { tasks, day, projects, projectById } = useData();
  const { t } = useI18n();
  const label = useDayLabel();
  const { path, q } = useRoute();
  const tab = (['inbox', 'week', 'completed'].includes(path[1]) ? path[1] : 'all') as Tab;
  const group = (q.get('by') ?? 'date') as Group;
  const tag = q.get('tag');
  const [limit, setLimit] = useState(100);

  const base = tasks.filter((x) => (tab === 'completed' ? x.completedAt : !x.completedAt) && (tab !== 'inbox' || !x.projectId) && (tab !== 'week' || (!!x.due && x.due <= addDays(day, 7))));
  const tm = addDays(day, 1), wk = addDays(day, 7);
  const tagList = [...new Set(base.flatMap((x) => x.tags))].sort();
  const list = base.filter((x) => !tag || x.tags.includes(tag));

  let groups: { key: string; title: string; tasks: Task[]; tone?: 'late'; hideDate?: boolean; hideProject?: boolean; drag?: boolean; drop?: GroupDrop }[];
  if (tab === 'completed') {
    const by = new Map<string, Task[]>();
    for (const x of [...list].sort((a, b) => b.completedAt! - a.completedAt!).slice(0, limit)) {
      const d = toDay(new Date(x.completedAt!));
      by.set(d, [...(by.get(d) ?? []), x]);
    }
    groups = [...by].map(([d, l]) => ({ key: d, title: label(d, true), tasks: l }));
  } else if (group === 'priority') {
    groups = ([3, 2, 1, 0] as const).map((p) => ({ key: `p${p}`, title: t(`p${p}`), drop: { patch: { priority: p }, sort: false }, tasks: list.filter((x) => x.priority === p).sort(byDue) }));
  } else if (group === 'project') {
    groups = [
      { key: '-', title: t('noProject'), drop: { patch: { projectId: null }, sort: false }, tasks: list.filter((x) => !x.projectId || !projectById.has(x.projectId)).sort(byDue) },
      ...projects.map((p) => ({ key: p.id, title: p.name, hideProject: true, drop: { patch: { projectId: p.id }, sort: false }, tasks: list.filter((x) => x.projectId === p.id).sort(byDue) })),
    ];
  } else {
    const pick = (f: (x: Task) => boolean, by = byDue) => list.filter(f).sort(by);
    const on = (due: string | null): GroupDrop => ({ patch: { due }, sort: true });
    groups = [
      { key: 'late', title: t('overdue'), tone: 'late', drag: true, tasks: pick((x) => !!x.due && x.due < day) },
      { key: 'today', title: t('today'), hideDate: true, drop: on(day), tasks: pick((x) => x.due === day, byOrder) },
      { key: 'tm', title: t('tomorrow'), hideDate: true, drop: on(tm), tasks: pick((x) => x.due === tm, byOrder) },
      { key: 'wk', title: t('thisWeek'), drag: true, tasks: pick((x) => !!x.due && x.due > tm && x.due <= wk) },
      { key: 'later', title: t('later'), drag: true, tasks: pick((x) => !!x.due && x.due > wk) },
      { key: 'none', title: t('noDate'), drop: on(null), tasks: pick((x) => !x.due, byOrder) },
    ];
  }

  return (
    <div className="page narrow">
      <header className="page-head"><h1>{t('tasks')}</h1></header>
      <div className="toolbar">
        <Seg label={t('tasks')} value={tab} options={[['all', t('all')], ['inbox', t('inbox')], ['week', t('next7')], ['completed', t('completed')]]}
          onChange={(v) => go(v === 'all' ? 'tasks' : `tasks/${v}`, { replace: true })} />
        {tab !== 'completed' && (
          <label className="pick">{t('groupBy')}
            <select value={group} onChange={(e) => setParam('by', e.target.value === 'date' ? null : e.target.value)}>
              <option value="date">{t('date')}</option>
              <option value="priority">{t('priority')}</option>
              <option value="project">{t('project')}</option>
            </select>
          </label>
        )}
      </div>
      {tagList.length > 0 && (
        <div className="chips" role="group" aria-label={t('tags')}>
          {tagList.map((g) => <button type="button" key={g} className="chip" aria-pressed={g === tag} onClick={() => setParam('tag', g === tag ? null : g)}>#{g}</button>)}
        </div>
      )}
      {tab !== 'completed' && <QuickAdd defaults={{ due: tab === 'week' ? day : null }} />}
      {groups.map(({ key, ...g }) => <TaskGroup key={key} {...g} />)}
      {!list.length && <Empty title={t(tab === 'completed' ? 'emptyDone' : 'emptyTasks')} hint={t(tab === 'completed' ? 'emptyDoneHint' : 'emptyTasksHint')} />}
      {tab === 'completed' && list.length > limit && <button type="button" className="btn wide" onClick={() => setLimit(limit + 100)}>{t('showMore')}</button>}
    </div>
  );
}
