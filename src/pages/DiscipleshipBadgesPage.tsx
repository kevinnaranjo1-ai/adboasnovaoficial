import React, { useState, useEffect } from 'react';
import { 
  Award, 
  Sparkles, 
  Trophy, 
  Flame, 
  BookOpen, 
  GraduationCap, 
  CalendarCheck, 
  CheckCircle2, 
  Lock, 
  ChevronRight, 
  Zap, 
  Star,
  Users,
  Info
} from 'lucide-react';
import { motion } from 'motion/react';
import { useAuthState } from 'react-firebase-hooks/auth';
import { auth, db } from '../lib/firebase';
import { 
  collection, 
  query, 
  orderBy, 
  limit, 
  onSnapshot,
  doc
} from 'firebase/firestore';
import { 
  DISCIPLESHIP_BADGES, 
  DISCIPLESHIP_LEVELS, 
  calculateDiscipleshipLevel, 
  BadgeDefinition, 
  DiscipleshipProgress,
  MemberBadgeRecord 
} from '../lib/discipleshipService';
import { renderBadgeIcon, BadgeCelebrationModal } from '../components/discipleship/BadgeCelebrationModal';

interface DiscipleshipBadgesPageProps {
  role: string | null;
}

export default function DiscipleshipBadgesPage({ role }: DiscipleshipBadgesPageProps) {
  const [user] = useAuthState(auth);
  const [activeCategory, setActiveCategory] = useState<string>('todos');
  const [unlockedBadgesMap, setUnlockedBadgesMap] = useState<Record<string, MemberBadgeRecord>>({});
  const [userProgress, setUserProgress] = useState<DiscipleshipProgress | null>(null);
  const [leaderboard, setLeaderboard] = useState<DiscipleshipProgress[]>([]);
  const [loading, setLoading] = useState(true);
  const [celebrationBadge, setCelebrationBadge] = useState<BadgeDefinition | null>(null);

  // Escuta o progresso pessoal do usuário
  useEffect(() => {
    if (!user) return;
    const unsub = onSnapshot(doc(db, 'discipleship_progress', user.uid), (docSnap) => {
      if (docSnap.exists()) {
        setUserProgress(docSnap.data() as DiscipleshipProgress);
      }
    });

    // Escuta medalhas desbloqueadas do usuário
    const badgesQuery = query(collection(db, 'member_badges'));
    const unsubBadges = onSnapshot(badgesQuery, (snap) => {
      const map: Record<string, MemberBadgeRecord> = {};
      snap.forEach((d) => {
        const item = d.data() as MemberBadgeRecord;
        if (item.userId === user.uid) {
          map[item.badgeId] = { id: d.id, ...item };
        }
      });
      setUnlockedBadgesMap(map);
      setLoading(false);
    });

    // Escuta o ranking de discípulos
    const lbQuery = query(
      collection(db, 'discipleship_progress'),
      orderBy('totalXp', 'desc'),
      limit(10)
    );
    const unsubLb = onSnapshot(lbQuery, (snap) => {
      const list: DiscipleshipProgress[] = [];
      snap.forEach((d) => {
        list.push({ ...d.data() } as DiscipleshipProgress);
      });
      setLeaderboard(list);
    });

    return () => {
      unsub();
      unsubBadges();
      unsubLb();
    };
  }, [user]);

  const totalBadgesCount = DISCIPLESHIP_BADGES.length;
  const userUnlockedCount = Object.keys(unlockedBadgesMap).length;
  const userTotalXp = userProgress?.totalXp || 0;
  const currentLevel = calculateDiscipleshipLevel(userTotalXp);

  const nextLevel = DISCIPLESHIP_LEVELS.find(l => l.level === currentLevel.level + 1);
  const xpNeeded = nextLevel ? nextLevel.minXp - userTotalXp : 0;
  const progressPercent = nextLevel 
    ? Math.min(100, Math.round(((userTotalXp - currentLevel.minXp) / (nextLevel.minXp - currentLevel.minXp)) * 100))
    : 100;

  const categories = [
    { id: 'todos', label: 'Todas as Insígnias', count: DISCIPLESHIP_BADGES.length },
    { id: 'leitura_biblica', label: '📖 Leitura Bíblica', count: DISCIPLESHIP_BADGES.filter(b => b.category === 'leitura_biblica').length },
    { id: 'estudo', label: '🎓 Estudos & Doutrina', count: DISCIPLESHIP_BADGES.filter(b => b.category === 'estudo').length },
    { id: 'evento_culto', label: '🏛️ Presença em Cultos', count: DISCIPLESHIP_BADGES.filter(b => b.category === 'evento_culto').length },
    { id: 'quiz', label: '🧠 Quiz & Memorização', count: DISCIPLESHIP_BADGES.filter(b => b.category === 'quiz').length },
  ];

  const filteredBadges = activeCategory === 'todos'
    ? DISCIPLESHIP_BADGES
    : DISCIPLESHIP_BADGES.filter(b => b.category === activeCategory);

  return (
    <div className="space-y-6 pb-12">
      {/* Banner de Topo com Nível & XP */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0a1829] via-church-navy to-[#112a45] p-6 sm:p-8 text-white shadow-xl border border-church-gold/30">
        <div className="absolute -right-16 -top-16 h-60 w-60 rounded-full bg-church-gold/20 blur-3xl pointer-events-none" />
        <div className="absolute -left-12 -bottom-12 h-52 w-52 rounded-full bg-amber-500/15 blur-2xl pointer-events-none" />

        <div className="relative z-10 space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-church-gold/20 border border-church-gold/40 text-church-gold text-xs font-black uppercase tracking-wider mb-2">
                <Award className="w-4 h-4" />
                Discipulado & Crescimento Espiritual
              </div>
              <h1 className="font-serif text-2xl sm:text-3xl font-extrabold text-white">
                Medalhas de Discipulado
              </h1>
              <p className="text-xs sm:text-sm text-slate-300 max-w-xl mt-1">
                Conquiste insígnias virtuais e suba de nível crescendo na Palavra de Deus: completando estudos bíblicos, realizando a leitura diária e participando dos cultos no templo.
              </p>
            </div>

            {/* Cartão de Nível do Membro */}
            <div className="bg-white/10 backdrop-blur-md border border-white/15 rounded-2xl p-4 sm:p-5 flex items-center gap-4 shrink-0 shadow-lg">
              <div className="h-16 w-16 rounded-2xl bg-gradient-to-tr from-amber-400 to-church-gold p-0.5 shadow-md flex items-center justify-center">
                <div className="h-full w-full bg-church-navy rounded-[14px] flex flex-col items-center justify-center text-church-gold">
                  <span className="text-[10px] font-black uppercase tracking-widest text-white/70">Nível</span>
                  <span className="text-2xl font-black leading-none text-church-gold">{currentLevel.level}</span>
                </div>
              </div>

              <div>
                <span className="text-[11px] font-bold text-amber-300 uppercase tracking-wider block">
                  {currentLevel.title}
                </span>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="text-lg font-black text-white">{userTotalXp} XP</span>
                  <span className="text-[10px] text-white/60">
                    ({userUnlockedCount} de {totalBadgesCount} insígnias)
                  </span>
                </div>
                {nextLevel && (
                  <p className="text-[10px] text-slate-300 mt-1">
                    Faltam <strong>{xpNeeded} XP</strong> para Nível {nextLevel.level} ({nextLevel.title})
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Barra de Progresso de XP */}
          <div className="bg-black/30 rounded-2xl p-3.5 border border-white/10 space-y-1.5">
            <div className="flex justify-between text-xs font-semibold text-white/80">
              <span className="flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5 text-church-gold" />
                Progresso para o Próximo Nível
              </span>
              <span>{progressPercent}%</span>
            </div>
            <div className="w-full bg-white/10 rounded-full h-3 overflow-hidden p-0.5">
              <div 
                className="bg-gradient-to-r from-amber-400 via-church-gold to-yellow-300 h-full rounded-full transition-all duration-700 shadow-sm"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>

          {/* Dicas Rápidas de Como Ganhar */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-white/10 text-xs">
            <div className="flex items-center gap-2 bg-white/5 rounded-xl p-2.5">
              <BookOpen className="w-4 h-4 text-amber-300 shrink-0" />
              <span className="text-slate-300">
                <strong>Plano Bíblico:</strong> Leia a porção do dia no app (+15 XP)
              </span>
            </div>
            <div className="flex items-center gap-2 bg-white/5 rounded-xl p-2.5">
              <GraduationCap className="w-4 h-4 text-blue-300 shrink-0" />
              <span className="text-slate-300">
                <strong>Estudos Bíblicos:</strong> Conclua a leitura de lições (+25 XP)
              </span>
            </div>
            <div className="flex items-center gap-2 bg-white/5 rounded-xl p-2.5">
              <CalendarCheck className="w-4 h-4 text-emerald-300 shrink-0" />
              <span className="text-slate-300">
                <strong>Cultos & Eventos:</strong> Confirme sua presença (+30 XP)
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Navegação por Categorias */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
        {categories.map((cat) => {
          const isActive = activeCategory === cat.id;
          return (
            <button
              key={cat.id}
              onClick={() => setActiveCategory(cat.id)}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
                isActive
                  ? 'bg-church-navy text-church-gold shadow-md'
                  : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              <span>{cat.label}</span>
              <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${
                isActive ? 'bg-church-gold/20 text-church-gold' : 'bg-slate-100 text-slate-500'
              }`}>
                {cat.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Grid de Medalhas */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {filteredBadges.map((badge) => {
          const unlocked = !!unlockedBadgesMap[badge.id];
          const record = unlockedBadgesMap[badge.id];

          return (
            <motion.div
              key={badge.id}
              whileHover={{ y: -3 }}
              onClick={() => unlocked && setCelebrationBadge(badge)}
              className={`relative rounded-3xl p-5 border transition-all ${
                unlocked 
                  ? 'bg-white border-amber-200 shadow-md cursor-pointer hover:border-church-gold' 
                  : 'bg-slate-50/80 border-slate-200 opacity-75'
              }`}
            >
              {/* Selo Desbloqueado ou Bloqueado */}
              <div className="flex items-start justify-between gap-3 mb-4">
                <div className={`w-14 h-14 rounded-2xl flex items-center justify-center p-0.5 ${
                  unlocked 
                    ? 'bg-gradient-to-tr from-amber-400 to-church-gold shadow-md' 
                    : 'bg-slate-200'
                }`}>
                  <div className={`w-full h-full rounded-[14px] flex items-center justify-center ${
                    unlocked ? 'bg-church-navy text-church-gold' : 'bg-slate-100 text-slate-400'
                  }`}>
                    {unlocked ? (
                      renderBadgeIcon(badge.icon, 'w-7 h-7 text-amber-300')
                    ) : (
                      <Lock className="w-6 h-6 text-slate-400" />
                    )}
                  </div>
                </div>

                <div className="text-right">
                  <span className={`inline-block px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${
                    unlocked 
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' 
                      : 'bg-slate-200/70 text-slate-600'
                  }`}>
                    {unlocked ? 'Conquistada' : 'Bloqueada'}
                  </span>
                  <span className="block text-[11px] font-extrabold text-amber-600 mt-1">
                    +{badge.points} XP
                  </span>
                </div>
              </div>

              {/* Informações da Insígnia */}
              <h3 className="font-serif font-bold text-slate-900 text-base leading-snug">
                {badge.title}
              </h3>
              <p className="text-xs text-slate-500 leading-relaxed mt-1 min-h-[36px]">
                {badge.description}
              </p>

              {/* Requisito */}
              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px]">
                <span className="text-slate-400 font-medium">Requisito:</span>
                <span className="font-bold text-slate-700 text-right truncate max-w-[180px]">
                  {badge.requirement}
                </span>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Muro de Destaque / Ranking dos Discípulos */}
      <section className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-church-navy text-church-gold flex items-center justify-center shadow-sm">
              <Trophy className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-serif text-lg font-bold text-church-navy">
                Mural de Honra & Discipulado
              </h2>
              <p className="text-xs text-slate-500">
                Irmãos que mais têm se dedicado à leitura bíblica, lições e frequência nos cultos
              </p>
            </div>
          </div>
        </div>

        {leaderboard.length === 0 ? (
          <p className="text-xs text-slate-400 py-4 text-center">
            Nenhum discípulo pontuado ainda. Comece lendo a Bíblia hoje para aparecer no topo!
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
            {leaderboard.map((disciple, index) => {
              const isTop3 = index < 3;
              const lvl = calculateDiscipleshipLevel(disciple.totalXp || 0);

              return (
                <div 
                  key={disciple.userId || index}
                  className={`flex items-center justify-between p-3.5 rounded-2xl border transition-all ${
                    isTop3 
                      ? 'bg-amber-50/60 border-amber-200' 
                      : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className={`w-6 text-center font-black text-sm ${
                      index === 0 ? 'text-amber-500 text-base' : index === 1 ? 'text-slate-400' : index === 2 ? 'text-amber-700' : 'text-slate-400'
                    }`}>
                      #{index + 1}
                    </span>

                    <div className="w-10 h-10 rounded-full bg-church-navy text-church-gold flex items-center justify-center font-bold text-xs uppercase shadow-sm">
                      {disciple.userName?.slice(0, 2) || 'MB'}
                    </div>

                    <div>
                      <h4 className="text-xs font-bold text-slate-900 leading-tight">
                        {disciple.userName || 'Membro'}
                      </h4>
                      <span className="text-[10px] text-amber-600 font-semibold block">
                        Nível {lvl.level} • {lvl.title}
                      </span>
                    </div>
                  </div>

                  <div className="text-right">
                    <span className="text-xs font-black text-church-navy block">
                      {disciple.totalXp || 0} XP
                    </span>
                    <span className="text-[10px] text-slate-400">
                      {disciple.badgesCount || 0} medalhas
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Modal de Celebração de Conquista */}
      <BadgeCelebrationModal
        badge={celebrationBadge}
        onClose={() => setCelebrationBadge(null)}
      />
    </div>
  );
}
