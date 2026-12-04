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
  date: ['الموعد', 'Date'], time: ['الوقت', 'Heure'], duration: ['المدة', 'Durée'], priority: ['الأولوية', 'Priorité'], project: ['المشروع', 'Projet'], section: ['المرحلة', 'Étape'], tags: ['الوسوم', 'Étiquettes'],
  p0: ['بلا أولوية', 'Sans priorité'], p1: ['منخفضة', 'Basse'], p2: ['متوسطة', 'Moyenne'], p3: ['عالية', 'Haute'],
  addTag: ['أضف وسمًا', 'Ajouter une étiquette'], removeTag: ['إزالة الوسم {t}', 'Retirer l’étiquette {t}'], noProject: ['بلا مشروع', 'Sans projet'], noSection: ['بلا مرحلة', 'Sans étape'],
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
  remaining: ['متبقية', 'Restantes'], done: ['منجزة', 'Terminées'], focused: ['تركيز', 'Focus'], dayPath: ['مسار اليوم', 'Trajectoire du jour'], now: ['الآن', 'Maintenant'],
  activeProjects: ['مشاريع جارية', 'Projets en cours'], recentNotes: ['الملاحظات', 'Notes'], seeAll: ['عرض الكل', 'Tout voir'],

  // Projects
  newProject: ['مشروع جديد', 'Nouveau projet'], editProject: ['تعديل المشروع', 'Modifier le projet'], projectName: ['اسم المشروع', 'Nom du projet'], description: ['الوصف', 'Description'], color: ['اللون', 'Couleur'], deadline: ['تاريخ النهاية', 'Échéance'],
  active: ['جارية', 'En cours'], finished: ['منتهية', 'Terminés'], archived: ['مؤرشفة', 'Archivés'], markFinished: ['إنهاء المشروع', 'Terminer le projet'], reactivate: ['إعادة تنشيط', 'Réactiver'], archive: ['أرشفة', 'Archiver'],
  projectDeleted: ['حُذف المشروع ومهامه', 'Projet et tâches supprimés'], addSection: ['أضف مرحلة', 'Ajouter une étape'], sectionName: ['اسم المرحلة', 'Nom de l’étape'],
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
  range: ['الفترة', 'Période'], d7: ['أسبوع', 'Semaine'], d30: ['شهر', 'Mois'], d90: ['3 أشهر', '3 mois'], doneTasks: ['مهام منجزة', 'Tâches terminées'], focusTime: ['وقت التركيز', 'Temps de concentration'], streak: ['أيام إنجاز متتالية', 'Jours actifs d’affilée'], onTime: ['في الموعد', 'À temps'], onTimeOf: ['{d} من {t} مهمة مؤرخة', '{d} sur {t} tâches datées'],
  donePerDay: ['المهام المنجزة يوميًا', 'Tâches terminées par jour'], donePerWeek: ['المهام المنجزة أسبوعيًا', 'Tâches terminées par semaine'], focusPerDay: ['دقائق التركيز يوميًا', 'Minutes de concentration par jour'], focusPerWeek: ['دقائق التركيز أسبوعيًا', 'Minutes de concentration par semaine'], byProject: ['المنجز حسب المشروع', 'Terminées par projet'], showTable: ['عرض كجدول', 'Voir en tableau'], showChart: ['عرض كرسم', 'Voir en graphique'], noStats: ['لا بيانات في هذه الفترة بعد', 'Aucune donnée sur cette période'], noStatsHint: ['أنجز مهمة أو أكمل جلسة تركيز لتظهر الأرقام هنا.', 'Terminez une tâche ou une séance pour voir vos chiffres.'], vsPrev: ['{n} عن الفترة السابقة', '{n} vs période précédente'],

  // Search
  searchPh: ['ابحث في المهام والملاحظات والمشاريع', 'Rechercher tâches, notes et projets'], noResults: ['لا نتائج لـ «{q}»', 'Aucun résultat pour « {q} »'], goTo: ['انتقال وإنشاء', 'Aller à et créer'], results: ['النتائج', 'Résultats'], kTask: ['مهمة', 'Tâche'], kNote: ['ملاحظة', 'Note'], kProject: ['مشروع', 'Projet'], createTask: ['أنشئ مهمة «{q}»', 'Créer la tâche « {q} »'],

  // Settings
  appearance: ['المظهر واللغة', 'Apparence et langue'], language: ['اللغة', 'Langue'], theme: ['السمة', 'Thème'], light: ['نهاري', 'Clair'], dark: ['ليلي', 'Sombre'], system: ['حسب الجهاز', 'Système'], weekStart: ['بداية الأسبوع', 'Début de semaine'],
  focusSettings: ['مؤقت التركيز والتنبيهات', 'Minuteur et rappels'], minutes: ['دقيقة', 'min'], sound: ['صوت عند انتهاء الجلسة', 'Son en fin de séance'], reminders: ['تنبيه المهام في وقتها', 'Rappel des tâches à l’heure'], remindersHint: ['يعمل ما دام التطبيق مفتوحًا، ولو في الخلفية.', 'Fonctionne tant que l’application est ouverte, même en arrière-plan.'], remindersDenied: ['المتصفح يمنع الإشعارات. اسمح بها من إعدادات الموقع.', 'Le navigateur bloque les notifications. Autorisez-les dans les réglages du site.'],
  backup: ['النسخ الاحتياطي', 'Sauvegarde'], backupHint: ['بياناتك محفوظة على هذا الجهاز فقط، ومسح بيانات المتصفح يحذفها. صدّر نسخة بانتظام.', 'Vos données restent sur cet appareil, et effacer les données du navigateur les supprime. Exportez régulièrement.'], exportB: ['تصدير نسخة', 'Exporter'], importB: ['استيراد نسخة', 'Importer'], lastBackup: ['آخر نسخة: {d}', 'Dernière sauvegarde : {d}'], neverBackup: ['لم تُصدَّر أي نسخة بعد', 'Aucune sauvegarde exportée'], exported: ['صُدّرت النسخة الاحتياطية', 'Sauvegarde exportée'],
  importFound: ['تحتوي النسخة على: {d}', 'Cette sauvegarde contient : {d}'], merge: ['دمج مع بياناتي', 'Fusionner avec mes données'], mergeHint: ['يضيف الناقص، ويُبقي الأحدث من كل عنصر.', 'Ajoute ce qui manque et garde la version la plus récente.'], replace: ['استبدال كل بياناتي', 'Remplacer toutes mes données'], replaceHint: ['يحذف بياناتك الحالية ويضع محتوى النسخة مكانها.', 'Supprime vos données actuelles et les remplace.'], imported: ['اكتمل الاستيراد', 'Importation terminée'],
  errJson: ['تعذّرت قراءة الملف. تأكد أنه نسخة احتياطية من مَدار.', 'Fichier illisible. Vérifiez qu’il s’agit d’une sauvegarde MADAR.'], errFormat: ['هذا الملف ليس نسخة احتياطية من مَدار.', 'Ce fichier n’est pas une sauvegarde MADAR.'], errVersion: ['النسخة من إصدار أحدث. حدّث التطبيق ثم أعد المحاولة.', 'Sauvegarde d’une version plus récente. Mettez l’application à jour.'], errSave: ['تعذّر الحفظ. قد تكون مساحة التخزين ممتلئة.', 'Échec de l’enregistrement. Le stockage est peut-être plein.'],
  install: ['تثبيت التطبيق', 'Installer l’application'], installHint: ['يفتح في نافذة مستقلة ويعمل دون إنترنت.', 'S’ouvre dans sa propre fenêtre et fonctionne hors ligne.'], installBtn: ['تثبيت', 'Installer'], installedOk: ['التطبيق مثبّت على هذا الجهاز', 'Application installée sur cet appareil'], installManual: ['من قائمة المتصفح اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».', 'Dans le menu du navigateur, choisissez « Installer l’application » ou « Ajouter à l’écran d’accueil ».'],
  dangerZone: ['حذف البيانات', 'Suppression des données'], removeSample: ['حذف البيانات النموذجية', 'Supprimer les exemples'], sampleRemoved: ['حُذفت البيانات النموذجية', 'Exemples supprimés'], wipe: ['حذف كل البيانات', 'Tout supprimer'], wipeConfirm: ['سيُحذف كل ما في التطبيق نهائيًا من هذا الجهاز. لا يمكن التراجع.', 'Tout le contenu sera définitivement supprimé de cet appareil. Action irréversible.'], wiped: ['حُذفت كل البيانات', 'Toutes les données ont été supprimées'],
  updateReady: ['يتوفر إصدار جديد', 'Nouvelle version disponible'], reload: ['تحديث', 'Mettre à jour'], offlineReady: ['التطبيق جاهز للعمل دون إنترنت', 'L’application est prête hors ligne'], storageUsed: ['المساحة المستخدمة: {n}', 'Espace utilisé : {n}'], shortcuts: ['اختصارات لوحة المفاتيح', 'Raccourcis clavier'], toggleTheme: ['تبديل الوضع الليلي', 'Basculer le mode sombre'],
  crash: ['حدث خطأ غير متوقع. بياناتك ما زالت محفوظة.', 'Une erreur est survenue. Vos données sont conservées.'],
  // 2.0
  tagline: ['رتّب أفكارك، نظّم يومك، وحقّق أهدافك.', 'Ordonnez vos idées, organisez vos journées, atteignez vos objectifs.'],
  habits: ['العادات والأهداف', 'Habitudes et objectifs'], review: ['المراجعة الأسبوعية', 'Bilan de la semaine'], trash: ['سلة المحذوفات', 'Corbeille'],
  open: ['فتح', 'Ouvrir'], newShort: ['جديدة', 'Nouvelle'], done_: ['تم', 'Terminé'], up: ['نقل لأعلى', 'Monter'], down: ['نقل لأسفل', 'Descendre'], addNew: ['إضافة', 'Ajouter'],

  status: ['الحالة', 'Statut'], sTodo: ['لم تبدأ', 'À faire'], sDoing: ['قيد التنفيذ', 'En cours'], sDone: ['مكتملة', 'Terminée'], startTask: ['بدء العمل عليها', 'Commencer'], stopTask: ['إعادتها إلى «لم تبدأ»', 'Remettre à faire'],
  finalDate: ['آخر أجل', 'Date limite'], setDeadline: ['حدّد آخر أجل', 'Fixer une limite'], dueBy: ['آخر أجل {d}', 'Limite : {d}'],
  remind: ['التذكير', 'Rappel'], rNone: ['بلا تذكير', 'Aucun'], rAt: ['في الموعد', 'À l’heure'], rBefore: ['قبل {d}', '{d} avant'], rDay: ['قبل يوم', 'La veille'], remindersOff: ['فعّل التنبيهات من الإعدادات ليعمل التذكير', 'Activez les rappels dans les réglages'],
  linkedNote: ['الملاحظة', 'Note'], linkNote: ['اربط ملاحظة', 'Lier une note'], unlink: ['إلغاء الربط', 'Délier'], createLinked: ['ملاحظة جديدة لهذه المهمة', 'Nouvelle note pour cette tâche'],
  snooze: ['تأجيل', 'Reporter'], laterToday: ['بعد ساعة', 'Dans une heure'], pickDate: ['اختر موعدًا…', 'Choisir une date…'], rowMenu: ['إجراءات: {t}', 'Actions : {t}'], autoSort: ['ترتيب تلقائي', 'Tri automatique'],
  next7: ['7 أيام', '7 jours'], upcoming: ['القادمة', 'À venir'],

  percentDone: ['نسبة إنجاز اليوم', 'Progression du jour'], nextUp: ['التالي', 'À suivre'], customize: ['تخصيص الصفحة', 'Personnaliser'], customizeHint: ['اختر ما يظهر في صفحة اليوم وترتيبه. المتأخرة ومهام اليوم تظهر دائمًا.', 'Choisissez les blocs affichés et leur ordre. Les tâches du jour et en retard restent toujours visibles.'],
  bPath: ['مسار اليوم', 'Trajectoire du jour'], bUpcoming: ['المهام القادمة', 'Tâches à venir'], bDone: ['المنجزة اليوم', 'Terminées aujourd’hui'], bHabits: ['عادات اليوم', 'Habitudes du jour'], bFocus: ['جلسات التركيز', 'Séances de concentration'], bProjects: ['المشاريع الجارية', 'Projets en cours'], bNotes: ['الملاحظات المثبتة والأخيرة', 'Notes épinglées et récentes'], myNotes: ['الملاحظات', 'Notes'],

  goals: ['الأهداف', 'Objectifs'], addGoalStep: ['أضف هدفًا للمشروع', 'Ajouter un objectif au projet'], startDate: ['تاريخ البداية', 'Début'], endDate: ['تاريخ النهاية', 'Fin'], viewList: ['قائمة', 'Liste'], viewBoard: ['لوحة', 'Tableau'], view: ['طريقة العرض', 'Affichage'], dropHere: ['اسحب مهمة إلى هنا', 'Glissez une tâche ici'], sectionDeleted: ['حُذفت المرحلة وبقيت مهامها', 'Étape supprimée, tâches conservées'],

  favorites: ['المفضلة', 'Favoris'], favorite: ['إضافة إلى المفضلة', 'Ajouter aux favoris'], unfavorite: ['إزالة من المفضلة', 'Retirer des favoris'], noteArchive: ['الأرشيف', 'Archives'], archiveNote: ['أرشفة', 'Archiver'], unarchive: ['إخراج من الأرشيف', 'Désarchiver'], noteArchived: ['أُرشفت الملاحظة', 'Note archivée'],
  browse: ['المجلدات والوسوم', 'Dossiers et étiquettes'], gridView: ['عرض شبكي', 'Affichage en grille'], listView: ['عرض كقائمة', 'Affichage en liste'], newSub: ['مجلد فرعي', 'Sous-dossier'], moveFolder: ['نقل المجلد إلى', 'Déplacer vers'], topLevel: ['المستوى الأول', 'Premier niveau'],
  addImage: ['صورة', 'Image'], addFile: ['ملف مرفق', 'Pièce jointe'], addVoice: ['تسجيل صوتي', 'Note vocale'], recording: ['جارٍ التسجيل', 'Enregistrement'], stopRec: ['إيقاف وحفظ', 'Arrêter et enregistrer'], discard: ['تجاهل', 'Abandonner'], micDenied: ['لا يمكن الوصول إلى الميكروفون. اسمح به من إعدادات الموقع.', 'Micro inaccessible. Autorisez-le dans les réglages du site.'], micNone: ['هذا المتصفح لا يدعم التسجيل الصوتي', 'Ce navigateur ne permet pas l’enregistrement audio'],
  play: ['تشغيل', 'Lire'], seek: ['موضع التشغيل', 'Position de lecture'], voiceName: ['تسجيل {d}', 'Enregistrement {d}'], fileMissing: ['الملف غير موجود على هذا الجهاز', 'Fichier absent de cet appareil'], bigFile: ['الملف أكبر من 50 م.ب', 'Fichier de plus de 50 Mo'], download: ['تنزيل', 'Télécharger'], removeMedia: ['إزالة {n}', 'Retirer {n}'], viewImage: ['عرض الصورة', 'Voir l’image'],
  share: ['مشاركة', 'Partager'], copied: ['نُسخ نص الملاحظة', 'Texte de la note copié'], exportMd: ['تصدير Markdown', 'Exporter en Markdown'], exportHtml: ['تصدير صفحة HTML', 'Exporter en HTML'], exportPdf: ['طباعة أو حفظ PDF', 'Imprimer ou PDF'],
  toTask: ['تحويل الملاحظة إلى مهمة', 'Convertir la note en tâche'], lineToTask: ['مهمة من هذا السطر', 'Tâche depuis cette ligne'], emptyLine: ['ضع المؤشر على سطر فيه نص', 'Placez le curseur sur une ligne de texte'], linkedTasks: ['المهام المرتبطة', 'Tâches liées'], quickNotePh: ['اكتب فكرتك… السطر الأول عنوانها', 'Votre idée… la première ligne sert de titre'], noteAdded: ['حُفظت الملاحظة', 'Note enregistrée'],

  trashHint: ['تُحذف العناصر نهائيًا بعد 30 يومًا.', 'Les éléments sont supprimés définitivement après 30 jours.'], restore: ['استعادة', 'Restaurer'], restored: ['استُعيد العنصر', 'Élément restauré'], deleteForever: ['حذف نهائي', 'Supprimer définitivement'], emptyTrash: ['إفراغ السلة', 'Vider la corbeille'], trashEmpty: ['السلة فارغة', 'La corbeille est vide'], emptyTrashConfirm: ['سيُحذف كل ما في السلة نهائيًا. لا يمكن التراجع.', 'Tout le contenu de la corbeille sera supprimé définitivement.'], deleteOneConfirm: ['سيُحذف «{t}» نهائيًا. لا يمكن التراجع.', '« {t} » sera supprimé définitivement.'],

  plan: ['تخطيط الوقت', 'Planifier'], planHint: ['اسحب مهمة إلى الجدول، أو اختر مهمة ثم اضغط على الوقت.', 'Glissez une tâche dans la grille, ou choisissez-la puis touchez un horaire.'], planEmpty: ['لا مهام بلا وقت', 'Aucune tâche sans horaire'], colorBy: ['اللون حسب', 'Couleur par'], tag: ['الوسم', 'Étiquette'],
  customMin: ['مدة أخرى', 'Autre durée'],

  newHabit: ['عادة جديدة', 'Nouvelle habitude'], editHabit: ['تعديل العادة', 'Modifier l’habitude'], habitName: ['اسم العادة', 'Nom de l’habitude'], habitDays: ['أيام العادة', 'Jours concernés'], myHabits: ['العادات', 'Habitudes'], noHabits: ['لا عادات بعد', 'Aucune habitude'], noHabitsHint: ['أضف عادة صغيرة، وعلّم اليوم عند إنجازها.', 'Ajoutez une petite habitude et cochez chaque jour réussi.'], last30: ['{n}% خلال 30 يومًا', '{n} % sur 30 jours'], checkOn: ['{h}، {d}', '{h}, {d}'], habitDeleted: ['حُذفت العادة', 'Habitude supprimée'],
  newGoal: ['هدف جديد', 'Nouvel objectif'], editGoal: ['تعديل الهدف', 'Modifier l’objectif'], goalTitle: ['الهدف', 'Objectif'], goalKind: ['كيف يُقاس؟', 'Mesure'], gManual: ['أعدّه بنفسي', 'Comptage manuel'], gTasks: ['مهام منجزة', 'Tâches terminées'], gFocus: ['دقائق تركيز', 'Minutes de concentration'], goalPeriod: ['الفترة', 'Période'], gOnce: ['مرة واحدة', 'Une fois'], gWeek: ['كل أسبوع', 'Chaque semaine'], gMonth: ['كل شهر', 'Chaque mois'], goalTarget: ['المطلوب', 'Cible'], noGoals: ['لا أهداف بعد', 'Aucun objectif'], noGoalsHint: ['مثال: 20 مهمة كل أسبوع، أو قراءة 12 كتابًا.', 'Ex. : 20 tâches par semaine, ou lire 12 livres.'], goalReached: ['تحقّق', 'Atteint'], goalDeleted: ['حُذف الهدف', 'Objectif supprimé'],

  d1: ['اليوم', 'Jour'], donePerHour: ['المهام المنجزة حسب الساعة', 'Tâches terminées par heure'], focusPerHour: ['دقائق التركيز حسب الساعة', 'Minutes de concentration par heure'], openReview: ['المراجعة الأسبوعية', 'Bilan de la semaine'],
  rvDone: ['ما أنجزته', 'Ce que j’ai terminé'], rvLeft: ['ما بقي', 'Ce qui reste'], rvNoDone: ['لم تُنجز مهام في هذا الأسبوع', 'Aucune tâche terminée cette semaine'], rvNoLeft: ['لم يبقَ شيء من هذا الأسبوع', 'Rien ne reste de cette semaine'], rvMove: ['انقلها إلى الأسبوع القادم', 'Reporter à la semaine prochaine'], rvMoved: ['نُقلت إلى الأسبوع القادم', 'Reportées à la semaine prochaine'], rvWins: ['ما الذي سار جيدًا؟', 'Qu’est-ce qui a bien marché ?'], rvNext: ['ما أهم ما في الأسبوع القادم؟', 'Quelle est la priorité de la semaine prochaine ?'], habitsKept: ['التزام العادات', 'Habitudes tenues'], thisWeekT: ['هذا الأسبوع', 'Cette semaine'],

  fAll: ['الكل', 'Tout'], fAnyDate: ['أي وقت', 'Toutes dates'], fToday: ['اليوم', 'Aujourd’hui'], f7: ['آخر 7 أيام', '7 derniers jours'], f30: ['آخر 30 يومًا', '30 derniers jours'], fType: ['النوع', 'Type'], fDate: ['تاريخ التعديل', 'Date de modification'], kTag: ['وسم', 'Étiquette'], noMatch: ['لا نتائج بهذه التصفية', 'Aucun résultat avec ces filtres'],

  heroEdit: ['تغيير الخلفية', 'Changer l’arrière-plan'], heroTitle: ['خلفية البطاقة الرئيسية', 'Arrière-plan de la carte'], heroPreview: ['معاينة', 'Aperçu'], heroApply: ['اعتماد الخلفية', 'Appliquer'], heroSaved: ['تغيّرت الخلفية', 'Arrière-plan modifié'], heroReset: ['استعادة الافتراضية', 'Rétablir par défaut'],
  heroUpload: ['صورة من جهازك', 'Photo de l’appareil'], heroOther: ['صورة أخرى', 'Autre photo'], heroNone: ['بلا صورة', 'Sans photo'], heroDim: ['التعتيم', 'Assombrir'], heroY: ['موضع الصورة', 'Position'], heroSafe: ['النص مقروء دائمًا: يُحسب أدنى تعتيم من الصورة نفسها.', 'Le texte reste lisible : le minimum est calculé d’après la photo.'],
  heroBad: ['تعذّر فتح هذه الصورة. جرّب JPG أو PNG.', 'Image illisible. Essayez JPG ou PNG.'], heroOffline: ['هذه الصورة تحتاج إلى اتصال في أول مرة', 'Cette photo demande une connexion la première fois'],
  cMountain: ['جبال', 'Montagnes'], cDesert: ['صحارى', 'Déserts'], cLake: ['غابات وبحيرات', 'Forêts et lacs'], cSky: ['سماء ونجوم', 'Ciel et étoiles'], cIslamic: ['عمارة إسلامية', 'Architecture islamique'], cCity: ['مدن ومعالم', 'Villes'], cJapan: ['اليابان', 'Japon'], cAbstract: ['تجريدية', 'Abstrait'], cDark: ['داكنة للتركيز', 'Sombres'],
  bWeek: ['إنجاز الأسبوع', 'Ma semaine'], bGoals: ['الأهداف', 'Objectifs'], doneWeek: ['أُنجزت في 7 أيام', 'terminées en 7 jours'],

  about: ['حول مَدار', 'À propos'], version: ['الإصدار {v}', 'Version {v}'], errDamaged: ['الملف تالف أو ناقص، ولم يُستورد منه شيء.', 'Fichier endommagé ou incomplet. Rien n’a été importé.'], lostFiles: ['ملفات تالفة لن تُستورد: {n}', 'Fichiers endommagés, non importés : {n}'], verified: ['اكتمل التحقق من سلامة النسخة.', 'L’intégrité de la sauvegarde est vérifiée.'], backupOf: ['نسخة بتاريخ {d}', 'Sauvegarde du {d}'], safety: ['نقطة استعادة قبل آخر استيراد: {d}', 'Point de restauration avant la dernière importation : {d}'], restoreSafety: ['العودة إليها', 'Y revenir'], safetyDone: ['عادت بياناتك كما كانت قبل الاستيراد', 'Données restaurées à l’état précédent'], missing: ['ملفات مفقودة في الملاحظات: {n}', 'Fichiers manquants dans les notes : {n}'], backupDue: ['مضى وقت دون نسخة احتياطية', 'Aucune sauvegarde récente'], backupNow: ['تصدير الآن', 'Exporter'], preparing: ['جارٍ تجهيز النسخة…', 'Préparation de la sauvegarde…'],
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
  habit: [{ zero: 'لا عادات', one: 'عادة واحدة', two: 'عادتان', few: '{n} عادات', other: '{n} عادة' }, { one: '{n} habitude', other: '{n} habitudes' }],
  file: [{ one: 'ملف واحد', two: 'ملفان', few: '{n} ملفات', other: '{n} ملف' }, { one: '{n} fichier', other: '{n} fichiers' }],
  streakD: [{ zero: 'ابدأ اليوم', one: 'يوم واحد', two: 'يومان متتاليان', few: '{n} أيام متتالية', many: '{n} يومًا متتاليًا', other: '{n} يوم متتالٍ' }, { one: '{n} jour', other: '{n} jours d’affilée' }],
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
