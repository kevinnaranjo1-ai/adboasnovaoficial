import { useEffect, useMemo, useState } from 'react';
import { collection, doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { format, addMonths } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { CalendarRange, X, Wand2, Users, AlertTriangle, Loader2, Bell } from 'lucide-react';
import { db } from '../../lib/firebase';
import { normalizePersonName } from '../../lib/pushSubscription';
import {
  DEFAULT_CLEANING_AREAS,
  WEEKDAYS,
  buildChecklist,
  datesInMonthForWeekdays,
  monthLabel,
  notifyCleaningTeams,
  parseTeamInput,
  weekdayOf
} from '../../lib/cleaning';

interface Props {
  open: boolean;
  onClose: () => void;
  members: Array<{ id: string; name: string; email?: string }>;
  /** datas (YYYY-MM-DD) que já têm escala, para não duplicar */
  existingDates: Set<string>;
  onCreated?: (count: number, month: string) => void;
}

interface Row {
  date: string;
  service: string;
  teamInput: string;
  include: boolean;
  exists: boolean;
}

const DEFAULT_SERVICE_BY_WEEKDAY: Record<number, string> = {
  0: 'Culto de Domingo',
  1: 'Culto de Segunda',
  2: 'Culto de Terça',
  3: 'Culto de Ensino (Quarta)',
  4: 'Culto de Quinta',
  5: 'Culto de Oração (Sexta)',
  6: 'Culto de Sábado'
};

function defaultMonth(): string {
  const now = new Date();
  // depois do dia 20, sugere o mês seguinte
  return format(now.getDate() > 20 ? addMonths(now, 1) : now, 'yyyy-MM');
}

export default function MonthlyScheduleGenerator({ open, onClose, members, existingDates, onCreated }: Props) {
  const [month, setMonth] = useState(defaultMonth);
  const [weekdays, setWeekdays] = useState<number[]>([0, 3]);
  const [serviceByWeekday, setServiceByWeekday] = useState<Record<number, string>>(DEFAULT_SERVICE_BY_WEEKDAY);
  const [areas, setAreas] = useState<string[]>(['Altar e Púlpito', 'Nave do Templo e Cadeiras', 'Banheiros Masculino e Feminino']);
  const [teamsText, setTeamsText] = useState('');
  const [rows, setRows] = useState<Row[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const teams = useMemo(
    () => teamsText.split('\n').map(l => parseTeamInput(l)).filter(t => t.length > 0),
    [teamsText]
  );

  // Recalcula a prévia sempre que mês, dias, cultos ou equipes mudarem
  useEffect(() => {
    if (!open) return;
    const dates = datesInMonthForWeekdays(month, weekdays);
    let teamIdx = 0;
    setRows(
      dates.map(date => {
        const exists = existingDates.has(date);
        const team = !exists && teams.length > 0 ? teams[teamIdx++ % teams.length] : [];
        return {
          date,
          service: serviceByWeekday[weekdayOf(date)] || 'Culto',
          teamInput: team.join(', '),
          include: !exists,
          exists
        };
      })
    );
  }, [open, month, weekdays, serviceByWeekday, teams, existingDates]);

  if (!open) return null;

  const toggleWeekday = (d: number) =>
    setWeekdays(prev => (prev.includes(d) ? prev.filter(x => x !== d) : [...prev, d].sort()));

  const toggleArea = (a: string) =>
    setAreas(prev => (prev.includes(a) ? prev.filter(x => x !== a) : [...prev, a]));

  const addMemberToTeams = (name: string) => {
    if (!name) return;
    setTeamsText(prev => {
      const lines = prev.split('\n');
      const last = lines[lines.length - 1];
      const current = parseTeamInput(last);
      if (current.some(n => normalizePersonName(n) === normalizePersonName(name))) return prev;
      lines[lines.length - 1] = [...current, name].join(', ');
      return lines.join('\n');
    });
  };

  const selectedRows = rows.filter(r => r.include);
  const rowsMissingTeam = selectedRows.filter(r => parseTeamInput(r.teamInput).length === 0);

  const handleCreate = async () => {
    setError(null);
    if (selectedRows.length === 0) {
      setError('Nenhuma data selecionada.');
      return;
    }
    if (rowsMissingTeam.length > 0) {
      setError(`Defina a equipe para todas as datas (${rowsMissingTeam.length} sem equipe).`);
      return;
    }
    if (areas.length === 0) {
      setError('Escolha pelo menos uma área de limpeza.');
      return;
    }

    setSaving(true);
    try {
      const batch = writeBatch(db);
      const entries: Array<{ date: string; service: string; team: string[] }> = [];
      selectedRows.forEach((r, i) => {
        const team = parseTeamInput(r.teamInput);
        const ref = doc(collection(db, 'cleaning_schedules'));
        batch.set(ref, {
          title: `Limpeza para ${r.service}`,
          date: r.date,
          targetService: r.service,
          teamMembers: team,
          areas,
          checklist: buildChecklist(areas, `${Date.now()}-${i}`),
          status: 'Agendada',
          observations: '',
          createdAt: serverTimestamp()
        });
        entries.push({ date: r.date, service: r.service, team });
      });
      await batch.commit();

      // Uma notificação por pessoa com todas as suas datas (não bloqueia o fechamento)
      notifyCleaningTeams(entries, members).catch(err => console.warn('[Escala do mês] Falha ao notificar:', err));

      onCreated?.(selectedRows.length, month);
      onClose();
    } catch (err: any) {
      console.error('[Escala do mês] Erro ao criar:', err);
      setError('Não foi possível criar as escalas. Verifique sua conexão e tente novamente.');
    } finally {
      setSaving(false);
    }
  };

  const inputCls = 'w-full px-3 py-2 rounded-xl border border-church-navy/20 text-sm focus:border-church-gold focus:outline-none';
  const labelCls = 'block text-xs font-bold text-church-navy uppercase tracking-wider mb-1.5';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-church-navy/60 p-3 backdrop-blur-sm sm:p-4">
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl">
        {/* Cabeçalho */}
        <div className="flex items-center justify-between border-b border-church-navy/10 px-5 py-4 sm:px-7">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-church-navy text-church-gold">
              <CalendarRange className="h-5 w-5" />
            </span>
            <div>
              <h3 className="font-serif text-xl font-bold text-church-navy">Gerar Escala do Mês</h3>
              <p className="text-xs text-church-navy/60">Crie todas as escalas de limpeza do mês de uma vez</p>
            </div>
          </div>
          <button onClick={onClose} className="rounded-xl p-2 text-church-navy/40 hover:bg-church-navy/5 hover:text-church-navy">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-7">
          {/* 1. Mês */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={labelCls}>1. Mês</label>
              <input type="month" value={month} onChange={e => setMonth(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>2. Dias de culto</label>
              <div className="flex flex-wrap gap-1.5">
                {WEEKDAYS.map((w, d) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => toggleWeekday(d)}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                      weekdays.includes(d) ? 'bg-church-navy text-white' : 'bg-church-navy/5 text-church-navy/60 hover:bg-church-navy/10'
                    }`}
                  >
                    {w.slice(0, 3)}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Nome do culto por dia */}
          {weekdays.length > 0 && (
            <div className="grid gap-2 sm:grid-cols-2">
              {weekdays.map(d => (
                <div key={d} className="flex items-center gap-2">
                  <span className="w-16 shrink-0 text-xs font-bold text-church-navy/60">{WEEKDAYS[d]}</span>
                  <input
                    type="text"
                    value={serviceByWeekday[d] || ''}
                    onChange={e => setServiceByWeekday(prev => ({ ...prev, [d]: e.target.value }))}
                    className={inputCls}
                    placeholder="Nome do culto"
                  />
                </div>
              ))}
            </div>
          )}

          {/* 3. Equipes em rodízio */}
          <div>
            <label className={labelCls}>
              3. Equipes em rodízio{' '}
              <span className="normal-case font-medium tracking-normal text-church-navy/50">(uma equipe por linha, nomes separados por vírgula)</span>
            </label>
            <textarea
              rows={4}
              value={teamsText}
              onChange={e => setTeamsText(e.target.value)}
              placeholder={'Equipe 1: Maria Souza, Ana Lima\nEquipe 2: Pedro Alves, João Costa\nEquipe 3: ...'}
              className={`${inputCls} font-medium leading-relaxed`}
            />
            <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
              {members.length > 0 && (
                <select
                  value=""
                  onChange={e => addMemberToTeams(e.target.value)}
                  className="flex-1 rounded-xl border border-dashed border-church-navy/25 bg-church-navy/[0.02] px-3 py-2 text-xs font-medium text-church-navy focus:border-church-gold focus:outline-none"
                >
                  <option value="">＋ Adicionar membro na última linha...</option>
                  {members.filter(m => m.name).map(m => (
                    <option key={m.id} value={m.name}>{m.name}</option>
                  ))}
                </select>
              )}
              <button
                type="button"
                onClick={() => setTeamsText(prev => (prev.trim() ? prev.replace(/\s+$/, '') + '\n' : prev))}
                className="rounded-xl bg-church-navy/5 px-3 py-2 text-xs font-bold text-church-navy hover:bg-church-navy/10"
              >
                Nova linha (próxima equipe)
              </button>
            </div>
            <p className="mt-1.5 flex items-center gap-1 text-[11px] text-church-navy/50">
              <Wand2 className="h-3 w-3" /> As equipes se revezam automaticamente nas datas. Você pode ajustar cada data abaixo.
            </p>
          </div>

          {/* 4. Áreas */}
          <div>
            <label className={labelCls}>4. Áreas de limpeza (para todas as datas)</label>
            <div className="flex flex-wrap gap-1.5">
              {DEFAULT_CLEANING_AREAS.map(a => (
                <button
                  key={a}
                  type="button"
                  onClick={() => toggleArea(a)}
                  className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition ${
                    areas.includes(a) ? 'bg-church-navy text-white' : 'bg-church-navy/5 text-church-navy/60 hover:bg-church-navy/10'
                  }`}
                >
                  {a}
                </button>
              ))}
            </div>
          </div>

          {/* 5. Prévia */}
          <div>
            <label className={labelCls}>
              5. Prévia — {monthLabel(month)} ({selectedRows.length} {selectedRows.length === 1 ? 'data' : 'datas'})
            </label>
            {rows.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-church-navy/20 p-6 text-center text-sm text-church-navy/50">
                Escolha o mês e os dias de culto.
              </p>
            ) : (
              <ul className="divide-y divide-church-navy/5 rounded-2xl border border-church-navy/10">
                {rows.map((r, idx) => (
                  <li key={r.date} className={`flex flex-col gap-2 p-3 sm:flex-row sm:items-center ${!r.include ? 'opacity-50' : ''}`}>
                    <label className="flex w-full shrink-0 items-center gap-2 sm:w-44">
                      <input
                        type="checkbox"
                        checked={r.include}
                        onChange={e => setRows(prev => prev.map((x, i) => (i === idx ? { ...x, include: e.target.checked } : x)))}
                        className="h-4 w-4 accent-church-navy"
                      />
                      <span className="text-sm font-bold capitalize text-church-navy">
                        {format(new Date(r.date + 'T00:00:00'), 'EEE dd/MM', { locale: ptBR }).replace('.', '')}
                      </span>
                      {r.exists && (
                        <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[9px] font-bold uppercase text-amber-800" title="Já existe uma escala nesta data">
                          já existe
                        </span>
                      )}
                    </label>
                    <span className="hidden w-40 shrink-0 truncate text-xs text-church-navy/60 sm:block">{r.service}</span>
                    <div className="relative flex-1">
                      <Users className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-church-navy/30" />
                      <input
                        type="text"
                        value={r.teamInput}
                        disabled={!r.include}
                        onChange={e => setRows(prev => prev.map((x, i) => (i === idx ? { ...x, teamInput: e.target.value } : x)))}
                        placeholder="Equipe encarregada"
                        className={`w-full rounded-xl border py-2 pl-8 pr-3 text-sm focus:border-church-gold focus:outline-none ${
                          r.include && parseTeamInput(r.teamInput).length === 0 ? 'border-red-300 bg-red-50/40' : 'border-church-navy/15'
                        }`}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {error && (
            <p className="flex items-center gap-2 rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              <AlertTriangle className="h-4 w-4 shrink-0" /> {error}
            </p>
          )}
        </div>

        {/* Rodapé */}
        <div className="flex flex-col gap-3 border-t border-church-navy/10 bg-church-navy/[0.02] px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-7">
          <p className="flex items-center gap-1.5 text-[11px] text-church-navy/60">
            <Bell className="h-3.5 w-3.5 text-church-gold" />
            Cada membro recebe 1 notificação com todas as suas datas.
          </p>
          <div className="flex gap-2">
            <button onClick={onClose} className="rounded-xl px-4 py-2.5 text-sm font-bold text-church-navy/70 hover:bg-church-navy/5">
              Cancelar
            </button>
            <button
              onClick={handleCreate}
              disabled={saving || selectedRows.length === 0}
              className="inline-flex items-center gap-2 rounded-xl bg-church-navy px-5 py-2.5 text-sm font-bold text-white shadow-md transition hover:bg-church-navy/90 disabled:opacity-50"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <CalendarRange className="h-4 w-4 text-church-gold" />}
              Criar {selectedRows.length} {selectedRows.length === 1 ? 'escala' : 'escalas'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
