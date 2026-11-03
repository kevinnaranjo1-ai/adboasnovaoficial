import { db } from './firebase';
import { 
  doc, 
  getDoc, 
  setDoc, 
  updateDoc, 
  collection, 
  query, 
  where, 
  getDocs, 
  serverTimestamp 
} from 'firebase/firestore';

export interface BadgeDefinition {
  id: string;
  title: string;
  description: string;
  category: 'estudo' | 'leitura_biblica' | 'evento_culto' | 'quiz' | 'especial';
  icon: string; // identifier for icon
  points: number;
  requirement: string;
  color: string;
  bgGradient: string;
}

export interface MemberBadgeRecord {
  id: string;
  userId: string;
  badgeId: string;
  badgeTitle: string;
  badgeDescription: string;
  category: 'estudo' | 'leitura_biblica' | 'evento_culto' | 'quiz' | 'especial';
  icon: string;
  points: number;
  unlockedAt: any;
}

export interface DiscipleshipProgress {
  userId: string;
  userName: string;
  userPhoto?: string;
  userRole?: string;
  level: number;
  levelTitle: string;
  totalXp: number;
  badgesCount: number;
  studiesCompleted: number;
  completedStudyIds: string[];
  bibleDaysCompleted: number;
  eventsAttended: number;
  attendedEventIds: string[];
  quizzesCompleted?: number;
  updatedAt?: any;
}

// Catálogo Oficial de Medalhas de Discipulado da Igreja
export const DISCIPLESHIP_BADGES: BadgeDefinition[] = [
  // --- LEITURA BÍBLICA ---
  {
    id: 'bible_first_step',
    title: 'Primeira Palavra',
    description: 'Completou a primeira leitura bíblica diária no aplicativo.',
    category: 'leitura_biblica',
    icon: 'BookOpen',
    points: 30,
    requirement: 'Concluir 1 dia de leitura do plano bíblico',
    color: 'text-amber-500',
    bgGradient: 'from-amber-500/20 to-orange-500/20'
  },
  {
    id: 'bible_streak_3',
    title: 'Discípulo Constante',
    description: 'Manteve 3 dias de leitura e oração bíblica em sequência.',
    category: 'leitura_biblica',
    icon: 'Flame',
    points: 70,
    requirement: 'Completar 3 dias de leitura diária',
    color: 'text-orange-500',
    bgGradient: 'from-orange-500/20 to-red-500/20'
  },
  {
    id: 'bible_streak_7',
    title: 'Semana na Palavra',
    description: 'Edificado por 7 dias consecutivos com os devocionais bíblicos.',
    category: 'leitura_biblica',
    icon: 'Sparkles',
    points: 150,
    requirement: 'Completar 7 dias de leitura diária',
    color: 'text-yellow-500',
    bgGradient: 'from-yellow-500/20 to-amber-500/20'
  },
  {
    id: 'bible_streak_30',
    title: 'Coração Bereano',
    description: 'Alcançou 30 dias de imersão profunda nas Sagradas Escrituras.',
    category: 'leitura_biblica',
    icon: 'Award',
    points: 400,
    requirement: 'Completar 30 dias de leitura bíblica',
    color: 'text-emerald-500',
    bgGradient: 'from-emerald-500/20 to-teal-500/20'
  },

  // --- ESTUDOS & LIÇÕES BÍBLICAS ---
  {
    id: 'study_first_lesson',
    title: 'Aprendiz das Escrituras',
    description: 'Concluiu a leitura de sua primeira lição de estudo bíblico pastoral.',
    category: 'estudo',
    icon: 'GraduationCap',
    points: 50,
    requirement: 'Ler e concluir 1 estudo bíblico',
    color: 'text-blue-500',
    bgGradient: 'from-blue-500/20 to-indigo-500/20'
  },
  {
    id: 'study_three_lessons',
    title: 'Teólogo em Crescimento',
    description: 'Estudou 3 lições e esboços doutrinários disponibilizados pela liderança.',
    category: 'estudo',
    icon: 'BookMarked',
    points: 120,
    requirement: 'Concluir 3 estudos bíblicos',
    color: 'text-indigo-500',
    bgGradient: 'from-indigo-500/20 to-purple-500/20'
  },
  {
    id: 'study_doctrine_master',
    title: 'Coluna da Verdade',
    description: 'Finalizou 5 estudos doutrinários e teológicos com excelência.',
    category: 'estudo',
    icon: 'ShieldCheck',
    points: 250,
    requirement: 'Concluir 5 estudos bíblicos',
    color: 'text-purple-500',
    bgGradient: 'from-purple-500/20 to-pink-500/20'
  },

  // --- EVENTOS & CULTOS ESPECÍFICOS ---
  {
    id: 'event_first_checkin',
    title: 'Presente no Templo',
    description: 'Confirmou presença e comunhão em seu primeiro culto ou evento da igreja.',
    category: 'evento_culto',
    icon: 'CheckCircle2',
    points: 40,
    requirement: 'Confirmar presença em 1 evento da igreja',
    color: 'text-teal-500',
    bgGradient: 'from-teal-500/20 to-emerald-500/20'
  },
  {
    id: 'event_three_attended',
    title: 'Casa do Pai',
    description: 'Participou ativamente de 3 cultos e celebrações da congregação.',
    category: 'evento_culto',
    icon: 'CalendarCheck',
    points: 100,
    requirement: 'Participar de 3 eventos registrados',
    color: 'text-cyan-500',
    bgGradient: 'from-cyan-500/20 to-blue-500/20'
  },
  {
    id: 'event_five_attended',
    title: 'Coluna da Casa de Deus',
    description: 'Presença fiel e fervorosa em 5 cultos especiais e programações.',
    category: 'evento_culto',
    icon: 'Church',
    points: 220,
    requirement: 'Participar de 5 eventos da igreja',
    color: 'text-amber-600',
    bgGradient: 'from-amber-600/20 to-yellow-600/20'
  },

  // --- QUIZ BÍBLICO ---
  {
    id: 'quiz_first_completed',
    title: 'Mente Pronta',
    description: 'Respondeu ao Quiz Bíblico semanal sobre o sermão e a Palavra.',
    category: 'quiz',
    icon: 'Brain',
    points: 40,
    requirement: 'Completar 1 Quiz Bíblico',
    color: 'text-violet-500',
    bgGradient: 'from-violet-500/20 to-purple-500/20'
  },
  {
    id: 'quiz_verse_memorized',
    title: 'Versículo no Coração',
    description: 'Memorizou o versículo-chave do sermão da semana.',
    category: 'quiz',
    icon: 'HeartHandshake',
    points: 60,
    requirement: 'Completar o desafio de memorização',
    color: 'text-rose-500',
    bgGradient: 'from-rose-500/20 to-pink-500/20'
  }
];

// Níveis de Discipulado
export const DISCIPLESHIP_LEVELS = [
  { level: 1, title: 'Iniciante na Fé', minXp: 0, maxXp: 99, color: 'text-slate-600', bg: 'bg-slate-100' },
  { level: 2, title: 'Buscador da Palavra', minXp: 100, maxXp: 249, color: 'text-amber-600', bg: 'bg-amber-100' },
  { level: 3, title: 'Discípulo Comprometido', minXp: 250, maxXp: 499, color: 'text-blue-600', bg: 'bg-blue-100' },
  { level: 4, title: 'Obreiro Aprovado', minXp: 500, maxXp: 899, color: 'text-purple-600', bg: 'bg-purple-100' },
  { level: 5, title: 'Mestre & Intercessor', minXp: 900, maxXp: 1499, color: 'text-rose-600', bg: 'bg-rose-100' },
  { level: 6, title: 'General da Fé', minXp: 1500, maxXp: 999999, color: 'text-amber-500', bg: 'bg-amber-50' }
];

export function calculateDiscipleshipLevel(totalXp: number) {
  for (let i = DISCIPLESHIP_LEVELS.length - 1; i >= 0; i--) {
    if (totalXp >= DISCIPLESHIP_LEVELS[i].minXp) {
      return DISCIPLESHIP_LEVELS[i];
    }
  }
  return DISCIPLESHIP_LEVELS[0];
}

/**
 * Obtém ou inicializa o progresso de discipulado do membro
 */
export async function getMemberDiscipleshipProgress(userId: string): Promise<DiscipleshipProgress | null> {
  if (!userId) return null;
  try {
    const docRef = doc(db, 'discipleship_progress', userId);
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      return snap.data() as DiscipleshipProgress;
    }
    return null;
  } catch (err) {
    console.warn('[Discipleship] Erro ao carregar progresso:', err);
    return null;
  }
}

/**
 * Carrega todas as medalhas que o membro já desbloqueou
 */
export async function getMemberUnlockedBadges(userId: string): Promise<MemberBadgeRecord[]> {
  if (!userId) return [];
  try {
    const q = query(
      collection(db, 'member_badges'),
      where('userId', '==', userId)
    );
    const snap = await getDocs(q);
    const badges: MemberBadgeRecord[] = [];
    snap.forEach((docSnap) => {
      badges.push({ id: docSnap.id, ...docSnap.data() } as MemberBadgeRecord);
    });
    return badges;
  } catch (err) {
    console.warn('[Discipleship] Erro ao carregar medalhas do membro:', err);
    return [];
  }
}

export interface AwardResult {
  newlyAwardedBadges: BadgeDefinition[];
  newTotalXp: number;
  newLevel: { level: number; title: string };
  levelUp: boolean;
}

/**
 * Concede uma medalha se o membro ainda não tiver
 */
export async function awardBadgeToMember(
  userId: string,
  badgeId: string,
  userInfo?: { displayName?: string; photoURL?: string; role?: string }
): Promise<BadgeDefinition | null> {
  if (!userId || !badgeId) return null;

  const badgeDef = DISCIPLESHIP_BADGES.find(b => b.id === badgeId);
  if (!badgeDef) return null;

  const badgeDocId = `${userId}_${badgeId}`;
  const badgeRef = doc(db, 'member_badges', badgeDocId);
  const badgeSnap = await getDoc(badgeRef);

  if (badgeSnap.exists()) {
    // Já possui esta medalha
    return null;
  }

  // Registra a nova medalha
  await setDoc(badgeRef, {
    id: badgeDocId,
    userId,
    badgeId: badgeDef.id,
    badgeTitle: badgeDef.title,
    badgeDescription: badgeDef.description,
    category: badgeDef.category,
    icon: badgeDef.icon,
    points: badgeDef.points,
    unlockedAt: serverTimestamp()
  });

  // Atualiza pontuação do membro
  const progressRef = doc(db, 'discipleship_progress', userId);
  const progressSnap = await getDoc(progressRef);
  const currentData = progressSnap.exists() ? (progressSnap.data() as DiscipleshipProgress) : null;

  const prevXp = currentData?.totalXp || 0;
  const newXp = prevXp + badgeDef.points;
  const newLevelObj = calculateDiscipleshipLevel(newXp);
  const currentBadgesCount = (currentData?.badgesCount || 0) + 1;

  await setDoc(progressRef, {
    userId,
    userName: userInfo?.displayName || currentData?.userName || 'Membro',
    userPhoto: userInfo?.photoURL || currentData?.userPhoto || '',
    userRole: userInfo?.role || currentData?.userRole || 'membro',
    totalXp: newXp,
    level: newLevelObj.level,
    levelTitle: newLevelObj.title,
    badgesCount: currentBadgesCount,
    updatedAt: serverTimestamp()
  }, { merge: true });

  return badgeDef;
}

/**
 * Aciona a verificação ao completar um estudo bíblico
 */
export async function recordStudyCompleted(
  userId: string,
  studyId: string,
  userInfo?: { displayName?: string; photoURL?: string; role?: string }
): Promise<AwardResult> {
  const result: AwardResult = {
    newlyAwardedBadges: [],
    newTotalXp: 0,
    newLevel: { level: 1, title: 'Iniciante na Fé' },
    levelUp: false
  };

  if (!userId || !studyId) return result;

  try {
    const progressRef = doc(db, 'discipleship_progress', userId);
    const progressSnap = await getDoc(progressRef);
    const data = progressSnap.exists() ? (progressSnap.data() as DiscipleshipProgress) : null;

    const completedIds = new Set<string>(data?.completedStudyIds || []);
    const isNewStudy = !completedIds.has(studyId);
    completedIds.add(studyId);

    const studiesCount = completedIds.size;
    let earnedXp = isNewStudy ? 25 : 0; // 25 XP base por novo estudo

    // Verifica medalhas de estudo
    const badgesToAward: string[] = [];
    if (studiesCount >= 1) badgesToAward.push('study_first_lesson');
    if (studiesCount >= 3) badgesToAward.push('study_three_lessons');
    if (studiesCount >= 5) badgesToAward.push('study_doctrine_master');

    const awarded: BadgeDefinition[] = [];
    for (const bId of badgesToAward) {
      const b = await awardBadgeToMember(userId, bId, userInfo);
      if (b) {
        awarded.push(b);
      }
    }

    const currentTotalXp = (data?.totalXp || 0) + earnedXp;
    const oldLevel = data?.level || 1;
    const newLvl = calculateDiscipleshipLevel(currentTotalXp);

    await setDoc(progressRef, {
      userId,
      userName: userInfo?.displayName || data?.userName || 'Membro',
      userPhoto: userInfo?.photoURL || data?.userPhoto || '',
      userRole: userInfo?.role || data?.userRole || 'membro',
      studiesCompleted: studiesCount,
      completedStudyIds: Array.from(completedIds),
      totalXp: currentTotalXp,
      level: newLvl.level,
      levelTitle: newLvl.title,
      updatedAt: serverTimestamp()
    }, { merge: true });

    result.newlyAwardedBadges = awarded;
    result.newTotalXp = currentTotalXp;
    result.newLevel = { level: newLvl.level, title: newLvl.title };
    result.levelUp = newLvl.level > oldLevel;
  } catch (err) {
    console.error('[Discipleship] Erro ao registrar conclusão de estudo:', err);
  }

  return result;
}

/**
 * Aciona a verificação ao completar leitura bíblica diária
 */
export async function recordBibleDayCompleted(
  userId: string,
  dayNumber: number,
  streakCount: number,
  userInfo?: { displayName?: string; photoURL?: string; role?: string }
): Promise<AwardResult> {
  const result: AwardResult = {
    newlyAwardedBadges: [],
    newTotalXp: 0,
    newLevel: { level: 1, title: 'Iniciante na Fé' },
    levelUp: false
  };

  if (!userId) return result;

  try {
    const progressRef = doc(db, 'discipleship_progress', userId);
    const progressSnap = await getDoc(progressRef);
    const data = progressSnap.exists() ? (progressSnap.data() as DiscipleshipProgress) : null;

    const badgesToAward: string[] = ['bible_first_step'];
    if (streakCount >= 3) badgesToAward.push('bible_streak_3');
    if (streakCount >= 7) badgesToAward.push('bible_streak_7');
    if (streakCount >= 30) badgesToAward.push('bible_streak_30');

    const awarded: BadgeDefinition[] = [];
    for (const bId of badgesToAward) {
      const b = await awardBadgeToMember(userId, bId, userInfo);
      if (b) {
        awarded.push(b);
      }
    }

    const currentTotalXp = (data?.totalXp || 0) + 15; // 15 XP diário
    const oldLevel = data?.level || 1;
    const newLvl = calculateDiscipleshipLevel(currentTotalXp);

    await setDoc(progressRef, {
      userId,
      userName: userInfo?.displayName || data?.userName || 'Membro',
      userPhoto: userInfo?.photoURL || data?.userPhoto || '',
      userRole: userInfo?.role || data?.userRole || 'membro',
      bibleDaysCompleted: Math.max(data?.bibleDaysCompleted || 0, streakCount),
      totalXp: currentTotalXp,
      level: newLvl.level,
      levelTitle: newLvl.title,
      updatedAt: serverTimestamp()
    }, { merge: true });

    result.newlyAwardedBadges = awarded;
    result.newTotalXp = currentTotalXp;
    result.newLevel = { level: newLvl.level, title: newLvl.title };
    result.levelUp = newLvl.level > oldLevel;
  } catch (err) {
    console.error('[Discipleship] Erro ao registrar leitura bíblica:', err);
  }

  return result;
}

/**
 * Aciona a verificação ao confirmar presença / participação em evento ou culto
 */
export async function recordEventAttendance(
  userId: string,
  eventId: string,
  userInfo?: { displayName?: string; photoURL?: string; role?: string }
): Promise<AwardResult> {
  const result: AwardResult = {
    newlyAwardedBadges: [],
    newTotalXp: 0,
    newLevel: { level: 1, title: 'Iniciante na Fé' },
    levelUp: false
  };

  if (!userId || !eventId) return result;

  try {
    const progressRef = doc(db, 'discipleship_progress', userId);
    const progressSnap = await getDoc(progressRef);
    const data = progressSnap.exists() ? (progressSnap.data() as DiscipleshipProgress) : null;

    const attendedIds = new Set<string>(data?.attendedEventIds || []);
    const isNewEvent = !attendedIds.has(eventId);
    attendedIds.add(eventId);

    const eventsCount = attendedIds.size;
    let earnedXp = isNewEvent ? 30 : 0; // 30 XP por culto

    const badgesToAward: string[] = [];
    if (eventsCount >= 1) badgesToAward.push('event_first_checkin');
    if (eventsCount >= 3) badgesToAward.push('event_three_attended');
    if (eventsCount >= 5) badgesToAward.push('event_five_attended');

    const awarded: BadgeDefinition[] = [];
    for (const bId of badgesToAward) {
      const b = await awardBadgeToMember(userId, bId, userInfo);
      if (b) {
        awarded.push(b);
      }
    }

    const currentTotalXp = (data?.totalXp || 0) + earnedXp;
    const oldLevel = data?.level || 1;
    const newLvl = calculateDiscipleshipLevel(currentTotalXp);

    await setDoc(progressRef, {
      userId,
      userName: userInfo?.displayName || data?.userName || 'Membro',
      userPhoto: userInfo?.photoURL || data?.userPhoto || '',
      userRole: userInfo?.role || data?.userRole || 'membro',
      eventsAttended: eventsCount,
      attendedEventIds: Array.from(attendedIds),
      totalXp: currentTotalXp,
      level: newLvl.level,
      levelTitle: newLvl.title,
      updatedAt: serverTimestamp()
    }, { merge: true });

    result.newlyAwardedBadges = awarded;
    result.newTotalXp = currentTotalXp;
    result.newLevel = { level: newLvl.level, title: newLvl.title };
    result.levelUp = newLvl.level > oldLevel;
  } catch (err) {
    console.error('[Discipleship] Erro ao registrar presença em evento:', err);
  }

  return result;
}
