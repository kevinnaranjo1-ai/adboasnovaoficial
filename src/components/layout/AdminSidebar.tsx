import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { 
  LayoutDashboard, DollarSign, Users, Shield, 
  Heart, BookOpen, FileText, Hammer, 
  Calendar, X, Camera, Download, Share2, Check, User, Music, Instagram, ClipboardList,
  Smartphone, Share, Plus, MoreVertical, Youtube, Baby, Store, RefreshCw, Brain, Sparkles, Wrench,
  Library, HeartHandshake, Award, Hash, CreditCard, ChevronDown
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import Logo from '../Logo';
import { sendSystemNotification } from '../../lib/notifications';
import { auth } from '../../lib/firebase';
import { canAccessRegistrosAndCartas } from '../../lib/utils';

interface SidebarProps {
  role: string | null;
  onClose?: () => void;
}

export default function AdminSidebar({ role, onClose }: SidebarProps) {
  const location = useLocation();
  const isPastorAdmin = role && ['admin', 'pastor', 'pastora'].includes(role);
  const isOfficer = role && ['leader', 'obreiro', 'presbítero', 'missionário', 'missionária', 'diácono', 'evangelista', 'diaconisa', 'mídia social'].includes(role);
  const isMembro = role === 'membro';
  const showSidebar = isPastorAdmin || isOfficer || isMembro;

  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [showShareToast, setShowShareToast] = useState(false);
  const [showInstructions, setShowInstructions] = useState(false);
  const [activeTab, setActiveTab] = useState<'ios' | 'android' | 'desktop'>('ios');

  useEffect(() => {
    // Check if app is running in standalone mode (PWA)
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches 
      // @ts-ignore
      || window.navigator.standalone 
      || document.referrer.includes('android-app://');
    
    if (isStandalone) {
      setIsInstalled(true);
    }

    // Listen to the beforeinstallprompt event
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

    // Track when the app has been successfully installed
    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      try {
        deferredPrompt.prompt();
        const { outcome } = await deferredPrompt.userChoice;
        if (outcome === 'accepted') {
          setDeferredPrompt(null);
          setIsInstalled(true);
        }
      } catch (err) {
        console.error('Falha ao acionar prompt de instalação:', err);
      }
    } else {
      // Auto detect user platform to set default tab
      const userAgent = window.navigator.userAgent.toLowerCase();
      if (/android/.test(userAgent)) {
        setActiveTab('android');
      } else if (/iphone|ipad|ipod/.test(userAgent)) {
        setActiveTab('ios');
      } else {
        setActiveTab('desktop');
      }
      setShowInstructions(true);
    }
  };

  const handleShareClick = async () => {
    const shareData = {
      title: 'Boas Novas',
      text: 'Acesse o aplicativo Boas Novas - Tenda da Promessa!',
      url: window.location.origin
    };

    if (navigator.share && navigator.canShare && navigator.canShare(shareData)) {
      try {
        await navigator.share(shareData);
      } catch (err) {
        console.log('Error sharing:', err);
      }
    } else {
      try {
        await navigator.clipboard.writeText(window.location.origin);
        setShowShareToast(true);
        setTimeout(() => setShowShareToast(false), 2500);
      } catch (err) {
        console.error('Failed to copy link:', err);
      }
    }
  };

  const handleForceUpdateApp = async () => {
    try {
      if ('serviceWorker' in navigator) {
        const registrations = await navigator.serviceWorker.getRegistrations();
        for (let registration of registrations) {
          await registration.unregister();
        }
      }
      if ('caches' in window) {
        const keys = await caches.keys();
        for (let key of keys) {
          await caches.delete(key);
        }
      }
      window.location.reload();
    } catch (err) {
      window.location.reload();
    }
  };



  const menuItems = [
    { icon: LayoutDashboard, label: 'Início', path: '/', roles: ['admin', 'pastor', 'pastora', 'leader', 'obreiro', 'presbítero', 'missionário', 'missionária', 'diácono', 'evangelista', 'diaconisa', 'secretária', 'tesoureira', 'porteiro zelador', 'apoio', 'mídia social', 'membro'] },
    { icon: Calendar, label: 'Agenda da Igreja', path: '/admin/agenda', roles: ['admin', 'pastor', 'pastora', 'leader', 'obreiro', 'presbítero', 'missionário', 'missionária', 'diácono', 'evangelista', 'diaconisa', 'secretária', 'tesoureira', 'porteiro zelador', 'apoio', 'mídia social', 'membro'] },
    { icon: ClipboardList, label: 'Escala de Servidores', path: '/admin/escalas', roles: ['admin', 'pastor', 'pastora', 'leader', 'obreiro', 'presbítero', 'missionário', 'missionária', 'diácono', 'evangelista', 'diaconisa', 'secretária', 'tesoureira', 'porteiro zelador', 'apoio', 'mídia social', 'membro'] },
    { icon: Camera, label: 'Galeria de Fotos', path: '/admin/galeria', roles: ['admin', 'pastor', 'pastora', 'leader', 'obreiro', 'presbítero', 'missionário', 'missionária', 'diácono', 'evangelista', 'diaconisa', 'secretária', 'tesoureira', 'porteiro zelador', 'apoio', 'mídia social', 'membro'] },
    { icon: User, label: 'Meu Perfil', path: '/perfil', roles: ['admin', 'pastor', 'pastora', 'leader', 'obreiro', 'presbítero', 'missionário', 'missionária', 'diácono', 'evangelista', 'diaconisa', 'secretária', 'tesoureira', 'porteiro zelador', 'apoio', 'mídia social', 'membro'] },
    { icon: BookOpen, label: 'Bíblia Sagrada', path: '/biblia', roles: ['admin', 'pastor', 'pastora', 'leader', 'obreiro', 'presbítero', 'missionário', 'missionária', 'diácono', 'evangelista', 'diaconisa', 'secretária', 'tesoureira', 'porteiro zelador', 'apoio', 'mídia social', 'membro'] },
    { icon: Award, label: 'Medalhas de Discipulado', path: '/discipulado', roles: ['admin', 'pastor', 'pastora', 'leader', 'obreiro', 'presbítero', 'missionário', 'missionária', 'diácono', 'evangelista', 'diaconisa', 'secretária', 'tesoureira', 'porteiro zelador', 'apoio', 'mídia social', 'membro'] },
    { icon: Brain, label: 'Quiz Bíblico & Ranking', path: '/quiz', roles: ['admin', 'pastor', 'pastora', 'leader', 'obreiro', 'presbítero', 'missionário', 'missionária', 'diácono', 'evangelista', 'diaconisa', 'secretária', 'tesoureira', 'porteiro zelador', 'apoio', 'mídia social', 'membro'] },
    { icon: Music, label: 'Harpa Cristã', path: '/harpa', roles: ['admin', 'pastor', 'pastora', 'leader', 'obreiro', 'presbítero', 'missionário', 'missionária', 'diácono', 'evangelista', 'diaconisa', 'secretária', 'tesoureira', 'porteiro zelador', 'apoio', 'mídia social', 'membro'] },
    { icon: Youtube, label: 'Vídeos e Transmissões', path: '/videos', roles: ['admin', 'pastor', 'pastora', 'leader', 'obreiro', 'presbítero', 'missionário', 'missionária', 'diácono', 'evangelista', 'diaconisa', 'secretária', 'tesoureira', 'porteiro zelador', 'apoio', 'mídia social', 'membro'] },
    { icon: Heart, label: 'Pedidos de Oração', path: '/oracao', roles: ['admin', 'pastor', 'pastora', 'leader', 'obreiro', 'presbítero', 'missionário', 'missionária', 'diácono', 'evangelista', 'diaconisa', 'secretária', 'tesoureira', 'porteiro zelador', 'apoio', 'mídia social', 'membro'] },
    { icon: BookOpen, label: 'Estudos e Ensinos', path: '/estudos', roles: ['admin', 'pastor', 'pastora', 'leader', 'obreiro', 'presbítero', 'missionário', 'missionária', 'diácono', 'evangelista', 'diaconisa', 'secretária', 'tesoureira', 'porteiro zelador', 'apoio', 'mídia social', 'membro'] },
    { icon: FileText, label: 'Minhas Anotações', path: '/anotacoes', roles: ['admin', 'pastor', 'pastora', 'leader', 'obreiro', 'presbítero', 'missionário', 'missionária', 'diácono', 'evangelista', 'diaconisa', 'secretária', 'tesoureira', 'porteiro zelador', 'apoio', 'mídia social', 'membro'] },
    { icon: Store, label: 'Empreendimentos & Serviços', path: '/empreendimentos', roles: ['admin', 'pastor', 'pastora', 'leader', 'obreiro', 'presbítero', 'missionário', 'missionária', 'diácono', 'evangelista', 'diaconisa', 'secretária', 'tesoureira', 'porteiro zelador', 'apoio', 'mídia social', 'membro'] },
    { icon: Shield, label: 'Painel Admin', path: '/admin', roles: ['admin', 'pastor', 'pastora', 'secretária'] },
    { icon: DollarSign, label: 'Financeiro', path: '/admin/financeiro', roles: ['admin', 'pastor', 'pastora', 'tesoureira'] },
    { icon: Users, label: 'Membros', path: '/admin/membros', roles: ['admin', 'pastor', 'pastora', 'leader', 'obreiro', 'presbítero', 'missionário', 'missionária', 'diácono', 'evangelista', 'diaconisa', 'secretária', 'tesoureira', 'porteiro zelador', 'apoio', 'mídia social', 'membro'] },
    { icon: Hash, label: 'Controle de Registros', path: '/admin/registros', roles: ['admin', 'pastor', 'pastora', 'secretária', 'secretaria'] },
    { icon: FileText, label: 'Carta de Recomendação', path: '/admin/cartas', roles: ['admin', 'pastor', 'pastora', 'secretária', 'secretaria'] },
    { icon: Users, label: 'Visitantes', path: '/admin/visitantes', roles: ['admin', 'pastor', 'pastora', 'leader', 'diácono', 'obreiro', 'secretária', 'apoio', 'porteiro zelador'] },
    { icon: ClipboardList, label: 'Visitas & Cultos Realizados', path: '/admin/visitas-cultos', roles: ['admin', 'pastor', 'pastora', 'leader', 'obreiro', 'presbítero', 'missionário', 'missionária', 'diácono', 'evangelista', 'diaconisa', 'secretária', 'tesoureira', 'porteiro zelador', 'apoio', 'mídia social', 'membro'] },
    { icon: Baby, label: 'Apresentação Crianças', path: '/admin/apresentacao-criancas', roles: ['admin', 'pastor', 'pastora', 'leader', 'obreiro', 'presbítero', 'missionário', 'missionária', 'diácono', 'evangelista', 'diaconisa', 'secretária', 'tesoureira', 'porteiro zelador', 'apoio', 'mídia social'] },
    { icon: ClipboardList, label: 'Frequência de Cultos', path: '/admin/presenca', roles: ['admin', 'pastor', 'pastora', 'secretária', 'porteiro zelador', 'apoio'] },
    { icon: BookOpen, label: 'EBD', path: '/admin/ebd', roles: ['admin', 'pastor', 'pastora', 'leader', 'obreiro', 'presbítero', 'missionário', 'missionária', 'diácono', 'evangelista', 'diaconisa', 'secretária', 'tesoureira', 'porteiro zelador', 'apoio', 'mídia social'] },
    { icon: Shield, label: 'Obreiros', path: '/admin/obreiros', roles: ['admin', 'pastor', 'pastora', 'leader', 'obreiro', 'presbítero', 'missionário', 'missionária', 'diácono', 'evangelista', 'diaconisa', 'secretária', 'tesoureira', 'porteiro zelador', 'apoio'] },
    { icon: Heart, label: 'Relatório Espiritual', path: '/admin/espiritual', roles: ['admin', 'pastor', 'pastora', 'secretária'] },
    { icon: BookOpen, label: 'Departamentos', path: '/admin/departamentos', roles: ['admin', 'pastor', 'pastora', 'secretária'] },
    { icon: FileText, label: 'Relatório Pastoral', path: '/admin/pastoral', roles: ['admin', 'pastor', 'pastora', 'secretária'] },
    { icon: Hammer, label: 'Construção/Compras', path: '/admin/construcao', roles: ['admin', 'pastor', 'pastora', 'tesoureira', 'secretária'] },
    { icon: Sparkles, label: 'Manutenção & Limpeza', path: '/admin/manutencao', roles: ['admin', 'pastor', 'pastora', 'leader', 'obreiro', 'presbítero', 'missionário', 'missionária', 'diácono', 'evangelista', 'diaconisa', 'secretária', 'tesoureira', 'porteiro zelador', 'apoio', 'mídia social', 'membro'] },
    { icon: Library, label: 'Biblioteca da Igreja', path: '/biblioteca', roles: ['admin', 'pastor', 'pastora', 'leader', 'obreiro', 'presbítero', 'missionário', 'missionária', 'diácono', 'evangelista', 'diaconisa', 'secretária', 'tesoureira', 'porteiro zelador', 'apoio', 'mídia social', 'membro'] },
    { icon: HeartHandshake, label: 'Banco Solidário / Varal', path: '/acao-social', roles: ['admin', 'pastor', 'pastora', 'leader', 'obreiro', 'presbítero', 'missionário', 'missionária', 'diácono', 'evangelista', 'diaconisa', 'secretária', 'tesoureira', 'porteiro zelador', 'apoio', 'mídia social', 'membro'] },
    { icon: Smartphone, label: 'Notificações & Avisos', path: '/admin/avisos', roles: ['admin', 'pastor', 'pastora', 'leader', 'obreiro', 'presbítero', 'missionário', 'missionária', 'diácono', 'evangelista', 'diaconisa', 'secretária', 'tesoureira', 'porteiro zelador', 'apoio', 'mídia social'] },
  ];


  // Agrupamento do menu em seções
  const GROUPS: Array<{ id: string; label: string; paths: string[] }> = [
    { id: 'principal', label: 'Principal', paths: ['/', '/admin/agenda', '/admin/escalas', '/perfil'] },
    { id: 'espiritual', label: 'Vida Espiritual', paths: ['/biblia', '/harpa', '/oracao', '/estudos', '/discipulado', '/quiz', '/videos', '/anotacoes'] },
    { id: 'comunidade', label: 'Comunidade', paths: ['/admin/galeria', '/admin/membros', '/empreendimentos', '/biblioteca', '/acao-social', '/admin/manutencao'] },
    { id: 'ministerio', label: 'Ministério', paths: ['/admin/visitantes', '/admin/visitas-cultos', '/admin/apresentacao-criancas', '/admin/presenca', '/admin/ebd', '/admin/obreiros', '/admin/avisos'] },
    { id: 'admin', label: 'Administração', paths: ['/admin', '/admin/financeiro', '/admin/registros', '/admin/cartas', '/admin/espiritual', '/admin/departamentos', '/admin/pastoral', '/admin/construcao'] },
  ];

  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem('sidebar_open_groups');
      if (saved) return JSON.parse(saved);
    } catch {}
    return { principal: true, espiritual: true };
  });

  const toggleGroup = (id: string) => {
    setOpenGroups(prev => {
      const next = { ...prev, [id]: !prev[id] };
      try { localStorage.setItem('sidebar_open_groups', JSON.stringify(next)); } catch {}
      return next;
    });
  };

  const visibleItems = menuItems.filter(item => {
    const normRole = (role || '').trim().toLowerCase();
    const isSuperAdmin = auth.currentUser?.email?.toLowerCase() === 'kevinnaranjo1@gmail.com';
    if (isSuperAdmin) return true;
    return item.roles.some(r => r.toLowerCase() === normRole);
  });

  const groupedMenu = GROUPS.map(g => ({
    ...g,
    items: g.paths
      .map(path => visibleItems.find(i => i.path === path))
      .filter(Boolean) as typeof menuItems
  })).filter(g => g.items.length > 0);

  // Itens fora de qualquer grupo (segurança: nunca somem do menu)
  const ungrouped = visibleItems.filter(i => !GROUPS.some(g => g.paths.includes(i.path)));
  if (ungrouped.length) groupedMenu.push({ id: 'outros', label: 'Outros', paths: [], items: ungrouped });

  if (!showSidebar) return null;

  return (
    <div className="flex h-full flex-col bg-church-navy text-white overflow-hidden">
      <div className="flex items-center justify-between p-6 shrink-0">
        <Link to="/" onClick={onClose} className="flex items-center gap-3 hover:opacity-90 transition-opacity">
          <Logo 
            size={40} 
            className="border border-church-gold/30 shrink-0" 
          />
          <div className="text-left">
            <h2 className="font-serif text-lg font-bold leading-tight">Boas Novas</h2>
            <p className="text-[10px] font-bold uppercase tracking-widest text-church-gold/60">TENDA DA PROMESSA</p>
          </div>
        </Link>
        {onClose && (
          <button onClick={onClose} className="rounded-lg p-2 hover:bg-white/10 lg:hidden">
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-2 min-h-0 scrollbar-thin scrollbar-thumb-white/10">
        {groupedMenu.map((group) => {
          const hasActive = group.items.some(i => i.path === location.pathname);
          const isOpen = group.id === 'principal' || hasActive || !!openGroups[group.id];
          return (
            <div key={group.id} className="mb-1">
              {group.id !== 'principal' && (
                <button
                  type="button"
                  onClick={() => toggleGroup(group.id)}
                  className="flex w-full items-center justify-between rounded-lg px-3 pb-1.5 pt-4 text-[10px] font-bold uppercase tracking-[0.14em] text-white/35 hover:text-white/60 transition-colors"
                  aria-expanded={isOpen}
                >
                  <span>{group.label}</span>
                  <ChevronDown className={`h-3.5 w-3.5 transition-transform ${isOpen ? '' : '-rotate-90'}`} />
                </button>
              )}
              {isOpen && (
                <div className="space-y-0.5">
                  {group.items.map((item) => {
                    const isActive = location.pathname === item.path;
                    return (
                      <Link
                        key={item.path}
                        to={item.path}
                        onClick={onClose}
                        className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium transition-all ${
                          isActive
                            ? 'bg-white/[0.08] text-white ring-1 ring-church-gold/30'
                            : 'text-white/60 hover:bg-white/5 hover:text-white'
                        }`}
                      >
                        <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-colors ${
                          isActive ? 'bg-church-gold text-church-navy' : 'bg-white/[0.04] text-white/60 group-hover:text-church-gold'
                        }`}>
                          <item.icon className="h-4 w-4" />
                        </span>
                        <span className="truncate">{item.label}</span>
                        {isActive && (
                          <motion.div layoutId="activeTab" className="ml-auto h-1.5 w-1.5 shrink-0 rounded-full bg-church-gold" />
                        )}
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {/* Ações do aplicativo */}
      <div className="shrink-0 space-y-2 border-t border-white/5 px-4 py-3" style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}>
        {!isInstalled && (
          <button
            onClick={handleInstallClick}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-church-gold py-2.5 px-4 text-xs font-bold text-church-navy shadow transition-all hover:brightness-105 active:scale-95"
          >
            <Download className="h-4 w-4 shrink-0" />
            <span>Instalar Aplicativo</span>
          </button>
        )}
        <div className="grid grid-cols-3 gap-2">
          <button onClick={handleShareClick} title="Compartilhar aplicativo" className="flex flex-col items-center gap-1 rounded-xl bg-white/5 py-2 text-[10px] font-semibold text-white/70 ring-1 ring-white/5 transition hover:bg-white/10 hover:text-white active:scale-95">
            <Share2 className="h-4 w-4 text-church-gold" />
            Compartilhar
          </button>
          <button onClick={handleForceUpdateApp} title="Forçar atualização do aplicativo" className="flex flex-col items-center gap-1 rounded-xl bg-white/5 py-2 text-[10px] font-semibold text-white/70 ring-1 ring-white/5 transition hover:bg-white/10 hover:text-white active:scale-95">
            <RefreshCw className="h-4 w-4 text-amber-300" />
            Atualizar
          </button>
          <a
            href="https://www.instagram.com/ad.tenda.da.promessa?igsh=dGF0YWIydTVpcml5"
            target="_blank"
            rel="noopener noreferrer"
            title="Seguir no Instagram"
            className="flex flex-col items-center gap-1 rounded-xl bg-white/5 py-2 text-[10px] font-semibold text-white/70 ring-1 ring-white/5 transition hover:bg-white/10 hover:text-white active:scale-95"
          >
            <Instagram className="h-4 w-4 text-pink-400" />
            Instagram
          </a>
        </div>
        <p className="pt-1 text-center text-[10px] font-semibold uppercase tracking-[0.16em] text-white/25">
          Assembleia de Deus • Boas Novas
        </p>
      </div>

      {/* Compartilhar Toast feedback */}
      <AnimatePresence>
        {showShareToast && (
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.95 }}
            className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl bg-emerald-600 text-white px-4 py-2.5 text-xs font-semibold shadow-lg border border-emerald-500/10"
          >
            <Check className="h-4 w-4" />
            <span>Link do app copiado!</span>
          </motion.div>
        )}

        {showInstructions && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-church-navy/60 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative w-full max-w-md overflow-hidden rounded-3xl bg-white p-6 shadow-2xl border border-church-gold/20 space-y-6"
            >
              {/* Header */}
              <div className="flex items-center justify-between border-b border-church-gold/10 pb-4 text-left">
                <div className="flex items-center gap-2">
                  <Smartphone className="h-5 w-5 text-church-gold" />
                  <h3 className="font-serif text-lg font-bold text-church-navy">Instalar Aplicativo</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowInstructions(false)}
                  className="rounded-lg p-1.5 hover:bg-church-navy/5 text-church-navy/40 hover:text-church-navy transition-colors cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Tabs */}
              <div className="flex gap-1.5 p-1 rounded-xl bg-church-navy/5">
                <button
                  type="button"
                  onClick={() => setActiveTab('ios')}
                  className={`flex-1 py-2 rounded-lg text-[11px] font-bold transition-all text-center cursor-pointer ${
                    activeTab === 'ios'
                      ? 'bg-white text-church-navy shadow-sm border border-church-gold/10'
                      : 'text-church-navy/50 hover:text-church-navy'
                  }`}
                >
                  iPhone (iOS)
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('android')}
                  className={`flex-1 py-2 rounded-lg text-[11px] font-bold transition-all text-center cursor-pointer ${
                    activeTab === 'android'
                      ? 'bg-white text-church-navy shadow-sm border border-church-gold/10'
                      : 'text-church-navy/50 hover:text-church-navy'
                  }`}
                >
                  Android
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('desktop')}
                  className={`flex-1 py-2 rounded-lg text-[11px] font-bold transition-all text-center cursor-pointer ${
                    activeTab === 'desktop'
                      ? 'bg-white text-church-navy shadow-sm border border-church-gold/10'
                      : 'text-church-navy/50 hover:text-church-navy'
                  }`}
                >
                  Computador
                </button>
              </div>

              {/* Instructions steps */}
              <div className="space-y-4 text-sm text-church-navy/80 min-h-[220px] text-left">
                {activeTab === 'ios' ? (
                  <div className="space-y-3">
                    <p className="text-xs font-bold text-church-gold uppercase tracking-wider mb-1">No Safari (iPhone):</p>
                    <div className="flex gap-3 items-start">
                      <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-church-navy/5 text-[11px] font-bold text-church-navy">1</div>
                      <p className="text-xs leading-relaxed">Abra o site no navegador oficial <span className="font-bold">Safari</span>.</p>
                    </div>
                    <div className="flex gap-3 items-start">
                      <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-church-navy/5 text-[11px] font-bold text-church-navy">2</div>
                      <p className="text-xs leading-relaxed">
                        Toque no botão de <span className="font-bold">Compartilhar</span> <Share className="inline h-4 w-4 mx-1 text-church-gold shrink-0 bg-church-navy/5 rounded p-0.5" /> (o ícone de quadrado com seta para cima na barra inferior).
                      </p>
                    </div>
                    <div className="flex gap-3 items-start">
                      <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-church-navy/5 text-[11px] font-bold text-church-navy">3</div>
                      <p className="text-xs leading-relaxed">
                        Role a tela e selecione <span className="font-bold">Adicionar à Tela de Início</span> <Plus className="inline h-4 w-4 mx-1 text-church-gold shrink-0 bg-church-navy/5 rounded p-0.5" />.
                      </p>
                    </div>
                    <div className="flex gap-3 items-start">
                      <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-church-navy/5 text-[11px] font-bold text-church-navy">4</div>
                      <p className="text-xs leading-relaxed">Toque em <span className="font-bold">Adicionar</span> no canto superior direito para finalizar.</p>
                    </div>
                  </div>
                ) : activeTab === 'android' ? (
                  <div className="space-y-3">
                    <p className="text-xs font-bold text-church-gold uppercase tracking-wider mb-1">No Chrome (Android):</p>
                    <div className="flex gap-3 items-start">
                      <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-church-navy/5 text-[11px] font-bold text-church-navy">1</div>
                      <p className="text-xs leading-relaxed">Abra o site usando o <span className="font-bold">Google Chrome</span>.</p>
                    </div>
                    <div className="flex gap-3 items-start">
                      <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-church-navy/5 text-[11px] font-bold text-church-navy">2</div>
                      <p className="text-xs leading-relaxed">
                        Toque no botão de menu <span className="font-bold">três pontinhos</span> <MoreVertical className="inline h-4 w-4 mx-1 text-church-gold shrink-0 bg-church-navy/5 rounded p-0.5" /> no canto superior direito.
                      </p>
                    </div>
                    <div className="flex gap-3 items-start">
                      <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-church-navy/5 text-[11px] font-bold text-church-navy">3</div>
                      <p className="text-xs leading-relaxed">Selecione <span className="font-bold">Instalar aplicativo</span> ou <span className="font-bold">Adicionar à tela inicial</span>.</p>
                    </div>
                    <div className="flex gap-3 items-start">
                      <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-church-navy/5 text-[11px] font-bold text-church-navy">4</div>
                      <p className="text-xs leading-relaxed">Confirme na tela e o aplicativo será instalado instantaneamente!</p>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <p className="text-xs font-bold text-church-gold uppercase tracking-wider mb-1">No Computador (Chrome/Edge/Safari):</p>
                    <div className="flex gap-3 items-start">
                      <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-church-navy/5 text-[11px] font-bold text-church-navy">1</div>
                      <p className="text-xs leading-relaxed">Na barra de endereços (URL) no topo do navegador, procure pelo ícone de monitor com seta para baixo no lado direito.</p>
                    </div>
                    <div className="flex gap-3 items-start">
                      <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-church-navy/5 text-[11px] font-bold text-church-navy">2</div>
                      <p className="text-xs leading-relaxed">Toque nesse ícone e clique em <span className="font-bold">Instalar</span>.</p>
                    </div>
                    <div className="flex gap-3 items-start">
                      <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-church-navy/5 text-[11px] font-bold text-church-navy">3</div>
                      <p className="text-xs leading-relaxed">
                        Se preferir, clique nas opções <span className="font-bold">três pontinhos</span> <MoreVertical className="inline h-4 w-4 mx-1 text-church-gold shrink-0 bg-church-navy/5 rounded p-0.5" /> da barra superior e escolha <span className="font-bold">Salvar e compartilhar</span> e então <span className="font-bold">Instalar aplicativo</span>.
                      </p>
                    </div>
                    <div className="flex gap-3 items-start">
                      <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-church-navy/5 text-[11px] font-bold text-church-navy">4</div>
                      <p className="text-xs leading-relaxed">No Safari (Mac), use o menu <span className="font-bold">Compartilhar</span> <Share className="inline h-4 w-4 mx-1 text-church-gold shrink-0 bg-church-navy/5 rounded p-0.5" /> e escolha <span className="font-bold">Adicionar ao Dock</span>.</p>
                    </div>
                  </div>
                )}
              </div>

              {/* Action */}
              <button
                type="button"
                onClick={() => setShowInstructions(false)}
                className="flex w-full items-center justify-center rounded-xl bg-church-navy px-4 py-3 font-semibold text-white shadow-md hover:bg-church-navy/90 transition-all cursor-pointer text-xs uppercase tracking-wider"
              >
                Entendi, fechar
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}
