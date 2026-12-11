import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { sendPushNotificationToMembers, normalizePersonName } from './pushSubscription';

// ---------------------------------------------------------------------------
// Escala de Limpeza & Cuidados do Templo — lógica compartilhada
// ---------------------------------------------------------------------------

export interface CleaningChecklistItem {
  id: string;
  area: string;
  task: string;
  completed: boolean;
  completedBy?: string;
}

export interface CleaningScheduleLike {
  date: string; // YYYY-MM-DD
  title: string;
  targetService: string;
  teamMembers?: string[];
  leaderName?: string; // (legado)
  areas?: string[];
  status?: string;
}

export const DEFAULT_CLEANING_AREAS = [
  'Altar e Púlpito',
  'Nave do Templo e Cadeiras',
  'Banheiros Masculino e Feminino',
  'Sala das Crianças / Kids',
  'Cabine de Som e Mídia',
  'Entrada / Calçada / Portaria',
  'Cozinha / Refeitório',
  'Bebedouros e Corredores'
];

export const DEFAULT_TASKS_BY_AREA: Record<string, string[]> = {
  'Altar e Púlpito': ['Varrer e passar pano no altar', 'Limpar púlpito e mesa de apoio', 'Aspirar ou organizar tapete'],
  'Nave do Templo e Cadeiras': ['Alinhar e higienizar cadeiras', 'Varrer e passar pano perfumado no piso', 'Recolher papéis e garrafas'],
  'Banheiros Masculino e Feminino': ['Lavar pias e vasos sanitários', 'Repor papel higiênico, toalha e sabonete', 'Esvaziar lixeiras e trocar sacos'],
  'Sala das Crianças / Kids': ['Organizar brinquedos e mesinhas', 'Higienizar tatame/colchonetes', 'Varrer e passar pano'],
  'Cabine de Som e Mídia': ['Tirar poeira das mesas e computadores', 'Organizar cabos e guardar microfones'],
  'Entrada / Calçada / Portaria': ['Varrer calçada e rampa de acesso', 'Limpar vidros e portas de entrada'],
  'Cozinha / Refeitório': ['Lavar louças e secar bancadas', 'Esvaziar lixeiras', 'Limpar fogão e geladeira'],
  'Bebedouros e Corredores': ['Higienizar torneiras dos bebedouros', 'Limpar pingadeiras e piso ao redor']
};

export const WEEKDAYS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const WEEKDAYS_FULL = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];

/** Equipe encarregada da escala (escalas antigas que só tinham "líder" mostram o líder como equipe) */
export function getScheduleTeam(s: CleaningScheduleLike): string[] {
  const team = (s.teamMembers || []).filter(Boolean);
  if (team.length > 0) return team;
  return s.leaderName ? [s.leaderName] : [];
}

/** "Ana, Pedro ,  Maria" -> ["Ana", "Pedro", "Maria"] (sem repetidos) */
export function parseTeamInput(input: string): string[] {
  const seen = new Set<string>();
  return (input || '')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean)
    .filter(n => {
      const k = normalizePersonName(n);
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
}

/** Gera o checklist de tarefas a partir das áreas escolhidas */
export function buildChecklist(areas: string[], seed: string | number = Date.now()): CleaningChecklistItem[] {
  const items: CleaningChecklistItem[] = [];
  areas.forEach(area => {
    const tasks = DEFAULT_TASKS_BY_AREA[area] || [`Higienizar e organizar ${area}`];
    tasks.forEach((task, i) => {
      items.push({ id: `${area}-${i}-${seed}`, area, task, completed: false });
    });
  });
  return items;
}

/** Todas as datas (YYYY-MM-DD) de um mês ("2026-12") que caem nos dias da semana escolhidos (0=domingo) */
export function datesInMonthForWeekdays(month: string, weekdays: number[]): string[] {
  const [y, m] = month.split('-').map(Number);
  if (!y || !m) return [];
  const result: string[] = [];
  const daysInMonth = new Date(y, m, 0).getDate();
  for (let d = 1; d <= daysInMonth; d++) {
    const date = new Date(y, m - 1, d);
    if (weekdays.includes(date.getDay())) {
      result.push(`${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`);
    }
  }
  return result;
}

export function weekdayOf(dateStr: string): number {
  return new Date(dateStr + 'T00:00:00').getDay();
}

export function monthLabel(month: string): string {
  try {
    const raw = format(new Date(month + '-01T00:00:00'), "MMMM 'de' yyyy", { locale: ptBR });
    return raw.charAt(0).toUpperCase() + raw.slice(1);
  } catch {
    return month;
  }
}

function shortDateLabel(dateStr: string): string {
  try {
    return format(new Date(dateStr + 'T00:00:00'), "EEE dd/MM", { locale: ptBR }).replace('.', '');
  } catch {
    return dateStr;
  }
}

/**
 * Envia UMA notificação por pessoa, listando todas as datas em que ela foi escalada.
 * entries: [{ date, service, team }]
 */
export async function notifyCleaningTeams(
  entries: Array<{ date: string; service: string; team: string[] }>,
  members: Array<{ name: string; email?: string }>
): Promise<number> {
  // nome normalizado -> { nome original, datas }
  const byPerson = new Map<string, { name: string; items: Array<{ date: string; service: string }> }>();
  entries.forEach(e => {
    e.team.forEach(name => {
      const key = normalizePersonName(name);
      if (!key) return;
      if (!byPerson.has(key)) byPerson.set(key, { name, items: [] });
      byPerson.get(key)!.items.push({ date: e.date, service: e.service });
    });
  });

  const emailByName = new Map<string, string>();
  members.forEach(m => {
    if (m.email) emailByName.set(normalizePersonName(m.name), m.email);
  });

  let sent = 0;
  for (const [key, person] of byPerson) {
    const items = person.items.sort((a, b) => a.date.localeCompare(b.date));
    let body: string;
    if (items.length === 1) {
      const raw = format(new Date(items[0].date + 'T00:00:00'), "EEEE, dd 'de' MMMM", { locale: ptBR });
      body = `${raw.charAt(0).toUpperCase() + raw.slice(1)} • ${items[0].service}. Toque para ver a escala e as áreas.`;
    } else {
      body = `Suas datas: ${items.map(i => shortDateLabel(i.date)).join(', ')}. Toque para ver a escala completa.`;
    }
    const email = emailByName.get(key);
    const res = await sendPushNotificationToMembers({
      title: '🧹 Você foi escalado(a) para a limpeza',
      body,
      url: '/admin/manutencao',
      category: 'escala',
      targetPeople: { emails: email ? [email] : [], names: [person.name] }
    });
    sent += res.sentCount || 0;
  }
  return sent;
}

/** PDF da escala de um mês ("2026-12"), em ordem de data */
export async function downloadMonthlyCleaningPDF(schedules: CleaningScheduleLike[], month: string) {
  const [{ default: jsPDF }, { default: autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable')
  ]);

  const list = schedules
    .filter(s => s.date?.startsWith(month) && s.status !== 'Cancelada')
    .sort((a, b) => a.date.localeCompare(b.date));

  const docPdf = new jsPDF();
  const pageWidth = docPdf.internal.pageSize.getWidth();

  // Cabeçalho
  docPdf.setFillColor(11, 27, 45);
  docPdf.rect(0, 0, pageWidth, 34, 'F');
  docPdf.setTextColor(212, 175, 55);
  docPdf.setFontSize(10);
  docPdf.text('AD BOAS NOVAS • TENDA DA PROMESSA', pageWidth / 2, 11, { align: 'center' });
  docPdf.setTextColor(255, 255, 255);
  docPdf.setFontSize(18);
  docPdf.text('Escala de Limpeza do Templo', pageWidth / 2, 21, { align: 'center' });
  docPdf.setFontSize(11);
  docPdf.text(monthLabel(month), pageWidth / 2, 29, { align: 'center' });

  if (list.length === 0) {
    docPdf.setTextColor(100);
    docPdf.setFontSize(11);
    docPdf.text('Nenhuma escala cadastrada para este mês.', pageWidth / 2, 50, { align: 'center' });
  } else {
    autoTable(docPdf, {
      startY: 42,
      head: [['Data', 'Dia', 'Culto / Evento', 'Equipe Encarregada', 'Áreas']],
      body: list.map(s => [
        format(new Date(s.date + 'T00:00:00'), 'dd/MM'),
        WEEKDAYS_FULL[weekdayOf(s.date)],
        s.targetService || s.title,
        getScheduleTeam(s).join(', ') || 'A definir',
        (s.areas || []).join(', ')
      ]),
      headStyles: { fillColor: [11, 27, 45], textColor: [212, 175, 55], fontStyle: 'bold' },
      alternateRowStyles: { fillColor: [245, 247, 250] },
      styles: { fontSize: 9, cellPadding: 3, valign: 'middle' },
      columnStyles: {
        0: { cellWidth: 16, fontStyle: 'bold' },
        1: { cellWidth: 26 },
        2: { cellWidth: 38 },
        3: { cellWidth: 55, fontStyle: 'bold' },
        4: { fontSize: 7.5, textColor: [90, 100, 115] }
      }
    });
  }

  const finalY = (docPdf as any).lastAutoTable?.finalY ?? 60;
  docPdf.setFontSize(9);
  docPdf.setTextColor(120);
  docPdf.text('"Pois um dia nos teus átrios vale mais que mil." — Salmos 84:10', pageWidth / 2, finalY + 12, { align: 'center' });
  docPdf.setFontSize(8);
  docPdf.text(`Gerado em ${format(new Date(), 'dd/MM/yyyy HH:mm')}`, pageWidth / 2, finalY + 18, { align: 'center' });

  docPdf.save(`Escala_Limpeza_${month}.pdf`);
}
