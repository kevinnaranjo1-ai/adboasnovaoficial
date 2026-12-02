import React, { useState, useRef, useEffect } from 'react';
import { 
  X, Camera, Check, AlertCircle,
  Shield, Download, Edit3, Save, ChevronDown, ChevronUp,
  CreditCard, Award, ShieldAlert
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import { doc, setDoc, getDoc, serverTimestamp } from 'firebase/firestore';
import { db, auth, handleFirestoreError, OperationType } from '../lib/firebase';
import { format } from 'date-fns';
import Logo from './Logo';
import { hasChurchPosition, isNonMemberPosition } from '../lib/utils';

export interface Member {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  whatsapp?: string;
  cpf?: string;
  rg?: string;
  birthDate?: string;
  department?: string;
  position?: string;
  role?: string;
  congregation?: string;
  registrationNumber?: string;
  emissionDate?: string;
  conversionDate?: string;
  isBaptized?: boolean;
  isSpiritBaptized?: boolean;
  isTither?: boolean;
  status?: 'active' | 'inactive' | 'visitor';
  createdAt?: any;
  updatedAt?: any;
  photoUrl?: string;
}

interface MemberIDCardModalProps {
  member: Member;
  onClose: () => void;
  canUploadPhoto: boolean;
  onPhotoUpdated?: (memberId: string, newPhotoUrl: string) => void;
  onMemberUpdated?: (updatedMember: Member) => void;
  initialMode?: 'horizontal' | 'vertical_cracha';
  initialEditMode?: boolean;
  canEdit?: boolean;
  currentUserRole?: string | null;
  currentUserEmail?: string | null;
}

export default function MemberIDCardModal({ 
  member, 
  onClose, 
  canUploadPhoto,
  onPhotoUpdated,
  onMemberUpdated,
  initialMode = 'horizontal',
  initialEditMode = false,
  canEdit,
  currentUserRole,
  currentUserEmail
}: MemberIDCardModalProps) {
  const isOfficer = hasChurchPosition(member.position, member.role);
  const currentEmail = currentUserEmail || auth.currentUser?.email;
  const currentUid = auth.currentUser?.uid;

  const isSelf = Boolean(
    (currentEmail && member.email && currentEmail.toLowerCase() === member.email.toLowerCase()) ||
    (currentUid && member.id === currentUid)
  );

  const isManager = Boolean(
    (currentUserRole && ['admin', 'pastor', 'pastora', 'secretária', 'secretaria'].includes(currentUserRole.toLowerCase())) ||
    currentEmail?.toLowerCase() === 'kevinnaranjo1@gmail.com'
  );

  const canViewCard = isManager || isSelf;
  const canEditCard = canEdit !== undefined ? canEdit : isManager;

  const [cardMode, setCardMode] = useState<'horizontal' | 'vertical_cracha'>(initialMode);
  const [photoUrl, setPhotoUrl] = useState<string | undefined>(member.photoUrl);
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState(false);
  const [savingData, setSavingData] = useState(false);
  const [generatingPdf, setGeneratingPdf] = useState(false);
  const [isEditingData, setIsEditingData] = useState(canEditCard ? initialEditMode : false);
  const [activeTab, setActiveTab] = useState<'both' | 'front' | 'back'>('both');
  const [pastorSignature, setPastorSignature] = useState<string | null>('/pastor_signature.jpg');

  // Form states initialized with member data
  const [cardName, setCardName] = useState<string>(member.name || '');
  const [cardCpf, setCardCpf] = useState<string>(member.cpf || '459.417.342-04');
  const [cardRg, setCardRg] = useState<string>(member.rg || '153258');
  const [cardBirthDate, setCardBirthDate] = useState<string>(member.birthDate || '1974-04-30');
  const [cardCongregation, setCardCongregation] = useState<string>(member.congregation || 'TENDA DA PROMESSA');
  const [cardPosition, setCardPosition] = useState<string>(
    member.position 
      ? member.position.toUpperCase() 
      : (member.role && member.role.toLowerCase() !== 'membro' ? member.role.toUpperCase() : 'MEMBRO')
  );
  const [cardRegistration, setCardRegistration] = useState<string>(
    member.registrationNumber || member.id?.substring(0, 4)?.toUpperCase() || '0001'
  );
  const [cardEmissionDate, setCardEmissionDate] = useState<string>(
    member.emissionDate || '10 / 03 /2016'
  );

  const fileInputRef = useRef<HTMLInputElement>(null);
  const fileInputRefVertical = useRef<HTMLInputElement>(null);

  const [screenWidth, setScreenWidth] = useState<number>(
    typeof window !== 'undefined' ? window.innerWidth : 1200
  );

  useEffect(() => {
    const handleResize = () => setScreenWidth(window.innerWidth);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Sync state whenever member prop updates or changes
  useEffect(() => {
    if (member) {
      setCardName(member.name || '');
      setCardCpf(member.cpf || '459.417.342-04');
      setCardRg(member.rg || '153258');
      setCardBirthDate(member.birthDate || '1974-04-30');
      setCardCongregation(member.congregation || 'TENDA DA PROMESSA');
      const resolvedPos = member.position
        ? member.position.toUpperCase()
        : (member.role && member.role.toLowerCase() !== 'membro' ? member.role.toUpperCase() : 'MEMBRO');
      setCardPosition(resolvedPos);
      setCardRegistration(
        member.registrationNumber || member.id?.substring(0, 4)?.toUpperCase() || '0001'
      );
      setCardEmissionDate(member.emissionDate || '10 / 03 /2016');
      setPhotoUrl(member.photoUrl);
    }
  }, [member]);

  // Determine whether card is for a leadership cargo (Credencial) or standard church member (Cartão de Membro)
  const isNonMember = isNonMemberPosition(cardPosition || member?.position, member?.role);
  const cardDocTitle = isNonMember ? 'CREDENCIAL' : 'CARTÃO DE MEMBRO';

  // Responsive scaling calculations for mobile screens:
  // On mobile screens, modal padding gives available width of approximately screenWidth - 32px
  const maxAvailableCardWidth = Math.max(260, screenWidth - 32);
  const horizontalScale = Math.min(1, maxAvailableCardWidth / 500);
  const verticalScale = Math.min(1, maxAvailableCardWidth / 340);

  useEffect(() => {
    const fetchSignature = async () => {
      try {
        const docSnap = await getDoc(doc(db, 'settings', 'pastor_signature'));
        if (docSnap.exists() && docSnap.data().signature) {
          setPastorSignature(docSnap.data().signature);
        }
      } catch (err) {
        console.error("Error fetching signature for card:", err);
      }
    };
    fetchSignature();
  }, []);

  const formatDateString = (date?: string) => {
    if (!date) return '30/04/1974';
    const trimmed = String(date).trim();
    if (trimmed.includes('/')) {
      return trimmed;
    }
    if (trimmed.includes('-')) {
      const parts = trimmed.split('-');
      if (parts.length === 3) {
        if (parts[0].length === 4) {
          // YYYY-MM-DD
          return `${parts[2]}/${parts[1]}/${parts[0]}`;
        }
        if (parts[2].length === 4) {
          // DD-MM-YYYY
          return `${parts[0]}/${parts[1]}/${parts[2]}`;
        }
      }
    }
    try {
      const parsed = new Date(trimmed);
      if (!isNaN(parsed.getTime())) {
        return format(parsed, 'dd/MM/yyyy');
      }
    } catch (e) {
      // ignore
    }
    return trimmed;
  };

  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setErrorMsg('Por favor, selecione um arquivo de imagem.');
      return;
    }

    setUploading(true);
    setErrorMsg(null);
    setSuccessMsg(false);

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const targetWidth = 320;
        const targetHeight = 420;
        
        canvas.width = targetWidth;
        canvas.height = targetHeight;
        const ctx = canvas.getContext('2d');
        
        if (ctx) {
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, targetWidth, targetHeight);

          const imgAspect = img.width / img.height;
          const targetAspect = targetWidth / targetHeight;
          let sx = 0, sy = 0, sWidth = img.width, sHeight = img.height;

          if (imgAspect > targetAspect) {
            sWidth = img.height * targetAspect;
            sx = (img.width - sWidth) / 2;
          } else {
            sHeight = img.width / targetAspect;
            sy = (img.height - sHeight) / 2;
          }

          ctx.drawImage(img, sx, sy, sWidth, sHeight, 0, 0, targetWidth, targetHeight);
          const compressedBase64 = canvas.toDataURL('image/jpeg', 0.85);
          savePhotoToFirestore(compressedBase64);
        } else {
          setUploading(false);
          setErrorMsg('Falha ao processar a imagem.');
        }
      };
      
      img.onerror = () => {
        setUploading(false);
        setErrorMsg('Erro ao abrir o arquivo de imagem.');
      };
      
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const savePhotoToFirestore = async (base64String: string) => {
    try {
      const docRef = doc(db, 'members', member.id);
      await setDoc(docRef, {
        photoUrl: base64String,
        updatedAt: new Date()
      }, { merge: true });
      
      setPhotoUrl(base64String);
      setSuccessMsg(true);
      if (onPhotoUpdated) {
        onPhotoUpdated(member.id, base64String);
      }
      setTimeout(() => setSuccessMsg(false), 3000);
    } catch (err: any) {
      console.error(err);
      setErrorMsg('Erro ao salvar foto no banco de dados.');
      handleFirestoreError(err, OperationType.WRITE, `members/${member.id}`);
    } finally {
      setUploading(false);
    }
  };

  const handleSaveCardData = async () => {
    if (!canEditCard) {
      setErrorMsg('Apenas pastores, secretária e administração podem alterar dados da credencial ou cartão.');
      return;
    }

    if (!member?.id) {
      setErrorMsg('Erro: Identificação do membro não encontrada.');
      return;
    }

    setSavingData(true);
    setErrorMsg(null);
    try {
      const docRef = doc(db, 'members', member.id);
      const updatedFields = {
        name: cardName.trim(),
        cpf: cardCpf.trim(),
        rg: cardRg.trim(),
        birthDate: cardBirthDate.trim(),
        congregation: cardCongregation.trim(),
        position: cardPosition.trim(),
        registrationNumber: cardRegistration.trim(),
        emissionDate: cardEmissionDate.trim(),
        updatedAt: serverTimestamp()
      };

      await setDoc(docRef, updatedFields, { merge: true });

      if (onMemberUpdated) {
        onMemberUpdated({
          ...member,
          ...updatedFields,
          updatedAt: new Date()
        });
      }

      setSuccessMsg(true);
      setTimeout(() => setSuccessMsg(false), 3500);
    } catch (err: any) {
      console.error("Error saving member card data:", err);
      setErrorMsg('Erro ao salvar dados da credencial: ' + (err.message || 'Verifique as permissões'));
      handleFirestoreError(err, OperationType.WRITE, `members/${member.id}`);
    } finally {
      setSavingData(false);
    }
  };

  // High-fidelity, distortion-free card capture helper for unclipped PDF export
  const captureCardElement = async (cardId: string, width = 500, height = 316): Promise<string> => {
    const cardEl = document.getElementById(cardId);
    if (!cardEl) throw new Error(`Elemento ${cardId} não encontrado.`);

    // Clone the card node
    const clone = cardEl.cloneNode(true) as HTMLElement;
    clone.id = `${cardId}-pdf-export`;

    // Explicit pristine styles on the export clone:
    // Placed at fixed (0, 0) top left so html2canvas captures exactly from (0, 0) with zero offset or scaling bugs
    clone.style.transform = 'none';
    clone.style.transformOrigin = 'top left';
    clone.style.width = `${width}px`;
    clone.style.height = `${height}px`;
    clone.style.position = 'fixed';
    clone.style.left = '0px';
    clone.style.top = '0px';
    clone.style.zIndex = '999999';
    clone.style.margin = '0';
    clone.style.boxSizing = 'border-box';
    clone.style.visibility = 'visible';
    clone.style.display = 'flex';
    clone.style.opacity = '1';

    // Remove any transform scaling on child elements
    clone.querySelectorAll('*').forEach((el) => {
      const htmlEl = el as HTMLElement;
      if (htmlEl.style.transform && htmlEl.style.transform.includes('scale')) {
        htmlEl.style.transform = 'none';
      }
    });

    document.body.appendChild(clone);

    try {
      const canvas = await html2canvas(clone, {
        scale: 3,
        width: width,
        height: height,
        scrollX: 0,
        scrollY: 0,
        x: 0,
        y: 0,
        useCORS: true,
        allowTaint: true,
        backgroundColor: '#ffffff',
        logging: false,
        onclone: (clonedDoc) => {
          // Replace modern oklch/oklab in styles for html2canvas compatibility
          clonedDoc.querySelectorAll('style').forEach((styleEl) => {
            let css = styleEl.textContent || '';
            if (css.includes('oklch') || css.includes('oklab')) {
              styleEl.textContent = css.replace(/okl(ch|ab)\([^)]+\)/g, '#1e293b');
            }
          });

          // Ensure the cloned export element is fixed at (0, 0) with exact dimensions
          const targetInCloned = clonedDoc.getElementById(`${cardId}-pdf-export`);
          if (targetInCloned) {
            targetInCloned.style.position = 'fixed';
            targetInCloned.style.left = '0px';
            targetInCloned.style.top = '0px';
            targetInCloned.style.transform = 'none';
            targetInCloned.style.width = `${width}px`;
            targetInCloned.style.height = `${height}px`;
          }
        }
      });

      return canvas.toDataURL('image/png');
    } finally {
      if (clone.parentNode) {
        document.body.removeChild(clone);
      }
    }
  };

  // Download Horizontal Credential (Frente e Verso) - Guaranteed to capture all information
  const handleDownloadHorizontalPDF = async () => {
    setGeneratingPdf(true);
    setErrorMsg(null);

    try {
      const frontImgData = await captureCardElement('id-card-front', 500, 316);
      const backImgData = await captureCardElement('id-card-back', 500, 316);

      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });

      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(14);
      pdf.setTextColor(26, 54, 93);
      pdf.text('ASSEMBLEIA DE DEUS - MINISTÉRIO BOAS NOVAS', 105, 18, { align: 'center' });
      
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(9);
      pdf.setTextColor(70, 70, 70);
      pdf.text('CNPJ: 14.707.887/0001-67 • Fazenda Rio Grande - PR', 105, 23, { align: 'center' });
      pdf.text(isNonMember ? 'CREDENCIAL OFICIAL EM FORMATO HORIZONTAL' : 'CARTÃO DE MEMBRO EM FORMATO HORIZONTAL', 105, 28, { align: 'center' });

      const cardWidthmm = 90;
      const cardHeightmm = 58;
      const yFront = 38;
      const xCenter = (210 - cardWidthmm) / 2;

      // Front
      pdf.setDrawColor(26, 54, 93);
      pdf.setLineDashPattern([2, 2], 0);
      pdf.setLineWidth(0.3);
      pdf.rect(xCenter - 1, yFront - 1, cardWidthmm + 2, cardHeightmm + 2, 'D');
      pdf.addImage(frontImgData, 'PNG', xCenter, yFront, cardWidthmm, cardHeightmm);

      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(8);
      pdf.setTextColor(26, 54, 93);
      pdf.text(isNonMember ? '--- FRENTE DA CREDENCIAL ---' : '--- FRENTE DO CARTÃO DE MEMBRO ---', 105, yFront + cardHeightmm + 5, { align: 'center' });

      // Back
      const yBack = yFront + cardHeightmm + 12;
      pdf.setDrawColor(26, 54, 93);
      pdf.setLineDashPattern([2, 2], 0);
      pdf.setLineWidth(0.3);
      pdf.rect(xCenter - 1, yBack - 1, cardWidthmm + 2, cardHeightmm + 2, 'D');
      pdf.addImage(backImgData, 'PNG', xCenter, yBack, cardWidthmm, cardHeightmm);

      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(8);
      pdf.setTextColor(100, 100, 100);
      pdf.text(isNonMember ? '--- VERSO DA CREDENCIAL ---' : '--- VERSO DO CARTÃO DE MEMBRO ---', 105, yBack + cardHeightmm + 5, { align: 'center' });

      pdf.setLineDashPattern([], 0);

      // Instructions
      const startInstY = yBack + cardHeightmm + 14;
      pdf.setDrawColor(220, 220, 220);
      pdf.setFillColor(250, 250, 250);
      pdf.roundedRect(25, startInstY, 160, 48, 3, 3, 'FD');

      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(9);
      pdf.setTextColor(26, 54, 93);
      pdf.text('Instruções para Impressão e Plastificação Oficial:', 105, startInstY + 8, { align: 'center' });

      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8);
      pdf.setTextColor(60, 60, 60);
      const instructions = [
        '1. Imprima este documento em escala 100% ("Tamanho Real" / Sem Ajustar à Página).',
        '2. Utilize papel fotográfico ou couchê gramatura 180g a 240g para máxima nitidez.',
        '3. Recorte os dois retângulos exatamente pelas linhas tracejadas guia.',
        `4. Junte o verso ao verso e insira dentro do plástico de ${isNonMember ? 'crachá/credencial' : 'crachá/cartão de membro'} horizontal (66x99mm ou 73x100mm).`,
        '5. Passe na laminadora térmica para plastificação permanente.'
      ];

      let curY = startInstY + 15;
      instructions.forEach((line) => {
        pdf.text(line, 30, curY);
        curY += 6;
      });

      pdf.setFont('helvetica', 'italic');
      pdf.setFontSize(7.5);
      pdf.setTextColor(140, 140, 140);
      pdf.text(
        `Emitido para: ${cardName} • Registro: ${cardRegistration} • CNPJ: 14.707.887/0001-67`, 
        105, 
        startInstY + 54, 
        { align: 'center' }
      );

      const filePrefix = isNonMember ? 'credencial' : 'cartao_membro';
      const fileName = `${filePrefix}_${cardName.toLowerCase().replace(/\s+/g, '_')}_horizontal.pdf`;
      pdf.save(fileName);
    } catch (err: any) {
      console.error('Error generating PDF:', err);
      setErrorMsg('Erro ao gerar o arquivo PDF: ' + err.message);
    } finally {
      setGeneratingPdf(false);
    }
  };

  // Download Vertical Crachá (Lanyard Badge for Door/Events)
  const handleDownloadVerticalCrachaPDF = async () => {
    setGeneratingPdf(true);
    setErrorMsg(null);

    try {
      const crachaImgData = await captureCardElement('id-card-cracha-vertical', 340, 520);

      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });

      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(14);
      pdf.setTextColor(26, 54, 93);
      pdf.text('ASSEMBLEIA DE DEUS - MINISTÉRIO BOAS NOVAS', 105, 18, { align: 'center' });
      
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(9);
      pdf.setTextColor(70, 70, 70);
      pdf.text('CRACHÁ DE IDENTIFICAÇÃO OFICIAL - EVENTOS & PORTARIA', 105, 24, { align: 'center' });
      pdf.text('CNPJ: 14.707.887/0001-67 • Fazenda Rio Grande - PR', 105, 29, { align: 'center' });

      const badgeW = 75;
      const badgeH = 115;
      const xBadge = (210 - badgeW) / 2;
      const yBadge = 38;

      pdf.setDrawColor(26, 54, 93);
      pdf.setLineDashPattern([2, 2], 0);
      pdf.setLineWidth(0.35);
      pdf.rect(xBadge - 1, yBadge - 1, badgeW + 2, badgeH + 2, 'D');

      pdf.setFillColor(200, 200, 200);
      pdf.roundedRect(105 - 7, yBadge + 2, 14, 3, 1, 1, 'F');

      pdf.addImage(crachaImgData, 'PNG', xBadge, yBadge, badgeW, badgeH);
      pdf.setLineDashPattern([], 0);

      const startInstY = yBadge + badgeH + 12;
      pdf.setDrawColor(220, 220, 220);
      pdf.setFillColor(250, 250, 250);
      pdf.roundedRect(25, startInstY, 160, 48, 3, 3, 'FD');

      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(9);
      pdf.setTextColor(26, 54, 93);
      pdf.text('Instruções para Confecção do Crachá de Portaria / Eventos:', 105, startInstY + 8, { align: 'center' });

      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8);
      pdf.setTextColor(60, 60, 60);
      const instructions = [
        '1. Imprima em papel fotográfico fosco ou brilhante gramatura 200g a 260g.',
        '2. Recorte na linha tracejada guia.',
        '3. Insira em um protetor de crachá de PVC transparente vertical padrão (tamanho 75x115mm ou 80x120mm).',
        '4. Prenda ao cordão institucional oficial da igreja com presilha metálica.',
        '5. Utilize de forma visível na recepção, portaria de cultos, congressos e eventos oficiais.'
      ];

      let curY = startInstY + 15;
      instructions.forEach((line) => {
        pdf.text(line, 30, curY);
        curY += 6;
      });

      pdf.setFont('helvetica', 'italic');
      pdf.setFontSize(7.5);
      pdf.setTextColor(140, 140, 140);
      pdf.text(
        `Crachá emitido para: ${cardName} • Função: ${cardPosition} • Registro: ${cardRegistration}`, 
        105, 
        startInstY + 54, 
        { align: 'center' }
      );

      const fileName = `cracha_vertical_${cardName.toLowerCase().replace(/\s+/g, '_')}.pdf`;
      pdf.save(fileName);
    } catch (err: any) {
      console.error('Error generating Crachá PDF:', err);
      setErrorMsg('Erro ao gerar o arquivo PDF: ' + err.message);
    } finally {
      setGeneratingPdf(false);
    }
  };

  if (!canViewCard) {
    return (
      <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md">
        <div className="w-full max-w-md bg-white rounded-3xl p-6 sm:p-8 shadow-2xl border border-red-200 text-center space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-red-100 text-red-600 flex items-center justify-center mx-auto shadow-inner">
            <ShieldAlert className="h-8 w-8" />
          </div>
          <div>
            <h3 className="font-serif text-xl font-black text-slate-900">Acesso Restrito</h3>
            <p className="text-xs text-slate-600 mt-2 leading-relaxed font-medium">
              Por motivos de privacidade e conformidade interna, membros da igreja só podem visualizar o seu próprio cartão de membro ou crachá. A consulta aos documentos de outros membros é permitida exclusivamente para pastores, administração e secretaria.
            </p>
          </div>
          <button
            onClick={onClose}
            className="w-full py-3 rounded-xl bg-church-navy hover:bg-slate-800 text-white text-xs font-bold transition-all cursor-pointer shadow-md active:scale-95"
          >
            Fechar
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-2 sm:p-4 bg-slate-950/85 backdrop-blur-md">
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 20 }}
        className="w-full max-w-5xl bg-slate-100 rounded-[2rem] overflow-hidden shadow-2xl border border-blue-900/30 flex flex-col max-h-[96vh]"
      >
        {/* Modal Header */}
        <div className="bg-gradient-to-r from-[#0f172a] via-[#1a365d] to-[#1e3a8a] text-white px-5 py-3.5 flex justify-between items-center shrink-0 border-b border-amber-500/40 shadow-md">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-white/20 text-white border border-white/30 backdrop-blur-xs">
              <Shield className="h-5 w-5 text-amber-300" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-serif text-base sm:text-lg font-black tracking-wide text-white">
                  {cardMode === 'vertical_cracha' ? 'Crachá Vertical de Identificação' : (isNonMember ? 'Credencial Oficial Horizontal' : 'Cartão de Membro Horizontal')}
                </h3>
                <span className="hidden sm:inline px-2 py-0.5 rounded-md bg-blue-950/80 text-amber-300 text-[10px] font-black uppercase tracking-wider border border-amber-400/40">
                  CNPJ 14.707.887/0001-67
                </span>
              </div>
              <p className="text-[11px] text-blue-100 font-medium">
                Assembleia de Deus • Ministério Boas Novas
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-xl bg-black/20 p-2 text-white/80 hover:text-white hover:bg-black/30 transition-all active:scale-95 cursor-pointer"
            title="Fechar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Modal Content Scrollable */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-6 space-y-5 flex flex-col items-center">
          
          {/* Main Mode Toggle: Credencial Horizontal VS Crachá Vertical */}
          <div className="w-full max-w-4xl flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white p-2 sm:p-2.5 rounded-2xl border border-slate-200 shadow-xs">
            <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-xl">
              <button
                type="button"
                onClick={() => setCardMode('horizontal')}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  cardMode === 'horizontal' 
                    ? 'bg-church-navy text-white shadow-xs' 
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <CreditCard className="h-4 w-4 text-amber-400" />
                <span>{isNonMember ? 'Credencial Horizontal' : 'Cartão de Membro'}</span>
              </button>
              
              <button
                type="button"
                onClick={() => setCardMode('vertical_cracha')}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  cardMode === 'vertical_cracha' 
                    ? 'bg-church-navy text-white shadow-xs' 
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Award className="h-4 w-4 text-amber-400" />
                <span>Crachá Vertical (Portaria/Eventos)</span>
                {isOfficer && (
                  <span className="hidden md:inline px-1.5 py-0.2 rounded text-[9px] bg-amber-400 text-church-navy font-black">
                    Cargo
                  </span>
                )}
              </button>
            </div>

            {/* Sub Tabs for Horizontal (Frente / Verso / Ambos) or Quick Edit */}
            <div className="flex items-center justify-between sm:justify-end gap-2">
              {cardMode === 'horizontal' && (
                <div className="flex items-center bg-slate-50 p-0.5 rounded-lg border border-slate-200">
                  <button
                    type="button"
                    onClick={() => setActiveTab('both')}
                    className={`px-2.5 py-1 rounded text-[11px] font-bold transition-all cursor-pointer ${
                      activeTab === 'both' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
                    }`}
                  >
                    Ambos
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('front')}
                    className={`px-2.5 py-1 rounded text-[11px] font-bold transition-all cursor-pointer ${
                      activeTab === 'front' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
                    }`}
                  >
                    Frente
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('back')}
                    className={`px-2.5 py-1 rounded text-[11px] font-bold transition-all cursor-pointer ${
                      activeTab === 'back' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
                    }`}
                  >
                    Verso
                  </button>
                </div>
              )}

              {canEditCard && (
                <button
                  type="button"
                  onClick={() => setIsEditingData(!isEditingData)}
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-black transition-all cursor-pointer shadow-xs active:scale-95 ${
                    isEditingData
                      ? 'bg-amber-600 text-white ring-2 ring-amber-400'
                      : 'bg-amber-100 hover:bg-amber-200 border border-amber-300 text-amber-950'
                  }`}
                  title="Editar dados da credencial e crachá"
                >
                  <Edit3 className={`h-4 w-4 ${isEditingData ? 'text-white' : 'text-amber-700'}`} />
                  <span>{isEditingData ? 'Ocultar Edição' : 'Editar Dados'}</span>
                  {isEditingData ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </button>
              )}
            </div>
          </div>

          {errorMsg && (
            <div className="w-full max-w-4xl bg-red-100 border border-red-300 text-red-800 rounded-xl p-3 text-xs flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
              <span className="font-medium">{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="w-full max-w-4xl bg-emerald-100 border border-emerald-300 text-emerald-800 rounded-xl p-3 text-xs flex items-center gap-2">
              <Check className="h-4 w-4 shrink-0 text-emerald-600" />
              <span className="font-bold">Dados salvos com sucesso na ficha do membro!</span>
            </div>
          )}

          {/* Quick Edit Drawer Form */}
          {isEditingData && (
            <div className="w-full max-w-4xl bg-gradient-to-b from-amber-50/90 to-white border-2 border-amber-400 rounded-2xl p-4 sm:p-6 shadow-md space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-amber-200/80 pb-3">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 rounded-lg bg-amber-600 text-white">
                    <Edit3 className="h-4 w-4" />
                  </div>
                  <div>
                    <h4 className="text-sm font-black uppercase text-amber-950 tracking-wider">
                      Editor de Dados • {isNonMember ? 'Credencial' : 'Cartão de Membro'} & Crachá
                    </h4>
                    <p className="text-[11px] text-amber-800 font-medium">
                      As alterações atualizam a pré-visualização em tempo real e podem ser salvas no cadastro oficial.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-auto">
                  <button
                    type="button"
                    disabled={savingData}
                    onClick={handleSaveCardData}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black uppercase tracking-wider shadow-xs transition-all cursor-pointer disabled:opacity-50 active:scale-95"
                  >
                    <Save className="h-4 w-4" />
                    <span>{savingData ? 'Salvando...' : 'Salvar Alterações'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsEditingData(false)}
                    className="px-3 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-bold transition-all cursor-pointer"
                  >
                    Fechar
                  </button>
                </div>
              </div>

              {/* Quick Cargo / Role selector chips */}
              <div className="space-y-1.5">
                <label className="text-[10px] font-black uppercase tracking-wider text-amber-900">
                  Sugestões Rápidas de Cargo / Função:
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    'PASTOR VICE PRESIDENTE',
                    'PASTOR PRESIDENTE',
                    'PASTOR',
                    'PASTORA',
                    'PRESBÍTERO',
                    'EVANGELISTA',
                    'DIÁCONO',
                    'DIACONISA',
                    'MISSIONÁRIO',
                    'MISSIONÁRIA',
                    'OBREIRO',
                    'MEMBRO'
                  ].map((pos) => (
                    <button
                      key={pos}
                      type="button"
                      onClick={() => setCardPosition(pos)}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase transition-all cursor-pointer ${
                        cardPosition === pos
                          ? 'bg-amber-600 text-white shadow-xs'
                          : 'bg-white hover:bg-amber-100 border border-amber-200 text-slate-700'
                      }`}
                    >
                      {pos}
                    </button>
                  ))}
                </div>
              </div>

              {/* Form Input Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 pt-1">
                <div>
                  <label className="text-[10px] font-black uppercase text-slate-600">Nome Completo</label>
                  <input 
                    type="text" 
                    value={cardName} 
                    onChange={(e) => setCardName(e.target.value.toUpperCase())}
                    placeholder="LUIZ FARIAS DA SILVA"
                    className="w-full mt-1 px-3 py-2 text-xs font-bold uppercase border border-slate-300 rounded-xl bg-white focus:border-amber-500 focus:ring-1 focus:ring-amber-500 focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-black uppercase text-slate-600">Função / Cargo</label>
                  <input 
                    type="text" 
                    value={cardPosition} 
                    placeholder="PASTOR VICE PRESIDENTE"
                    onChange={(e) => setCardPosition(e.target.value.toUpperCase())}
                    className="w-full mt-1 px-3 py-2 text-xs font-bold uppercase border border-slate-300 rounded-xl bg-white focus:border-amber-500 focus:ring-1 focus:ring-amber-500 focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-black uppercase text-slate-600">Nº de Registro (4 Dígitos)</label>
                  <input 
                    type="text" 
                    value={cardRegistration} 
                    placeholder="0001"
                    onChange={(e) => setCardRegistration(e.target.value.toUpperCase())}
                    className="w-full mt-1 px-3 py-2 text-xs font-mono font-black border border-slate-300 rounded-xl bg-white focus:border-amber-500 focus:ring-1 focus:ring-amber-500 focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-black uppercase text-slate-600">Congregação</label>
                  <input 
                    type="text" 
                    value={cardCongregation} 
                    placeholder="TENDA DA PROMESSA"
                    onChange={(e) => setCardCongregation(e.target.value.toUpperCase())}
                    className="w-full mt-1 px-3 py-2 text-xs font-bold uppercase border border-slate-300 rounded-xl bg-white focus:border-amber-500 focus:ring-1 focus:ring-amber-500 focus:outline-hidden"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                <div>
                  <label className="text-[10px] font-black uppercase text-slate-600">CPF</label>
                  <input 
                    type="text" 
                    value={cardCpf} 
                    placeholder="000.000.000-00"
                    onChange={(e) => setCardCpf(e.target.value)}
                    className="w-full mt-1 px-3 py-2 text-xs font-mono font-bold border border-slate-300 rounded-xl bg-white focus:border-amber-500 focus:ring-1 focus:ring-amber-500 focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-black uppercase text-slate-600">RG</label>
                  <input 
                    type="text" 
                    value={cardRg} 
                    placeholder="000000"
                    onChange={(e) => setCardRg(e.target.value)}
                    className="w-full mt-1 px-3 py-2 text-xs font-mono font-bold border border-slate-300 rounded-xl bg-white focus:border-amber-500 focus:ring-1 focus:ring-amber-500 focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-black uppercase text-slate-600">Data de Nascimento</label>
                  <input 
                    type="text" 
                    value={cardBirthDate} 
                    placeholder="DD/MM/AAAA ou AAAA-MM-DD"
                    onChange={(e) => setCardBirthDate(e.target.value)}
                    className="w-full mt-1 px-3 py-2 text-xs font-bold border border-slate-300 rounded-xl bg-white focus:border-amber-500 focus:ring-1 focus:ring-amber-500 focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-black uppercase text-slate-600">Data de Emissão</label>
                  <div className="flex gap-1.5 mt-1">
                    <input 
                      type="text" 
                      value={cardEmissionDate} 
                      placeholder="10 / 03 /2016"
                      onChange={(e) => setCardEmissionDate(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-mono font-bold border border-slate-300 rounded-xl bg-white focus:border-amber-500 focus:ring-1 focus:ring-amber-500 focus:outline-hidden"
                    />
                    <button
                      type="button"
                      onClick={() => setCardEmissionDate(format(new Date(), 'dd / MM / yyyy'))}
                      className="shrink-0 px-2.5 py-1.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 text-[10px] font-black uppercase border border-amber-300 cursor-pointer"
                      title="Usar data de hoje"
                    >
                      Hoje
                    </button>
                  </div>
                </div>
              </div>

              {/* Upload photo button and Save action row */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-amber-200/80">
                <div className="flex items-center gap-2">
                  {canUploadPhoto && (
                    <button
                      type="button"
                      onClick={() => {
                        if (cardMode === 'vertical_cracha') {
                          fileInputRefVertical.current?.click();
                        } else {
                          fileInputRef.current?.click();
                        }
                      }}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-bold shadow-2xs transition-all cursor-pointer"
                    >
                      <Camera className="h-3.5 w-3.5 text-amber-600" />
                      <span>{photoUrl ? 'Trocar Foto do Membro' : 'Enviar Foto do Membro'}</span>
                    </button>
                  )}
                  {uploading && (
                    <span className="text-[11px] text-amber-700 font-bold animate-pulse">
                      Processando e salvando foto...
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2 self-end sm:self-auto">
                  <button
                    type="button"
                    disabled={savingData}
                    onClick={handleSaveCardData}
                    className="flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black uppercase tracking-wider shadow-xs transition-all cursor-pointer disabled:opacity-50 active:scale-95"
                  >
                    <Save className="h-4 w-4" />
                    <span>{savingData ? 'Salvando Alterações...' : 'Salvar Alterações na Ficha'}</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ======================================================== */}
          {/* DISPLAY MODE 1: HORIZONTAL CREDENCIAL (FRENTE E VERSO)   */}
          {/* Logo Maior Visível, Sem Direção, Assinatura Luiz Farias   */}
          {/* ======================================================== */}
          {cardMode === 'horizontal' && (
            <div className="w-full flex flex-col xl:flex-row gap-6 justify-center items-center py-2">
              
              {/* FRONT OF HORIZONTAL CARD */}
              <div 
                className="flex flex-col items-center max-w-full"
                style={{ display: activeTab === 'back' ? 'none' : 'flex' }}
              >
                <div className="flex items-center gap-2 mb-1.5 text-center">
                  <span className="text-[11px] font-black uppercase text-church-navy tracking-wider">
                    {isNonMember ? 'Frente Oficial da Credencial (Horizontal)' : 'Frente Oficial do Cartão de Membro (Horizontal)'}
                  </span>
                  {horizontalScale < 1 && (
                    <span className="text-[9.5px] bg-blue-100 text-blue-900 px-1.5 py-0.5 rounded font-bold border border-blue-200">
                      Ajustado ({Math.round(horizontalScale * 100)}%)
                    </span>
                  )}
                </div>

                {/* Scaled Responsive Container */}
                <div
                  style={{
                    width: `${Math.round(500 * horizontalScale)}px`,
                    height: `${Math.round(316 * horizontalScale)}px`,
                    overflow: 'hidden',
                    position: 'relative',
                    borderRadius: `${Math.round(18 * horizontalScale)}px`,
                    boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.45)',
                    flexShrink: 0
                  }}
                >
                  <div 
                    id="id-card-front"
                    style={{
                      width: '500px',
                      height: '316px',
                      transform: `scale(${horizontalScale})`,
                      transformOrigin: 'top left',
                      borderRadius: '18px',
                      backgroundColor: '#1a365d',
                      backgroundImage: 'radial-gradient(circle at 75% 25%, #2563eb 0%, #1e3a8a 45%, #0f172a 100%)',
                      boxShadow: 'none',
                      border: '3.5px solid #d97706',
                      position: 'relative',
                      overflow: 'hidden',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'flex-start',
                      padding: '12px 15px',
                      boxSizing: 'border-box'
                    }}
                  >
                  {/* Watermark Texture / Flame Accent (Delicate subtle overlay) */}
                  <div 
                    style={{
                      position: 'absolute',
                      right: '15px',
                      top: '15px',
                      bottom: '15px',
                      width: '260px',
                      opacity: 0.08,
                      pointerEvents: 'none',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}
                  >
                    <img 
                      src="/logo-hd.png" 
                      alt="" 
                      style={{ width: '220px', height: '220px', objectFit: 'contain', filter: 'brightness(0) invert(1)' }} 
                    />
                  </div>

                  {/* Top Header Row: LOGO OFICIAL (68px) + Ministry Header + CNPJ */}
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', position: 'relative', zIndex: 2 }}>
                    {/* Logo Emblem */}
                    <div style={{ display: 'flex', alignItems: 'center' }}>
                      <div 
                        style={{
                          width: '68px',
                          height: '68px',
                          borderRadius: '50%',
                          backgroundColor: '#ffffff',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          boxShadow: '0 4px 10px rgba(0,0,0,0.35)',
                          border: '2.5px solid #d97706',
                          overflow: 'hidden',
                          flexShrink: 0
                        }}
                      >
                        <Logo size={60} variant="front" />
                      </div>
                    </div>

                    {/* Ministry Header & CNPJ */}
                    <div style={{ textAlign: 'right', flex: 1, paddingLeft: '10px' }}>
                      <h3 
                        style={{
                          margin: 0,
                          fontSize: '16px',
                          fontWeight: 950,
                          color: '#ffffff',
                          textShadow: '1.5px 1.5px 2px #0a192f, -1px -1px 0 #0a192f, 1px -1px 0 #0a192f, -1px 1px 0 #0a192f',
                          letterSpacing: '0.04em',
                          fontFamily: 'serif',
                          lineHeight: 1.15
                        }}
                      >
                        ASSEMBLÉIA DE DEUS
                      </h3>
                      <h4 
                        style={{
                          margin: '2px 0 0 0',
                          fontSize: '13.5px',
                          fontWeight: 900,
                          color: '#fde047',
                          letterSpacing: '0.05em',
                          textShadow: '1px 1px 2px #0a192f',
                          lineHeight: 1.15
                        }}
                      >
                        MINISTÉRIO BOAS NOVAS
                      </h4>
                      <p 
                        style={{
                          margin: '2px 0 0 0',
                          fontSize: '10.5px',
                          fontWeight: 950,
                          color: '#e2e8f0',
                          letterSpacing: '0.06em',
                          textShadow: '0.5px 0.5px 1px #0a192f',
                          lineHeight: 1
                        }}
                      >
                        CNPJ 14.707.887/0001-67
                      </p>
                    </div>
                  </div>

                  {/* Main Title: CREDENCIAL / CARTÃO DE MEMBRO */}
                  <div style={{ textAlign: 'right', marginTop: '-1px', marginBottom: '4px', position: 'relative', zIndex: 2 }}>
                    <span 
                      style={{
                        fontSize: isNonMember ? '25px' : '20px',
                        fontWeight: 950,
                        letterSpacing: isNonMember ? '0.12em' : '0.06em',
                        fontFamily: 'sans-serif',
                        color: '#ffffff',
                        textShadow: '2px 2px 4px #0a192f, -1.5px -1.5px 0 #0a192f, 1.5px -1.5px 0 #0a192f, -1.5px 1.5px 0 #0a192f, 0 3px 6px rgba(0,0,0,0.5)',
                        lineHeight: 1.1,
                        display: 'inline-block'
                      }}
                    >
                      {cardDocTitle}
                    </span>
                  </div>

                  {/* Middle Content: 3x4 Photo on left, White Data Boxes on right */}
                  <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start', position: 'relative', zIndex: 2, width: '100%' }}>
                    {/* Left 3x4 Portrait Photo Container */}
                    <div 
                      style={{
                        width: '108px',
                        height: '142px',
                        borderRadius: '12px',
                        backgroundColor: '#ffffff',
                        border: '3px solid #d97706',
                        boxShadow: '0 4px 10px rgba(0,0,0,0.4)',
                        overflow: 'hidden',
                        position: 'relative',
                        flexShrink: 0
                      }}
                    >
                      {photoUrl ? (
                        <img 
                          src={photoUrl} 
                          alt={cardName} 
                          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <div style={{ width: '100%', height: '100%', backgroundColor: '#cbd5e1', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: '#64748b' }}>
                          <span style={{ fontSize: '10px', fontWeight: 800 }}>FOTO 3x4</span>
                        </div>
                      )}

                      {canUploadPhoto && (
                        <div 
                          onClick={() => fileInputRef.current?.click()}
                          style={{
                            position: 'absolute',
                            inset: 0,
                            backgroundColor: 'rgba(0,0,0,0.45)',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center',
                            opacity: 0,
                            transition: 'opacity 0.2s',
                            cursor: 'pointer',
                            color: '#ffffff'
                          }}
                          onMouseEnter={(e) => (e.currentTarget.style.opacity = '1')}
                          onMouseLeave={(e) => (e.currentTarget.style.opacity = '0')}
                          title="Clique para alterar foto"
                        >
                          <Camera style={{ width: '22px', height: '22px', color: '#fde68a', marginBottom: '4px' }} />
                          <span style={{ fontSize: '8px', fontWeight: 900, textTransform: 'uppercase' }}>Alterar</span>
                        </div>
                      )}

                      {canUploadPhoto && (
                        <input 
                          type="file" 
                          ref={fileInputRef}
                          onChange={handlePhotoSelect}
                          style={{ display: 'none' }} 
                          accept="image/*"
                        />
                      )}

                      {uploading && (
                        <div style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <div style={{ width: '20px', height: '20px', border: '2px solid #ffffff', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 1s linear infinite' }} />
                        </div>
                      )}
                    </div>

                    {/* Right Data Grid Boxes (Clean span styling identical to Verso, NO overflow clipping) */}
                    <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
                      {/* Box 1: NOME */}
                      <div style={{ marginBottom: '7px' }}>
                        <span 
                          style={{ 
                            fontSize: '10.5px', 
                            fontWeight: 900, 
                            color: '#fef3c7', 
                            textShadow: '0 1px 2px rgba(0,0,0,0.9)', 
                            letterSpacing: '0.05em', 
                            display: 'block', 
                            lineHeight: '15px', 
                            marginBottom: '4px',
                            position: 'relative',
                            zIndex: 5
                          }}
                        >
                          NOME:
                        </span>
                        <div 
                          style={{
                            backgroundColor: '#ffffff',
                            borderRadius: '7px',
                            border: '1.5px solid #d97706',
                            height: '28px',
                            lineHeight: '25px',
                            padding: '0 10px',
                            boxSizing: 'border-box',
                            boxShadow: '0 1px 3px rgba(0,0,0,0.18)',
                            overflow: 'hidden'
                          }}
                        >
                          <span 
                            style={{
                              color: '#0f172a',
                              fontWeight: 900,
                              fontSize: cardName.length > 24 ? '11.5px' : '13px',
                              letterSpacing: '0.02em',
                              textTransform: 'uppercase',
                              lineHeight: '25px',
                              display: 'inline-block',
                              verticalAlign: 'middle',
                              whiteSpace: 'nowrap'
                            }}
                          >
                            {cardName}
                          </span>
                        </div>
                      </div>

                      {/* Box 2: CONGREGAÇÃO & REGISTRO */}
                      <div style={{ display: 'flex', gap: '8px', marginBottom: '7px' }}>
                        <div style={{ flex: 1.5 }}>
                          <span 
                            style={{ 
                              fontSize: '10.5px', 
                              fontWeight: 900, 
                              color: '#fef3c7', 
                              textShadow: '0 1px 2px rgba(0,0,0,0.9)', 
                              letterSpacing: '0.05em', 
                              display: 'block', 
                              lineHeight: '15px', 
                              marginBottom: '4px',
                              position: 'relative',
                              zIndex: 5
                            }}
                          >
                            CONGREGAÇÃO:
                          </span>
                          <div 
                            style={{
                              backgroundColor: '#ffffff',
                              borderRadius: '7px',
                              border: '1.5px solid #d97706',
                              height: '28px',
                              lineHeight: '25px',
                              padding: '0 10px',
                              boxSizing: 'border-box',
                              boxShadow: '0 1px 3px rgba(0,0,0,0.18)',
                              overflow: 'hidden'
                            }}
                          >
                            <span 
                              style={{
                                color: '#0f172a',
                                fontWeight: 900,
                                fontSize: '11px',
                                letterSpacing: '0.02em',
                                textTransform: 'uppercase',
                                lineHeight: '25px',
                                display: 'inline-block',
                                verticalAlign: 'middle',
                                whiteSpace: 'nowrap'
                              }}
                            >
                              {cardCongregation}
                            </span>
                          </div>
                        </div>

                        <div style={{ flex: 1 }}>
                          <span 
                            style={{ 
                              fontSize: '10.5px', 
                              fontWeight: 900, 
                              color: '#fef3c7', 
                              textShadow: '0 1px 2px rgba(0,0,0,0.9)', 
                              letterSpacing: '0.05em', 
                              display: 'block', 
                              lineHeight: '15px', 
                              marginBottom: '4px',
                              position: 'relative',
                              zIndex: 5
                            }}
                          >
                            REGISTRO:
                          </span>
                          <div 
                            style={{
                              backgroundColor: '#ffffff',
                              borderRadius: '7px',
                              border: '1.5px solid #d97706',
                              height: '28px',
                              lineHeight: '25px',
                              padding: '0 8px',
                              textAlign: 'center',
                              boxSizing: 'border-box',
                              boxShadow: '0 1px 3px rgba(0,0,0,0.18)',
                              overflow: 'hidden'
                            }}
                          >
                            <span 
                              style={{
                                color: '#0f172a',
                                fontWeight: 900,
                                fontSize: '13px',
                                fontFamily: 'monospace',
                                letterSpacing: '0.06em',
                                lineHeight: '25px',
                                display: 'inline-block',
                                verticalAlign: 'middle',
                                whiteSpace: 'nowrap'
                              }}
                            >
                              {cardRegistration}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Box 3: FUNÇÃO */}
                      <div>
                        <span 
                          style={{ 
                            fontSize: '10.5px', 
                            fontWeight: 900, 
                            color: '#fef3c7', 
                            textShadow: '0 1px 2px rgba(0,0,0,0.9)', 
                            letterSpacing: '0.05em', 
                            display: 'block', 
                            lineHeight: '15px', 
                            marginBottom: '4px',
                            position: 'relative',
                            zIndex: 5
                          }}
                        >
                          FUNÇÃO:
                        </span>
                        <div 
                          style={{
                            backgroundColor: '#ffffff',
                            borderRadius: '7px',
                            border: '1.5px solid #d97706',
                            height: '28px',
                            lineHeight: '25px',
                            padding: '0 10px',
                            boxSizing: 'border-box',
                            boxShadow: '0 1px 3px rgba(0,0,0,0.18)',
                            overflow: 'hidden'
                          }}
                        >
                          <span 
                            style={{
                              color: '#0f172a',
                              fontWeight: 900,
                              fontSize: cardPosition.length > 20 ? '10.5px' : '12px',
                              letterSpacing: '0.02em',
                              textTransform: 'uppercase',
                              lineHeight: '25px',
                              display: 'inline-block',
                              verticalAlign: 'middle',
                              whiteSpace: 'nowrap'
                            }}
                          >
                            {cardPosition}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
                </div>
              </div>

              {/* BACK OF HORIZONTAL CARD */}
              <div 
                className="flex flex-col items-center max-w-full"
                style={{ display: activeTab === 'front' ? 'none' : 'flex' }}
              >
                <div className="flex items-center gap-2 mb-1.5 text-center">
                  <span className="text-[11px] font-black uppercase text-church-navy tracking-wider">
                    {isNonMember ? 'Verso Oficial da Credencial (Horizontal)' : 'Verso Oficial do Cartão de Membro (Horizontal)'}
                  </span>
                  {horizontalScale < 1 && (
                    <span className="text-[9.5px] bg-blue-100 text-blue-900 px-1.5 py-0.5 rounded font-bold border border-blue-200">
                      Ajustado ({Math.round(horizontalScale * 100)}%)
                    </span>
                  )}
                </div>

                {/* Scaled Responsive Container */}
                <div
                  style={{
                    width: `${Math.round(500 * horizontalScale)}px`,
                    height: `${Math.round(316 * horizontalScale)}px`,
                    overflow: 'hidden',
                    position: 'relative',
                    borderRadius: `${Math.round(18 * horizontalScale)}px`,
                    boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.45)',
                    flexShrink: 0
                  }}
                >
                  <div 
                    id="id-card-back"
                    style={{
                      width: '500px',
                      height: '316px',
                      transform: `scale(${horizontalScale})`,
                      transformOrigin: 'top left',
                      borderRadius: '18px',
                      backgroundColor: '#ffffff',
                      backgroundImage: 'linear-gradient(135deg, #ffffff 0%, #f8fafc 50%, #eff6ff 100%)',
                      boxShadow: 'none',
                      border: '3.5px solid #d97706',
                      position: 'relative',
                      overflow: 'hidden',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      padding: '14px 18px',
                      boxSizing: 'border-box'
                    }}
                  >
                  {/* Watermark Security Seal */}
                  <div 
                    style={{
                      position: 'absolute',
                      inset: 0,
                      opacity: 0.12,
                      pointerEvents: 'none',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      zIndex: 1
                    }}
                  >
                    <img 
                      src="/logo-hd.png" 
                      alt="" 
                      style={{ width: '180px', height: '180px', objectFit: 'contain' }} 
                    />
                  </div>

                  <div style={{ textAlign: 'center', position: 'relative', zIndex: 2 }}>
                    <span 
                      style={{
                        fontSize: '10px',
                        fontWeight: 900,
                        color: '#1e3a8a',
                        letterSpacing: '0.2em',
                        textTransform: 'uppercase'
                      }}
                    >
                      ASSEMBLEIA DE DEUS • MINISTÉRIO BOAS NOVAS
                    </span>
                  </div>

                  {/* NOME Box on Verso */}
                  <div style={{ position: 'relative', zIndex: 2, marginTop: '2px', marginBottom: '6px' }}>
                    <span style={{ fontSize: '10.5px', fontWeight: 900, color: '#1e3a8a', letterSpacing: '0.04em', display: 'block', lineHeight: '14px', marginBottom: '3px', textAlign: 'center' }}>
                      NOME:
                    </span>
                    <div 
                      style={{
                        backgroundColor: '#ffffff',
                        borderRadius: '7px',
                        border: '1.5px solid #93c5fd',
                        height: '28px',
                        lineHeight: '25px',
                        padding: '0 12px',
                        boxSizing: 'border-box',
                        boxShadow: '0 1px 3px rgba(0,0,0,0.08)',
                        textAlign: 'center',
                        overflow: 'hidden'
                      }}
                    >
                      <span 
                        style={{
                          color: '#0f172a',
                          fontWeight: 900,
                          fontSize: cardName.length > 25 ? '12.5px' : '14px',
                          letterSpacing: '0.02em',
                          textTransform: 'uppercase',
                          lineHeight: '25px',
                          display: 'inline-block',
                          verticalAlign: 'middle',
                          whiteSpace: 'nowrap'
                        }}
                      >
                        {cardName}
                      </span>
                    </div>
                  </div>

                  {/* 2x2 Rows of Rounded White Boxes (C.P.F., R.G., DATA NASC., EMISSÃO) using Flexbox for 100% html2canvas reliability */}
                  <div style={{ position: 'relative', zIndex: 2, marginTop: '2px' }}>
                    {/* Row 1: C.P.F. and R.G. */}
                    <div style={{ display: 'flex', gap: '14px', marginBottom: '7px' }}>
                      {/* Box 1: C.P.F. */}
                      <div style={{ flex: 1 }}>
                        <span style={{ fontSize: '10px', fontWeight: 900, color: '#1e3a8a', letterSpacing: '0.04em', display: 'block', lineHeight: '14px', marginBottom: '3px', textAlign: 'center' }}>
                          C.P.F.:
                        </span>
                        <div 
                          style={{
                            backgroundColor: '#ffffff',
                            borderRadius: '7px',
                            border: '1.5px solid #93c5fd',
                            height: '28px',
                            lineHeight: '25px',
                            padding: '0 8px',
                            textAlign: 'center',
                            boxSizing: 'border-box',
                            boxShadow: '0 1px 3px rgba(0,0,0,0.08)',
                            overflow: 'hidden'
                          }}
                        >
                          <span 
                            style={{
                              color: '#0f172a',
                              fontWeight: 900,
                              fontSize: '13px',
                              fontFamily: 'monospace',
                              letterSpacing: '0.04em',
                              lineHeight: '25px',
                              display: 'inline-block',
                              verticalAlign: 'middle',
                              whiteSpace: 'nowrap'
                            }}
                          >
                            {cardCpf}
                          </span>
                        </div>
                      </div>

                      {/* Box 2: R.G. */}
                      <div style={{ flex: 1 }}>
                        <span style={{ fontSize: '10px', fontWeight: 900, color: '#1e3a8a', letterSpacing: '0.04em', display: 'block', lineHeight: '14px', marginBottom: '3px', textAlign: 'center' }}>
                          R.G.:
                        </span>
                        <div 
                          style={{
                            backgroundColor: '#ffffff',
                            borderRadius: '7px',
                            border: '1.5px solid #93c5fd',
                            height: '28px',
                            lineHeight: '25px',
                            padding: '0 8px',
                            textAlign: 'center',
                            boxSizing: 'border-box',
                            boxShadow: '0 1px 3px rgba(0,0,0,0.08)',
                            overflow: 'hidden'
                          }}
                        >
                          <span 
                            style={{
                              color: '#0f172a',
                              fontWeight: 900,
                              fontSize: '13px',
                              fontFamily: 'monospace',
                              letterSpacing: '0.04em',
                              lineHeight: '25px',
                              display: 'inline-block',
                              verticalAlign: 'middle',
                              whiteSpace: 'nowrap'
                            }}
                          >
                            {cardRg}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Row 2: DATA NASC. and EMISSÃO */}
                    <div style={{ display: 'flex', gap: '14px', marginBottom: '4px' }}>
                      {/* Box 3: DATA NASC. */}
                      <div style={{ flex: 1 }}>
                        <span style={{ fontSize: '10px', fontWeight: 900, color: '#1e3a8a', letterSpacing: '0.04em', display: 'block', lineHeight: '14px', marginBottom: '3px', textAlign: 'center' }}>
                          DATA NASC.:
                        </span>
                        <div 
                          style={{
                            backgroundColor: '#ffffff',
                            borderRadius: '7px',
                            border: '1.5px solid #93c5fd',
                            height: '28px',
                            lineHeight: '25px',
                            padding: '0 8px',
                            textAlign: 'center',
                            boxSizing: 'border-box',
                            boxShadow: '0 1px 3px rgba(0,0,0,0.08)',
                            overflow: 'hidden'
                          }}
                        >
                          <span 
                            style={{
                              color: '#0f172a',
                              fontWeight: 900,
                              fontSize: '13px',
                              letterSpacing: '0.04em',
                              lineHeight: '25px',
                              display: 'inline-block',
                              verticalAlign: 'middle',
                              whiteSpace: 'nowrap'
                            }}
                          >
                            {formatDateString(cardBirthDate)}
                          </span>
                        </div>
                      </div>

                      {/* Box 4: EMISSÃO */}
                      <div style={{ flex: 1 }}>
                        <span style={{ fontSize: '10px', fontWeight: 900, color: '#1e3a8a', letterSpacing: '0.04em', display: 'block', lineHeight: '14px', marginBottom: '3px', textAlign: 'center' }}>
                          EMISSÃO:
                        </span>
                        <div 
                          style={{
                            backgroundColor: '#ffffff',
                            borderRadius: '7px',
                            border: '1.5px solid #93c5fd',
                            height: '28px',
                            lineHeight: '25px',
                            padding: '0 8px',
                            textAlign: 'center',
                            boxSizing: 'border-box',
                            boxShadow: '0 1px 3px rgba(0,0,0,0.08)',
                            overflow: 'hidden'
                          }}
                        >
                          <span 
                            style={{
                              color: '#0f172a',
                              fontWeight: 900,
                              fontSize: '13px',
                              letterSpacing: '0.04em',
                              lineHeight: '25px',
                              display: 'inline-block',
                              verticalAlign: 'middle',
                              whiteSpace: 'nowrap'
                            }}
                          >
                            {cardEmissionDate}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Bottom: Signature Block of Pastor Presidente (PR. LUIZ FARIAS DA SILVA) */}
                  <div 
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      textAlign: 'center',
                      position: 'relative',
                      zIndex: 2,
                      marginTop: '6px'
                    }}
                  >
                    <div 
                      style={{
                        height: '36px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        marginBottom: '-4px'
                      }}
                    >
                      {pastorSignature ? (
                        <img 
                          src={pastorSignature} 
                          alt="Assinatura Pr. Luiz Farias" 
                          style={{ maxHeight: '36px', maxWidth: '190px', objectFit: 'contain', mixBlendMode: 'multiply' }}
                        />
                      ) : (
                        <span style={{ fontFamily: 'cursive', fontSize: '17px', color: '#0f172a' }}>
                          Pr. Luiz Farias
                        </span>
                      )}
                    </div>

                    <div style={{ width: '270px', height: '1.5px', backgroundColor: '#1e3a8a', margin: '2px 0 3px 0' }} />

                    <span 
                      style={{
                        fontSize: '10px',
                        fontWeight: 950,
                        color: '#0f172a',
                        textTransform: 'uppercase',
                        letterSpacing: '0.04em',
                        lineHeight: 1.1
                      }}
                    >
                      PR. LUIZ FARIAS DA SILVA
                    </span>
                    <span 
                      style={{
                        fontSize: '8.5px',
                        fontWeight: 800,
                        color: '#1e3a8a',
                        textTransform: 'uppercase',
                        letterSpacing: '0.06em',
                        lineHeight: 1.1
                      }}
                    >
                      PASTOR PRESIDENTE
                    </span>
                  </div>
                </div>
                </div>
              </div>
            </div>
          )}

          {/* ======================================================== */}
          {/* DISPLAY MODE 2: VERTICAL CRACHÁ (PESSOAS COM CARGO)      */}
          {/* Foto Centrada, Função em Letras Grandes para Eventos/Porta */}
          {/* ======================================================== */}
          {cardMode === 'vertical_cracha' && (
            <div className="flex flex-col items-center max-w-full py-2">
              <div className="flex flex-wrap items-center justify-center gap-2 mb-2 text-center">
                <span className="text-[11px] font-black uppercase text-church-navy tracking-wider">
                  Crachá Vertical Oficial de Identificação (Portaria & Eventos)
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-300">
                  Uso Exclusivo de Liderança / Cargos
                </span>
                {verticalScale < 1 && (
                  <span className="text-[9.5px] bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded font-bold border border-amber-200">
                    Ajustado ({Math.round(verticalScale * 100)}%)
                  </span>
                )}
              </div>

              {/* Scaled Responsive Container for Vertical Crachá */}
              <div
                style={{
                  width: `${Math.round(340 * verticalScale)}px`,
                  height: `${Math.round(520 * verticalScale)}px`,
                  overflow: 'hidden',
                  position: 'relative',
                  borderRadius: `${Math.round(24 * verticalScale)}px`,
                  boxShadow: '0 15px 35px -5px rgba(0, 0, 0, 0.4)',
                  flexShrink: 0
                }}
              >
                <div
                  id="id-card-cracha-vertical"
                  style={{
                    width: '340px',
                    height: '520px',
                    transform: `scale(${verticalScale})`,
                    transformOrigin: 'top left',
                    borderRadius: '24px',
                    backgroundColor: '#ffffff',
                    backgroundImage: 'linear-gradient(180deg, #1e3a8a 0%, #172554 18%, #f8fafc 18.2%, #ffffff 100%)',
                    boxShadow: 'none',
                    border: '3.5px solid #d97706',
                    position: 'relative',
                    overflow: 'hidden',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '12px 16px 14px 16px',
                    boxSizing: 'border-box'
                  }}
                >
                {/* Lanyard Hole Indicator at Top */}
                <div 
                  style={{
                    width: '42px',
                    height: '8px',
                    borderRadius: '999px',
                    backgroundColor: 'rgba(255, 255, 255, 0.25)',
                    border: '1.5px solid rgba(255, 255, 255, 0.4)',
                    marginBottom: '4px',
                    boxShadow: 'inset 0 1px 2px rgba(0,0,0,0.3)'
                  }}
                  title="Orifício para cordão do crachá"
                />

                {/* Top Header: Church Banner & CNPJ */}
                <div style={{ textAlign: 'center', width: '100%', color: '#ffffff' }}>
                  <h3 
                    style={{
                      margin: 0,
                      fontSize: '12.5px',
                      fontWeight: 950,
                      letterSpacing: '0.08em',
                      fontFamily: 'serif',
                      textTransform: 'uppercase',
                      color: '#fef3c7'
                    }}
                  >
                    ASSEMBLEIA DE DEUS
                  </h3>
                  <h4 
                    style={{
                      margin: '1px 0 0 0',
                      fontSize: '11px',
                      fontWeight: 900,
                      letterSpacing: '0.06em',
                      color: '#ffffff'
                    }}
                  >
                    MINISTÉRIO BOAS NOVAS
                  </h4>
                  <p 
                    style={{
                      margin: '1px 0 0 0',
                      fontSize: '8.5px',
                      fontWeight: 700,
                      letterSpacing: '0.06em',
                      color: '#cbd5e1'
                    }}
                  >
                    CNPJ: 14.707.887/0001-67
                  </p>
                </div>

                {/* Center Big Logo Emblem */}
                <div 
                  style={{
                    marginTop: '8px',
                    width: '68px',
                    height: '68px',
                    borderRadius: '50%',
                    backgroundColor: '#ffffff',
                    border: '3px solid #d97706',
                    boxShadow: '0 4px 12px rgba(0,0,0,0.2)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    overflow: 'hidden',
                    flexShrink: 0
                  }}
                >
                  <Logo size={62} variant="front" />
                </div>

                {/* CENTERED PHOTO (FOTO CENTRADA) */}
                <div 
                  style={{
                    marginTop: '10px',
                    width: '124px',
                    height: '155px',
                    borderRadius: '16px',
                    backgroundColor: '#ffffff',
                    border: '3.5px solid #d97706',
                    boxShadow: '0 6px 16px rgba(0,0,0,0.18)',
                    overflow: 'hidden',
                    position: 'relative',
                    flexShrink: 0
                  }}
                >
                  {photoUrl ? (
                    <img 
                      src={photoUrl} 
                      alt={cardName} 
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div style={{ width: '100%', height: '100%', backgroundColor: '#e2e8f0', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: '#64748b' }}>
                      <span style={{ fontSize: '11px', fontWeight: 800 }}>FOTO OFICIAL</span>
                    </div>
                  )}

                  {canUploadPhoto && (
                    <div 
                      onClick={() => fileInputRefVertical.current?.click()}
                      style={{
                        position: 'absolute',
                        inset: 0,
                        backgroundColor: 'rgba(0,0,0,0.45)',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        opacity: 0,
                        transition: 'opacity 0.2s',
                        cursor: 'pointer',
                        color: '#ffffff'
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.opacity = '1')}
                      onMouseLeave={(e) => (e.currentTarget.style.opacity = '0')}
                      title="Clique para alterar foto"
                    >
                      <Camera style={{ width: '24px', height: '24px', color: '#fde68a', marginBottom: '4px' }} />
                      <span style={{ fontSize: '9px', fontWeight: 900, textTransform: 'uppercase' }}>Alterar</span>
                    </div>
                  )}

                  {canUploadPhoto && (
                    <input 
                      type="file" 
                      ref={fileInputRefVertical}
                      onChange={handlePhotoSelect}
                      style={{ display: 'none' }} 
                      accept="image/*"
                    />
                  )}
                </div>

                {/* NAME OF THE OFFICER / LEADER */}
                <div style={{ textAlign: 'center', marginTop: '8px', width: '100%', padding: '0 8px' }}>
                  <h2 
                    style={{
                      margin: 0,
                      fontSize: cardName.length > 22 ? '13px' : '15px',
                      fontWeight: 950,
                      color: '#0f172a',
                      letterSpacing: '0.02em',
                      textTransform: 'uppercase',
                      lineHeight: 1.2
                    }}
                  >
                    {cardName}
                  </h2>
                </div>

                {/* FUNÇÃO EM LETRAS GRANDES (HIGHLIGHTED ROLE FOR DOOR/EVENT) */}
                <div 
                  style={{
                    width: '100%',
                    marginTop: '8px',
                    borderRadius: '12px',
                    backgroundColor: '#1e3a8a',
                    backgroundImage: 'linear-gradient(90deg, #1e3a8a 0%, #172554 50%, #1e3a8a 100%)',
                    border: '2px solid #d97706',
                    padding: '8px 10px',
                    textAlign: 'center',
                    boxShadow: '0 3px 8px rgba(30, 58, 138, 0.25)'
                  }}
                >
                  <span 
                    style={{
                      display: 'block',
                      fontSize: cardPosition.length > 18 ? '14px' : '18px',
                      fontWeight: 950,
                      color: '#ffffff',
                      textShadow: '0 1px 3px rgba(0,0,0,0.5)',
                      letterSpacing: '0.06em',
                      textTransform: 'uppercase',
                      lineHeight: 1.15
                    }}
                  >
                    {cardPosition}
                  </span>
                </div>

                {/* Lower Footer: Congregation, Register, Barcode */}
                <div 
                  style={{
                    width: '100%',
                    marginTop: '8px',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '2px'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', padding: '0 4px', fontSize: '10px', fontWeight: 800, color: '#475569' }}>
                    <span style={{ textTransform: 'uppercase' }}>{cardCongregation}</span>
                    <span style={{ fontFamily: 'monospace', color: '#b45309', fontWeight: 900 }}>REG: {cardRegistration}</span>
                  </div>

                  {/* Digital Barcode representation */}
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginTop: '2px', opacity: 0.65 }}>
                    <div style={{ display: 'flex', gap: '2px', height: '14px', alignItems: 'center' }}>
                      <span style={{ width: '1.5px', height: '100%', backgroundColor: '#0f172a' }} />
                      <span style={{ width: '3px', height: '100%', backgroundColor: '#0f172a' }} />
                      <span style={{ width: '1.5px', height: '100%', backgroundColor: '#0f172a' }} />
                      <span style={{ width: '2px', height: '100%', backgroundColor: '#0f172a' }} />
                      <span style={{ width: '4px', height: '100%', backgroundColor: '#0f172a' }} />
                      <span style={{ width: '1px', height: '100%', backgroundColor: '#0f172a' }} />
                      <span style={{ width: '2.5px', height: '100%', backgroundColor: '#0f172a' }} />
                      <span style={{ width: '1.5px', height: '100%', backgroundColor: '#0f172a' }} />
                      <span style={{ width: '3.5px', height: '100%', backgroundColor: '#0f172a' }} />
                      <span style={{ width: '2px', height: '100%', backgroundColor: '#0f172a' }} />
                    </div>
                    <span style={{ fontSize: '7.5px', fontFamily: 'monospace', color: '#64748b', fontWeight: 700 }}>
                      ADBN-{cardRegistration}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
          )}
        </div>

        {/* Modal Footer Controls */}
        <div className="p-3.5 sm:p-5 bg-white border-t border-slate-200 flex flex-col sm:flex-row justify-between items-stretch sm:items-center shrink-0 gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {cardMode === 'horizontal' ? (
              <button
                disabled={generatingPdf}
                onClick={handleDownloadHorizontalPDF}
                className="flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-church-navy hover:bg-church-navy/90 text-white text-xs font-black uppercase tracking-wider transition-all active:scale-95 disabled:opacity-50 shadow-md cursor-pointer"
              >
                {generatingPdf ? (
                  <>
                    <div className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>Gerando PDF com Informações...</span>
                  </>
                ) : (
                  <>
                    <Download className="h-4 w-4 text-amber-400" />
                    <span>{isNonMember ? 'Baixar PDF Credencial Horizontal' : 'Baixar PDF Cartão de Membro'}</span>
                  </>
                )}
              </button>
            ) : (
              <button
                disabled={generatingPdf}
                onClick={handleDownloadVerticalCrachaPDF}
                className="flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-church-navy hover:bg-church-navy/90 text-white text-xs font-black uppercase tracking-wider transition-all active:scale-95 disabled:opacity-50 shadow-md cursor-pointer"
              >
                {generatingPdf ? (
                  <>
                    <div className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>Gerando PDF do Crachá...</span>
                  </>
                ) : (
                  <>
                    <Download className="h-4 w-4 text-amber-400" />
                    <span>Baixar PDF Crachá Vertical (Portaria/Eventos)</span>
                  </>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsEditingData(!isEditingData)}
              className={`flex items-center justify-center gap-2 px-4 py-3 rounded-xl border-2 text-xs font-black uppercase tracking-wider transition-all active:scale-95 cursor-pointer shadow-2xs ${
                isEditingData
                  ? 'bg-amber-100 border-amber-500 text-amber-950'
                  : 'bg-white border-amber-300 text-amber-900 hover:bg-amber-50'
              }`}
            >
              <Edit3 className="h-4 w-4 text-amber-600" />
              <span>{isEditingData ? 'Ocultar Edição' : 'Editar Dados'}</span>
            </button>
          </div>
          
          <button
            onClick={onClose}
            className="px-6 py-3 bg-slate-800 text-white text-xs font-black uppercase tracking-wider rounded-xl hover:bg-slate-900 transition-all active:scale-95 cursor-pointer"
          >
            Fechar
          </button>
        </div>
      </motion.div>
    </div>
  );
}
