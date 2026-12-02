import type React from 'react';
import { useCollection } from 'react-firebase-hooks/firestore';
import { collection, query, where, orderBy, limit } from 'firebase/firestore';
import { db, auth } from '../lib/firebase';
import { format, isToday } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { FileText, Clock, CheckCircle2, ChevronRight, AlertCircle, Plus, Eye, IdCard, Users, Cake, Gift, MessageCircle, Camera, Calendar, MapPin, Sparkles, Mic, User, Store, BookOpen, Music, ClipboardList, Brain, Wrench, Library, HeartHandshake } from 'lucide-react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { useState, useMemo, lazy, Suspense } from 'react';
const ReportDetailModal = lazy(() => import('../components/ReportDetailModal'));
const MemberIDCardModal = lazy(() => import('../components/MemberIDCardModal'));
import VerseOfTheDay from '../components/VerseOfTheDay';
import ChurchAddressMap from '../components/ChurchAddressMap';
import PixContributionCard from '../components/PixContributionCard';
import AnnouncementBanner from '../components/AnnouncementBanner';
import DiscipleshipDashboardWidget from '../components/discipleship/DiscipleshipDashboardWidget';
import { isNonMemberPosition, getCardTitle } from '../lib/utils';

const getRoleLabel = (r: string | null) => {
  if (!r) return '';
  const labels: Record<string, string> = {
    admin: 'Admin',
    pastor: 'Pastor',
    pastora: 'Pastora',
    leader: 'Líder',
    obreiro: 'Obreiro',
    presbítero: 'Presbítero',
    missionário: 'Missionário',
    missionária: 'Missionária',
    diácono: 'Diácono',
    evangelista: 'Evangelista',
    diaconisa: 'Diaconisa',
    secretária: 'Secretária',
    tesoureira: 'Tesoureira',
    'porteiro zelador': 'Porteiro Zelador',
    apoio: 'Apoio',
    'mídia social': 'Mídia social',
    membro: 'Membro'
  };
  return labels[r] || r.charAt(0).toUpperCase() + r.slice(1);
};

interface DashboardProps {
  role: string | null;
}

export default function Dashboard({ role }: DashboardProps) {
  const user = auth.currentUser;
  const [selectedReport, setSelectedReport] = useState<any | null>(null);
  const [isIDCardOpen, setIsIDCardOpen] = useState(false);
  const [userMemberPhoto, setUserMemberPhoto] = useState<string | null>(null);
  const [heroPhotoFailed, setHeroPhotoFailed] = useState(false);

  const isAdmin = role && ['admin', 'pastor', 'pastora', 'leader', 'obreiro', 'presbítero', 'missionário', 'missionária', 'diácono', 'evangelista', 'diaconisa', 'secretária', 'tesoureira', 'porteiro zelador', 'apoio', 'mídia social'].includes(role);
  
  const reportsQuery = user ? query(
    collection(db, 'reports'),
    where('enviadoById', '==', user.uid),
    orderBy('createdAt', 'desc'),
    limit(5)
  ) : null;

  const [reportsValue, loading, error] = useCollection(reportsQuery);

  const memberQuery = user?.email ? query(
    collection(db, 'members'),
    where('email', '==', user.email),
    limit(1)
  ) : null;

  const [memberSnap, memberLoading] = useCollection(memberQuery);
  const loggedInMember = (memberSnap && !memberSnap.empty) 
    ? { id: memberSnap.docs[0].id, ...memberSnap.docs[0].data() } as any
    : (user ? {
        id: user.uid,
        name: user.displayName || (user.email ? user.email.split('@')[0] : 'Membro'),
        email: user.email || '',
        role: role || 'membro',
        position: role && role !== 'membro' ? getRoleLabel(role) : 'Membro',
        status: 'active',
        isBaptized: true,
        isSpiritBaptized: false,
        isTither: true,
        photoUrl: user.photoURL || userMemberPhoto || null
      } : null);

  const isLeaderOrNonMember = isNonMemberPosition(loggedInMember?.position, role || loggedInMember?.role);
  const cardTitle = getCardTitle(loggedInMember?.position, role || loggedInMember?.role);

  // Query events collection for monthly events
  const [eventsSnap, eventsLoading, eventsError] = useCollection(
    user ? query(collection(db, 'events'), orderBy('date', 'asc')) : null
  );

  const getEventDate = (evtDate: any): Date | null => {
    if (!evtDate) return null;
    if (evtDate.toDate && typeof evtDate.toDate === 'function') {
      return evtDate.toDate();
    }
    if (evtDate.seconds) {
      return new Date(evtDate.seconds * 1000);
    }
    if (evtDate instanceof Date) return evtDate;
    const parsed = new Date(evtDate);
    return isNaN(parsed.getTime()) ? null : parsed;
  };

  const upcomingEvents = useMemo(() => {
    if (!eventsSnap) return [];
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    return eventsSnap.docs
      .map((doc) => ({
        id: doc.id,
        ...doc.data()
      }))
      .filter((evt: any) => {
        const d = getEventDate(evt.date);
        if (!d) return false;
        return d >= today;
      })
      .sort((a: any, b: any) => {
        const dA = getEventDate(a.date)?.getTime() || 0;
        const dB = getEventDate(b.date)?.getTime() || 0;
        return dA - dB;
      })
      .slice(0, 4); // Mostra os próximos 4 eventos a acontecer
  }, [eventsSnap]);

  // Query all members to calculate birthdays in-memory
  const [allMembersSnap, allMembersLoading, allMembersError] = useCollection(
    user ? collection(db, 'members') : null
  );

  // Help calculate birthdays of the month
  const getBirthdaysThisMonth = (docs: any[]): any[] => {
    const result: any[] = [];
    const today = new Date();
    today.setHours(12, 0, 0, 0); // ignore timezone shifts
    const currentMonth = today.getMonth(); // 0-indexed
    
    docs.forEach((doc) => {
      const data = doc.data();
      const birthDateStr = data.birthDate;
      if (!birthDateStr) return;
      
      const parts = birthDateStr.split('-');
      if (parts.length < 3) return;
      
      const birthMonth = parseInt(parts[1], 10) - 1; // 0-indexed
      const birthDay = parseInt(parts[2], 10);
      
      if (birthMonth === currentMonth) {
        const isTodayBday = today.getDate() === birthDay;
        result.push({
          id: doc.id,
          name: data.name,
          whatsapp: data.whatsapp || data.phone || '',
          birthDate: birthDateStr,
          position: data.position || 'Membro',
          photoUrl: data.photoUrl || '',
          birthDay,
          isToday: isTodayBday
        });
      }
    });
    
    // Sort by day of the month
    return result.sort((a, b) => a.birthDay - b.birthDay);
  };

  const birthdaysThisMonth = allMembersSnap ? getBirthdaysThisMonth(allMembersSnap.docs) : [];

  const memberShowcaseList = allMembersSnap
    ? allMembersSnap.docs
        .map((doc) => ({ id: doc.id, ...doc.data() } as any))
        .filter((m) => m.name && m.id !== loggedInMember?.id)
        .sort((a, b) => {
          if (a.photoUrl && !b.photoUrl) return -1;
          if (!a.photoUrl && b.photoUrl) return 1;
          return a.name.localeCompare(b.name);
        })
        .slice(0, 6)
    : [];

  const getWeekdayNameThisYear = (birthDateStr: string): string => {
    const parts = birthDateStr.split('-');
    if (parts.length < 3) return '';
    const today = new Date();
    const currentYear = today.getFullYear();
    const birthMonth = parseInt(parts[1], 10) - 1;
    const birthDay = parseInt(parts[2], 10);
    const bdayThisYear = new Date(currentYear, birthMonth, birthDay);
    
    const weekdays = [
      'Domingo',
      'Segunda-feira',
      'Terça-feira',
      'Quarta-feira',
      'Quinta-feira',
      'Sexta-feira',
      'Sábado'
    ];
    return weekdays[bdayThisYear.getDay()];
  };

  const getFormattedDay = (dateStr: string): string => {
    const parts = dateStr.split('-');
    if (parts.length < 3) return '';
    const monthNames = [
      'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
      'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
    ];
    const day = parseInt(parts[2], 10);
    const month = parseInt(parts[1], 10) - 1;
    return `${day} de ${monthNames[month]}`;
  };

  const getWhatsAppLink = (name: string, phone: string, isTodayBday: boolean) => {
    const cleanedPhone = phone.replace(/\D/g, '');
    const formattedPhone = cleanedPhone.length === 11 ? `55${cleanedPhone}` : cleanedPhone;
    
    const message = isTodayBday
      ? `Olá, ${name.split(' ')[0]}! A paz do Senhor. Nós da AD Boas Novas queremos lhe parabenizar pelo seu aniversário hoje! Que Deus continue te abençoando imensamente, derramando graça e saúde sobre sua vida. Parabéns! 🎉🙌`
      : `Olá, ${name.split(' ')[0]}! A paz do Senhor. Nós da AD Boas Novas queremos lhe parabenizar pelo seu aniversário neste mês! Que as ricas bênçãos do Senhor estejam sobre você hoje e sempre. Parabéns! 🎈🎊`;
      
    return `https://wa.me/${formattedPhone}?text=${encodeURIComponent(message)}`;
  };

  const getGreetingName = () => {
    // If we have a matched loggedInMember with a non-empty name, use that!
    if (loggedInMember?.name) {
      return loggedInMember.name.split(' ')[0];
    }
    
    // Otherwise, check user.displayName
    const dName = user?.displayName;
    if (dName && !dName.includes('@')) {
      return dName.split(' ')[0];
    }
    
    // If displayName contains @ or is absent, clean up the email
    if (user?.email) {
      const part = user.email.split('@')[0];
      const cleaned = part.replace(/[0-9._-]+/g, ' ').trim();
      if (cleaned) {
        return cleaned.split(' ')[0].charAt(0).toUpperCase() + cleaned.split(' ')[0].slice(1);
      }
    }
    
    return 'Membro';
  };

  const formattedTodayDate = useMemo(() => {
    try {
      const raw = format(new Date(), "EEEE, d 'de' MMMM 'de' yyyy", { locale: ptBR });
      return raw.charAt(0).toUpperCase() + raw.slice(1);
    } catch {
      return 'Hoje';
    }
  }, []);

  const getUserInitials = (nameStr: string) => {
    if (!nameStr) return 'BN';
    const parts = nameStr.trim().split(' ').filter(Boolean);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  };

  const stats = isAdmin ? [
    { label: 'Relatórios este ano', value: reportsValue?.docs.length || 0, icon: FileText, color: 'text-blue-600' },
    { label: 'Status', value: getRoleLabel(role), icon: CheckCircle2, color: 'text-green-600' },
  ] : [
    { label: 'Status de Membro', value: 'Ativo', icon: CheckCircle2, color: 'text-green-600' },
  ];


  // Acessos rápidos (estilo ícones de app)
  const quickLinks: Array<{
    label: string;
    hint: string;
    icon: any;
    to?: string;
    onClick?: () => void;
    tone?: 'gold' | 'rose' | 'default';
  }> = [
    { label: 'Credencial', hint: 'Carteira Digital', icon: IdCard, onClick: () => setIsIDCardOpen(true) },
    { label: 'Quiz Bíblico', hint: 'Perguntas & Ranking', icon: Brain, to: '/quiz', tone: 'gold' },
    { label: 'Bíblia', hint: 'Leitura & Estudo', icon: BookOpen, to: '/biblia' },
    { label: 'Harpa Cristã', hint: 'Hinos & Louvores', icon: Music, to: '/harpa' },
    { label: 'Escalas', hint: 'Voluntários & Trocas', icon: ClipboardList, to: '/admin/escalas' },
    { label: 'Estudos', hint: 'Esboços e Lições', icon: Sparkles, to: '/estudos' },
    { label: 'Galeria', hint: 'Fotos dos Cultos', icon: Camera, to: '/galeria' },
    { label: 'Anotações', hint: 'Meu Caderno', icon: FileText, to: '/anotacoes' },
    { label: 'Negócios', hint: 'Serviços dos Irmãos', icon: Store, to: '/empreendimentos' },
    { label: 'Biblioteca', hint: 'Livros & Empréstimos', icon: Library, to: '/biblioteca' },
    { label: 'Zeladoria', hint: 'Limpeza & Patrimônio', icon: Wrench, to: '/admin/manutencao' },
    { label: 'Solidário', hint: 'Varal da Fé & Cestas', icon: HeartHandshake, to: '/acao-social', tone: 'rose' },
  ];

  const firstName = getGreetingName();

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-6">
      <AnnouncementBanner />

      {/* ================= HERO ================= */}
      <section className="relative overflow-hidden rounded-[28px] bg-[#0b1b2d] text-white shadow-[0_20px_50px_-20px_rgba(11,27,45,0.6)]">
        {/* Fundo: gradiente + brilhos suaves */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#10243c] via-[#0b1b2d] to-[#081421]" />
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-church-gold/25 blur-[90px]" />
        <div className="pointer-events-none absolute -bottom-32 left-1/3 h-72 w-72 rounded-full bg-sky-500/10 blur-[100px]" />
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.06]"
          style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, white 1px, transparent 0)', backgroundSize: '22px 22px' }}
        />

        <div className="relative z-10 p-5 sm:p-8">
          {/* Saudação */}
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              <div className="relative shrink-0">
                <div className="rounded-full bg-gradient-to-tr from-church-gold via-amber-200 to-church-gold p-[2px]">
                  {loggedInMember?.photoUrl && !heroPhotoFailed ? (
                    <img
                      src={loggedInMember.photoUrl}
                      alt={firstName}
                      onError={() => setHeroPhotoFailed(true)}
                      className="h-14 w-14 sm:h-16 sm:w-16 rounded-full object-cover ring-2 ring-[#0b1b2d]"
                    />
                  ) : (
                    <div className="flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-full bg-[#122b46] font-serif text-xl font-bold text-church-gold ring-2 ring-[#0b1b2d]">
                      {getUserInitials(loggedInMember?.name || firstName)}
                    </div>
                  )}
                </div>
                <span
                  className="absolute bottom-0 right-0 h-3.5 w-3.5 rounded-full bg-emerald-400 ring-2 ring-[#0b1b2d]"
                  title="Conectado"
                />
              </div>

              <div className="min-w-0">
                <p className="flex items-center gap-1.5 text-[11px] sm:text-xs font-medium text-white/60">
                  <Calendar className="h-3.5 w-3.5 text-church-gold/80" />
                  <span className="truncate">{formattedTodayDate}</span>
                </p>
                <h1 className="mt-0.5 font-serif text-[22px] sm:text-[32px] font-bold leading-tight tracking-tight">
                  A Paz do Senhor, <span className="bg-gradient-to-r from-amber-200 to-church-gold bg-clip-text text-transparent">{firstName}</span>
                </h1>
                <span className="mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-white/[0.08] px-2.5 py-0.5 text-[11px] font-semibold text-white/80 ring-1 ring-white/10">
                  <span className="h-1.5 w-1.5 rounded-full bg-church-gold" />
                  {loggedInMember?.position || (isAdmin ? 'Liderança' : 'Membro AD Boas Novas')}
                </span>
              </div>
            </div>

            <button
              onClick={() => setIsIDCardOpen(true)}
              className="hidden sm:inline-flex shrink-0 items-center gap-2 rounded-full bg-church-gold px-4 py-2.5 text-xs font-bold text-[#0b1b2d] shadow-lg shadow-church-gold/20 transition hover:brightness-110 active:scale-95"
            >
              <IdCard className="h-4 w-4" />
              Minha Credencial
            </button>
          </div>

          {/* Acessos rápidos */}
          <div className="mt-6 sm:mt-8 grid grid-cols-4 sm:grid-cols-6 gap-x-2 gap-y-4 sm:gap-4">
            {quickLinks.map((item) => {
              const Icon = item.icon;
              const iconClass =
                item.tone === 'gold'
                  ? 'bg-gradient-to-br from-amber-300 to-church-gold text-[#0b1b2d] ring-amber-200/40'
                  : item.tone === 'rose'
                  ? 'bg-rose-400/15 text-rose-300 ring-rose-300/20 group-hover:bg-rose-400/25'
                  : 'bg-white/[0.07] text-church-gold ring-white/10 group-hover:bg-white/[0.14]';
              const content = (
                <>
                  <span className={`flex h-12 w-12 sm:h-14 sm:w-14 items-center justify-center rounded-2xl ring-1 transition-all duration-200 group-hover:-translate-y-0.5 group-active:scale-95 ${iconClass}`}>
                    <Icon className="h-5 w-5 sm:h-6 sm:w-6" strokeWidth={1.9} />
                  </span>
                  <span className="mt-2 block text-center text-[11px] sm:text-xs font-semibold leading-tight text-white/90">
                    {item.label}
                  </span>
                  <span className="hidden sm:block mt-0.5 text-center text-[10px] leading-tight text-white/45 truncate max-w-full">
                    {item.hint}
                  </span>
                </>
              );
              const cls = 'group flex flex-col items-center min-w-0 focus:outline-none';
              return item.to ? (
                <Link key={item.label} to={item.to} className={cls}>{content}</Link>
              ) : (
                <button key={item.label} onClick={item.onClick} className={cls}>{content}</button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Devocional do Dia */}
      <VerseOfTheDay />

      {/* Medalhas de Discipulado */}
      {user && (
        <DiscipleshipDashboardWidget
          userId={user.uid}
          userName={user.displayName || user.email?.split('@')[0]}
        />
      )}

      {/* ================= PAINEL DA LIDERANÇA ================= */}
      {isAdmin && (
        <section className={cardClass}>
          <SectionHeader
            icon={FileText}
            title="Painel da Liderança"
            subtitle="Seus relatórios enviados"
            action={
              <Link
                to="/novo-relatorio"
                className="inline-flex items-center gap-1.5 rounded-full bg-church-navy px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-church-navy/90 active:scale-95"
              >
                <Plus className="h-4 w-4 text-church-gold" />
                Novo Relatório
              </Link>
            }
          />

          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-100">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Relatórios recentes</p>
              <p className="mt-1 text-2xl font-bold text-church-navy">{reportsValue?.docs.length || 0}</p>
            </div>
            <div className="rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-100">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Seu acesso</p>
              <p className="mt-1 flex items-center gap-1.5 text-2xl font-bold text-church-navy">
                <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                {getRoleLabel(role)}
              </p>
            </div>
          </div>

          <div className="mt-4">
            {loading ? (
              <p className="py-6 text-center text-sm text-slate-400">Carregando relatórios...</p>
            ) : error ? (
              <div className="flex items-center justify-center gap-2 py-6 text-sm text-red-500">
                <AlertCircle className="h-4 w-4" />
                Erro ao carregar relatórios: {error.message}
              </div>
            ) : reportsValue?.empty ? (
              <div className="py-6 text-center">
                <p className="text-sm text-slate-400">Nenhum relatório enviado ainda.</p>
                <Link to="/novo-relatorio" className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-church-gold hover:underline">
                  Enviar o primeiro agora <ChevronRight className="h-4 w-4" />
                </Link>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {reportsValue?.docs.map((doc) => {
                  const data = doc.data();
                  return (
                    <li key={doc.id}>
                      <button
                        onClick={() => setSelectedReport({ id: doc.id, ...data })}
                        className="group flex w-full items-center gap-3 rounded-xl px-2 py-3 text-left transition hover:bg-slate-50"
                      >
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-church-navy/5 text-church-navy">
                          <Clock className="h-4.5 w-4.5" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold text-church-navy">
                            Relatório {data.type === 'pastoral' ? 'Pastoral' : 'de Departamento'}
                          </span>
                          <span className="block text-xs capitalize text-slate-500">
                            {format(new Date(data.year, data.month - 1), 'MMMM yyyy', { locale: ptBR })}
                          </span>
                        </span>
                        <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-emerald-700 ring-1 ring-emerald-100">
                          {data.status || 'Enviado'}
                        </span>
                        <Eye className="h-4.5 w-4.5 text-slate-300 transition group-hover:text-church-navy" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>
      )}

      {/* ================= EVENTOS + ANIVERSARIANTES ================= */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Próximos Eventos */}
        <section className={cardClass}>
          <SectionHeader
            icon={Calendar}
            title="Próximos Eventos"
            subtitle="Programação da igreja"
            action={<HeaderLink to="/admin/agenda">Agenda</HeaderLink>}
          />

          <div className="mt-4">
            {eventsLoading ? (
              <p className="py-8 text-center text-sm text-slate-400">Carregando eventos...</p>
            ) : eventsError ? (
              <p className="py-8 text-center text-sm text-red-500">Erro ao carregar eventos.</p>
            ) : upcomingEvents.length === 0 ? (
              <EmptyState icon={Calendar} text="Nenhum evento futuro agendado no momento." />
            ) : (
              <ul className="space-y-2">
                {upcomingEvents.map((event: any) => {
                  const evtDate = getEventDate(event.date);
                  const dayNumber = evtDate ? format(evtDate, 'dd') : '--';
                  const weekday = evtDate ? format(evtDate, 'EEE', { locale: ptBR }).replace('.', '') : '';
                  const monthName = evtDate ? format(evtDate, 'MMM', { locale: ptBR }).replace('.', '') : '';
                  const isTodayEvent = evtDate ? isToday(evtDate) : false;

                  return (
                    <li
                      key={event.id}
                      className={`flex items-center gap-3 rounded-2xl p-2.5 transition ${
                        isTodayEvent ? 'bg-church-gold/10 ring-1 ring-church-gold/40' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div
                        className={`flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-2xl ${
                          isTodayEvent ? 'bg-church-navy text-white' : 'bg-slate-100 text-church-navy'
                        }`}
                      >
                        <span className={`text-[10px] font-bold uppercase ${isTodayEvent ? 'text-church-gold' : 'text-slate-500'}`}>
                          {monthName}
                        </span>
                        <span className="text-xl font-bold leading-none">{dayNumber}</span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <h3 className="truncate text-sm font-semibold text-church-navy">{event.title}</h3>
                          {isTodayEvent && (
                            <span className="shrink-0 rounded-full bg-church-gold px-2 py-0.5 text-[9px] font-black uppercase text-church-navy">
                              Hoje
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 flex items-center gap-1 text-xs capitalize text-slate-500">
                          <Clock className="h-3 w-3" />
                          {weekday} • {event.time || '19:00'}
                        </p>
                        {event.preacher && (
                          <p className="mt-0.5 truncate text-xs text-slate-400">
                            <Mic className="mr-1 inline h-3 w-3" />
                            {event.preacher}
                          </p>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>

        {/* Aniversariantes do Mês */}
        <section className={cardClass}>
          <SectionHeader
            icon={Cake}
            title="Aniversariantes do Mês"
            subtitle="Celebre com os irmãos"
            action={
              <span className="rounded-full bg-church-gold/15 px-3 py-1 text-xs font-bold text-church-navy">
                {birthdaysThisMonth.length}
              </span>
            }
          />

          <div className="mt-4">
            {allMembersLoading ? (
              <p className="py-8 text-center text-sm text-slate-400">Carregando aniversariantes...</p>
            ) : allMembersError ? (
              <div className="flex items-center justify-center gap-2 py-8 text-sm text-red-500">
                <AlertCircle className="h-4 w-4" />
                Erro ao carregar aniversariantes: {allMembersError.message}
              </div>
            ) : birthdaysThisMonth.length === 0 ? (
              <EmptyState icon={Gift} text="Nenhum aniversariante no mês atual." />
            ) : (
              <ul className="max-h-[360px] space-y-1 overflow-y-auto pr-1">
                {birthdaysThisMonth.map((member) => (
                  <li
                    key={member.id}
                    className={`flex items-center gap-3 rounded-2xl p-2.5 transition ${
                      member.isToday ? 'bg-gradient-to-r from-church-gold/15 to-transparent ring-1 ring-church-gold/40' : 'hover:bg-slate-50'
                    }`}
                  >
                    <Avatar name={member.name} photoUrl={member.photoUrl} highlight={member.isToday} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <h4 className="truncate text-sm font-semibold capitalize text-church-navy" title={member.name}>
                          {member.name.toLowerCase()}
                        </h4>
                        {member.isToday && (
                          <span className="shrink-0 rounded-full bg-church-gold px-2 py-0.5 text-[9px] font-black uppercase text-church-navy">
                            Hoje 🎉
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500">
                        {getFormattedDay(member.birthDate)} • {getWeekdayNameThisYear(member.birthDate)}
                      </p>
                    </div>
                    {member.whatsapp && (
                      <a
                        href={getWhatsAppLink(member.name, member.whatsapp, member.isToday)}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Parabenizar pelo WhatsApp"
                        className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition active:scale-95 ${
                          member.isToday
                            ? 'bg-church-gold text-church-navy hover:brightness-105'
                            : 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100 hover:bg-emerald-100'
                        }`}
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">Parabenizar</span>
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>

      {/* ================= MEMBROS ================= */}
      <section className={cardClass}>
        <SectionHeader
          icon={Users}
          title="Nossa Comunidade"
          subtitle="Conheça os irmãos da AD Boas Novas"
          action={<HeaderLink to="/admin/membros">Ver todos</HeaderLink>}
        />

        {allMembersLoading ? (
          <p className="py-8 text-center text-sm text-slate-400">Carregando membros...</p>
        ) : memberShowcaseList.length === 0 ? (
          <EmptyState icon={Users} text="Nenhum outro membro cadastrado ainda." />
        ) : (
          <div className="-mx-5 mt-4 flex snap-x gap-3 overflow-x-auto px-5 pb-1 sm:mx-0 sm:grid sm:grid-cols-6 sm:overflow-visible sm:px-0">
            {memberShowcaseList.map((m) => (
              <Link
                key={m.id}
                to="/admin/membros"
                className="group flex w-24 shrink-0 snap-start flex-col items-center rounded-2xl p-2 text-center transition hover:bg-slate-50 sm:w-auto"
              >
                <Avatar name={m.name} photoUrl={m.photoUrl} size="lg" ring />
                <span className="mt-2 w-full truncate text-xs font-semibold text-church-navy" title={m.name}>
                  {m.name.split(' ')[0]}
                </span>
                <span className="mt-0.5 w-full truncate text-[10px] font-medium uppercase tracking-wide text-slate-400">
                  {m.position || 'Membro'}
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Dízimos e Ofertas via PIX */}
      <PixContributionCard />

      {/* Como chegar e mapa */}
      <ChurchAddressMap />

      <Suspense fallback={null}>
      {selectedReport && (
        <ReportDetailModal report={selectedReport} onClose={() => setSelectedReport(null)} />
      )}

      {isIDCardOpen && loggedInMember && (
        <MemberIDCardModal 
          member={{ ...loggedInMember, photoUrl: userMemberPhoto || loggedInMember.photoUrl }}
          onClose={() => setIsIDCardOpen(false)}
          canUploadPhoto={Boolean(
            (role && ['admin', 'pastor', 'pastora', 'secretária', 'secretaria'].includes(role.toLowerCase())) ||
            user?.email?.toLowerCase() === 'kevinnaranjo1@gmail.com'
          )}
          canEdit={Boolean(
            (role && ['admin', 'pastor', 'pastora', 'secretária', 'secretaria'].includes(role.toLowerCase())) ||
            user?.email?.toLowerCase() === 'kevinnaranjo1@gmail.com'
          )}
          currentUserRole={role}
          currentUserEmail={user?.email}
          onPhotoUpdated={(memberId, newPhoto) => {
            setUserMemberPhoto(newPhoto);
          }}
          onMemberUpdated={(updated) => {
            if (updated.photoUrl) setUserMemberPhoto(updated.photoUrl);
          }}
        />
      )}
      </Suspense>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Componentes visuais reutilizados na tela inicial
// ---------------------------------------------------------------------------

const cardClass =
  'rounded-[24px] bg-white p-5 sm:p-6 ring-1 ring-slate-200/70 shadow-[0_1px_2px_rgba(16,24,40,0.04),0_8px_24px_-12px_rgba(16,24,40,0.08)]';

function SectionHeader({
  icon: Icon,
  title,
  subtitle,
  action
}: {
  icon: any;
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-church-navy text-church-gold shadow-sm">
          <Icon className="h-[18px] w-[18px]" />
        </span>
        <div className="min-w-0">
          <h2 className="truncate font-serif text-lg font-bold leading-tight text-church-navy">{title}</h2>
          {subtitle && <p className="truncate text-xs text-slate-500">{subtitle}</p>}
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

function HeaderLink({ to, children }: { to: string; children: React.ReactNode }) {
  return (
    <Link
      to={to}
      className="inline-flex items-center gap-0.5 rounded-full px-3 py-1.5 text-xs font-bold text-church-navy ring-1 ring-slate-200 transition hover:bg-slate-50 hover:ring-church-gold/50"
    >
      {children}
      <ChevronRight className="h-3.5 w-3.5 text-church-gold" />
    </Link>
  );
}

function EmptyState({ icon: Icon, text }: { icon: any; text: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-slate-200 py-8 text-center">
      <Icon className="h-7 w-7 text-slate-300" />
      <p className="text-sm text-slate-400">{text}</p>
    </div>
  );
}

function Avatar({
  name,
  photoUrl,
  size = 'md',
  highlight = false,
  ring = false
}: {
  name: string;
  photoUrl?: string | null;
  size?: 'md' | 'lg';
  highlight?: boolean;
  ring?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const dims = size === 'lg' ? 'h-16 w-16 text-lg' : 'h-11 w-11 text-sm';
  const initials = (name || '')
    .split(' ')
    .filter(Boolean)
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
  const ringCls = highlight
    ? 'ring-2 ring-church-gold ring-offset-2 ring-offset-white'
    : ring
    ? 'ring-2 ring-church-gold/40 ring-offset-2 ring-offset-white transition group-hover:ring-church-gold'
    : 'ring-1 ring-slate-200';
  return (
    <span className={`flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-slate-100 to-slate-200 ${dims} ${ringCls}`}>
      {photoUrl && !failed ? (
        <img src={photoUrl} alt={name} className="h-full w-full object-cover" loading="lazy" onError={() => setFailed(true)} />
      ) : (
        <span className="font-serif font-bold text-church-navy/50">{initials}</span>
      )}
    </span>
  );
}
