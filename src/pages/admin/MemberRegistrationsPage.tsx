import React, { useState, useEffect, useMemo } from 'react';
import { 
  Users, Search, Filter, Hash, CheckCircle2, AlertCircle, 
  Sparkles, CreditCard, Award, ArrowUpDown, RefreshCw, 
  Save, Download, UserCheck, Shield, ChevronRight, Eye, Edit3
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { collection, query, orderBy, onSnapshot, doc, updateDoc, writeBatch } from 'firebase/firestore';
import { db, auth, handleFirestoreError, OperationType } from '../../lib/firebase';
import MemberIDCardModal, { Member } from '../../components/MemberIDCardModal';
import { hasChurchPosition, canAccessRegistrosAndCartas } from '../../lib/utils';
import { Navigate } from 'react-router-dom';

interface MemberRegistrationsPageProps {
  role: string | null;
}

export default function MemberRegistrationsPage({ role }: MemberRegistrationsPageProps) {
  const isAuthorized = canAccessRegistrosAndCartas(role, auth.currentUser?.email);
  if (!isAuthorized) {
    return <Navigate to="/" replace />;
  }

  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'without_reg' | 'with_reg' | 'officers' | 'members'>('all');
  
  // Inline edit state for registration numbers: memberId -> input value
  const [editValues, setEditValues] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [batchAssigning, setBatchAssigning] = useState(false);
  const [notificationMsg, setNotificationMsg] = useState<{ text: string; type: 'success' | 'error' | 'info' } | null>(null);

  // Modal inspection state
  const [selectedMember, setSelectedMember] = useState<Member | null>(null);
  const [modalMode, setModalMode] = useState<'horizontal' | 'vertical_cracha'>('horizontal');
  const [modalInitialEdit, setModalInitialEdit] = useState(false);

  // Load all members in real-time
  useEffect(() => {
    const q = query(collection(db, 'members'), orderBy('name', 'asc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const docs = snapshot.docs.map(d => ({
        id: d.id,
        ...d.data()
      })) as Member[];
      
      setMembers(docs);
      
      // Initialize edit values
      const initialMap: Record<string, string> = {};
      docs.forEach(m => {
        initialMap[m.id] = m.registrationNumber || '';
      });
      setEditValues(initialMap);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'members');
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  // Summary counts
  const stats = useMemo(() => {
    const total = members.length;
    const withReg = members.filter(m => !!m.registrationNumber && m.registrationNumber.trim() !== '').length;
    const withoutReg = total - withReg;
    const officersCount = members.filter(m => hasChurchPosition(m.position, m.role)).length;
    return { total, withReg, withoutReg, officersCount };
  }, [members]);

  // Filtered members list
  const filteredMembers = useMemo(() => {
    return members.filter(m => {
      const term = searchTerm.toLowerCase().trim();
      const matchSearch = 
        !term ||
        (m.name || '').toLowerCase().includes(term) ||
        (m.registrationNumber || '').toLowerCase().includes(term) ||
        (m.cpf || '').toLowerCase().includes(term) ||
        (m.rg || '').toLowerCase().includes(term) ||
        (m.position || '').toLowerCase().includes(term) ||
        (m.congregation || '').toLowerCase().includes(term);

      if (!matchSearch) return false;

      const hasReg = !!m.registrationNumber && m.registrationNumber.trim() !== '';
      const isOfficer = hasChurchPosition(m.position, m.role);

      if (filterType === 'without_reg') return !hasReg;
      if (filterType === 'with_reg') return hasReg;
      if (filterType === 'officers') return isOfficer;
      if (filterType === 'members') return !isOfficer;

      return true;
    });
  }, [members, searchTerm, filterType]);

  // Save registration number for an individual member
  const handleSaveRegistration = async (memberId: string) => {
    const newVal = (editValues[memberId] || '').trim().toUpperCase();
    setSavingId(memberId);
    try {
      const memberRef = doc(db, 'members', memberId);
      await updateDoc(memberRef, {
        registrationNumber: newVal,
        updatedAt: new Date()
      });
      setNotificationMsg({
        text: `Nº de Registro "${newVal || 'Removido'}" atualizado com sucesso!`,
        type: 'success'
      });
      setTimeout(() => setNotificationMsg(null), 3000);
    } catch (err: any) {
      console.error(err);
      setNotificationMsg({ text: 'Falha ao salvar número de registro.', type: 'error' });
    } finally {
      setSavingId(null);
    }
  };

  // Automatically assign sequential 4-digit numbers to members without registration
  const handleAutoAssignSequentials = async () => {
    const pendingMembers = members.filter(m => !m.registrationNumber || m.registrationNumber.trim() === '');
    if (pendingMembers.length === 0) {
      setNotificationMsg({ text: 'Todos os membros já possuem número de registro atribuído!', type: 'info' });
      setTimeout(() => setNotificationMsg(null), 3000);
      return;
    }

    if (!window.confirm(`Deseja atribuir automaticamente números de registro sequenciais para ${pendingMembers.length} membro(s) pendente(s)?`)) {
      return;
    }

    setBatchAssigning(true);
    try {
      // Find the highest existing numeric registration number
      let maxNum = 0;
      members.forEach(m => {
        if (m.registrationNumber) {
          const parsed = parseInt(m.registrationNumber.replace(/\D/g, ''), 10);
          if (!isNaN(parsed) && parsed > maxNum) {
            maxNum = parsed;
          }
        }
      });

      const batch = writeBatch(db);
      let currentSeq = maxNum + 1;

      pendingMembers.forEach(m => {
        const paddedNum = String(currentSeq).padStart(4, '0');
        const ref = doc(db, 'members', m.id);
        batch.update(ref, {
          registrationNumber: paddedNum,
          updatedAt: new Date()
        });
        currentSeq++;
      });

      await batch.commit();

      setNotificationMsg({
        text: `Sucesso! Atribuídos registros sequenciais para ${pendingMembers.length} membro(s).`,
        type: 'success'
      });
      setTimeout(() => setNotificationMsg(null), 4000);
    } catch (err: any) {
      console.error('Erro na atribuição em lote:', err);
      setNotificationMsg({ text: 'Falha na atribuição em lote.', type: 'error' });
    } finally {
      setBatchAssigning(false);
    }
  };

  const openCardModal = (member: Member, mode: 'horizontal' | 'vertical_cracha', editMode = false) => {
    setSelectedMember(member);
    setModalMode(mode);
    setModalInitialEdit(editMode);
  };

  return (
    <div className="space-y-6 pb-16 text-left max-w-7xl mx-auto px-4 sm:px-6">
      
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pt-2 border-b border-church-gold/15 pb-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-xl bg-church-gold/15 text-church-navy border border-church-gold/30">
              <Hash className="h-5 w-5 text-church-navy" />
            </span>
            <h1 className="font-serif text-2xl sm:text-3xl font-black text-church-navy">
              Controle de Registros de Membros
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-church-navy/60 mt-1">
            Gestão e atribuição do número de matrícula/registro de cada membro geral e emissão de credenciais oficiais.
          </p>
        </div>

        {/* Global Action: Auto-Assign Sequentials */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            disabled={batchAssigning || stats.withoutReg === 0}
            onClick={handleAutoAssignSequentials}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-md transition-all active:scale-95 disabled:opacity-50 cursor-pointer"
            title="Atribui números 0001, 0002... a quem não tem"
          >
            {batchAssigning ? (
              <RefreshCw className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            <span>Atribuir Registros Sequenciais ({stats.withoutReg} pendentes)</span>
          </button>
        </div>
      </div>

      {/* Toast Notification */}
      <AnimatePresence>
        {notificationMsg && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className={`p-4 rounded-xl text-xs font-bold border flex items-center justify-between ${
              notificationMsg.type === 'success' 
                ? 'bg-emerald-50 text-emerald-800 border-emerald-300' 
                : notificationMsg.type === 'error'
                  ? 'bg-rose-50 text-rose-800 border-rose-300'
                  : 'bg-blue-50 text-blue-800 border-blue-300'
            }`}
          >
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{notificationMsg.text}</span>
            </div>
            <button 
              onClick={() => setNotificationMsg(null)}
              className="text-xs opacity-60 hover:opacity-100"
            >
              Fechar
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white p-4 rounded-2xl border border-church-gold/15 shadow-xs">
          <span className="text-[11px] font-bold uppercase text-slate-500 tracking-wider">
            Total de Membros
          </span>
          <p className="font-serif text-2xl font-black text-church-navy mt-1">
            {stats.total}
          </p>
          <span className="text-[10px] text-slate-400">Cadastrados no sistema</span>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-emerald-200 shadow-xs">
          <span className="text-[11px] font-bold uppercase text-emerald-700 tracking-wider">
            Com Registro Atribuído
          </span>
          <p className="font-serif text-2xl font-black text-emerald-700 mt-1">
            {stats.withReg}
          </p>
          <span className="text-[10px] text-emerald-600/70">Prontos para credencial</span>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-amber-200 shadow-xs">
          <span className="text-[11px] font-bold uppercase text-amber-700 tracking-wider">
            Sem Registro (Pendentes)
          </span>
          <p className="font-serif text-2xl font-black text-amber-700 mt-1">
            {stats.withoutReg}
          </p>
          <span className="text-[10px] text-amber-600/70">Aguardando número</span>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-blue-200 shadow-xs">
          <span className="text-[11px] font-bold uppercase text-blue-700 tracking-wider">
            Pessoas com Cargo
          </span>
          <p className="font-serif text-2xl font-black text-blue-700 mt-1">
            {stats.officersCount}
          </p>
          <span className="text-[10px] text-blue-600/70">Aptos para Crachá Vertical</span>
        </div>
      </div>

      {/* Search and Filters Bar */}
      <div className="bg-white p-4 rounded-2xl border border-church-gold/15 shadow-xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        {/* Search Input */}
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar por nome, registro, CPF, RG, função ou congregação..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-xs focus:outline-hidden focus:border-church-gold transition-colors"
          />
        </div>

        {/* Filter Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto pb-1 md:pb-0 scrollbar-none">
          <button
            type="button"
            onClick={() => setFilterType('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
              filterType === 'all' 
                ? 'bg-church-navy text-white' 
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Todos ({members.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterType('without_reg')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
              filterType === 'without_reg' 
                ? 'bg-amber-600 text-white' 
                : 'bg-slate-100 text-amber-700 hover:bg-amber-100'
            }`}
          >
            Sem Registro ({stats.withoutReg})
          </button>
          <button
            type="button"
            onClick={() => setFilterType('with_reg')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
              filterType === 'with_reg' 
                ? 'bg-emerald-600 text-white' 
                : 'bg-slate-100 text-emerald-700 hover:bg-emerald-100'
            }`}
          >
            Com Registro ({stats.withReg})
          </button>
          <button
            type="button"
            onClick={() => setFilterType('officers')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
              filterType === 'officers' 
                ? 'bg-blue-600 text-white' 
                : 'bg-slate-100 text-blue-700 hover:bg-blue-100'
            }`}
          >
            Com Cargo ({stats.officersCount})
          </button>
        </div>
      </div>

      {/* Main Members Registrations Table */}
      <div className="bg-white rounded-2xl border border-church-gold/15 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-slate-400">
            <RefreshCw className="h-8 w-8 animate-spin mx-auto text-church-gold mb-2" />
            <p className="text-xs font-bold">Carregando lista de membros...</p>
          </div>
        ) : filteredMembers.length === 0 ? (
          <div className="p-12 text-center text-slate-400">
            <Users className="h-10 w-10 mx-auto text-slate-300 mb-2" />
            <p className="text-sm font-bold text-slate-600">Nenhum membro encontrado</p>
            <p className="text-xs text-slate-400 mt-0.5">Tente alterar o termo de busca ou o filtro.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-black uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Membro</th>
                  <th className="py-3 px-3">Função / Cargo</th>
                  <th className="py-3 px-3">CPF / RG</th>
                  <th className="py-3 px-3">Congregação</th>
                  <th className="py-3 px-4 text-center">Nº de Registro</th>
                  <th className="py-3 px-4 text-right">Ações & Credenciais</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredMembers.map((m) => {
                  const isOfficer = hasChurchPosition(m.position, m.role);
                  const isSavingThis = savingId === m.id;
                  const currentVal = editValues[m.id] ?? (m.registrationNumber || '');
                  const hasChanged = currentVal !== (m.registrationNumber || '');

                  return (
                    <tr key={m.id} className="hover:bg-slate-50/70 transition-colors">
                      {/* Photo + Name */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <div className="h-10 w-10 rounded-xl overflow-hidden bg-slate-100 border border-slate-200 shrink-0 flex items-center justify-center">
                            {m.photoUrl ? (
                              <img src={m.photoUrl} alt="" className="h-full w-full object-cover" />
                            ) : (
                              <Users className="h-5 w-5 text-slate-400" />
                            )}
                          </div>
                          <div>
                            <span className="font-bold text-slate-900 block leading-tight">
                              {m.name}
                            </span>
                            <span className="text-[10px] text-slate-400">
                              {m.email || m.whatsapp || 'Sem contato'}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Position / Cargo */}
                      <td className="py-3 px-3">
                        <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                          isOfficer
                            ? 'bg-amber-100 text-amber-900 border border-amber-300'
                            : 'bg-slate-100 text-slate-700'
                        }`}>
                          {isOfficer && <Shield className="h-3 w-3 text-amber-600" />}
                          {m.position || 'Membro'}
                        </span>
                      </td>

                      {/* CPF / RG */}
                      <td className="py-3 px-3 text-[11px] font-mono text-slate-600">
                        <div>
                          <span className="text-[9px] text-slate-400 font-sans uppercase font-bold mr-1">CPF:</span>
                          {m.cpf || '—'}
                        </div>
                        <div>
                          <span className="text-[9px] text-slate-400 font-sans uppercase font-bold mr-1">RG:</span>
                          {m.rg || '—'}
                        </div>
                      </td>

                      {/* Congregation */}
                      <td className="py-3 px-3 text-slate-700 font-medium text-[11px]">
                        {m.congregation || 'TENDA DA PROMESSA'}
                      </td>

                      {/* Editable Registration Input */}
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-center gap-1.5">
                          <input
                            type="text"
                            placeholder="Ex: 0001"
                            value={currentVal}
                            onChange={(e) => setEditValues(prev => ({ ...prev, [m.id]: e.target.value.toUpperCase() }))}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                handleSaveRegistration(m.id);
                              }
                            }}
                            className={`w-24 text-center font-mono font-bold text-xs py-1.5 px-2 rounded-lg border transition-all focus:outline-hidden ${
                              m.registrationNumber
                                ? 'bg-emerald-50/50 border-emerald-300 text-emerald-900'
                                : 'bg-amber-50/50 border-amber-300 text-amber-900'
                            }`}
                          />
                          <button
                            type="button"
                            disabled={isSavingThis}
                            onClick={() => handleSaveRegistration(m.id)}
                            className={`p-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                              hasChanged
                                ? 'bg-amber-600 hover:bg-amber-700 text-white shadow-xs'
                                : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                            }`}
                            title="Salvar número de registro"
                          >
                            {isSavingThis ? (
                              <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Save className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </div>
                      </td>

                      {/* Actions: View / Print Horizontal Credencial or Vertical Crachá */}
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {/* Edit Member & Card Button */}
                          <button
                            type="button"
                            onClick={() => openCardModal(m, 'horizontal', true)}
                            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 border border-amber-300 text-amber-950 text-[11px] font-bold transition-all cursor-pointer shadow-2xs"
                            title="Editar dados da credencial e membro"
                          >
                            <Edit3 className="h-3.5 w-3.5 text-amber-700" />
                            <span className="hidden sm:inline">Editar</span>
                          </button>

                          {/* Horizontal Credencial Button */}
                          <button
                            type="button"
                            onClick={() => openCardModal(m, 'horizontal', false)}
                            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 text-[11px] font-bold transition-all cursor-pointer"
                            title="Ver Credencial Horizontal Oficial"
                          >
                            <CreditCard className="h-3.5 w-3.5 text-amber-600" />
                            <span className="hidden sm:inline">Credencial</span>
                          </button>

                          {/* Vertical Crachá Button (Exclusive / Recommended for Officers) */}
                          <button
                            type="button"
                            onClick={() => openCardModal(m, 'vertical_cracha', false)}
                            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                              isOfficer
                                ? 'bg-church-navy hover:bg-church-navy/90 text-white shadow-xs'
                                : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                            }`}
                            title="Ver Crachá Vertical de Portaria / Eventos"
                          >
                            <Award className={`h-3.5 w-3.5 ${isOfficer ? 'text-amber-400' : 'text-slate-500'}`} />
                            <span className="hidden sm:inline">Crachá Vertical</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Embedded Member Card Modal */}
      {selectedMember && (
        <MemberIDCardModal
          member={selectedMember}
          onClose={() => setSelectedMember(null)}
          canUploadPhoto={true}
          canEdit={true}
          currentUserRole={role}
          currentUserEmail={auth.currentUser?.email}
          initialMode={modalMode}
          initialEditMode={modalInitialEdit}
          onPhotoUpdated={(memberId, newPhoto) => {
            setMembers(prev => prev.map(m => m.id === memberId ? { ...m, photoUrl: newPhoto } : m));
            if (selectedMember?.id === memberId) {
              setSelectedMember(prev => prev ? { ...prev, photoUrl: newPhoto } : null);
            }
          }}
          onMemberUpdated={(updated) => {
            setMembers(prev => prev.map(m => m.id === updated.id ? { ...m, ...updated } : m));
            setSelectedMember(prev => prev ? { ...prev, ...updated } : null);
          }}
        />
      )}
    </div>
  );
}
