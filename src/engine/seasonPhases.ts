// Fases reais da temporada de 48 semanas + férias na virada.
import type { Player } from '@/types/game';
import { isTransferWindowOpen } from './economyRules';

export type SeasonPhaseId = 'pre_temporada'|'janela_inicio'|'temporada'|'janela_meio'|'reta_final'|'decisao'|'ferias';
export interface SeasonPhase { id: SeasonPhaseId; label: string; monthLabel: string; transferWindowOpen: boolean; description: string; }

const MONTHS = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];

/** Semana 1 ≈ janeiro; 48 semanas ≈ ano brasileiro (estaduais→Brasileirão→finais). */
export function seasonPhaseForWeek(week: number): SeasonPhase {
  const w = Math.max(1, Math.min(49, Math.floor(week || 1)));
  const monthLabel = MONTHS[Math.min(11, Math.floor((w - 1) / 4))];
  const open = isTransferWindowOpen(w);
  if (w > 48) return { id:'ferias', label:'Férias e pré-temporada', monthLabel:'Dezembro/Janeiro', transferWindowOpen:false, description:'Descanso, recuperação de lesão e reapresentação.' };
  if (w <= 2) return { id:'pre_temporada', label:'Pré-temporada + janela aberta', monthLabel, transferWindowOpen:true, description:'Reapresentação, testes físicos e reforços.' };
  if (w <= 6) return { id:'janela_inicio', label:'Início de temporada + janela aberta', monthLabel, transferWindowOpen:true, description:'Primeiras rodadas e mercado aberto.' };
  if (w >= 22 && w <= 26) return { id:'janela_meio', label:'Janela do meio da temporada', monthLabel, transferWindowOpen:true, description:'Reforços e saídas no meio do ano.' };
  if (w >= 44) return { id:'decisao', label:'Finais e decisão', monthLabel, transferWindowOpen:false, description:'Títulos, acesso, rebaixamento e prêmios.' };
  if (w >= 38) return { id:'reta_final', label:'Reta final', monthLabel, transferWindowOpen:false, description:'Pontos que decidem a temporada.' };
  return { id:'temporada', label:'Temporada em andamento', monthLabel, transferWindowOpen:open, description:'Rodadas, copas e evolução do elenco.' };
}

export function nextTransferWindowLabel(week: number): string {
  if (isTransferWindowOpen(week)) return 'Janela aberta agora';
  if (week < 22) return `Próxima janela: semana 22 (faltam ${22-week})`;
  return `Próxima janela: semana 1 da próxima temporada (faltam ${48-week+1})`;
}

/** Férias: energia/moral sobem, lesão longa encurta 2 semanas (nunca cura milagre). */
export function applyVacationToPlayer<T extends Player>(player: T): T {
  const injuryWeeks = Math.max(0, (player.injuryWeeks ?? 0) - 2);
  return { ...player, energy: Math.min(100, Math.max(88, (player.energy ?? 75) + 28)),
    morale: Math.min(100, (player.morale ?? 70) + 8), injuryWeeks,
    isInjured: injuryWeeks > 0 ? player.isInjured : false,
    yellowAccumulation: 0, suspensionMatches: 0, isSuspended: false };
}
