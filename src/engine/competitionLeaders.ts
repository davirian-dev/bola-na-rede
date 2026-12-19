// Líderes por competição: artilharia, assistências e chances criadas.
// Cada liga/copa/estadual/continental tem seu ranking próprio — o corte de
// armazenamento guarda a UNIÃO dos tops (gols + assists + chances), senão o
// garçom com poucos gols sumia da lista cortada só por gol.
import { TopScorer } from '@/types/game';

export type LeaderMetric = 'goals' | 'assists' | 'chancesCreated';

export const LEADER_METRICS: { key: LeaderMetric; label: string; short: string }[] = [
  { key: 'goals', label: 'Artilharia', short: 'Gols' },
  { key: 'assists', label: 'Assistências', short: 'Assists' },
  { key: 'chancesCreated', label: 'Chances criadas', short: 'Chances' },
];

const metricValue = (row: TopScorer, metric: LeaderMetric) => row[metric] ?? 0;

/** Ranking de uma métrica: valor desc, desempate pelas outras métricas e nome. */
export function leadersBy(rows: TopScorer[], metric: LeaderMetric, limit = 10): TopScorer[] {
  const others = LEADER_METRICS.map((m) => m.key).filter((k) => k !== metric);
  return rows
    .filter((r) => metricValue(r, metric) > 0)
    .sort((a, b) =>
      metricValue(b, metric) - metricValue(a, metric)
      || metricValue(b, others[0]) - metricValue(a, others[0])
      || metricValue(b, others[1]) - metricValue(a, others[1])
      || a.matches - b.matches
      || a.playerName.localeCompare(b.playerName))
    .slice(0, limit);
}

/**
 * Corte de armazenamento: união do top `perMetric` de cada métrica.
 * Garante que líder de assistência/chances nunca é apagado pelo corte de gols.
 */
export function trimLeaders(rows: TopScorer[], perMetric = 20): TopScorer[] {
  const keep = new Map<string, TopScorer>();
  for (const { key } of LEADER_METRICS) {
    for (const row of leadersBy(rows, key, perMetric)) keep.set(row.playerId, row);
  }
  return [...keep.values()].sort((a, b) => b.goals - a.goals || b.assists - a.assists);
}

/** UFs com dado de estadual, na ordem em que aparecem. */
export function estadualUfs(rows: TopScorer[]): string[] {
  const seen: string[] = [];
  for (const row of rows) {
    if (row.group && !seen.includes(row.group)) seen.push(row.group);
  }
  return seen;
}

/** Linhas de um estadual específico (sem UF = todas, p/ save antigo pooled). */
export function estadualRows(rows: TopScorer[], uf?: string): TopScorer[] {
  if (!uf) return rows;
  return rows.filter((r) => r.group === uf);
}
