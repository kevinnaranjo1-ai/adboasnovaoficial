import { signInWithPopup, GoogleAuthProvider, signInWithCredential } from 'firebase/auth';
import { auth } from '../lib/firebase';
import { FirebaseAuthentication } from '@capacitor-firebase/authentication';
import { Capacitor } from '@capacitor/core';
import { LogIn, Download, X, Smartphone, Share, Plus, MoreVertical, Check } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import Logo from '../components/Logo';
import { useState, useEffect } from 'react';

export default function Login() {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isAlreadyInstalled, setIsAlreadyInstalled] = useState<boolean>(false);
  const [showInstructions, setShowInstructions] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'ios' | 'android' | 'desktop'>('ios');
  const [signingIn, setSigningIn] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  useEffect(() => {
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

    // Detect standalone mode
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as any).standalone === true;

    setIsAlreadyInstalled(isStandalone);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    };
  }, []);

  const handleLogin = async () => {
    setLoginError(null);
    setSigningIn(true);
    try {
      if (Capacitor.isNativePlatform()) {
        const result = await FirebaseAuthentication.signInWithGoogle();

        const credential = GoogleAuthProvider.credential(
          result.credential?.idToken,
          result.credential?.accessToken
        );

        await signInWithCredential(auth, credential);
      } else {
        const provider = new GoogleAuthProvider();
        await signInWithPopup(auth, provider);
      }
    } catch (error: any) {
      console.error("Login failed", error);
      // Fechar a janela do Google não é erro para mostrar
      if (error?.code !== 'auth/popup-closed-by-user' && error?.code !== 'auth/cancelled-popup-request') {
        setLoginError('Não foi possível entrar. Verifique sua conexão e tente novamente.');
      }
    } finally {
      setSigningIn(false);
    }
  };

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;

      if (outcome === 'accepted') {
        setIsAlreadyInstalled(true);
      }

      setDeferredPrompt(null);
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

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#0b1b2d] p-5">
      {/* Fundo: gradiente, brilhos e textura sutil */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#10243c] via-[#0b1b2d] to-[#060f1a]" />
      <div className="pointer-events-none absolute -top-32 left-1/2 h-96 w-96 -translate-x-1/2 rounded-full bg-church-gold/20 blur-[120px]" />
      <div className="pointer-events-none absolute -bottom-40 -right-20 h-96 w-96 rounded-full bg-sky-500/10 blur-[120px]" />
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.05]"
        style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, white 1px, transparent 0)', backgroundSize: '22px 22px' }}
      />

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
        className="relative z-10 w-full max-w-sm text-center"
      >
        {/* Logo com brilho */}
        <div className="relative mx-auto mb-7 w-fit">
          <div className="absolute inset-0 rounded-full bg-church-gold/40 blur-2xl" />
          <div className="relative rounded-full bg-gradient-to-tr from-church-gold via-amber-200 to-church-gold p-[3px] shadow-2xl">
            <Logo size={112} className="ring-4 ring-[#0b1b2d]" />
          </div>
        </div>

        <p className="text-[11px] font-bold uppercase tracking-[0.3em] text-church-gold/80">Bem-vindo à</p>
        <h1 className="mt-2 font-serif text-4xl font-bold tracking-tight text-white">AD Boas Novas</h1>
        <p className="mt-1.5 text-sm font-medium uppercase tracking-[0.2em] text-white/50">Tenda da Promessa</p>

        <blockquote className="mx-auto mt-6 max-w-xs font-serif text-sm italic leading-relaxed text-amber-100/70">
          “Lâmpada para os meus pés é tua palavra, e luz para o meu caminho.”
          <span className="mt-1 block font-sans text-[11px] not-italic font-semibold tracking-wide text-church-gold/70">Salmos 119:105</span>
        </blockquote>

        <div className="mt-9 space-y-3">
          <button
            onClick={handleLogin}
            disabled={signingIn}
            className="flex w-full items-center justify-center gap-3 rounded-2xl bg-white px-4 py-4 text-sm font-bold text-[#0b1b2d] shadow-[0_12px_30px_-10px_rgba(0,0,0,0.6)] transition-all hover:bg-white/95 active:scale-[0.98] disabled:opacity-70"
          >
            {signingIn ? (
              <span className="h-5 w-5 animate-spin rounded-full border-2 border-slate-300 border-t-[#0b1b2d]" />
            ) : (
              <GoogleIcon />
            )}
            {signingIn ? 'Entrando...' : 'Entrar com Google'}
          </button>

          {loginError && (
            <p className="rounded-xl bg-red-500/10 px-3 py-2 text-xs font-medium text-red-200 ring-1 ring-red-400/20">
              {loginError}
            </p>
          )}

          {!isAlreadyInstalled ? (
            <button
              onClick={handleInstallClick}
              className="flex w-full items-center justify-center gap-2.5 rounded-2xl bg-white/[0.06] px-4 py-3.5 text-xs font-bold uppercase tracking-wider text-church-gold ring-1 ring-church-gold/30 backdrop-blur transition-all hover:bg-white/10 active:scale-[0.98]"
            >
              <Download className="h-4 w-4 shrink-0" />
              Instalar Aplicativo Oficial
            </button>
          ) : (
            <div className="flex items-center justify-center gap-2 rounded-2xl bg-emerald-500/10 px-4 py-2.5 text-xs font-bold text-emerald-300 ring-1 ring-emerald-400/20">
              <Check className="h-4 w-4 shrink-0" />
              Aplicativo instalado
            </div>
          )}
        </div>

        <p className="mt-10 text-[10px] font-semibold uppercase tracking-[0.2em] text-white/25">
          Assembleia de Deus • Ministério Boas Novas
        </p>
      </motion.div>

      {/* Instructional Modal Overlay */}
      <AnimatePresence>
        {showInstructions && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-church-navy/60 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative w-full max-w-md overflow-hidden rounded-3xl bg-white p-6 shadow-2xl border border-church-gold/20 space-y-6"
            >
              {/* Header */}
              <div className="flex items-center justify-between border-b border-church-gold/10 pb-4">
                <div className="flex items-center gap-2">
                  <Smartphone className="h-5 w-5 text-church-gold" />
                  <h3 className="font-serif text-lg font-bold text-church-navy">
                    Instalar Aplicativo
                  </h3>
                </div>

                <button
                  onClick={() => setShowInstructions(false)}
                  className="rounded-lg p-1.5 hover:bg-church-navy/5 text-church-navy/40 hover:text-church-navy transition-colors cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Tabs */}
              <div className="flex gap-1.5 p-1 rounded-xl bg-church-navy/5">
                <button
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
              <div className="space-y-4 text-sm text-church-navy/80 min-h-[220px]">
                {activeTab === 'ios' ? (
                  <div className="space-y-3">
                    <p className="text-xs font-bold text-church-gold uppercase tracking-wider mb-1">
                      No Safari (iPhone):
                    </p>

                    <div className="flex gap-3 items-start">
                      <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-church-navy/5 text-[11px] font-bold text-church-navy">
                        1
                      </div>
                      <p className="text-xs leading-relaxed">
                        Abra o site no navegador oficial <span className="font-bold">Safari</span>.
                      </p>
                    </div>

                    <div className="flex gap-3 items-start">
                      <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-church-navy/5 text-[11px] font-bold text-church-navy">
                        2
                      </div>
                      <p className="text-xs leading-relaxed">
                        Toque no botão de <span className="font-bold">Compartilhar</span>{' '}
                        <Share className="inline h-4 w-4 mx-1 text-church-gold shrink-0 bg-church-navy/5 rounded p-0.5" />{' '}
                        (o ícone de quadrado com seta para cima na barra inferior).
                      </p>
                    </div>

                    <div className="flex gap-3 items-start">
                      <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-church-navy/5 text-[11px] font-bold text-church-navy">
                        3
                      </div>
                      <p className="text-xs leading-relaxed">
                        Role a tela e selecione <span className="font-bold">Adicionar à Tela de Início</span>{' '}
                        <Plus className="inline h-4 w-4 mx-1 text-church-gold shrink-0 bg-church-navy/5 rounded p-0.5" />.
                      </p>
                    </div>

                    <div className="flex gap-3 items-start">
                      <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-church-navy/5 text-[11px] font-bold text-church-navy">
                        4
                      </div>
                      <p className="text-xs leading-relaxed">
                        Toque em <span className="font-bold">Adicionar</span> no canto superior direito para finalizar.
                      </p>
                    </div>
                  </div>
                ) : activeTab === 'android' ? (
                  <div className="space-y-3">
                    <p className="text-xs font-bold text-church-gold uppercase tracking-wider mb-1">
                      No Chrome (Android):
                    </p>

                    <div className="flex gap-3 items-start">
                      <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-church-navy/5 text-[11px] font-bold text-church-navy">
                        1
                      </div>
                      <p className="text-xs leading-relaxed">
                        Abra o site usando o <span className="font-bold">Google Chrome</span>.
                      </p>
                    </div>

                    <div className="flex gap-3 items-start">
                      <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-church-navy/5 text-[11px] font-bold text-church-navy">
                        2
                      </div>
                      <p className="text-xs leading-relaxed">
                        Toque no botão de menu <span className="font-bold">três pontinhos</span>{' '}
                        <MoreVertical className="inline h-4 w-4 mx-1 text-church-gold shrink-0 bg-church-navy/5 rounded p-0.5" />{' '}
                        no canto superior direito.
                      </p>
                    </div>

                    <div className="flex gap-3 items-start">
                      <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-church-navy/5 text-[11px] font-bold text-church-navy">
                        3
                      </div>
                      <p className="text-xs leading-relaxed">
                        Selecione <span className="font-bold">Instalar aplicativo</span> ou{' '}
                        <span className="font-bold">Adicionar à tela inicial</span>.
                      </p>
                    </div>

                    <div className="flex gap-3 items-start">
                      <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-church-navy/5 text-[11px] font-bold text-church-navy">
                        4
                      </div>
                      <p className="text-xs leading-relaxed">
                        Confirme na tela e o aplicativo será instalado instantaneamente!
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <p className="text-xs font-bold text-church-gold uppercase tracking-wider mb-1">
                      No Computador (Chrome/Edge/Safari):
                    </p>

                    <div className="flex gap-3 items-start">
                      <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-church-navy/5 text-[11px] font-bold text-church-navy">
                        1
                      </div>
                      <p className="text-xs leading-relaxed">
                        Na barra de endereços (URL) no topo do navegador, procure pelo ícone de monitor com seta para baixo no lado direito.
                      </p>
                    </div>

                    <div className="flex gap-3 items-start">
                      <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-church-navy/5 text-[11px] font-bold text-church-navy">
                        2
                      </div>
                      <p className="text-xs leading-relaxed">
                        Toque nesse ícone e clique em <span className="font-bold">Instalar</span>.
                      </p>
                    </div>

                    <div className="flex gap-3 items-start">
                      <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-church-navy/5 text-[11px] font-bold text-church-navy">
                        3
                      </div>
                      <p className="text-xs leading-relaxed">
                        Se preferir, clique nas opções <span className="font-bold">três pontinhos</span>{' '}
                        <MoreVertical className="inline h-4 w-4 mx-1 text-church-gold shrink-0 bg-church-navy/5 rounded p-0.5" />{' '}
                        da barra superior e escolha <span className="font-bold">Salvar e compartilhar</span> e então{' '}
                        <span className="font-bold">Instalar aplicativo</span>.
                      </p>
                    </div>

                    <div className="flex gap-3 items-start">
                      <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-church-navy/5 text-[11px] font-bold text-church-navy">
                        4
                      </div>
                      <p className="text-xs leading-relaxed">
                        No Safari (Mac), use o menu <span className="font-bold">Compartilhar</span>{' '}
                        <Share className="inline h-4 w-4 mx-1 text-church-gold shrink-0 bg-church-navy/5 rounded p-0.5" />{' '}
                        e escolha <span className="font-bold">Adicionar ao Dock</span>.
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Action */}
              <button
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
function GoogleIcon() {
  return (
    <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.1A6.6 6.6 0 0 1 5.5 12c0-.73.13-1.44.34-2.1V7.06H2.18A11 11 0 0 0 1 12c0 1.77.42 3.45 1.18 4.94l3.66-2.84z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1A11 11 0 0 0 2.18 7.06l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z" />
    </svg>
  );
}
