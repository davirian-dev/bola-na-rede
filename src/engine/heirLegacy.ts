// Herança de carreira: filho entra no lugar do pai aposentado (dinastia).
// Genes = potencial + atributos fortes do pai; fama = reputação inicial;
// dinheiro = parte do patrimônio. Escolha do jogador, nunca automática.
import type { PlayerAttributes, PlayerCareerProfile } from '@/types/game';

export interface HeirInheritance {
  suggestedName: string;
  surname: string;
  age: number;
  inheritedMoney: number;
  startingReputation: number;
  potential: number;
  attributeBoosts: Partial<Record<keyof PlayerAttributes, number>>;
  legacyLabel: string;
}

const GENE_ATTRS: (keyof PlayerAttributes)[] = [
  'pace', 'dribbling', 'finishing', 'shooting', 'passing', 'playmaker',
  'defending', 'tackling', 'heading', 'crossing', 'attacking', 'positioning', 'elasticity',
];

export function buildHeirInheritance(
  parent: Pick<PlayerCareerProfile, 'name' | 'overall' | 'potential' | 'bankBalance' | 'reputation' | 'attributes' | 'family'>,
  trophiesCount: number,
  rng: () => number = Math.random,
): HeirInheritance {
  const parts = parent.name.trim().split(/\s+/);
  const surname = parts.length > 1 ? parts[parts.length - 1] : parts[0];
  const child = (parent.family || []).find((f) => f.relationship === 'filho' || f.relationship === 'filha');
  // Genes: os 3 atributos mais fortes do pai viram vantagem inicial do filho.
  const top = GENE_ATTRS
    .map((k) => ({ k, v: (parent.attributes[k] as number) || 50 }))
    .sort((a, b) => b.v - a.v)
    .slice(0, 3);
  const attributeBoosts: HeirInheritance['attributeBoosts'] = {};
  top.forEach(({ k, v }, i) => {
    attributeBoosts[k] = Math.max(2, Math.min(7, Math.round((v - 60) / 6) + (3 - i)));
  });
  // Regressão à média + variação genética (-6..+6): filho de craque pode
  // não vingar e filho de jogador comum pode surpreender. Sem piso inflado,
  // senão a dinastia vira fábrica infinita de craque.
  const base = parent.potential * 0.45 + parent.overall * 0.35 + 68 * 0.2;
  const variation = Math.round((rng() * 2 - 1) * 6);
  const potential = Math.max(62, Math.min(97,
    Math.round(base) + Math.min(3, trophiesCount) + variation));
  return {
    suggestedName: child?.name || `Filho ${surname}`,
    surname,
    age: 16,
    // 30% do patrimônio vira estrutura do filho (o resto fica com a família).
    inheritedMoney: Math.round(Math.max(5000, (parent.bankBalance || 0) * 0.3)),
    startingReputation: Math.max(15, Math.min(62,
      Math.round(12 + parent.reputation * 0.38 + trophiesCount * 2))),
    potential,
    attributeBoosts,
    legacyLabel: trophiesCount > 0
      ? `Filho de lenda: ${trophiesCount} título(s) na família ${surname}`
      : `Nova geração da família ${surname}`,
  };
}

export interface LegacyManagerOffer { clubId: string; clubName: string; division: string; reason: string }

/** Legado abre portas de técnico: casa sempre, resto pelo tamanho da lenda. */
export function legacyManagerOffers(
  parent: Pick<PlayerCareerProfile, 'clubId' | 'overall' | 'reputation'>,
  trophiesCount: number,
  clubs: Record<string, { id: string; name: string; division: string; reputation: number; isNationalTeam?: boolean }>,
): LegacyManagerOffer[] {
  const score = parent.reputation + trophiesCount * 6 + Math.max(0, parent.overall - 60);
  const rank: Record<string, number> = { D: 1, C: 2, B: 3, A: 4, EUROPA: 5 };
  const maxRank = score >= 110 ? 4 : score >= 80 ? 3 : score >= 55 ? 2 : 1;
  const home = clubs[parent.clubId];
  const others = Object.values(clubs)
    .filter((c) => c.id !== parent.clubId && !c.isNationalTeam && (rank[c.division] ?? 9) <= maxRank)
    .sort((a, b) => (rank[b.division] ?? 0) - (rank[a.division] ?? 0) || b.reputation - a.reputation)
    .slice(0, 2);
  const offers: LegacyManagerOffer[] = [];
  if (home) offers.push({ clubId: home.id, clubName: home.name, division: home.division, reason: 'Sua casa: a torcida pediu você no banco' });
  others.forEach((c) => offers.push({ clubId: c.id, clubName: c.name, division: c.division, reason: `Legado de ${trophiesCount} título(s) e reputação ${parent.reputation}` }));
  return offers;
}

/** Manchetes da sombra do pai: comparações ao longo da carreira do filho. */
export function dynastyShadowHeadline(
  childName: string, parentName: string, childGoals: number, parentGoals: number,
): { headline: string; body: string } | null {
  if (parentGoals <= 0) return null;
  const ratio = childGoals / parentGoals;
  if (childGoals >= parentGoals) return {
    headline: `${childName} supera o pai: ${childGoals} gols contra ${parentGoals} de ${parentName}!`,
    body: 'A sombra virou luz própria. A dinastia tem um novo maior nome.',
  };
  if (ratio >= 0.75) return {
    headline: `Na cola do pai: ${childName} já tem ${childGoals} dos ${parentGoals} gols de ${parentName}`,
    body: 'A comparação que perseguia o garoto agora trabalha a favor dele.',
  };
  if (ratio >= 0.4) return {
    headline: `Sombra do pai: ${childName} chega a ${childGoals} gols, caminho de ${parentName} ainda longe`,
    body: `O pai fez ${parentGoals}. A torcida cobra, o sobrenome pesa.`,
  };
  if (childGoals >= 10) return {
    headline: `${childName} marca o 10º gol e ouve o coro: "o pai faria mais"`,
    body: `Comparado a ${parentName} (${parentGoals} gols) desde a base, o herdeiro segue provando.`,
  };
  return null;
}
