import type { Lang } from './types';

/** [Arabic, French] */
const D = {
  app: ['مَدار', 'MADAR'],
  today: ['اليوم', 'Aujourd’hui'], tasks: ['المهام', 'Tâches'], calendar: ['التقويم', 'Calendrier'], notes: ['الملاحظات', 'Notes'],
  projects: ['المشاريع', 'Projets'], focus: ['التركيز', 'Concentration'], stats: ['الإحصائيات', 'Statistiques'], settings: ['الإعدادات', 'Réglages'],
  more: ['المزيد', 'Plus'], search: ['بحث', 'Rechercher'], menu: ['خيارات', 'Options'], close: ['إغلاق', 'Fermer'], cancel: ['إلغاء', 'Annuler'],
  save: ['حفظ', 'Enregistrer'], add: ['إضافة', 'Ajouter'], edit: ['تعديل', 'Modifier'], del: ['حذف', 'Supprimer'], undo: ['تراجع', 'Annuler'], back: ['رجوع', 'Retour'],
  tomorrow: ['غدًا', 'Demain'], yesterday: ['أمس', 'Hier'], nextWeek: ['بعد أسبوع', 'Dans une semaine'], noDate: ['بلا تاريخ', 'Sans date'],
  overdue: ['متأخرة', 'En retard'], thisWeek: ['خلال 7 أيام', 'Sous 7 jours'], later: ['لاحقًا', 'Plus tard'],
  mainNav: ['التنقل الرئيسي', 'Navigation principale'], skip: ['تخطَّ إلى المحتوى', 'Aller au contenu'],

  // Tasks
  newTask: ['مهمة جديدة', 'Nouvelle tâche'],
  addTaskPh: ['أضف مهمة… مثال: اجتماع غدًا 15:00 !عالية #عمل', 'Ajouter une tâche… ex. Réunion demain 15h !haute #travail'],
  addTaskShort: ['أضف مهمة', 'Ajouter une tâche'],
  taskAdded: ['أُضيفت المهمة', 'Tâche ajoutée'], taskDone: ['أُنجزت المهمة', 'Tâche terminée'], taskDoneNext: ['أُنجزت. الموعد التالي: {d}', 'Terminée. Prochaine : {d}'],
  taskDeleted: ['حُذفت المهمة', 'Tâche supprimée'], complete: ['إنجاز: {t}', 'Terminer : {t}'], reopen: ['إعادة فتح: {t}', 'Rouvrir : {t}'],
  title: ['العنوان', 'Titre'], taskDetails: ['تفاصيل المهمة', 'Détails de la tâche'], details: ['التفاصيل', 'Détails'], detailsPh: ['أضف تفاصيل أو روابط', 'Ajouter des détails ou des liens'],
  subtasks: ['المهام الفرعية', 'Sous-tâches'], addSubtask: ['أضف مهمة فرعية', 'Ajouter une sous-tâche'],
  date: ['الموعد', 'Date'], time: ['الوقت', 'Heure'], duration: ['المدة', 'Durée'], priority: ['الأولوية', 'Priorité'], project: ['المشروع', 'Projet'], section: ['القسم', 'Section'], tags: ['الوسوم', 'Étiquettes'],
  p0: ['بلا أولوية', 'Sans priorité'], p1: ['منخفضة', 'Basse'], p2: ['متوسطة', 'Moyenne'], p3: ['عالية', 'Haute'],
  addTag: ['أضف وسمًا', 'Ajouter une étiquette'], removeTag: ['إزالة الوسم {t}', 'Retirer l’étiquette {t}'], noProject: ['بلا مشروع', 'Sans projet'], noSection: ['بلا قسم', 'Sans section'],
  repeat: ['التكرار', 'Répétition'], noRepeat: ['لا تتكرر', 'Ne se répète pas'], daily: ['كل يوم', 'Chaque jour'], weekly: ['كل أسبوع', 'Chaque semaine'], monthly: ['كل شهر', 'Chaque mois'],
  everyDays: ['كل {n} يوم', 'Tous les {n} jours'], everyWeeks: ['كل {n} أسبوع', 'Toutes les {n} semaines'], everyMonths: ['كل {n} شهر', 'Tous les {n} mois'],
  interval: ['الفاصل', 'Intervalle'], less: ['إنقاص', 'Réduire'], plus: ['زيادة', 'Augmenter'], onDays: ['في أيام', 'Les jours'],
  clearTime: ['إزالة الوقت', 'Retirer l’heure'], setDate: ['حدّد موعدًا', 'Planifier'], createdOn: ['أُنشئت {d}', 'Créée : {d}'], completedOn: ['أُنجزت {d}', 'Terminée : {d}'],
  startFocus: ['ابدأ التركيز', 'Se concentrer'], all: ['الكل', 'Toutes'], inbox: ['الوارد', 'Réception'], completed: ['المكتملة', 'Terminées'],
  groupBy: ['التجميع حسب', 'Grouper par'], showMore: ['عرض المزيد', 'Afficher plus'], moveAllToday: ['انقلها إلى اليوم', 'Reporter à aujourd’hui'], movedToday: ['نُقلت إلى اليوم', 'Reportées à aujourd’hui'],
  doneToday: ['أُنجزت اليوم', 'Terminées aujourd’hui'],
  emptyToday: ['لا مهام لهذا اليوم', 'Rien de prévu aujourd’hui'], emptyTodayHint: ['أضف مهمة جديدة، أو حدّد موعدًا لمهمة من قائمة المهام.', 'Ajoutez une tâche, ou planifiez-en une depuis vos tâches.'],
  allDone: ['أنهيت مهام اليوم', 'Journée bouclée'], allDoneHint: ['يمكنك التخطيط للغد من التقويم.', 'Vous pouvez préparer demain depuis le calendrier.'],
  emptyTasks: ['لا مهام هنا', 'Aucune tâche ici'], emptyTasksHint: ['أضف مهمة وستظهر في هذه القائمة.', 'Ajoutez une tâche, elle apparaîtra ici.'],
  emptyDone: ['لم تُنجز أي مهمة بعد', 'Aucune tâche terminée'], emptyDoneHint: ['ما تنجزه يُحفظ هنا مع تاريخه.', 'Les tâches terminées sont conservées ici avec leur date.'],
  sampleOffer: ['جرّب التطبيق ببيانات نموذجية يمكنك حذفها لاحقًا.', 'Essayez l’application avec des exemples, supprimables ensuite.'], loadSample: ['أضف بيانات نموذجية', 'Ajouter des exemples'], sampleLoaded: ['أُضيفت البيانات النموذجية', 'Exemples ajoutés'],

  // Day summary
  remaining: ['متبقية', 'Restantes'], done: ['منجزة', 'Terminées'], focused: ['تركيز', 'Concentration'], dayPath: ['مسار اليوم', 'Trajectoire du jour'], now: ['الآن', 'Maintenant'],
  activeProjects: ['مشاريع جارية', 'Projets en cours'], recentNotes: ['آخر الملاحظات', 'Notes récentes'], seeAll: ['عرض الكل', 'Tout voir'],

  // Projects
  newProject: ['مشروع جديد', 'Nouveau projet'], editProject: ['تعديل المشروع', 'Modifier le projet'], projectName: ['اسم المشروع', 'Nom du projet'], description: ['الوصف', 'Description'], color: ['اللون', 'Couleur'], deadline: ['الموعد النهائي', 'Échéance'],
  active: ['جارية', 'En cours'], finished: ['منتهية', 'Terminés'], archived: ['مؤرشفة', 'Archivés'], markFinished: ['إنهاء المشروع', 'Terminer le projet'], reactivate: ['إعادة تنشيط', 'Réactiver'], archive: ['أرشفة', 'Archiver'],
  projectDeleted: ['حُذف المشروع ومهامه', 'Projet et tâches supprimés'], addSection: ['أضف قسمًا', 'Ajouter une section'], sectionName: ['اسم القسم', 'Nom de la section'],
  emptyProjects: ['لا مشاريع هنا', 'Aucun projet ici'], emptyProjectsHint: ['أنشئ مشروعًا لتجميع المهام والملاحظات ومتابعة نسبة الإنجاز.', 'Créez un projet pour regrouper tâches et notes et suivre l’avancement.'],
  progressOf: ['{d} من {t}', '{d} sur {t}'], projectNotes: ['ملاحظات المشروع', 'Notes du projet'], projectMissing: ['هذا المشروع غير موجود', 'Ce projet n’existe pas'], showDone: ['إظهار المكتملة', 'Afficher les terminées'], hideDone: ['إخفاء المكتملة', 'Masquer les terminées'],

  // Notes
  newNote: ['ملاحظة جديدة', 'Nouvelle note'], untitled: ['بلا عنوان', 'Sans titre'], notePh: ['اكتب هنا…', 'Écrivez ici…'], noteTitlePh: ['عنوان الملاحظة', 'Titre de la note'], allNotes: ['كل الملاحظات', 'Toutes les notes'],
  folder: ['المجلد', 'Dossier'], newFolder: ['مجلد جديد', 'Nouveau dossier'], folderName: ['اسم المجلد', 'Nom du dossier'], noFolder: ['بلا مجلد', 'Sans dossier'], renameFolder: ['إعادة تسمية المجلد', 'Renommer le dossier'], deleteFolder: ['حذف المجلد', 'Supprimer le dossier'], folderDeleted: ['حُذف المجلد وبقيت ملاحظاته', 'Dossier supprimé, notes conservées'],
  noteDeleted: ['حُذفت الملاحظة', 'Note supprimée'], pin: ['تثبيت', 'Épingler'], unpin: ['إلغاء التثبيت', 'Désépingler'], emptyNotes: ['لا ملاحظات هنا', 'Aucune note ici'], emptyNotesHint: ['أنشئ ملاحظة لتدوين فكرة أو قائمة أو محضر.', 'Créez une note pour une idée, une liste ou un compte rendu.'], pickNote: ['اختر ملاحظة لقراءتها', 'Choisissez une note à lire'],
  filterNotes: ['ابحث في الملاحظات', 'Filtrer les notes'], saved: ['محفوظة', 'Enregistrée'], saving: ['جارٍ الحفظ…', 'Enregistrement…'],
  fH1: ['عنوان كبير', 'Grand titre'], fH2: ['عنوان متوسط', 'Titre moyen'], fH3: ['عنوان صغير', 'Petit titre'], fBold: ['عريض', 'Gras'], fItalic: ['مائل', 'Italique'], fUnder: ['تسطير', 'Souligné'], fStrike: ['يتوسطه خط', 'Barré'], fMark: ['تمييز', 'Surligner'],
  fUl: ['قائمة نقطية', 'Liste à puces'], fOl: ['قائمة مرقمة', 'Liste numérotée'], fCheck: ['قائمة تحقق', 'Liste de contrôle'], fQuote: ['اقتباس', 'Citation'], fCode: ['كود', 'Code'], fLink: ['رابط', 'Lien'], fHr: ['فاصل', 'Séparateur'], fUndo: ['تراجع', 'Annuler'], fRedo: ['إعادة', 'Rétablir'],
  linkUrl: ['عنوان الرابط', 'Adresse du lien'], removeLink: ['إزالة الرابط', 'Retirer le lien'], badLink: ['اكتب عنوانًا صحيحًا مثل example.com', 'Saisissez une adresse valide, ex. example.com'], formatting: ['التنسيق', 'Mise en forme'],

  // Calendar
  dayV: ['يوم', 'Jour'], week: ['أسبوع', 'Semaine'], month: ['شهر', 'Mois'], prev: ['السابق', 'Précédent'], next: ['التالي', 'Suivant'], allDay: ['كل اليوم', 'Journée'], moved: ['نُقلت إلى {d}', 'Déplacée : {d}'], nothingDay: ['لا شيء مجدول', 'Rien de planifié'], addOn: ['أضف مهمة: {d}', 'Ajouter une tâche : {d}'],

  // Focus
  mFocus: ['تركيز', 'Concentration'], mShort: ['استراحة قصيرة', 'Pause courte'], mLong: ['استراحة طويلة', 'Pause longue'], start: ['ابدأ', 'Démarrer'], pause: ['إيقاف مؤقت', 'Pause'], resume: ['استئناف', 'Reprendre'], reset: ['إعادة ضبط', 'Réinitialiser'], finish: ['إنهاء وحفظ', 'Terminer et enregistrer'], skipBreak: ['تخطّي', 'Passer'],
  focusOn: ['التركيز على', 'Se concentrer sur'], noTask: ['بلا مهمة محددة', 'Sans tâche précise'], focusEnd: ['انتهت جلسة التركيز. وقت الاستراحة.', 'Séance terminée. C’est l’heure de la pause.'], breakEnd: ['انتهت الاستراحة', 'La pause est terminée'], sessionsToday: ['جلسات اليوم', 'Séances du jour'], noSessions: ['لم تُكمل أي جلسة اليوم.', 'Aucune séance terminée aujourd’hui.'], focusDiscard: ['أقل من دقيقة، لم تُحفظ', 'Moins d’une minute, non enregistrée'], focusSaved: ['حُفظت الجلسة: {d}', 'Séance enregistrée : {d}'],

  // Statistics
  range: ['الفترة', 'Période'], d7: ['7 أيام', '7 jours'], d30: ['30 يومًا', '30 jours'], d90: ['90 يومًا', '90 jours'], doneTasks: ['مهام منجزة', 'Tâches terminées'], focusTime: ['وقت التركيز', 'Temps de concentration'], streak: ['أيام إنجاز متتالية', 'Jours actifs d’affilée'], onTime: ['في الموعد', 'À temps'], onTimeOf: ['{d} من {t} مهمة مؤرخة', '{d} sur {t} tâches datées'],
  donePerDay: ['المهام المنجزة يوميًا', 'Tâches terminées par jour'], donePerWeek: ['المهام المنجزة أسبوعيًا', 'Tâches terminées par semaine'], focusPerDay: ['دقائق التركيز يوميًا', 'Minutes de concentration par jour'], focusPerWeek: ['دقائق التركيز أسبوعيًا', 'Minutes de concentration par semaine'], byProject: ['المنجز حسب المشروع', 'Terminées par projet'], showTable: ['عرض كجدول', 'Voir en tableau'], showChart: ['عرض كرسم', 'Voir en graphique'], noStats: ['لا بيانات في هذه الفترة بعد', 'Aucune donnée sur cette période'], noStatsHint: ['أنجز مهمة أو أكمل جلسة تركيز لتظهر الأرقام هنا.', 'Terminez une tâche ou une séance pour voir vos chiffres.'], vsPrev: ['{n} عن الفترة السابقة', '{n} vs période précédente'],

  // Search
  searchPh: ['ابحث في المهام والملاحظات والمشاريع', 'Rechercher tâches, notes et projets'], noResults: ['لا نتائج لـ «{q}»', 'Aucun résultat pour « {q} »'], goTo: ['انتقال وإنشاء', 'Aller à et créer'], results: ['النتائج', 'Résultats'], kTask: ['مهمة', 'Tâche'], kNote: ['ملاحظة', 'Note'], kProject: ['مشروع', 'Projet'], createTask: ['أنشئ مهمة «{q}»', 'Créer la tâche « {q} »'],

  // Settings
  appearance: ['المظهر واللغة', 'Apparence et langue'], language: ['اللغة', 'Langue'], theme: ['السمة', 'Thème'], light: ['نهاري', 'Clair'], dark: ['ليلي', 'Sombre'], system: ['حسب الجهاز', 'Système'], weekStart: ['بداية الأسبوع', 'Début de semaine'],
  focusSettings: ['مؤقت التركيز والتنبيهات', 'Minuteur et rappels'], minutes: ['دقيقة', 'min'], sound: ['صوت عند انتهاء الجلسة', 'Son en fin de séance'], reminders: ['تنبيه المهام في وقتها', 'Rappel des tâches à l’heure'], remindersHint: ['يعمل ما دام التطبيق مفتوحًا، ولو في الخلفية.', 'Fonctionne tant que l’application est ouverte, même en arrière-plan.'], remindersDenied: ['المتصفح يمنع الإشعارات. اسمح بها من إعدادات الموقع.', 'Le navigateur bloque les notifications. Autorisez-les dans les réglages du site.'],
  backup: ['النسخ الاحتياطي', 'Sauvegarde'], backupHint: ['بياناتك محفوظة على هذا الجهاز فقط، ومسح بيانات المتصفح يحذفها. صدّر نسخة بانتظام.', 'Vos données restent sur cet appareil, et effacer les données du navigateur les supprime. Exportez régulièrement.'], exportB: ['تصدير نسخة', 'Exporter'], importB: ['استيراد نسخة', 'Importer'], lastBackup: ['آخر نسخة: {d}', 'Dernière sauvegarde : {d}'], neverBackup: ['لم تُصدَّر أي نسخة بعد', 'Aucune sauvegarde exportée'], exported: ['صُدّرت النسخة الاحتياطية', 'Sauvegarde exportée'],
  importFound: ['تحتوي النسخة على: {d}', 'Cette sauvegarde contient : {d}'], merge: ['دمج مع بياناتي', 'Fusionner avec mes données'], mergeHint: ['يضيف الناقص، ويُبقي الأحدث من كل عنصر.', 'Ajoute ce qui manque et garde la version la plus récente.'], replace: ['استبدال كل بياناتي', 'Remplacer toutes mes données'], replaceHint: ['يحذف بياناتك الحالية ويضع محتوى النسخة مكانها.', 'Supprime vos données actuelles et les remplace.'], imported: ['اكتمل الاستيراد', 'Importation terminée'],
  errJson: ['تعذّرت قراءة الملف. تأكد أنه ملف JSON سليم.', 'Fichier illisible. Vérifiez qu’il s’agit d’un JSON valide.'], errFormat: ['هذا الملف ليس نسخة احتياطية من مَدار.', 'Ce fichier n’est pas une sauvegarde MADAR.'], errVersion: ['النسخة من إصدار أحدث. حدّث التطبيق ثم أعد المحاولة.', 'Sauvegarde d’une version plus récente. Mettez l’application à jour.'], errSave: ['تعذّر الحفظ. قد تكون مساحة التخزين ممتلئة.', 'Échec de l’enregistrement. Le stockage est peut-être plein.'],
  install: ['تثبيت التطبيق', 'Installer l’application'], installHint: ['يفتح في نافذة مستقلة ويعمل دون إنترنت.', 'S’ouvre dans sa propre fenêtre et fonctionne hors ligne.'], installBtn: ['تثبيت', 'Installer'], installedOk: ['التطبيق مثبّت على هذا الجهاز', 'Application installée sur cet appareil'], installManual: ['من قائمة المتصفح اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».', 'Dans le menu du navigateur, choisissez « Installer l’application » ou « Ajouter à l’écran d’accueil ».'],
  dangerZone: ['حذف البيانات', 'Suppression des données'], removeSample: ['حذف البيانات النموذجية', 'Supprimer les exemples'], sampleRemoved: ['حُذفت البيانات النموذجية', 'Exemples supprimés'], wipe: ['حذف كل البيانات', 'Tout supprimer'], wipeConfirm: ['سيُحذف كل ما في التطبيق نهائيًا من هذا الجهاز. لا يمكن التراجع.', 'Tout le contenu sera définitivement supprimé de cet appareil. Action irréversible.'], wiped: ['حُذفت كل البيانات', 'Toutes les données ont été supprimées'],
  updateReady: ['يتوفر إصدار جديد', 'Nouvelle version disponible'], reload: ['تحديث', 'Mettre à jour'], offlineReady: ['التطبيق جاهز للعمل دون إنترنت', 'L’application est prête hors ligne'], storageUsed: ['المساحة المستخدمة: {n}', 'Espace utilisé : {n}'], shortcuts: ['اختصارات لوحة المفاتيح', 'Raccourcis clavier'], toggleTheme: ['تبديل الوضع الليلي', 'Basculer le mode sombre'],
  crash: ['حدث خطأ غير متوقع. بياناتك ما زالت محفوظة.', 'Une erreur est survenue. Vos données sont conservées.'],
} as const;
export type Key = keyof typeof D;

type Forms = Partial<Record<Intl.LDMLPluralRule, string>> & { other: string };
const P = {
  task: [{ zero: 'لا مهام', one: 'مهمة واحدة', two: 'مهمتان', few: '{n} مهام', other: '{n} مهمة' }, { one: '{n} tâche', other: '{n} tâches' }],
  note: [{ zero: 'لا ملاحظات', one: 'ملاحظة واحدة', two: 'ملاحظتان', few: '{n} ملاحظات', other: '{n} ملاحظة' }, { one: '{n} note', other: '{n} notes' }],
  project: [{ zero: 'لا مشاريع', one: 'مشروع واحد', two: 'مشروعان', few: '{n} مشاريع', many: '{n} مشروعًا', other: '{n} مشروع' }, { one: '{n} projet', other: '{n} projets' }],
  left: [{ one: 'بقي يوم واحد', two: 'بقي يومان', few: 'بقي {n} أيام', many: 'بقي {n} يومًا', other: 'بقي {n} يوم' }, { one: '{n} jour restant', other: '{n} jours restants' }],
  late: [{ one: 'متأخر بيوم', two: 'متأخر بيومين', few: 'متأخر بـ{n} أيام', many: 'متأخر بـ{n} يومًا', other: 'متأخر بـ{n} يوم' }, { one: '{n} jour de retard', other: '{n} jours de retard' }],
  session: [{ zero: 'لا جلسات', one: 'جلسة واحدة', two: 'جلستان', few: '{n} جلسات', other: '{n} جلسة' }, { one: '{n} séance', other: '{n} séances' }],
} satisfies Record<string, [Forms, Forms]>;
export type PKey = keyof typeof P;

const fill = (s: string, v?: Record<string, string | number>) =>
  v ? s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? '')) : s;

export function makeI18n(lang: Lang) {
  const i = lang === 'ar' ? 0 : 1;
  // Latin digits in Arabic: they match the timer, the calendar grid and what people type.
  const locale = lang === 'ar' ? 'ar-u-nu-latn' : 'fr';
  const rules = new Intl.PluralRules(lang);
  const cache = new Map<string, Intl.DateTimeFormat>();
  return {
    lang,
    df(o: Intl.DateTimeFormatOptions) {
      const k = JSON.stringify(o);
      let f = cache.get(k);
      if (!f) cache.set(k, (f = new Intl.DateTimeFormat(locale, o)));
      return f;
    },
    t: (k: Key, v?: Record<string, string | number>) => fill(D[k][i], v),
    tn(k: PKey, n: number) {
      const f = P[k][i] as Forms;
      return fill(f[rules.select(n)] ?? f.other, { n });
    },
    dur(min: number) {
      const [H, M] = lang === 'ar' ? ['س', 'د'] : ['h', 'min'];
      const h = Math.floor(min / 60), m = min % 60;
      return h ? (m ? `${h} ${H} ${m} ${M}` : `${h} ${H}`) : `${m} ${M}`;
    },
  };
}
export type I18n = ReturnType<typeof makeI18n>;
