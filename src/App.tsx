import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { useAuthState } from 'react-firebase-hooks/auth';
import { auth, db, handleFirestoreError, OperationType } from './lib/firebase';
import { doc, getDoc, setDoc, updateDoc, serverTimestamp, onSnapshot } from 'firebase/firestore';
import { useEffect, useState, lazy, Suspense } from 'react';
import Navbar from './components/layout/Navbar';
import AdminSidebar from './components/layout/AdminSidebar';
import BottomNav from './components/layout/BottomNav';
import Dashboard from './pages/Dashboard';
const ReportForm = lazy(() => import('./pages/ReportForm'));
const AdminView = lazy(() => import('./pages/AdminView'));
const FinanceManagement = lazy(() => import('./pages/admin/FinanceManagement'));
const MemberManagement = lazy(() => import('./pages/admin/MemberManagement'));
const WorkerManagement = lazy(() => import('./pages/admin/WorkerManagement'));
const DepartmentManagement = lazy(() => import('./pages/admin/DepartmentManagement'));
const CalendarPage = lazy(() => import('./pages/admin/Calendar'));
const ConstructionManagement = lazy(() => import('./pages/admin/ConstructionManagement'));
const AttendanceManagement = lazy(() => import('./pages/admin/AttendanceManagement'));
const EBDManagement = lazy(() => import('./pages/admin/EBDManagement'));
const AnnouncementSettings = lazy(() => import('./pages/admin/AnnouncementSettings'));
import Login from './pages/Login';
const CultPhotosGallery = lazy(() => import('./pages/CultPhotosGallery'));
const Profile = lazy(() => import('./pages/Profile'));
const Bible = lazy(() => import('./pages/Bible'));
const Harpa = lazy(() => import('./pages/Harpa'));
const VideoPage = lazy(() => import('./pages/VideoPage'));
const PrayerRequests = lazy(() => import('./pages/PrayerRequests'));
const Studies = lazy(() => import('./pages/Studies'));
const Notes = lazy(() => import('./pages/Notes'));
const Businesses = lazy(() => import('./pages/Businesses'));
const BibleQuizPage = lazy(() => import('./pages/BibleQuizPage'));
const VisitorManagement = lazy(() => import('./pages/admin/VisitorManagement'));
const ChildPresentationManagement = lazy(() => import('./pages/admin/ChildPresentationManagement'));
const ServiceVisitsManagement = lazy(() => import('./pages/admin/ServiceVisitsManagement'));
const SchedulesPage = lazy(() => import('./pages/Schedules'));
const MaintenanceManagement = lazy(() => import('./pages/admin/MaintenanceManagement'));
const ChurchLibrary = lazy(() => import('./pages/ChurchLibrary'));
const SocialActionPage = lazy(() => import('./pages/SocialActionPage'));
const DiscipleshipBadgesPage = lazy(() => import('./pages/DiscipleshipBadgesPage'));
const MemberRegistrationsPage = lazy(() => import('./pages/admin/MemberRegistrationsPage'));
const RecommendationLetterPage = lazy(() => import('./pages/admin/RecommendationLetterPage'));
import { Loader2, MessageCircle } from 'lucide-react';
import { requestNotificationPermission, createNewMemberNotification, checkAndSendBirthdayNotifications } from './lib/notifications';
import { pingPushServer } from './lib/pushSubscription';
import { MiniPlayerProvider } from './context/MiniPlayerContext';
import { GlobalMiniPlayer } from './components/common/GlobalMiniPlayer';
import { canAccessRegistrosAndCartas } from './lib/utils';

export default function App() {
  const [user, loading] = useAuthState(auth);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [roleLoading, setRoleLoading] = useState(true);
  const [isSidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    async function checkRole() {
      if (user) {
        const userRef = doc(db, 'users', user.uid);
        try {
          const userSnap = await getDoc(userRef);
          
          if (!userSnap.exists()) {
            // O primeiro usuário (você) ou o e-mail específico será Admin
            const isAdminEmail = user.email?.toLowerCase() === 'kevinnaranjo1@gmail.com';
            const initialRole = isAdminEmail ? 'admin' : 'membro';
            
            await setDoc(userRef, {
              uid: user.uid,
              email: user.email,
              displayName: user.displayName,
              photoURL: user.photoURL,
              role: initialRole,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp()
            });
            setUserRole(initialRole);

            // Notifica os administradores do novo cadastro de membro se não for o próprio admin
            if (!isAdminEmail) {
              await createNewMemberNotification(
                user.displayName || 'Novo Usuário',
                user.email || 'sem e-mail',
                'self'
              );
            }
          } else {
            const data = userSnap.data();
            // Só forçamos admin se o dono não tiver cargo algum ou for cargo raso
            if (user.email?.toLowerCase() === 'kevinnaranjo1@gmail.com' && !data.role) {
              await updateDoc(userRef, { role: 'admin', updatedAt: serverTimestamp() });
              setUserRole('admin');
            } else {
              setUserRole(data.role);
            }
          }
          // Acorda o servidor de push (Render) para que os envios não falhem por "sono"
          pingPushServer();

          // Request permission for push notifications (com o cargo correto, para
          // que pastores/admins recebam os avisos direcionados à liderança)
          const currentRole = userSnap.exists()
            ? (userSnap.data().role ||
               (user.email?.toLowerCase() === 'kevinnaranjo1@gmail.com' ? 'admin' : 'membro'))
            : (user.email?.toLowerCase() === 'kevinnaranjo1@gmail.com' ? 'admin' : 'membro');
          requestNotificationPermission(
            { uid: user.uid, email: user.email, displayName: user.displayName },
            currentRole
          );
          
          // Check and send birthday notifications
          checkAndSendBirthdayNotifications();
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
        }
      } else {
        setUserRole(null);
      }
      setRoleLoading(false);
    }
    
    if (!loading) {
      checkRole();
    }
  }, [user, loading]);

  // Real-time remote force-reload system listener
  useEffect(() => {
    if (!user) return;
    const startUpTime = Date.now();
    const updateRef = doc(db, 'settings', 'force_update');
    
    const unsubscribe = onSnapshot(updateRef, (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.data();
        if (data && data.updatedAt) {
          const updateTime = data.updatedAt.toMillis ? data.updatedAt.toMillis() : new Date(data.updatedAt).getTime();
          // Buffer of 5 seconds to avoid initial state racing reloads
          if (updateTime > startUpTime + 5000) {
            console.log('Forçando recarregamento do site por atualização do administrador...', updateTime);
            window.location.reload();
          }
        }
      }
    }, (error) => {
      console.warn('Erro ao escutar atualizações globais:', error);
    });

    return () => unsubscribe();
  }, [user]);

  if (loading || roleLoading) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-church-cream">
        <Loader2 className="h-12 w-12 animate-spin text-church-gold" />
      </div>
    );
  }

  const isAdmin = userRole && ['admin', 'pastor', 'pastora', 'leader', 'obreiro', 'presbítero', 'missionário', 'missionária', 'diácono', 'evangelista', 'diaconisa', 'secretária', 'tesoureira', 'porteiro zelador', 'apoio', 'mídia social'].includes(userRole.toLowerCase());
  const isPastorAdmin = userRole && ['admin', 'pastor', 'pastora'].includes(userRole.toLowerCase());
  const canAccessRegistros = canAccessRegistrosAndCartas(userRole, user?.email);
  const showSidebar = userRole && ['admin', 'pastor', 'pastora', 'leader', 'obreiro', 'presbítero', 'missionário', 'missionária', 'diácono', 'evangelista', 'diaconisa', 'secretária', 'tesoureira', 'porteiro zelador', 'apoio', 'mídia social', 'membro'].includes(userRole.toLowerCase());

  return (
    <MiniPlayerProvider>
      <Router>
        <div className="flex min-h-screen bg-church-cream">
          {/* Sidebar para Admin/Pastor */}
        {user && showSidebar && (
          <>
            {isSidebarOpen && (
              <div 
                className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm lg:hidden"
                onClick={() => setSidebarOpen(false)}
              />
            )}
            <aside className={`fixed inset-y-0 left-0 z-50 w-72 transform transition-transform duration-300 lg:relative lg:translate-x-0 ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
              <AdminSidebar role={userRole} onClose={() => setSidebarOpen(false)} />
            </aside>
          </>
        )}

        <div className="flex flex-1 flex-col overflow-hidden">
          {user && (
            <Navbar 
              user={user} 
              role={userRole} 
              onMenuClick={() => setSidebarOpen(true)} 
              showMenuButton={showSidebar} 
            />
          )}
          
          <main className={`flex-1 overflow-y-auto ${user ? "p-4 pb-28 lg:p-8" : ""}`}>
            <Suspense fallback={<PageLoader />}>
            <Routes>
              <Route 
                path="/login" 
                element={!user ? <Login /> : <Navigate to="/" />} 
              />
              <Route 
                path="/" 
                element={user ? <Dashboard role={userRole} /> : <Navigate to="/login" />} 
              />
              <Route 
                path="/novo-relatorio" 
                element={user && isAdmin ? <ReportForm /> : <Navigate to="/" />} 
              />
              <Route 
                path="/galeria" 
                element={user ? <CultPhotosGallery role={userRole} /> : <Navigate to="/login" />} 
              />
              <Route 
                path="/perfil" 
                element={user ? <Profile /> : <Navigate to="/login" />} 
              />
              <Route 
                path="/biblia" 
                element={user ? <Bible /> : <Navigate to="/login" />} 
              />
              <Route 
                path="/harpa" 
                element={user ? <Harpa /> : <Navigate to="/login" />} 
              />
              <Route 
                path="/videos" 
                element={user ? <VideoPage role={userRole} /> : <Navigate to="/login" />} 
              />
              <Route 
                path="/oracao" 
                element={user ? <PrayerRequests role={userRole} /> : <Navigate to="/login" />} 
              />
              <Route 
                path="/estudos" 
                element={user ? <Studies role={userRole} /> : <Navigate to="/login" />} 
              />
              <Route 
                path="/anotacoes" 
                element={user ? <Notes /> : <Navigate to="/login" />} 
              />
              <Route 
                path="/empreendimentos" 
                element={user ? <Businesses role={userRole} /> : <Navigate to="/login" />} 
              />
              <Route 
                path="/quiz" 
                element={user ? <BibleQuizPage role={userRole} /> : <Navigate to="/login" />} 
              />
              <Route 
                path="/discipulado" 
                element={user ? <DiscipleshipBadgesPage role={userRole} /> : <Navigate to="/login" />} 
              />
              <Route 
                path="/medalhas" 
                element={user ? <DiscipleshipBadgesPage role={userRole} /> : <Navigate to="/login" />} 
              />
              
              {/* Rotas Administrativas */}
              <Route 
                path="/admin" 
                element={isPastorAdmin || user?.email?.toLowerCase() === 'kevinnaranjo1@gmail.com' ? <AdminView role={userRole} /> : <Navigate to="/" />} 
              />
              <Route 
                path="/admin/galeria" 
                element={user ? <CultPhotosGallery role={userRole} /> : <Navigate to="/login" />} 
              />
              <Route 
                path="/admin/financeiro" 
                element={isPastorAdmin ? <FinanceManagement role={userRole} /> : <Navigate to="/" />} 
              />
              <Route 
                path="/admin/presenca" 
                element={isPastorAdmin ? <AttendanceManagement role={userRole} /> : <Navigate to="/" />} 
              />
              <Route 
                path="/admin/membros" 
                element={showSidebar ? <MemberManagement role={userRole} /> : <Navigate to="/" />} 
              />
              <Route 
                path="/admin/registros" 
                element={user ? (canAccessRegistros ? <MemberRegistrationsPage role={userRole} /> : <Navigate to="/" />) : <Navigate to="/login" />} 
              />
              <Route 
                path="/registros" 
                element={user ? (canAccessRegistros ? <MemberRegistrationsPage role={userRole} /> : <Navigate to="/" />) : <Navigate to="/login" />} 
              />
              <Route 
                path="/admin/cartas" 
                element={user ? (canAccessRegistros ? <RecommendationLetterPage role={userRole} /> : <Navigate to="/" />) : <Navigate to="/login" />} 
              />
              <Route 
                path="/admin/carta-recomendacao" 
                element={user ? (canAccessRegistros ? <RecommendationLetterPage role={userRole} /> : <Navigate to="/" />) : <Navigate to="/login" />} 
              />
              <Route 
                path="/carta-recomendacao" 
                element={user ? (canAccessRegistros ? <RecommendationLetterPage role={userRole} /> : <Navigate to="/" />) : <Navigate to="/login" />} 
              />
              <Route 
                path="/admin/obreiros" 
                element={isAdmin ? <WorkerManagement role={userRole} /> : <Navigate to="/" />} 
              />
              <Route 
                path="/admin/visitantes" 
                element={isAdmin ? <VisitorManagement /> : <Navigate to="/" />} 
              />
              <Route 
                path="/admin/visitas-cultos" 
                element={user ? <ServiceVisitsManagement role={userRole} /> : <Navigate to="/login" />} 
              />
              <Route 
                path="/admin/apresentacao-criancas" 
                element={isAdmin ? <ChildPresentationManagement /> : <Navigate to="/" />} 
              />
              <Route 
                path="/admin/agenda" 
                element={user ? <CalendarPage role={userRole} /> : <Navigate to="/login" />} 
              />
              <Route 
                path="/admin/escalas" 
                element={user ? <SchedulesPage role={userRole} /> : <Navigate to="/login" />} 
              />
              <Route 
                path="/escalas" 
                element={user ? <SchedulesPage role={userRole} /> : <Navigate to="/login" />} 
              />
              
              <Route 
                path="/admin/ebd" 
                element={isAdmin ? <EBDManagement role={userRole} /> : <Navigate to="/" />} 
              />
              <Route 
                path="/admin/avisos" 
                element={showSidebar ? <AnnouncementSettings /> : <Navigate to="/" />} 
              />
              <Route 
                path="/admin/manutencao" 
                element={user ? <MaintenanceManagement role={userRole} /> : <Navigate to="/login" />} 
              />
              <Route 
                path="/manutencao" 
                element={user ? <MaintenanceManagement role={userRole} /> : <Navigate to="/login" />} 
              />
              <Route 
                path="/biblioteca" 
                element={user ? <ChurchLibrary role={userRole} /> : <Navigate to="/login" />} 
              />
              <Route 
                path="/admin/biblioteca" 
                element={user ? <ChurchLibrary role={userRole} /> : <Navigate to="/login" />} 
              />
              <Route 
                path="/acao-social" 
                element={user ? <SocialActionPage role={userRole} /> : <Navigate to="/login" />} 
              />
              <Route 
                path="/varal-da-fe" 
                element={user ? <SocialActionPage role={userRole} /> : <Navigate to="/login" />} 
              />
              <Route 
                path="/admin/acao-social" 
                element={user ? <SocialActionPage role={userRole} /> : <Navigate to="/login" />} 
              />
              {/* Fallbacks para seções não implementadas ainda */}
              <Route path="/admin/espiritual" element={isPastorAdmin ? <AdminView role={userRole} /> : <Navigate to="/" />} />
              <Route path="/admin/departamentos" element={isPastorAdmin ? <DepartmentManagement role={userRole} /> : <Navigate to="/" />} />
              <Route path="/admin/pastoral" element={isPastorAdmin ? <AdminView role={userRole} /> : <Navigate to="/" />} />
              <Route path="/admin/construcao" element={isPastorAdmin ? <ConstructionManagement role={userRole} /> : <Navigate to="/" />} />

              <Route path="*" element={<Navigate to="/" />} />
            </Routes>
            </Suspense>

            {/* Rodapé Oficial do Ministério */}
            <footer className="mt-12 rounded-3xl bg-church-navy p-6 sm:p-8 border border-church-gold/20 text-white shadow-xl relative overflow-hidden">
              <div className="absolute -right-10 -bottom-10 h-40 w-40 rounded-full bg-church-gold/5 blur-3xl pointer-events-none"></div>
              <div className="flex flex-col sm:flex-row items-center justify-between gap-6 relative z-10 text-center sm:text-left">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-center sm:justify-start gap-2 text-church-gold font-bold text-xs uppercase tracking-widest font-serif">
                    <span className="flex h-2 w-2 relative">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                    </span>
                    Canal Oficial de Atendimento
                  </div>
                  <h4 className="text-lg font-serif font-bold tracking-tight text-white">Assembleia de Deus Boas Novas</h4>
                  <p className="text-xs text-church-cream/70 max-w-md">
                    Para mais informações, pedidos de oração, orientações pastorais ou suporte administrativo, entre em contato através do nosso número oficial.
                  </p>
                </div>

                <a
                  href="https://wa.me/5541984604432"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 px-5 py-3.5 font-bold text-white shadow-lg hover:shadow-emerald-600/30 hover:scale-105 transition-all shrink-0 border border-emerald-400/30 group"
                >
                  <MessageCircle className="h-5 w-5 fill-current text-white group-hover:rotate-12 transition-transform" />
                  <div className="flex flex-col text-left">
                    <span className="text-[9px] uppercase tracking-wider text-emerald-100 font-extrabold">WhatsApp Oficial</span>
                    <span className="text-sm font-mono tracking-tight font-black">(41) 98460-4432</span>
                  </div>
                </a>
              </div>
            </footer>
          </main>
        </div>
      </div>
      {user && (
        <BottomNav onMenuClick={() => setSidebarOpen(true)} showMenu={Boolean(showSidebar)} />
      )}
      <GlobalMiniPlayer />
    </Router>
  </MiniPlayerProvider>
  );
}

function PageLoader() {
  return (
    <div className="flex min-h-[50vh] w-full items-center justify-center">
      <Loader2 className="h-8 w-8 animate-spin text-church-gold" />
    </div>
  );
}
