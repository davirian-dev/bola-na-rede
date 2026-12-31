// Modo Treinador profundo — treino semanal, coletiva, base/olheiro e estádio.
// Lógica pura determinística; UI em ManagerDeepModal, estado no gameStore.
import { seededRng } from './momentPhysics';

export type TrainingFocus = 'fisico' | 'tatico' | 'bola-parada' | 'moral';
export const TRAINING_FOCUSES: { id: TrainingFocus; name: string; icon: string; gain: string; cost: string }[] = [
  { id: 'fisico', name: 'Físico', icon: '🏃', gain: 'Fôlego e pressão até o fim', cost: 'Cansaço: risco de lesão sobe' },
  { id: 'tatico', name: 'Tático', icon: '🧠', gain: 'Entrosamento e jogada ensaiada', cost: 'Moral cai se repetir demais' },
  { id: 'bola-parada', name: 'Bola parada', icon: '🎯', gain: 'Falta/escanteio vira arma', cost: 'Menos tempo de jogo corrido' },
  { id: 'moral', name: 'Moral / resenha', icon: '🤝', gain: 'Vestiário unido e confiança', cost: 'Intensidade menor na semana' },
];
export interface TrainingOutcome { entrosamento: number; morale: number; injuryRisk: number; setPiece: number; message: string; }
export function weeklyTrainingOutcome(focus: TrainingFocus, repeatWeeks: number, ctLevel: number): TrainingOutcome {
  const ct = Math.max(1, Math.min(5, ctLevel));
  const repeatPenalty = Math.min(3, Math.max(0, repeatWeeks - 1));
  switch (focus) {
    case 'fisico': return { entrosamento: 1, morale: -1 - repeatPenalty, injuryRisk: 8 - ct, setPiece: 0, message: 'Semana puxada: time voando, mas o DM fica de olho.' };
    case 'tatico': return { entrosamento: 3 + ct - repeatPenalty, morale: -repeatPenalty, injuryRisk: 2, setPiece: 1, message: 'Prancheta assimilada: jogada ensaiada pronta.' };
    case 'bola-parada': return { entrosamento: 1, morale: 0, injuryRisk: 1, setPiece: 4 + ct, message: 'Escanteio ensaiado até sair gol no treino.' };
    case 'moral': return { entrosamento: 2, morale: 5 - repeatPenalty, injuryRisk: 0, setPiece: 0, message: 'Churrasco do elenco: vestiário fechado com o treinador.' };
  }
}

export interface ManagerPressQuestion { id: string; question: string; choices: { label: string; board: number; fans: number; morale: number; media: number; consequence: string }[]; }
export const MANAGER_PRESS: ManagerPressQuestion[] = [
  { id: 'derrota', question: 'Derrota dura. A culpa é sua, professor?', choices: [
    { label: 'Assumir a culpa', board: 2, fans: 3, morale: 4, media: 2, consequence: 'Elenco te protege, torcida respeita a postura.' },
    { label: 'Cobrar o elenco em público', board: 1, fans: 1, morale: -6, media: 3, consequence: 'Manchete forte, vestiário rachado.' },
    { label: 'Culpar a arbitragem', board: -2, fans: 4, morale: 1, media: -3, consequence: 'Torcida compra a briga, diretoria fica tensa.' } ] },
  { id: 'base', question: 'Vai dar chance pra molecada da base?', choices: [
    { label: 'Prometer minutos pros jovens', board: 1, fans: 5, morale: 2, media: 3, consequence: 'Base motivada e torcida empolgada.' },
    { label: 'Só quem estiver pronto joga', board: 3, fans: -1, morale: 0, media: 1, consequence: 'Diretoria aprova a cautela.' } ] },
  { id: 'mercado', question: 'Precisa de reforço caro pra brigar por título?', choices: [
    { label: 'Pedir investimento', board: -3, fans: 4, morale: -2, media: 2, consequence: 'Torcida pressiona, diretoria cobra resultado.' },
    { label: 'Valorizar o elenco atual', board: 3, fans: 0, morale: 5, media: 1, consequence: 'Vestiário se sente prestigiado.' } ] },
];
export function pressQuestionForWeek(seed: string, week: number): ManagerPressQuestion {
  const rng = seededRng(`coletiva-treinador-${seed}-${week}`);
  return MANAGER_PRESS[Math.floor(rng() * MANAGER_PRESS.length)];
}

export interface YouthProspect { id: string; name: string; age: number; position: string; overall: number; potential: number; note: string; }
const YOUTH_NAMES = ['Kayque', 'Enzo', 'Rian', 'Théo', 'Miguel', 'Davi', 'Gael', 'Arthur', 'Heitor', 'Bernardo', 'Samuel', 'Levi'];
const POSITIONS = ['ATA', 'MEI', 'VOL', 'ZAG', 'LD', 'LE', 'GOL', 'PE', 'PD'];
export function scoutReport(seed: string, week: number, scoutingLevel: number): YouthProspect[] {
  const rng = seededRng(`olheiro-${seed}-${week}`);
  const count = 2 + Math.min(3, Math.max(0, scoutingLevel - 1));
  return Array.from({ length: count }, (_, i) => {
    const overall = Math.round(52 + rng() * 18 + scoutingLevel * 1.5);
    const potential = Math.min(94, overall + Math.round(8 + rng() * 22));
    return {
      id: `base-${seed}-${week}-${i}`,
      name: `${YOUTH_NAMES[Math.floor(rng() * YOUTH_NAMES.length)]} ${['da Quadra', 'do Bairro', 'da Praia', 'do Terrão'][Math.floor(rng() * 4)]}`,
      age: 15 + Math.floor(rng() * 5),
      position: POSITIONS[Math.floor(rng() * POSITIONS.length)],
      overall, potential,
      note: potential >= 85 ? 'Olheiro crava: joia rara, proteger contrato.' : potential >= 75 ? 'Bom projeto de Sub-20, merece minutos.' : 'Completar elenco da base e observar.',
    };
  });
}

export type StadiumArea = 'arquibancada' | 'gramado' | 'iluminacao' | 'ct' | 'base' | 'medicina' | 'marketing';
export const STADIUM_AREAS: { id: StadiumArea; name: string; icon: string; benefit: string }[] = [
  { id: 'arquibancada', name: 'Arquibancada / capacidade', icon: '🏟️', benefit: 'Mais bilheteria e pressão da torcida' },
  { id: 'gramado', name: 'Gramado', icon: '🌱', benefit: 'Jogo mais bonito, menos lesão' },
  { id: 'iluminacao', name: 'Iluminação', icon: '💡', benefit: 'Jogo à noite e TV valoriza' },
  { id: 'ct', name: 'CT / treino', icon: '🏋️', benefit: 'Treino rende mais' },
  { id: 'base', name: 'Base / Sub-20', icon: '🌱', benefit: 'Revela jogador melhor' },
  { id: 'medicina', name: 'Medicina', icon: '🏥', benefit: 'Recuperação rápida, menos desfalque' },
  { id: 'marketing', name: 'Marketing / loja', icon: '🛍️', benefit: 'Loja e patrocínio rendem mais' },
];
export type StadiumLevels = Record<StadiumArea, number>;
export const DEFAULT_STADIUM: StadiumLevels = { arquibancada: 1, gramado: 1, iluminacao: 1, ct: 1, base: 1, medicina: 1, marketing: 1 };
export function stadiumTier(levels: StadiumLevels): { name: string; icon: string; capacity: number } {
  const total = Object.values(levels).reduce((a, b) => a + b, 0);
  if (total >= 30) return { name: 'Arena moderna', icon: '🏟️', capacity: 45000 };
  if (total >= 22) return { name: 'Estádio da cidade', icon: '🏟️', capacity: 28000 };
  if (total >= 15) return { name: 'Campo arrumado', icon: '🌱', capacity: 15000 };
  if (total >= 10) return { name: 'Campo da comunidade', icon: '🏘️', capacity: 6000 };
  return { name: 'Campo de terra da favela', icon: '🟤', capacity: 1800 };
}
export function upgradeCost(level: number): number {
  return Math.round(250000 * Math.pow(1.9, Math.max(0, level - 1)));
}
export function stadiumEconomics(levels: StadiumLevels, ticketPrice: number, fansConfidence: number): { capacity: number; attendance: number; ticketRevenue: number; maintenance: number; net: number } {
  const tier = stadiumTier(levels);
  const occupancy = Math.max(0.25, Math.min(0.98, 0.35 + fansConfidence / 160 + levels.arquibancada * 0.03 - Math.max(0, ticketPrice - 40) / 220));
  const attendance = Math.round(tier.capacity * occupancy);
  const ticketRevenue = Math.round(attendance * ticketPrice * (1 + levels.marketing * 0.06));
  const maintenance = Math.round(Object.values(levels).reduce((a, b) => a + b, 0) * 18000);
  return { capacity: tier.capacity, attendance, ticketRevenue, maintenance, net: ticketRevenue - maintenance };
}
