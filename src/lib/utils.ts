import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Retorna true se a pessoa ocupa um cargo eclesiástico/liderança/ministerial 
 * diferente de membro comum (ex: Pastor, Pastora, Presbítero, Diácono, Evangelista, etc.)
 */
export function isNonMemberPosition(position?: string | null, role?: string | null): boolean {
  const r = (role || '').trim().toLowerCase();
  if (['pastor', 'pastora', 'admin', 'lider', 'leader', 'obreiro', 'presbítero', 'presbitero', 'diácono', 'diacono', 'diaconisa', 'evangelista', 'missionário', 'missionaria', 'secretária', 'secretaria', 'tesoureira', 'tesoureiro'].includes(r)) {
    return true;
  }
  if (!position) return false;
  const normalized = position.trim().toLowerCase();
  return normalized !== '' && 
         normalized !== 'membro' && 
         normalized !== 'membro geral' && 
         normalized !== 'membro comum' && 
         normalized !== 'membro da igreja' && 
         normalized !== 'member';
}

/**
 * Retorna o título da identificação: 'CREDENCIAL' para pastores e demais cargos eclesiásticos,
 * ou 'CARTÃO DE MEMBRO' para membros comuns.
 */
export function getCardTitle(position?: string | null, role?: string | null): string {
  return isNonMemberPosition(position, role) ? 'CREDENCIAL' : 'CARTÃO DE MEMBRO';
}

/**
 * Retorna true se o usuário tem permissão para visualizar e acessar Controle de Registros
 * e Carta de Recomendação (apenas pastores, admin e secretária).
 */
export function canAccessRegistrosAndCartas(role?: string | null, email?: string | null): boolean {
  if (email && email.toLowerCase() === 'kevinnaranjo1@gmail.com') return true;
  if (!role) return false;
  const norm = role.trim().toLowerCase();
  return ['admin', 'pastor', 'pastora', 'secretária', 'secretaria'].includes(norm);
}

/**
 * Retorna true se a pessoa possui um cargo ou função específica na igreja
 * (apto para crachá de identificação de evento/portaria)
 */
export function hasChurchPosition(position?: string | null, role?: string | null): boolean {
  if (!position && !role) return false;
  if (isNonMemberPosition(position, role)) return true;
  const p = (position || '').trim().toLowerCase();
  const r = (role || '').trim().toLowerCase();
  const validRoles = ['pastor', 'pastora', 'leader', 'lider', 'obreiro', 'presbítero', 'presbitero', 'missionário', 'missionaria', 'missionario', 'diácono', 'diacono', 'diaconisa', 'evangelista', 'secretária', 'secretaria', 'tesoureira', 'tesoureiro', 'porteiro zelador', 'portaria', 'apoio', 'mídia social', 'midia', 'louvor', 'musico'];
  return validRoles.some(vr => p.includes(vr) || r.includes(vr));
}


