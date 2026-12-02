import { Link, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import { Home, BookOpen, Calendar, Heart, LayoutGrid } from 'lucide-react';

interface BottomNavProps {
  onMenuClick: () => void;
  showMenu: boolean;
}

const items = [
  { to: '/', label: 'Início', icon: Home, exact: true },
  { to: '/biblia', label: 'Bíblia', icon: BookOpen },
  { to: '/admin/agenda', label: 'Agenda', icon: Calendar },
  { to: '/oracao', label: 'Oração', icon: Heart },
];

/**
 * Barra de navegação inferior estilo aplicativo (só aparece em telas pequenas).
 */
export default function BottomNav({ onMenuClick, showMenu }: BottomNavProps) {
  const { pathname } = useLocation();

  // Marca o <body> para que avisos flutuantes (toasts, mini player) subam acima da barra
  useEffect(() => {
    document.body.classList.add('has-bottom-nav');
    return () => document.body.classList.remove('has-bottom-nav');
  }, []);

  const isActive = (to: string, exact?: boolean) =>
    exact ? pathname === to : pathname === to || pathname.startsWith(`${to}/`);

  return (
    <nav
      aria-label="Navegação principal"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200/80 bg-white/90 backdrop-blur-xl lg:hidden"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <ul className="mx-auto flex max-w-md items-stretch justify-around px-2">
        {items.map(({ to, label, icon: Icon, exact }) => {
          const active = isActive(to, exact);
          return (
            <li key={to} className="flex-1">
              <Link
                to={to}
                aria-current={active ? 'page' : undefined}
                className="group flex flex-col items-center gap-0.5 py-2 active:scale-95 transition-transform"
              >
                <span
                  className={`flex h-8 w-14 items-center justify-center rounded-full transition-colors ${
                    active ? 'bg-church-navy text-church-gold' : 'text-slate-500 group-hover:text-church-navy'
                  }`}
                >
                  <Icon className="h-5 w-5" strokeWidth={active ? 2.2 : 1.8} />
                </span>
                <span className={`text-[10px] font-semibold ${active ? 'text-church-navy' : 'text-slate-500'}`}>
                  {label}
                </span>
              </Link>
            </li>
          );
        })}
        {showMenu && (
          <li className="flex-1">
            <button
              onClick={onMenuClick}
              className="group flex w-full flex-col items-center gap-0.5 py-2 active:scale-95 transition-transform"
            >
              <span className="flex h-8 w-14 items-center justify-center rounded-full text-slate-500 group-hover:text-church-navy">
                <LayoutGrid className="h-5 w-5" strokeWidth={1.8} />
              </span>
              <span className="text-[10px] font-semibold text-slate-500">Menu</span>
            </button>
          </li>
        )}
      </ul>
    </nav>
  );
}
