import React, { useState, useEffect, useRef } from 'react';
import { 
  FileText, Download, Printer, Copy, Check, Users, 
  Calendar, MapPin, Shield, Sparkles, RefreshCw, PenTool, 
  AlertCircle, Share2, Eye, Smartphone, ZoomIn, ZoomOut, CheckCircle2
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { collection, query, orderBy, onSnapshot, doc, getDoc, addDoc, serverTimestamp } from 'firebase/firestore';
import { db, auth, handleFirestoreError, OperationType } from '../../lib/firebase';
import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import Logo from '../../components/Logo';
import { canAccessRegistrosAndCartas } from '../../lib/utils';
import { Navigate } from 'react-router-dom';

interface MemberOption {
  id: string;
  name: string;
  cpf?: string;
  rg?: string;
  position?: string;
  registrationNumber?: string;
  congregation?: string;
  birthDate?: string;
}

interface RecommendationLetterPageProps {
  role: string | null;
}

export default function RecommendationLetterPage({ role }: RecommendationLetterPageProps) {
  const isAuthorized = canAccessRegistrosAndCartas(role, auth.currentUser?.email);
  if (!isAuthorized) {
    return <Navigate to="/" replace />;
  }

  const [members, setMembers] = useState<MemberOption[]>([]);
  const [loadingMembers, setLoadingMembers] = useState(true);
  const [selectedMemberId, setSelectedMemberId] = useState<string>('');
  
  // Responsive mobile scaling states
  const [screenWidth, setScreenWidth] = useState<number>(
    typeof window !== 'undefined' ? window.innerWidth : 1200
  );
  const [mobileFitMode, setMobileFitMode] = useState<'fit' | 'real'>('fit');
  const [letterHeight, setLetterHeight] = useState<number>(920);

  useEffect(() => {
    const handleResize = () => setScreenWidth(window.innerWidth);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Form fields pre-filled with realistic church data
  const [memberName, setMemberName] = useState<string>('LUIZ FARIAS DA SILVA');
  const [memberCpf, setMemberCpf] = useState<string>('459.417.342-04');
  const [memberRg, setMemberRg] = useState<string>('153258');
  const [memberPosition, setMemberPosition] = useState<string>('PASTOR VICE PRESIDENTE');
  const [memberRegistration, setMemberRegistration] = useState<string>('0001');
  const [memberCongregation, setMemberCongregation] = useState<string>('TENDA DA PROMESSA');
  const [maritalStatus, setMaritalStatus] = useState<string>('Casado(a)');

  // Recommendation specifics
  const [destinationChurch, setDestinationChurch] = useState<string>('Igreja Evangélica Assembleia de Deus / Coirmã');
  const [destinationPastor, setDestinationPastor] = useState<string>('Ao Mui Digno Pastor e Ministério Local');
  const [destinationCity, setDestinationCity] = useState<string>('Belém - PA');
  const [reason, setReason] = useState<string>('Mudança de Residência e Comunhão Eclesiástica');
  const [validityDays, setValidityDays] = useState<string>('60 (sessenta) dias');
  const [customObservations, setCustomObservations] = useState<string>(
    'Membro de conduta cristã exemplar, atuante na obra do Senhor, dizimista fiel e em plena comunhão espiritual com esta igreja e a sã doutrina bíblica.'
  );

  const [letterDate, setLetterDate] = useState<string>(
    format(new Date(), "dd 'de' MMMM 'de' yyyy", { locale: ptBR })
  );

  const [pastorSignature, setPastorSignature] = useState<string | null>('/pastor_signature.jpg');
  const [generatingPdf, setGeneratingPdf] = useState(false);
  const [copied, setCopied] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const letterRef = useRef<HTMLDivElement>(null);

  // Measure actual letter container height
  useEffect(() => {
    if (letterRef.current) {
      setLetterHeight(letterRef.current.offsetHeight || 920);
    }
  }, [memberName, customObservations, reason, maritalStatus, memberPosition, destinationChurch]);

  // Responsive scale factor: on mobile (< 1024px), scale down so it fits 100% inside screen width
  const isMobile = screenWidth < 1024;
  const maxAvailableLetterWidth = Math.max(260, screenWidth - 36);
  const letterScale = (isMobile && mobileFitMode === 'fit')
    ? Math.min(1, maxAvailableLetterWidth / 640)
    : 1;

  // Load members from Firestore
  useEffect(() => {
    const q = query(collection(db, 'members'), orderBy('name', 'asc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const docs = snapshot.docs.map(d => ({
        id: d.id,
        name: d.data().name || '',
        cpf: d.data().cpf || '',
        rg: d.data().rg || '',
        position: d.data().position || 'Membro',
        registrationNumber: d.data().registrationNumber || '',
        congregation: d.data().congregation || 'TENDA DA PROMESSA',
        birthDate: d.data().birthDate || ''
      }));
      setMembers(docs);
      setLoadingMembers(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'members');
      setLoadingMembers(false);
    });

    return () => unsubscribe();
  }, []);

  // Fetch pastor signature
  useEffect(() => {
    const fetchSignature = async () => {
      try {
        const docSnap = await getDoc(doc(db, 'settings', 'pastor_signature'));
        if (docSnap.exists() && docSnap.data().signature) {
          setPastorSignature(docSnap.data().signature);
        }
      } catch (err) {
        console.error("Error fetching signature:", err);
      }
    };
    fetchSignature();
  }, []);

  // When a member is selected from dropdown, automatically pre-fill all fields
  const handleSelectMember = (memberId: string) => {
    setSelectedMemberId(memberId);
    if (!memberId) return;

    const found = members.find(m => m.id === memberId);
    if (found) {
      setMemberName(found.name.toUpperCase());
      if (found.cpf) setMemberCpf(found.cpf);
      if (found.rg) setMemberRg(found.rg);
      if (found.position) setMemberPosition(found.position.toUpperCase());
      if (found.registrationNumber) setMemberRegistration(found.registrationNumber);
      if (found.congregation) setMemberCongregation(found.congregation.toUpperCase());
    }
  };

  // Copy letter text to clipboard for WhatsApp or Email
  const handleCopyText = async () => {
    const textContent = `*ASSEMBLEIA DE DEUS - MINISTÉRIO BOAS NOVAS*
CNPJ: 14.707.887/0001-67 • Sede: Fazenda Rio Grande, Paraná

*CARTA DE RECOMENDAÇÃO ECLESIÁSTICA*

${destinationPastor}
${destinationChurch}
${destinationCity}

A Paz do Senhor Jesus Cristo.

Pela presente, temos a honra e satisfação de vos recomendar o(a) nosso(a) estimado(a) irmão(ã) em Cristo:
*${memberName}*
Estado Civil: ${maritalStatus} | Cargo/Função: ${memberPosition}
RG: ${memberRg} | CPF: ${memberCpf} | Registro ADBN: ${memberRegistration}
Congregação: ${memberCongregation}

O(a) mesmo(a) encontra-se em plena comunhão com a igreja e com Deus, gozando de boa conduta moral, cristã e espiritual, nada havendo que desabone sua idoneidade perante a fé.

Motivo: ${reason}
${customObservations ? `Observações: ${customObservations}\n` : ''}
Solicitamos a essa amada igreja coirmã que o(a) receba na comunhão dos santos e na Mesa do Senhor.

Validade: ${validityDays} a contar desta data.

Fazenda Rio Grande - PR, ${letterDate}.

___________________________________________________
*PR. LUIZ FARIAS DA SILVA*
Pastor Presidente - AD Boas Novas`;

    try {
      await navigator.clipboard.writeText(textContent);
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    } catch (e) {
      console.error(e);
    }
  };

  // Download PDF format A4 ready for physical stamp / print
  const handleDownloadPDF = async () => {
    const element = letterRef.current;
    if (!element) return;

    setGeneratingPdf(true);
    setStatusMessage(null);

    try {
      const canvas = await html2canvas(element, {
        scale: 2.5,
        useCORS: true,
        allowTaint: true,
        backgroundColor: '#ffffff',
        logging: false,
        onclone: (clonedDoc) => {
          try {
            clonedDoc.querySelectorAll('style').forEach((styleEl) => {
              let css = styleEl.textContent || '';
              if (css.includes('oklch') || css.includes('oklab')) {
                styleEl.textContent = css.replace(/okl(ch|ab)\([^)]+\)/g, '#1e293b');
              }
            });
            // Reset transforms on cloned letter container so PDF captures full unscaled 640px sheet
            const clonedLetter = clonedDoc.getElementById('recommendation-letter-container');
            if (clonedLetter) {
              clonedLetter.style.transform = 'none';
              if (clonedLetter.parentElement) {
                clonedLetter.parentElement.style.width = '640px';
                clonedLetter.parentElement.style.height = 'auto';
                clonedLetter.parentElement.style.overflow = 'visible';
              }
            }
          } catch (e) {
            console.warn('Error in onclone:', e);
          }
        }
      });

      const imgData = canvas.toDataURL('image/png');

      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });

      // A4 is 210 x 297 mm
      const pdfWidth = 210;
      const pdfHeight = 297;
      
      pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);

      const fileName = `carta_recomendacao_${memberName.toLowerCase().replace(/\s+/g, '_')}.pdf`;
      pdf.save(fileName);

      setStatusMessage({ text: 'Carta de Recomendação exportada em PDF com sucesso!', type: 'success' });
      setTimeout(() => setStatusMessage(null), 4000);
    } catch (err: any) {
      console.error('Error generating PDF:', err);
      setStatusMessage({ text: 'Erro ao gerar PDF: ' + err.message, type: 'error' });
    } finally {
      setGeneratingPdf(false);
    }
  };

  // Direct print
  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6 pb-16 text-left max-w-7xl mx-auto px-4 sm:px-6">
      
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pt-2 border-b border-church-gold/15 pb-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-xl bg-church-gold/15 text-church-navy border border-church-gold/30">
              <FileText className="h-5 w-5 text-church-navy" />
            </span>
            <h1 className="font-serif text-2xl sm:text-3xl font-black text-church-navy">
              Carta de Recomendação Eclesiástica
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-church-navy/60 mt-1">
            Geração oficial e pré-preenchida de carta pastoral para membros que viajam ou mudam de congregação.
          </p>
        </div>

        {/* Global Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyText}
            className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-bold shadow-xs hover:bg-slate-50 transition-all active:scale-95 cursor-pointer"
          >
            {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4 text-slate-500" />}
            <span>{copied ? 'Texto Copiado!' : 'Copiar Texto (WhatsApp)'}</span>
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold shadow-xs transition-all active:scale-95 cursor-pointer"
          >
            <Printer className="h-4 w-4" />
            <span>Imprimir</span>
          </button>

          <button
            type="button"
            disabled={generatingPdf}
            onClick={handleDownloadPDF}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-church-gold hover:bg-church-gold/90 text-church-navy text-xs font-black uppercase tracking-wider shadow-md transition-all active:scale-95 disabled:opacity-50 cursor-pointer"
          >
            {generatingPdf ? (
              <RefreshCw className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            <span>Baixar Carta em PDF (A4)</span>
          </button>
        </div>
      </div>

      {/* Notification Toast */}
      <AnimatePresence>
        {statusMessage && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className={`p-4 rounded-xl text-xs font-bold border flex items-center justify-between ${
              statusMessage.type === 'success' 
                ? 'bg-emerald-50 text-emerald-800 border-emerald-300' 
                : 'bg-rose-50 text-rose-800 border-rose-300'
            }`}
          >
            <div className="flex items-center gap-2">
              <Check className="h-4 w-4 text-emerald-600" />
              <span>{statusMessage.text}</span>
            </div>
            <button onClick={() => setStatusMessage(null)} className="text-xs opacity-60">Fechar</button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Grid: Form Editor on Left, Live A4 Document on Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        
        {/* LEFT COLUMN: Controls & Auto-Fill Form (5 Cols) */}
        <div className="lg:col-span-5 bg-white p-5 rounded-2xl border border-church-gold/15 shadow-sm space-y-4">
          <div className="border-b border-slate-100 pb-3">
            <h3 className="font-serif text-base font-black text-church-navy flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-church-gold" />
              Preenchimento Rápido
            </h3>
            <p className="text-[11px] text-slate-500">
              Selecione um membro da igreja para preencher automaticamente ou digite as informações.
            </p>
          </div>

          {/* Member Selector Dropdown */}
          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
              Selecionar Membro Cadastrado
            </label>
            <div className="relative">
              <select
                value={selectedMemberId}
                onChange={(e) => handleSelectMember(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-church-navy bg-slate-50 focus:outline-hidden focus:border-church-gold appearance-none cursor-pointer"
              >
                <option value="">-- Escolher Membro da Igreja --</option>
                {members.map(m => (
                  <option key={m.id} value={m.id}>
                    {m.name} {m.registrationNumber ? `(Reg: ${m.registrationNumber})` : ''} - {m.position}
                  </option>
                ))}
              </select>
              <Users className="h-4 w-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          <div className="border-t border-slate-100 pt-3 space-y-3">
            <h4 className="text-[11px] font-black uppercase tracking-wider text-church-navy/80">
              Dados do Irmão(ã) Recomendado(a)
            </h4>

            <div>
              <label className="text-[10px] font-bold uppercase text-slate-500">Nome Completo</label>
              <input
                type="text"
                value={memberName}
                onChange={(e) => setMemberName(e.target.value.toUpperCase())}
                className="w-full mt-1 px-3 py-2 text-xs font-bold uppercase border border-slate-200 rounded-xl focus:border-church-gold focus:outline-hidden"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] font-bold uppercase text-slate-500">Função / Cargo</label>
                <input
                  type="text"
                  value={memberPosition}
                  onChange={(e) => setMemberPosition(e.target.value.toUpperCase())}
                  className="w-full mt-1 px-3 py-2 text-xs font-bold uppercase border border-slate-200 rounded-xl focus:border-church-gold focus:outline-hidden"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase text-slate-500">Estado Civil</label>
                <select
                  value={maritalStatus}
                  onChange={(e) => setMaritalStatus(e.target.value)}
                  className="w-full mt-1 px-3 py-2 text-xs font-bold border border-slate-200 rounded-xl focus:border-church-gold focus:outline-hidden bg-white"
                >
                  <option value="Casado(a)">Casado(a)</option>
                  <option value="Solteiro(a)">Solteiro(a)</option>
                  <option value="Viúvo(a)">Viúvo(a)</option>
                  <option value="Divorciado(a)">Divorciado(a)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="text-[10px] font-bold uppercase text-slate-500">CPF</label>
                <input
                  type="text"
                  value={memberCpf}
                  placeholder="000.000.000-00"
                  onChange={(e) => setMemberCpf(e.target.value)}
                  className="w-full mt-1 px-2.5 py-2 text-xs font-mono font-bold border border-slate-200 rounded-xl focus:border-church-gold focus:outline-hidden"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase text-slate-500">RG</label>
                <input
                  type="text"
                  value={memberRg}
                  placeholder="000000"
                  onChange={(e) => setMemberRg(e.target.value)}
                  className="w-full mt-1 px-2.5 py-2 text-xs font-mono font-bold border border-slate-200 rounded-xl focus:border-church-gold focus:outline-hidden"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase text-slate-500">Nº Registro</label>
                <input
                  type="text"
                  value={memberRegistration}
                  placeholder="0001"
                  onChange={(e) => setMemberRegistration(e.target.value.toUpperCase())}
                  className="w-full mt-1 px-2.5 py-2 text-xs font-mono font-bold border border-slate-200 rounded-xl focus:border-church-gold focus:outline-hidden"
                />
              </div>
            </div>

            <div>
              <label className="text-[10px] font-bold uppercase text-slate-500">Congregação de Origem</label>
              <input
                type="text"
                value={memberCongregation}
                onChange={(e) => setMemberCongregation(e.target.value.toUpperCase())}
                className="w-full mt-1 px-3 py-2 text-xs font-bold uppercase border border-slate-200 rounded-xl focus:border-church-gold focus:outline-hidden"
              />
            </div>
          </div>

          <div className="border-t border-slate-100 pt-3 space-y-3">
            <h4 className="text-[11px] font-black uppercase tracking-wider text-church-navy/80">
              Dados do Destino & Recomendação
            </h4>

            <div>
              <label className="text-[10px] font-bold uppercase text-slate-500">Igreja de Destino</label>
              <input
                type="text"
                value={destinationChurch}
                onChange={(e) => setDestinationChurch(e.target.value)}
                className="w-full mt-1 px-3 py-2 text-xs font-bold border border-slate-200 rounded-xl focus:border-church-gold focus:outline-hidden"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] font-bold uppercase text-slate-500">Cidade e UF de Destino</label>
                <input
                  type="text"
                  value={destinationCity}
                  placeholder="Ex: São Paulo - SP"
                  onChange={(e) => setDestinationCity(e.target.value)}
                  className="w-full mt-1 px-3 py-2 text-xs font-bold border border-slate-200 rounded-xl focus:border-church-gold focus:outline-hidden"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase text-slate-500">Prazo de Validade</label>
                <input
                  type="text"
                  value={validityDays}
                  placeholder="60 (sessenta) dias"
                  onChange={(e) => setValidityDays(e.target.value)}
                  className="w-full mt-1 px-3 py-2 text-xs font-bold border border-slate-200 rounded-xl focus:border-church-gold focus:outline-hidden"
                />
              </div>
            </div>

            <div>
              <label className="text-[10px] font-bold uppercase text-slate-500">Motivo</label>
              <input
                type="text"
                value={reason}
                placeholder="Ex: Mudança de Residência"
                onChange={(e) => setReason(e.target.value)}
                className="w-full mt-1 px-3 py-2 text-xs font-bold border border-slate-200 rounded-xl focus:border-church-gold focus:outline-hidden"
              />
            </div>

            <div>
              <label className="text-[10px] font-bold uppercase text-slate-500">Data do Documento</label>
              <input
                type="text"
                value={letterDate}
                onChange={(e) => setLetterDate(e.target.value)}
                className="w-full mt-1 px-3 py-2 text-xs font-bold border border-slate-200 rounded-xl focus:border-church-gold focus:outline-hidden"
              />
            </div>

            <div>
              <label className="text-[10px] font-bold uppercase text-slate-500">Observações Pastorais</label>
              <textarea
                rows={2}
                value={customObservations}
                onChange={(e) => setCustomObservations(e.target.value)}
                className="w-full mt-1 px-3 py-2 text-xs border border-slate-200 rounded-xl focus:border-church-gold focus:outline-hidden resize-none"
              />
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Official A4 Live Preview (7 Cols) */}
        <div className="lg:col-span-7 flex flex-col items-center w-full max-w-full">
          <div className="w-full flex items-center justify-between mb-2 px-1">
            <span className="text-[11px] font-black uppercase tracking-wider text-church-navy/60 flex items-center gap-1.5">
              <Eye className="h-4 w-4 text-church-gold" />
              Pré-visualização da Folha A4 Oficial (Pronta para Imprimir)
            </span>
            <span className="text-[10px] text-slate-400">
              Formato A4 Timbrado
            </span>
          </div>

          {/* Mobile View Mode Bar (Ajustar à Tela vs 100% Zoom) */}
          {isMobile && (
            <div className="w-full flex items-center justify-between bg-amber-50/90 border border-amber-200/80 rounded-2xl p-2 sm:p-2.5 mb-3 shadow-xs">
              <div className="flex items-center gap-1.5 text-xs text-amber-900 font-bold">
                <Smartphone className="h-4 w-4 text-amber-600 shrink-0" />
                <span>Visualização no Celular:</span>
              </div>
              <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-amber-200 shadow-xs">
                <button
                  type="button"
                  onClick={() => setMobileFitMode('fit')}
                  className={`flex items-center gap-1 px-2.5 py-1 text-[11px] font-black rounded-lg transition-all cursor-pointer ${
                    mobileFitMode === 'fit'
                      ? 'bg-amber-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                  title="Ajustar documento para caber exatamente na tela do celular"
                >
                  <ZoomOut className="h-3 w-3" />
                  <span>Ajustar à Tela ({Math.round(letterScale * 100)}%)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMobileFitMode('real')}
                  className={`flex items-center gap-1 px-2.5 py-1 text-[11px] font-black rounded-lg transition-all cursor-pointer ${
                    mobileFitMode === 'real'
                      ? 'bg-amber-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                  title="Exibir em tamanho real 100% (com rolagem lateral)"
                >
                  <ZoomIn className="h-3 w-3" />
                  <span>Tamanho Real</span>
                </button>
              </div>
            </div>
          )}

          {/* Scaled Responsive Container */}
          <div 
            className="w-full flex justify-center items-start overflow-x-auto py-1"
            style={{
              minHeight: isMobile && mobileFitMode === 'fit' ? `${Math.round(letterHeight * letterScale)}px` : 'auto'
            }}
          >
            <div
              style={{
                width: `${Math.round(640 * letterScale)}px`,
                height: `${Math.round(letterHeight * letterScale)}px`,
                position: 'relative',
                overflow: 'hidden',
                flexShrink: 0
              }}
            >
              {/* A4 PAPER CONTAINER */}
              <div
                ref={letterRef}
                id="recommendation-letter-container"
                style={{
                  width: '640px',
                  minHeight: '900px',
                  transform: `scale(${letterScale})`,
                  transformOrigin: 'top left',
                  backgroundColor: '#ffffff',
                  boxShadow: '0 10px 30px rgba(0, 0, 0, 0.12)',
                  borderRadius: '8px',
                  border: '2px solid #d97706',
                  padding: '40px 48px',
                  boxSizing: 'border-box',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  position: 'relative',
                  overflow: 'hidden',
                  color: '#0f172a',
                  fontFamily: 'serif'
                }}
              >
            {/* Watermark Logo Background */}
            <div
              style={{
                position: 'absolute',
                top: '50%',
                left: '50%',
                transform: 'translate(-50%, -50%)',
                opacity: 0.05,
                pointerEvents: 'none',
                zIndex: 1
              }}
            >
              <img src="/logo-hd.png" alt="" style={{ width: '420px', height: '420px', objectFit: 'contain' }} />
            </div>

            {/* Inner Gold Frame Border */}
            <div
              style={{
                position: 'absolute',
                inset: '16px',
                border: '1px solid #f59e0b',
                pointerEvents: 'none',
                borderRadius: '4px',
                zIndex: 2
              }}
            />

            {/* DOCUMENT CONTENT */}
            <div style={{ position: 'relative', zIndex: 3 }}>
              
              {/* Header: Logo + Church Name + CNPJ */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '16px', borderBottom: '2px solid #b45309', paddingBottom: '16px' }}>
                <div style={{ width: '74px', height: '74px', borderRadius: '50%', border: '2.5px solid #b45309', overflow: 'hidden', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Logo size={68} variant="front" />
                </div>
                <div style={{ textAlign: 'center' }}>
                  <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 950, color: '#1e3a8a', letterSpacing: '0.04em', lineHeight: 1.1 }}>
                    ASSEMBLEIA DE DEUS
                  </h2>
                  <h3 style={{ margin: '3px 0 0 0', fontSize: '15px', fontWeight: 900, color: '#b45309', letterSpacing: '0.06em', lineHeight: 1.1 }}>
                    MINISTÉRIO BOAS NOVAS
                  </h3>
                  <p style={{ margin: '3px 0 0 0', fontSize: '11px', fontWeight: 700, color: '#475569', letterSpacing: '0.04em' }}>
                    CNPJ: 14.707.887/0001-67 • Sede: Fazenda Rio Grande, Paraná
                  </p>
                  <p style={{ margin: '1px 0 0 0', fontSize: '10px', color: '#64748b' }}>
                    Congregação: {memberCongregation}
                  </p>
                </div>
              </div>

              {/* Title: CARTA DE RECOMENDAÇÃO */}
              <div style={{ textAlign: 'center', marginTop: '24px', marginBottom: '20px' }}>
                <h1 
                  style={{
                    margin: 0,
                    fontSize: '22px',
                    fontWeight: 950,
                    color: '#1e3a8a',
                    letterSpacing: '0.1em',
                    textTransform: 'uppercase',
                    textDecoration: 'underline',
                    textUnderlineOffset: '6px'
                  }}
                >
                  CARTA DE RECOMENDAÇÃO
                </h1>
              </div>

              {/* Biblical Verse */}
              <div 
                style={{
                  backgroundColor: '#fef3c7',
                  borderLeft: '4px solid #b45309',
                  padding: '8px 14px',
                  borderRadius: '4px',
                  marginBottom: '20px',
                  fontStyle: 'italic',
                  fontSize: '11px',
                  color: '#78350f',
                  lineHeight: 1.35
                }}
              >
                &ldquo;Recomendo-vos a nossa irmã Febe, que está servindo na igreja de Cencréia, para que a recebais no Senhor, como convém aos santos, e a ajudeis em tudo que de vós vier a precisar...&rdquo; (Romanos 16:1-2)
              </div>

              {/* Recipient Greeting */}
              <div style={{ marginBottom: '16px', fontSize: '13px', lineHeight: 1.4 }}>
                <p style={{ margin: 0, fontWeight: 700, color: '#0f172a' }}>
                  {destinationPastor}
                </p>
                <p style={{ margin: 0, fontWeight: 700, color: '#1e3a8a' }}>
                  {destinationChurch}
                </p>
                <p style={{ margin: 0, color: '#475569', fontWeight: 600 }}>
                  Destino: {destinationCity}
                </p>
              </div>

              <div style={{ marginBottom: '14px', fontSize: '14px', fontWeight: 700, color: '#0f172a' }}>
                A Paz do Senhor Jesus Cristo.
              </div>

              {/* Main Recommendation Text Body */}
              <div style={{ fontSize: '13px', lineHeight: 1.65, textAlign: 'justify', color: '#1e293b' }}>
                <p style={{ margin: '0 0 14px 0', textIndent: '32px' }}>
                  Pela presente, temos a sublime honra e satisfação cristã de vos recomendar o(a) estimado(a) irmão(ã) em Cristo 
                  <strong style={{ color: '#0f172a', fontSize: '13.5px' }}> {memberName}</strong>, 
                  estado civil <strong>{maritalStatus}</strong>, atuante na função de <strong>{memberPosition}</strong>, 
                  portador(a) da cédula de identidade RG nº <strong>{memberRg}</strong>, 
                  inscrito(a) no CPF sob o nº <strong>{memberCpf}</strong> e com registro eclesiástico nº <strong>ADBN-{memberRegistration}</strong>, 
                  membro desta congregação <strong>{memberCongregation}</strong>.
                </p>

                <p style={{ margin: '0 0 14px 0', textIndent: '32px' }}>
                  Atestamos que o(a) referido(a) irmão(ã) se encontra em plena comunhão espiritual com esta igreja e com a Mesa do Senhor, 
                  gozando de irrepreensível testemunho cristão, moral, ético e doutrinário, 
                  nada constando em nossos registros eclesiásticos que desabone sua conduta perante a fé evangélica.
                </p>

                <p style={{ margin: '0 0 14px 0', textIndent: '32px' }}>
                  O(A) mesmo(a) dirige-se a essa mui digna igreja por motivo de: <strong>{reason}</strong>. 
                  Solicitamos encarecidamente aos amados irmãos e ministério que o(a) acolham fraternalmente no amor de Cristo, 
                  admitindo-o(a) nas atividades espirituais, cultos e na comunhão dos santos.
                </p>

                {customObservations && (
                  <p style={{ margin: '0 0 14px 0', textIndent: '32px', fontStyle: 'italic', color: '#334155' }}>
                    {customObservations}
                  </p>
                )}

                <p style={{ margin: '0 0 14px 0', textIndent: '32px' }}>
                  Esta carta tem validade expressa de <strong>{validityDays}</strong>, contados a partir da data de sua lavratura.
                </p>
              </div>
            </div>

            {/* DOCUMENT FOOTER: Date and Pastor Presidente Signature */}
            <div style={{ position: 'relative', zIndex: 3, marginTop: '30px' }}>
              
              {/* City and Date */}
              <div style={{ textAlign: 'center', marginBottom: '25px', fontSize: '12.5px', color: '#1e293b' }}>
                Fazenda Rio Grande - PR, {letterDate}.
              </div>

              {/* Pastor Signature Block */}
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center' }}>
                
                {/* Signature Graphic Area */}
                <div style={{ height: '45px', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '-6px' }}>
                  {pastorSignature ? (
                    <img
                      src={pastorSignature}
                      alt="Assinatura Pr. Luiz Farias"
                      style={{ maxHeight: '45px', maxWidth: '220px', objectFit: 'contain', mixBlendMode: 'multiply' }}
                    />
                  ) : (
                    <span style={{ fontFamily: 'cursive', fontSize: '20px', color: '#0f172a' }}>
                      Pr. Luiz Farias da Silva
                    </span>
                  )}
                </div>

                {/* Line */}
                <div style={{ width: '300px', height: '1.5px', backgroundColor: '#0f172a', margin: '2px 0 4px 0' }} />

                {/* Name & Title */}
                <span style={{ fontSize: '13px', fontWeight: 950, color: '#0f172a', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  PR. LUIZ FARIAS DA SILVA
                </span>
                <span style={{ fontSize: '10.5px', fontWeight: 800, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                  PASTOR PRESIDENTE
                </span>
                <span style={{ fontSize: '9px', color: '#64748b' }}>
                  Assembleia de Deus • Ministério Boas Novas
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

      </div>
    </div>
  );
}
