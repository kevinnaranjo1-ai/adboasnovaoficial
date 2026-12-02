import React, { useState, useRef } from 'react';
import { 
  X, Copy, Download, Share2, Check, Sparkles, 
  Calendar as CalendarIcon, Clock, MapPin, User, Mic, 
  MessageCircle, RefreshCw, Image as ImageIcon
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import html2canvas from 'html2canvas';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import Logo from './Logo';

export interface CalendarEventData {
  id?: string;
  title: string;
  date: any;
  time: string;
  location?: string;
  category?: string;
  description?: string;
  preacher?: string;
  worshipLeader?: string;
}

interface EventImageShareModalProps {
  event: CalendarEventData | null;
  isOpen: boolean;
  onClose: () => void;
  isNewlyCreated?: boolean;
}

export default function EventImageShareModal({
  event,
  isOpen,
  onClose,
  isNewlyCreated = false
}: EventImageShareModalProps) {
  const [generating, setGenerating] = useState(false);
  const [copiedImage, setCopiedImage] = useState(false);
  const [copiedText, setCopiedText] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const bannerRef = useRef<HTMLDivElement>(null);

  if (!isOpen || !event) return null;

  // Format date
  const getEventDate = (): Date => {
    if (!event.date) return new Date();
    if (typeof event.date?.toDate === 'function') {
      return event.date.toDate();
    }
    if (event.date instanceof Date) {
      return event.date;
    }
    if (typeof event.date === 'string') {
      const parts = event.date.split('-');
      if (parts.length === 3) {
        return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
      }
      return new Date(event.date);
    }
    return new Date();
  };

  const eventDate = getEventDate();
  const formattedDayOfWeek = format(eventDate, "EEEE", { locale: ptBR });
  const formattedFullDate = format(eventDate, "dd 'de' MMMM 'de' yyyy", { locale: ptBR });
  const formattedShortDate = format(eventDate, "dd/MM/yyyy");

  // Generate PNG Blob from the DOM Banner
  const generateImageBlob = async (): Promise<Blob | null> => {
    const el = bannerRef.current;
    if (!el) return null;

    const canvas = await html2canvas(el, {
      scale: 3,
      useCORS: true,
      allowTaint: true,
      backgroundColor: '#172554',
      logging: false
    });

    return new Promise((resolve) => {
      canvas.toBlob((blob) => {
        resolve(blob);
      }, 'image/png');
    });
  };

  // 1. Copy Image to Clipboard (Users can paste directly into WhatsApp / Instagram)
  const handleCopyImage = async () => {
    setGenerating(true);
    setStatusMsg(null);
    try {
      const blob = await generateImageBlob();
      if (!blob) throw new Error('Falha ao gerar imagem.');

      if (navigator.clipboard && typeof (window as any).ClipboardItem !== 'undefined') {
        const item = new (window as any).ClipboardItem({ 'image/png': blob });
        await navigator.clipboard.write([item]);
        setCopiedImage(true);
        setStatusMsg({ text: 'Imagem copiada! Basta dar "Colar" (Ctrl+V) no WhatsApp ou conversa!', type: 'success' });
        setTimeout(() => setCopiedImage(false), 4000);
      } else {
        // Fallback: download if browser doesn't support clipboard image API
        handleDownloadImage();
      }
    } catch (err: any) {
      console.warn('Erro ao copiar imagem:', err);
      // Fallback: try download
      handleDownloadImage();
    } finally {
      setGenerating(false);
    }
  };

  // 2. Download Image File
  const handleDownloadImage = async () => {
    setGenerating(true);
    try {
      const blob = await generateImageBlob();
      if (!blob) return;

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `convite_${event.title.toLowerCase().replace(/\s+/g, '_')}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      setStatusMsg({ text: 'Imagem baixada com sucesso!', type: 'success' });
      setTimeout(() => setStatusMsg(null), 3000);
    } catch (err) {
      console.error(err);
      setStatusMsg({ text: 'Erro ao baixar imagem.', type: 'error' });
    } finally {
      setGenerating(false);
    }
  };

  // 3. Share Image via Web Share API
  const handleShareImage = async () => {
    setGenerating(true);
    try {
      const blob = await generateImageBlob();
      if (!blob) return;

      const file = new File([blob], 'convite_evento.png', { type: 'image/png' });

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: event.title,
          text: `Convite especial: ${event.title} na AD Boas Novas! Participe conosco no dia ${formattedShortDate} às ${event.time}h.`,
          files: [file]
        });
      } else {
        // Fallback: copy image and open WhatsApp
        await handleCopyImage();
        const text = `*${event.title}* 📅✨\nData: ${formattedShortDate} às ${event.time}h\nLocal: ${event.location || 'AD Boas Novas - Fazenda Rio Grande, PR'}\nParticipe conosco!`;
        window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`, '_blank');
      }
    } catch (err) {
      console.warn(err);
    } finally {
      setGenerating(false);
    }
  };

  // 4. Copy Text details
  const handleCopyText = async () => {
    const text = `*ASSEMBLEIA DE DEUS - MINISTÉRIO BOAS NOVAS*
Sede: Fazenda Rio Grande, Paraná

✨ *CONVITE ESPECIAL: ${event.title.toUpperCase()}* ✨

📅 *Data:* ${formattedFullDate} (${formattedDayOfWeek})
⏰ *Horário:* ${event.time}h
📍 *Local:* ${event.location || 'Templo Sede - Fazenda Rio Grande - PR'}
${event.preacher ? `🎙️ *Pregador(a):* ${event.preacher}\n` : ''}${event.worshipLeader ? `🎶 *Direção do Culto:* ${event.worshipLeader}\n` : ''}${event.description ? `\n📖 *Detalhes:* ${event.description}\n` : ''}
Você e sua amada família são nossos convidados de honra! Venha adorar a Deus conosco e receber uma palavra do céu para sua vida. 🙏❤️`;

    try {
      await navigator.clipboard.writeText(text);
      setCopiedText(true);
      setTimeout(() => setCopiedText(false), 3000);
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="fixed inset-0 z-[130] flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-md">
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 20 }}
        className="w-full max-w-2xl bg-slate-100 rounded-[2rem] overflow-hidden shadow-2xl border border-amber-500/30 flex flex-col max-h-[95vh]"
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-church-navy via-slate-900 to-church-navy text-white px-6 py-4 flex justify-between items-center shrink-0 border-b border-church-gold/20">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-amber-500/20 text-amber-300 border border-amber-400/30">
              <ImageIcon className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-serif text-base sm:text-lg font-black tracking-wide">
                  {isNewlyCreated ? '🎉 Evento Criado com Sucesso!' : 'Compartilhar Imagem do Evento'}
                </h3>
              </div>
              <p className="text-[11px] text-slate-300">
                Copie a imagem para colar no WhatsApp ou compartilhe nas redes sociais.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-xl bg-white/10 p-2 text-white/70 hover:text-white transition-all active:scale-95 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 flex flex-col items-center">
          
          {/* Status Message */}
          <AnimatePresence>
            {statusMsg && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className={`w-full max-w-md p-3 rounded-xl text-xs font-bold border flex items-center gap-2 ${
                  statusMsg.type === 'success' 
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-300' 
                    : 'bg-rose-50 text-rose-800 border-rose-300'
                }`}
              >
                <Check className="h-4 w-4 text-emerald-600 shrink-0" />
                <span>{statusMsg.text}</span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* THE OFFICIAL SOCIAL FLYER / BANNER (Rendered in DOM for capture) */}
          <div
            ref={bannerRef}
            id="event-banner-canvas"
            style={{
              width: '460px',
              minHeight: '560px',
              borderRadius: '24px',
              backgroundColor: '#172554',
              backgroundImage: 'radial-gradient(circle at 50% 10%, #1e3a8a 0%, #0f172a 75%, #020617 100%)',
              border: '3px solid #d97706',
              boxShadow: '0 20px 40px rgba(0, 0, 0, 0.4)',
              padding: '24px 28px',
              boxSizing: 'border-box',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              alignItems: 'center',
              textAlign: 'center',
              position: 'relative',
              overflow: 'hidden',
              color: '#ffffff'
            }}
          >
            {/* Watermark Logo Background */}
            <div
              style={{
                position: 'absolute',
                top: '50%',
                left: '50%',
                transform: 'translate(-50%, -50%)',
                opacity: 0.08,
                pointerEvents: 'none'
              }}
            >
              <img src="/logo-hd.png" alt="" style={{ width: '380px', height: '380px', objectFit: 'contain' }} />
            </div>

            {/* Inner Gold Border Accent */}
            <div
              style={{
                position: 'absolute',
                inset: '10px',
                border: '1px solid rgba(217, 119, 6, 0.4)',
                borderRadius: '16px',
                pointerEvents: 'none'
              }}
            />

            {/* TOP HEADER: Logo & Church Name */}
            <div style={{ position: 'relative', zIndex: 2, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              <div 
                style={{
                  width: '64px',
                  height: '64px',
                  borderRadius: '50%',
                  backgroundColor: '#ffffff',
                  border: '2.5px solid #d97706',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
                  overflow: 'hidden',
                  marginBottom: '8px'
                }}
              >
                <Logo size={58} variant="front" />
              </div>

              <span 
                style={{
                  fontSize: '11px',
                  fontWeight: 950,
                  letterSpacing: '0.12em',
                  textTransform: 'uppercase',
                  color: '#fef3c7',
                  lineHeight: 1.1
                }}
              >
                ASSEMBLEIA DE DEUS
              </span>
              <span 
                style={{
                  fontSize: '14px',
                  fontWeight: 950,
                  letterSpacing: '0.08em',
                  textTransform: 'uppercase',
                  color: '#fbbf24',
                  lineHeight: 1.2
                }}
              >
                MINISTÉRIO BOAS NOVAS
              </span>
              <span 
                style={{
                  fontSize: '8.5px',
                  fontWeight: 700,
                  letterSpacing: '0.04em',
                  color: '#94a3b8',
                  marginTop: '1px'
                }}
              >
                Sede: Fazenda Rio Grande, Paraná • CNPJ: 14.707.887/0001-67
              </span>

              {/* Category Pill */}
              {event.category && (
                <div style={{ marginTop: '8px' }}>
                  <span 
                    style={{
                      fontSize: '9px',
                      fontWeight: 900,
                      textTransform: 'uppercase',
                      letterSpacing: '0.1em',
                      backgroundColor: 'rgba(217, 119, 6, 0.25)',
                      border: '1px solid #d97706',
                      color: '#fde68a',
                      padding: '3px 10px',
                      borderRadius: '999px'
                    }}
                  >
                    {event.category}
                  </span>
                </div>
              )}
            </div>

            {/* MAIN EVENT TITLE BANNER */}
            <div style={{ position: 'relative', zIndex: 2, margin: '14px 0', width: '100%' }}>
              <span style={{ fontSize: '9px', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.2em', color: '#cbd5e1', display: 'block', marginBottom: '4px' }}>
                CONVITE OFICIAL
              </span>
              <h1 
                style={{
                  margin: 0,
                  fontSize: event.title.length > 25 ? '20px' : '24px',
                  fontWeight: 950,
                  letterSpacing: '0.03em',
                  textTransform: 'uppercase',
                  color: '#ffffff',
                  textShadow: '0 2px 8px rgba(0,0,0,0.6)',
                  lineHeight: 1.2
                }}
              >
                {event.title}
              </h1>

              {event.description && (
                <p 
                  style={{
                    margin: '6px 0 0 0',
                    fontSize: '11px',
                    color: '#e2e8f0',
                    lineHeight: 1.35,
                    maxHeight: '45px',
                    overflow: 'hidden'
                  }}
                >
                  {event.description}
                </p>
              )}
            </div>

            {/* EVENT DETAILS GRID BOX */}
            <div 
              style={{
                position: 'relative',
                zIndex: 2,
                width: '100%',
                backgroundColor: 'rgba(255, 255, 255, 0.07)',
                borderRadius: '16px',
                border: '1px solid rgba(251, 191, 36, 0.3)',
                padding: '12px 14px',
                boxSizing: 'border-box',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px'
              }}
            >
              {/* Date & Time Row */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-around', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '8px' }}>
                <div style={{ textAlign: 'center' }}>
                  <span style={{ fontSize: '9px', textTransform: 'uppercase', color: '#fbbf24', fontWeight: 800, display: 'block' }}>
                    Data do Evento
                  </span>
                  <span style={{ fontSize: '13px', fontWeight: 900, color: '#ffffff' }}>
                    {formattedDayOfWeek.toUpperCase()}
                  </span>
                  <span style={{ fontSize: '11px', color: '#e2e8f0', display: 'block' }}>
                    {formattedShortDate}
                  </span>
                </div>

                <div style={{ width: '1px', height: '28px', backgroundColor: 'rgba(255,255,255,0.15)' }} />

                <div style={{ textAlign: 'center' }}>
                  <span style={{ fontSize: '9px', textTransform: 'uppercase', color: '#fbbf24', fontWeight: 800, display: 'block' }}>
                    Horário de Início
                  </span>
                  <span style={{ fontSize: '15px', fontWeight: 950, color: '#ffffff', fontFamily: 'monospace' }}>
                    {event.time}h
                  </span>
                </div>
              </div>

              {/* Location */}
              <div style={{ fontSize: '11px', color: '#cbd5e1' }}>
                <strong style={{ color: '#fbbf24', textTransform: 'uppercase', fontSize: '9px', display: 'block' }}>Localização:</strong>
                <span style={{ color: '#ffffff', fontWeight: 700 }}>
                  {event.location || 'AD Boas Novas - Templo Sede'}
                </span>
              </div>

              {/* Preacher & Worship Leader if available */}
              {(event.preacher || event.worshipLeader) && (
                <div style={{ display: 'flex', justifyContent: 'space-around', fontSize: '10.5px', color: '#e2e8f0', borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: '6px' }}>
                  {event.preacher && (
                    <div>
                      <span style={{ fontSize: '8px', textTransform: 'uppercase', color: '#fbbf24', fontWeight: 800, display: 'block' }}>Pregador(a):</span>
                      <strong style={{ color: '#ffffff' }}>{event.preacher}</strong>
                    </div>
                  )}
                  {event.worshipLeader && (
                    <div>
                      <span style={{ fontSize: '8px', textTransform: 'uppercase', color: '#fbbf24', fontWeight: 800, display: 'block' }}>Direção:</span>
                      <strong style={{ color: '#ffffff' }}>{event.worshipLeader}</strong>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* FOOTER CALL TO ACTION */}
            <div style={{ position: 'relative', zIndex: 2, marginTop: '10px' }}>
              <span 
                style={{
                  fontSize: '11px',
                  fontWeight: 900,
                  color: '#fef08a',
                  letterSpacing: '0.04em',
                  display: 'block'
                }}
              >
                &ldquo;Você e sua família são nossos convidados especiais!&rdquo;
              </span>
              <span style={{ fontSize: '8.5px', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.06em', marginTop: '2px', display: 'block' }}>
                Pr. Luiz Farias da Silva • Pastor Presidente
              </span>
            </div>
          </div>

          {/* Quick Action Hint */}
          <div className="text-center text-xs text-slate-500 max-w-md">
            Clique em <strong className="text-church-navy">Copiar Imagem</strong> para dar <kbd className="px-1.5 py-0.5 rounded bg-slate-200 text-slate-800 font-mono text-[10px]">Ctrl+V</kbd> ou colar diretamente no WhatsApp, Instagram ou Telegram!
          </div>
        </div>

        {/* Footer Actions */}
        <div className="p-4 bg-white border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={generating}
              onClick={handleCopyImage}
              className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-church-navy hover:bg-church-navy/90 text-white text-xs font-bold shadow-md transition-all active:scale-95 cursor-pointer disabled:opacity-50"
            >
              {generating ? (
                <RefreshCw className="h-4 w-4 animate-spin text-amber-400" />
              ) : copiedImage ? (
                <Check className="h-4 w-4 text-emerald-400" />
              ) : (
                <Copy className="h-4 w-4 text-amber-400" />
              )}
              <span>{copiedImage ? 'Imagem Copiada!' : 'Copiar Imagem (WhatsApp)'}</span>
            </button>

            <button
              type="button"
              disabled={generating}
              onClick={handleShareImage}
              className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md transition-all active:scale-95 cursor-pointer disabled:opacity-50"
            >
              <Share2 className="h-4 w-4" />
              <span>Compartilhar Imagem</span>
            </button>

            <button
              type="button"
              disabled={generating}
              onClick={handleDownloadImage}
              className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-all active:scale-95 cursor-pointer"
              title="Baixar imagem PNG"
            >
              <Download className="h-4 w-4" />
              <span className="hidden sm:inline">Baixar Imagem</span>
            </button>

            <button
              type="button"
              onClick={handleCopyText}
              className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-all active:scale-95 cursor-pointer"
              title="Copiar texto do convite"
            >
              {copiedText ? <Check className="h-4 w-4 text-emerald-600" /> : <MessageCircle className="h-4 w-4 text-slate-600" />}
              <span className="hidden sm:inline">Copiar Texto</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-slate-800 text-white text-xs font-bold hover:bg-slate-900 transition-all cursor-pointer"
          >
            Fechar
          </button>
        </div>
      </motion.div>
    </div>
  );
}
