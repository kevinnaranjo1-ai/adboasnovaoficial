import React from 'react';
import { 
  Award, 
  Sparkles, 
  Flame, 
  BookOpen, 
  GraduationCap, 
  BookMarked, 
  ShieldCheck, 
  CheckCircle2, 
  CalendarCheck, 
  Church, 
  Brain, 
  HeartHandshake,
  Star,
  Trophy,
  X
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { BadgeDefinition } from '../../lib/discipleshipService';

export const BADGE_ICONS: Record<string, React.ElementType> = {
  BookOpen,
  Flame,
  Sparkles,
  Award,
  GraduationCap,
  BookMarked,
  ShieldCheck,
  CheckCircle2,
  CalendarCheck,
  Church,
  Brain,
  HeartHandshake,
  Star,
  Trophy
};

export function renderBadgeIcon(iconName: string, className: string = 'w-6 h-6') {
  const IconComponent = BADGE_ICONS[iconName] || Award;
  return <IconComponent className={className} />;
}

interface BadgeModalProps {
  badge: BadgeDefinition | null;
  onClose: () => void;
}

export function BadgeCelebrationModal({ badge, onClose }: BadgeModalProps) {
  if (!badge) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
        <motion.div
          initial={{ scale: 0.8, opacity: 0, y: 20 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.8, opacity: 0, y: 20 }}
          className="relative w-full max-w-sm overflow-hidden rounded-3xl bg-gradient-to-b from-[#0b1b2d] via-church-navy to-[#081524] p-6 text-white text-center shadow-2xl border-2 border-church-gold/60"
        >
          {/* Confetes / Luzes decorativas */}
          <div className="absolute -top-16 -left-16 w-36 h-36 bg-church-gold/30 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute -bottom-16 -right-16 w-36 h-36 bg-amber-500/30 rounded-full blur-3xl pointer-events-none" />

          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-2 text-white/60 hover:text-white rounded-full bg-white/5 hover:bg-white/10 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>

          {/* Insignia Destaque */}
          <div className="relative mx-auto my-4 flex h-24 w-24 items-center justify-center rounded-3xl bg-gradient-to-tr from-church-gold/40 via-amber-400 to-church-gold p-1 shadow-lg shadow-amber-500/20">
            <div className="flex h-full w-full items-center justify-center rounded-[22px] bg-church-navy border-2 border-church-gold/60 text-church-gold">
              {renderBadgeIcon(badge.icon, 'w-12 h-12 text-amber-300 animate-bounce')}
            </div>
            <div className="absolute -bottom-2 bg-church-gold text-church-navy font-black text-[10px] uppercase tracking-wider px-2.5 py-0.5 rounded-full shadow">
              +{badge.points} XP
            </div>
          </div>

          <span className="inline-block text-[10px] font-bold uppercase tracking-widest text-church-gold/80 mb-1">
            Nova Conquista de Discipulado!
          </span>

          <h3 className="font-serif text-2xl font-bold text-white mb-2 leading-tight">
            {badge.title}
          </h3>

          <p className="text-xs text-white/80 leading-relaxed px-2 mb-4">
            {badge.description}
          </p>

          <div className="rounded-2xl bg-white/5 border border-white/10 p-3 text-left mb-5">
            <div className="flex items-center gap-1.5 text-[10px] uppercase font-bold text-church-gold">
              <Sparkles className="w-3.5 h-3.5" />
              Requisito Concluído:
            </div>
            <p className="text-[11px] text-white/90 font-medium mt-0.5">
              {badge.requirement}
            </p>
          </div>

          <button
            onClick={onClose}
            className="w-full py-3 px-5 rounded-xl bg-gradient-to-r from-church-gold to-amber-400 text-church-navy font-black text-xs uppercase tracking-wider shadow-lg hover:brightness-105 active:scale-95 transition-all cursor-pointer"
          >
            Honra e Glória a Deus! 🙌
          </button>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
