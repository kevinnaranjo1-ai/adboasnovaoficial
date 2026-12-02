import React, { useState, useEffect } from 'react';
import { 
  Award, 
  Sparkles, 
  Zap, 
  Trophy, 
  ChevronRight, 
  BookOpen, 
  GraduationCap, 
  CalendarCheck 
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { 
  calculateDiscipleshipLevel, 
  DISCIPLESHIP_LEVELS, 
  DiscipleshipProgress 
} from '../../lib/discipleshipService';
import { renderBadgeIcon } from './BadgeCelebrationModal';

interface DiscipleshipDashboardWidgetProps {
  userId?: string;
  userName?: string;
}

export default function DiscipleshipDashboardWidget({ userId, userName }: DiscipleshipDashboardWidgetProps) {
  const [progress, setProgress] = useState<DiscipleshipProgress | null>(null);

  useEffect(() => {
    if (!userId) return;
    const unsub = onSnapshot(doc(db, 'discipleship_progress', userId), (snap) => {
      if (snap.exists()) {
        setProgress(snap.data() as DiscipleshipProgress);
      }
    });
    return () => unsub();
  }, [userId]);

  const totalXp = progress?.totalXp || 0;
  const currentLvl = calculateDiscipleshipLevel(totalXp);
  const nextLvl = DISCIPLESHIP_LEVELS.find(l => l.level === currentLvl.level + 1);
  const badgesCount = progress?.badgesCount || 0;

  const progressPercent = nextLvl 
    ? Math.min(100, Math.round(((totalXp - currentLvl.minXp) / (nextLvl.minXp - currentLvl.minXp)) * 100))
    : 100;

  return (
    <section className="relative overflow-hidden rounded-[24px] bg-white ring-1 ring-slate-200/70 shadow-[0_1px_2px_rgba(16,24,40,0.04),0_8px_24px_-12px_rgba(16,24,40,0.08)] p-5 sm:p-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-tr from-amber-400 to-church-gold p-0.5 shadow-sm shrink-0">
            <div className="h-full w-full bg-church-navy rounded-[14px] flex items-center justify-center text-church-gold">
              <Award className="h-6 w-6 text-church-gold" />
            </div>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-black uppercase tracking-wider bg-church-gold/15 text-amber-800 px-2 py-0.5 rounded-full border border-church-gold/30">
                Nível {currentLvl.level} • {currentLvl.title}
              </span>
            </div>
            <h2 className="font-serif text-lg font-bold text-church-navy leading-tight mt-0.5">
              Medalhas de Discipulado
            </h2>
            <p className="text-[11px] text-slate-500 font-medium">
              Acompanhe sua maturidade e conquistas espirituais na igreja
            </p>
          </div>
        </div>

        <Link
          to="/discipulado"
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-church-navy hover:bg-slate-800 text-church-gold text-xs font-black uppercase tracking-wider shadow-sm transition-all active:scale-95 shrink-0"
        >
          <span>Ver Minhas Medalhas</span>
          <ChevronRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {/* Estatísticas e Barra de Progresso */}
      <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
        {/* Progresso de XP */}
        <div className="md:col-span-2 space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
            <span className="flex items-center gap-1 text-slate-900 font-bold">
              <Zap className="h-3.5 w-3.5 text-amber-500 fill-amber-500" />
              <span>{totalXp} XP Acumulados</span>
            </span>
            <span className="text-slate-500 text-[11px]">
              {nextLvl ? `Faltam ${nextLvl.minXp - totalXp} XP para Nível ${nextLvl.level}` : 'Nível Máximo Alcançado!'}
            </span>
          </div>

          <div className="w-full bg-slate-100 rounded-full h-3 overflow-hidden p-0.5 border border-slate-200">
            <div 
              className="bg-gradient-to-r from-amber-400 to-church-gold h-full rounded-full transition-all duration-700 shadow-xs"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        {/* Resumo Rápido */}
        <div className="flex items-center justify-around bg-slate-50 border border-slate-200/80 rounded-2xl p-2.5">
          <div className="text-center">
            <span className="block font-serif text-lg font-black text-church-navy leading-none">
              {badgesCount}
            </span>
            <span className="text-[10px] text-slate-500 font-medium">
              Insígnias
            </span>
          </div>

          <div className="h-6 w-px bg-slate-200" />

          <div className="text-center">
            <span className="block font-serif text-lg font-black text-church-navy leading-none">
              {progress?.bibleDaysCompleted || 0}
            </span>
            <span className="text-[10px] text-slate-500 font-medium">
              Leituras
            </span>
          </div>

          <div className="h-6 w-px bg-slate-200" />

          <div className="text-center">
            <span className="block font-serif text-lg font-black text-church-navy leading-none">
              {progress?.attendedEventIds?.length || 0}
            </span>
            <span className="text-[10px] text-slate-500 font-medium">
              Presenças
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
