import { db, FOLDER_0, NOTE_0, PROJECT_0, TASK_0 } from './db';
import { addDays, fromDay, weekday } from './dates';
import type { Check, FocusSession, Goal, Habit, Folder, Lang, Note, Priority, Project, Task } from './types';

const PRE = 'sample-';
export const isSample = (x: { id: string }) => x.id.startsWith(PRE);

const p = (text: string) => ({ type: 'paragraph', content: [{ type: 'text', text }] });
const h = (text: string) => ({ type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text }] });
const checks = (items: [string, boolean][]) => ({
  type: 'taskList', content: items.map(([s, checked]) => ({ type: 'taskItem', attrs: { checked }, content: [p(s)] })),
});

/** Optional example content. Ids are prefixed so it can be removed later without touching real data. */
export async function loadSample(lang: Lang, day: string) {
  const L = (ar: string, fr: string) => (lang === 'ar' ? ar : fr);
  const now = Date.now();
  const at = (d: string, hh: number) => fromDay(d).getTime() + hh * 36e5;
  let n = 0;
  const id = (k: string) => PRE + k;

  const projects: Project[] = [
    { id: id('p1'), name: L('إطلاق الموقع الجديد', 'Lancement du nouveau site'), description: L('إعادة بناء موقع الشركة ونشره قبل نهاية الشهر', 'Refonte et mise en ligne du site avant la fin du mois'), color: 0, status: 'active', deadline: addDays(day, 18), sections: [{ id: 's1', name: L('التصميم', 'Design') }, { id: 's2', name: L('التطوير', 'Développement') }], createdAt: now - 3, updatedAt: now, ...PROJECT_0, start: addDays(day, -14), goals: [{ id: 'g1', title: L('تحميل الصفحة في أقل من ثانيتين', 'Page chargée en moins de deux secondes'), done: false }, { id: 'g2', title: L('اعتماد الهوية البصرية', 'Identité visuelle validée'), done: true }] },
    { id: id('p2'), name: L('تعلّم الإنجليزية', 'Apprendre l’anglais'), description: L('نصف ساعة يوميًا', 'Une demi-heure par jour'), color: 1, status: 'active', deadline: null, sections: [], createdAt: now - 2, updatedAt: now, ...PROJECT_0 },
    { id: id('p3'), name: L('تجهيز المكتب المنزلي', 'Aménager le bureau'), description: '', color: 4, status: 'active', deadline: addDays(day, 9), sections: [], createdAt: now - 1, updatedAt: now, ...PROJECT_0 },
  ];

  const task = (title: string, x: Partial<Task> = {}): Task => ({
    id: id(`t${n++}`), title, notes: '', priority: 0, due: null, time: null, duration: 30, projectId: null, sectionId: null, tags: [],
    subtasks: [], repeat: null, completedAt: null, nextId: null, ...TASK_0, createdAt: now + n, updatedAt: now, ...x,
  });
  const P = (x: number) => x as Priority;
  const tasks: Task[] = [
    task(L('مراجعة تصميم الصفحة الرئيسية', 'Relire la maquette d’accueil'), { due: day, time: '09:30', duration: 60, priority: P(3), projectId: id('p1'), sectionId: 's1', status: 'doing', deadline: addDays(day, 2), noteId: id('n1'), subtasks: [{ id: 'a', title: L('نسخة الهاتف', 'Version mobile'), done: true }, { id: 'b', title: L('تباين الألوان', 'Contraste des couleurs'), done: false }], tags: [L('عمل', 'travail')] }),
    task(L('اجتماع الفريق الأسبوعي', 'Réunion d’équipe hebdomadaire'), { due: day, time: '11:00', duration: 45, priority: P(2), repeat: { freq: 'weekly', interval: 1, days: [weekday(day)] }, tags: [L('عمل', 'travail')] }),
    task(L('درس محادثة', 'Leçon de conversation'), { due: day, time: '18:30', projectId: id('p2'), repeat: { freq: 'daily', interval: 1 } }),
    task(L('الاتصال بمزوّد الإنترنت', 'Appeler le fournisseur internet'), { due: day, priority: P(1) }),
    task(L('إرسال الفاتورة إلى العميل', 'Envoyer la facture au client'), { due: addDays(day, -2), priority: P(3), tags: [L('مالية', 'finances')] }),
    task(L('كتابة محتوى صفحة الخدمات', 'Rédiger la page Services'), { due: addDays(day, 1), time: '10:00', duration: 90, projectId: id('p1'), sectionId: 's2', priority: P(2) }),
    task(L('شراء كرسي مريح', 'Acheter une chaise confortable'), { due: addDays(day, 3), projectId: id('p3') }),
    task(L('موعد طبيب الأسنان', 'Rendez-vous chez le dentiste'), { due: addDays(day, 5), time: '15:00' }),
    task(L('دفع الإيجار', 'Payer le loyer'), { due: addDays(day, 12), repeat: { freq: 'monthly', interval: 1, anchorDay: fromDay(addDays(day, 12)).getDate() }, tags: [L('مالية', 'finances')] }),
    task(L('ربط نموذج التواصل', 'Connecter le formulaire de contact'), { projectId: id('p1'), sectionId: 's2' }),
    task(L('قراءة كتاب عن إدارة الوقت', 'Lire un livre sur la gestion du temps')),
  ];
  const doneTitles: [string, string, string | null][] = [
    [L('اختيار الخطوط والألوان', 'Choisir polices et couleurs'), 's1', id('p1')], [L('حجز اسم النطاق', 'Réserver le nom de domaine'), 's2', id('p1')],
    [L('قياس مساحة المكتب', 'Mesurer la pièce'), '', id('p3')], [L('درس القواعد', 'Leçon de grammaire'), '', id('p2')], [L('ترتيب البريد', 'Trier les e-mails'), '', null],
  ];
  const counts = [1, 2, 4, 3, 2, 5, 1, 0, 3, 2, 4, 2, 3, 1];
  counts.forEach((c, back) => {
    for (let k = 0; k < c; k++) {
      const [title, sec, projectId] = doneTitles[(back + k) % doneTitles.length];
      const d = addDays(day, -back);
      tasks.push(task(title, { projectId, sectionId: sec || null, due: (back + k) % 4 ? d : addDays(d, -1), completedAt: back ? at(d, 10 + k) : Math.min(now, at(d, 9)), createdAt: at(d, 8) }));
    }
  });

  const folders: Folder[] = [
    { id: id('f1'), name: L('العمل', 'Travail'), createdAt: now - 2, ...FOLDER_0 },
    { id: id('f2'), name: L('شخصي', 'Personnel'), createdAt: now - 1, ...FOLDER_0 },
    { id: id('f3'), name: L('اجتماعات', 'Réunions'), createdAt: now, parentId: id('f1') },
  ];
  const note = (k: string, title: string, content: object[], x: Partial<Note>): Note => {
    const texts: string[] = [];
    JSON.stringify(content, (key, v) => (key === 'text' && texts.push(v), v));
    return { id: id(k), title, doc: { type: 'doc', content }, text: texts.join('\n'), folderId: null, projectId: null, pinned: false, ...NOTE_0, createdAt: now, updatedAt: now, ...x };
  };
  const notes: Note[] = [
    note('n1', L('محضر اجتماع الإطلاق', 'Compte rendu du lancement'), [
      h(L('القرارات', 'Décisions')), p(L('اعتماد التصميم الثاني مع تبسيط القائمة العلوية.', 'La deuxième maquette est retenue, avec un menu simplifié.')),
      h(L('المتابعة', 'Suivi')), checks([[L('إرسال النصوص النهائية', 'Envoyer les textes définitifs'), true], [L('تجربة الموقع على الهاتف', 'Tester le site sur mobile'), false], [L('تحديد موعد النشر', 'Fixer la date de publication'), false]]),
    ], { folderId: id('f3'), projectId: id('p1'), pinned: true, tags: [L('عمل', 'travail')] }),
    note('n2', L('أفكار لعطلة الصيف', 'Idées pour l’été'), [p(L('رحلة قصيرة إلى الساحل، أو أسبوع في الجبل بعيدًا عن الهاتف.', 'Un court séjour sur la côte, ou une semaine à la montagne sans téléphone.'))], { folderId: id('f2'), favorite: true, updatedAt: now - 864e5 }),
    note('n3', L('قائمة المشتريات', 'Liste de courses'), [checks([[L('قهوة', 'Café'), false], [L('خبز', 'Pain'), true], [L('فواكه', 'Fruits'), false]])], { updatedAt: now - 2 * 864e5 }),
  ];
  const sessions: FocusSession[] = [2, 1, 3, 2, 0, 4, 2, 1, 0, 2, 3, 1, 2, 2].flatMap((c, back) =>
    Array.from({ length: c }, (_, k) => ({ id: id(`f${back}-${k}`), taskId: id('t0'), day: addDays(day, -back), startedAt: back ? at(addDays(day, -back), 9 + k) : now - (c - k) * 35 * 6e4, minutes: 25 })));

  const every = [0, 1, 2, 3, 4, 5, 6];
  const habits: Habit[] = [
    { id: id('h1'), name: L('قراءة 20 دقيقة', 'Lire 20 minutes'), color: 0, days: every, archived: false, createdAt: at(addDays(day, -27), 8), updatedAt: now },
    { id: id('h2'), name: L('مشي', 'Marcher'), color: 4, days: every, archived: false, createdAt: at(addDays(day, -27), 8) + 1, updatedAt: now },
  ];
  const ticks: Check[] = habits.flatMap((x, k) => Array.from({ length: 27 }, (_, i) => i + 1).filter((i) => (i * (k + 3)) % 7 !== 5)
    .map((i) => ({ id: `${x.id}@${addDays(day, -i)}`, habitId: x.id, day: addDays(day, -i), at: at(addDays(day, -i), 20) })));
  const goals: Goal[] = [
    { id: id('g1'), title: L('إنجاز 15 مهمة', 'Terminer 15 tâches'), kind: 'tasks', period: 'week', target: 15, current: 0, deadline: null, createdAt: now - 2, updatedAt: now },
    { id: id('g2'), title: L('قراءة 12 كتابًا', 'Lire 12 livres'), kind: 'manual', period: 'once', target: 12, current: 5, deadline: addDays(day, 120), createdAt: now - 1, updatedAt: now },
  ];

  await db.transaction('rw', [db.tasks, db.notes, db.folders, db.projects, db.sessions, db.habits, db.checks, db.goals], async () => {
    await db.habits.bulkPut(habits);
    await db.checks.bulkPut(ticks);
    await db.goals.bulkPut(goals);
    await db.projects.bulkPut(projects);
    await db.tasks.bulkPut(tasks);
    await db.folders.bulkPut(folders);
    await db.notes.bulkPut(notes);
    await db.sessions.bulkPut(sessions);
  });
}

export const removeSample = () =>
  db.transaction('rw', [db.tasks, db.notes, db.folders, db.projects, db.sessions, db.habits, db.checks, db.goals], async () => {
    for (const k of ['tasks', 'notes', 'folders', 'projects', 'sessions', 'habits', 'checks', 'goals'] as const) await db.table(k).where('id').startsWith(PRE).delete();
    // Anything the person added inside a sample project or folder stays, detached.
    await db.tasks.filter((t) => !!t.projectId?.startsWith(PRE)).modify({ projectId: null, sectionId: null });
    await db.notes.filter((x) => !!x.projectId?.startsWith(PRE)).modify({ projectId: null });
    await db.notes.filter((x) => !!x.folderId?.startsWith(PRE)).modify({ folderId: null });
    await db.folders.filter((x) => !!x.parentId?.startsWith(PRE)).modify({ parentId: null });
    await db.tasks.filter((x) => !!x.noteId?.startsWith(PRE)).modify({ noteId: null });
  });
