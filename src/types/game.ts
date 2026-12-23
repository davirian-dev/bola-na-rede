// ==============================================================================
// BOLA NA REDE: CARREIRA - TYPINGS & GAME MODELING (src/types/game.ts)
// ==============================================================================

export type Position = 
  | 'GOL' // Goleiro
  | 'ZAG' // Zagueiro Central
  | 'LD'  // Lateral Direito
  | 'LE'  // Lateral Esquerdo
  | 'VOL' // Volante
  | 'MC'  // Meio-Campo Central
  | 'MEI' // Meia Ofensivo / Armador
  | 'PD'  // Ponta Direita
  | 'PE'  // Ponta Esquerda
  | 'ATA'; // Centroavante / Atacante

export type PlayerStyle = 
  | 'artilheiro' // Bônus em Finalização e Compostura
  | 'velocista'  // Bônus em Ritmo e Drible
  | 'maestro'    // Bônus em Passe e Visão de Jogo
  | 'paredao'    // Bônus em Defesa e Físico (ou Reflexos para GOL)
  | 'equilibrado';

export type TrainingFocus = 
  | 'finishing'  // Finalização e Compostura
  | 'pace'       // Ritmo e Drible
  | 'passing'    // Passe e Visão
  | 'defending'  // Defesa e Posicionamento
  | 'physical'   // Físico e Resistência
  | 'rest';      // Descanso (+Energia)

export interface PlayerAttributes {
  // 14 Atributos Oficiais de Jogo
  pace: number;         // 1. Velocidade
  dribbling: number;    // 2. Drible
  tackling: number;     // 3. Desarme
  defending: number;    // 4. Defesa
  attacking: number;    // 5. Ataque
  finishing: number;    // 6. Finalização
  passing: number;      // 7. Passe
  positioning: number;  // 8. Posicionamento
  heading: number;      // 9. Cabeceio
  crossing: number;     // 10. Cruzamento
  shooting: number;     // 11. Chute / Potência
  jumping: number;      // 12. Salto / Impulsão
  playmaker: number;    // 13. Armador / Visão
  elasticity: number;   // 14. Elasticidade (fundamental para goleiro)

  // Campos legados mantidos para retrocompatibilidade
  physical?: number;
  vision?: number;
  composure?: number;
  gkReflexes?: number;
  gkPositioning?: number;
  gkHandling?: number;
}

export type Gender = 'feminino' | 'masculino';

export interface Player {
  id: string;
  name: string;
  /** Lote 3A: NPC feminina joga junto nos mesmos clubes. Ausência = masculino (save antigo). */
  gender?: Gender;
  nickname?: string;
  age: number;
  position: Position;
  attributes: PlayerAttributes;
  overall: number;       // Calculado ponderadamente pela posição (0-99)
  potential: number;     // Potencial máximo de evolução (0-99)
  energy: number;        // 0-100
  morale: number;        // 0-100
  marketValue: number;   // Valor de mercado em R$
  wage: number;          // Salário semanal em R$
  contractWeeks: number; // Semanas restantes de contrato
  isYouth: boolean;      // Pertence à base Sub-20
  jerseyNumber?: number; // Número oficial da camisa
  isInjured?: boolean;   // Atleta no departamento médico
  isSuspended?: boolean; // Suspenso por cartões
  suspensionMatches?: number; // Jogos restantes de suspensão
  yellowAccumulation?: number; // Amarelos acumulados rumo ao 3º
  injuryType?: string; // Rótulo da lesão atual
  signatureTraits?: string[]; // Habilidades únicas de craques mundiais (Signature Traits)
  /** Onda B: fração de atributo acumulada no treino (0–<1 por atributo). */
  trainingProgress?: Record<string, number>;
  injuryWeeks?: number;
  stats?: {
    goals: number;
    assists: number;
    matches: number;
    averageRating: number;
  };
}

export type Division = 
  | 'A' 
  | 'B' 
  | 'C' 
  | 'D' 
  | 'EUROPA'
  | 'PL'            // Premier League (Inglaterra - Divisão A)
  | 'CHAMPIONSHIP'  // EFL Championship (Inglaterra - Divisão B)
  | 'LALIGA'        // La Liga EA Sports (Espanha - Divisão A)
  | 'SEGUNDA_ESP'   // La Liga Hypermotion (Espanha - Divisão B)
  | 'SERIE_A_ITA'   // Serie A Enilive (Itália - Divisão A)
  | 'SERIE_B_ITA'   // Serie BKT (Itália - Divisão B)
  | 'BUNDESLIGA'    // Bundesliga (Alemanha - Divisão A)
  | 'BUNDESLIGA_2'  // 2. Bundesliga (Alemanha - Divisão B)
  | 'LIGUE_1'       // Ligue 1 McDonald's (França - Divisão A)
  | 'LIGUE_2'       // Ligue 2 BKT (França - Divisão B)
  | 'MLS'           // Major League Soccer (EUA - Liga do Messi)
  | 'SAUDI_PRO'     // Saudi Pro League (Arábia Saudita - Liga do Cristiano Ronaldo)
  | 'PORTUGAL'      // Primeira Liga (Portugal)
  | 'HOLANDA'       // Eredivisie (Holanda)
  | 'ARGENTINA'     // Liga Profesional Argentina
  | 'MEXICO'        // Liga MX (México)
  | 'SELECOES'      // Seleções nacionais (Mundial)
  | 'MUNDO';        // Outros clubes famosos (Champions/Libertadores)

export type CompetitionType = 
  | 'serie_a' 
  | 'serie_b' 
  | 'serie_c' 
  | 'serie_d' 
  | 'sub_20' 
  | 'copa_brasil'
  | 'estadual'
  | 'champions_league'
  | 'premier_league'
  | 'championship'
  | 'la_liga'
  | 'segunda_division'
  | 'serie_a_ita'
  | 'serie_b_ita'
  | 'bundesliga'
  | 'bundesliga_2'
  | 'ligue_1'
  | 'ligue_2'
  | 'mls'
  | 'saudi_pro'
  | 'primeira_liga_pt'
  | 'eredivisie_nl'
  | 'argentina_primera'
  | 'liga_mx'
  | 'selecoes'
  | 'libertadores'
  | 'mundo';

export type KitPattern = 
  | 'solid'           // Liso clássico
  | 'stripes_v'       // Listras verticais (Juventus, Santos, Milan, Grêmio)
  | 'stripes_h'       // Listras horizontais (Flamengo, Celtic, Sporting)
  | 'diagonal_sash'   // Faixa diagonal (Vasco, River Plate, Ponte Preta)
  | 'half_and_half'   // Meio a meio (Monaco, Blackburn)
  | 'gradient'        // Degradê moderno (PSG, Man City)
  | 'checkered';      // Xadrez (Croácia, Boavista)

export interface CustomKit {
  id?: string;
  name?: string;
  author?: string;
  primaryColor: string;
  secondaryColor: string;
  detailColor?: string;
  pattern: KitPattern;
  collarType?: 'round' | 'v_neck' | 'polo';
  sponsorText?: string;
  sponsorLogoUrl?: string;
  badgeUrl?: string;
  shortsColor?: string;
  socksColor?: string;
  createdAt?: string;
}

export interface Club {
  id: string;
  name: string;
  shortName: string;
  primaryColor: string;   // Hex (#10b981)
  secondaryColor: string; // Hex (#ffffff)
  division: Division;
  reputation: number;     // 1 a 100
  budget: number;         // Orçamento disponível em R$
  transferBudget?: number;// Verba de transferências do clube
  wageBudget: number;     // Teto semanal para salários
  stadiumName: string;
  stadiumCapacity: number;
  stadiumLevel: number;   // 1 a 5
  roster: Player[];       // Elenco profissional (18 atletas)
  youthRoster: Player[];  // Elenco da base Sub-20 (11 atletas)
  rankingPoints?: number; // Pontos acumulados no Ranking Nacional de Clubes
  rivalClubIds?: string[];// IDs de clubes rivais históricos
  derbyName?: string;     // Nome do clássico principal (ex: 'Fla-Flu', 'Derby Paulista', 'Gre-Nal')
  captainPlayerId?: string;      // ID do Capitão oficial da equipe (©️)
  penaltyTakerPlayerId?: string; // ID do Cobrador Oficial de Pênaltis (🎯)
  freeKickTakerPlayerId?: string;// ID do Cobrador Oficial de Faltas (☄️)
  cornerTakerPlayerId?: string;  // ID do Cobrador Oficial de Escanteios (🚩)
  lineup?: string[];             // IDs dos 11 atletas titulares escalados
  tactics?: {
    formation?: TacticalFormation;
    philosophy?: ManagerTacticsPhilosophy;
  };
  country?: string;      // Ex: 'Brasil', 'Inglaterra', 'Espanha', 'Itália', 'Alemanha', 'França'
  coachName?: string;    // Técnico real atual (nome factual, sem foto)
  coachRating?: number;  // OVR do técnico (real nos famosos, derivado no resto) — pesa na força/treino
  coachStyle?: string;   // Estilo do técnico (pressão/posse/defesa...) — inclina ataque/defesa
  isNationalTeam?: boolean; // Seleção nacional jogável
  countryFlag?: string;  // Ex: '🇧🇷', '🏴󠁧󠁢󠁥󠁮󠁧󠁿', '🇪🇸', '🇮🇹', '🇩🇪', '🇫🇷'
  customKits?: {
    home: CustomKit;
    away: CustomKit;
    third?: CustomKit;
  };
}

export type PreferredFoot = 'right' | 'left' | 'both';

// 5 Habilidades de Ouro (PlayStyles) Oficiais para Jogador
export type PlayStyleGoldId = 
  | 'rapid_gold'       // ⚡ Arrancada Foguete (Velocidade & Drible)
  | 'finisher_gold'    // 🎯 Finalizador Letal (Chute & Frieza)
  | 'playmaker_gold'   // 🪄 Maestro Teleguiado (Passe & Visão)
  | 'anticipate_gold'  // 🛡️ Muralha Cirúrgica (Desarme & Defesa)
  | 'acrobatic_gold';  // 🦅 Asas de Aço / Elasticidade (Salto & Elasticidade)

export interface PlayStyleGold {
  id: PlayStyleGoldId;
  name: string;
  icon: string;
  value: number; // Valor financeiro agregado em R$
  tagline: string;
  description: string;
  initialBoost: Partial<Record<keyof PlayerAttributes, number>>;
}

// 6 Habilidades de Ouro (MasterStyles) Oficiais para Treinador
export type ManagerPlayStyleGoldId =
  | 'mastermind_gold'   // 🧠 Nó Tático Genial (Mastermind+)
  | 'inspire_gold'      // 🔥 Preleção de Fogo (Inspire+)
  | 'scout_gold'        // 🦅 Olho Clínico da Base (Scout+)
  | 'derby_king_gold'   // ⚔️ Mestre dos Clássicos (DerbyKing+)
  | 'heavy_press_gold'  // ⚡ Gegenpressing Sufocante (HeavyPress+)
  | 'iron_wall_gold';   // 🛡️ Retranca de Aço Invicto (IronWall+)

export interface ManagerPlayStyleGold {
  id: ManagerPlayStyleGoldId;
  name: string;
  icon: string;
  value: number; // Valor financeiro de prestígio em R$
  tagline: string;
  description: string;
  boosts: {
    tacticalReading?: number;
    squadMorale?: number;
    youthEvolution?: number;
    bigMatchBuff?: number;
    pressingPower?: number;
    defensiveSolid?: number;
  };
  badgeLabels: string[];
}

export type PlayerSpecialty = 
  | 'speed'       // ⚡ Velocidade
  | 'dribbling'   // ⚽ Drible
  | 'tackling'    // 🛡️ Desarme
  | 'defending'   // 🛡️ Defesa
  | 'attacking'   // ⚔️ Ataque
  | 'finishing'   // 🎯 Finalização
  | 'passing'     // 👟 Passe
  | 'positioning' // 📍 Posicionamento
  | 'heading'     // 👤 Cabeceio
  | 'crossing'    // ↗️ Cruzamento
  | 'jumping'     // 🦘 Salto
  | 'playmaker';  // 🪄 Armador

export type CareerLength = 12 | 16 | 20 | 24 | 99; // 99 = dinastia infinita

export type MatchSimSystem = 'instant' | 'detailed';

export type ManagerArchetype = 
  | 'strategist'        // ♟️ Estrategista (+entrosamento, +tática)
  | 'motivator'         // 🔥 Motivador (+moral, reação 2º tempo)
  | 'talent_developer'  // 👥 Formador de Talentos (+XP base e jovens)
  | 'pragmatic'         // 🧱 Pragmático (+defesa, estabilidade)
  | 'financial_manager';// 💼 Gestor (+5% finanças)

export type NRGType = 'classic' | 'power' | 'focus' | 'gold';

export interface NRGInventory {
  classic: number; // NRG Clássico (Verde)
  power: number;   // NRG Power (Azul)
  focus: number;   // NRG Focus (Rosa)
  gold: number;    // NRG Extreme (Ouro)
}

export interface NRGDrinkItem {
  id: NRGType;
  name: string;
  colorName: string;
  badgeColor: string;
  bgGradient: string;
  price: number;
  energyBonus: number;
  moraleBonus: number;
  icon: string;
  description: string;
}

export type BootRarity = 'Base' | 'Pro' | 'Elite' | 'Lendária';

export interface BootItem {
  id: string;
  name: string;
  rarity?: BootRarity;
  price: number;
  durabilityMatches: number;
  matchesRemaining: number;
  description?: string;
  image?: string;
  brand?: string;
  bonus: {
    shooting?: number;
    pace?: number;
    passing?: number;
    dribbling?: number;
    power?: number;
    technique?: number;
  };
  bonusAttributes?: Partial<Record<keyof PlayerAttributes, number>>;
  specialPerk?: string;
  icon: string;
  color?: string;
  accentColor?: string;
  glowClass?: string;
}

export type BallRarity = 'Comum' | 'Rara' | 'Especial' | 'Lendária';

export interface BallItem {
  id: string;
  name: string;
  subtitle: string;
  rarity: BallRarity;
  price: number;
  description: string;
  icon: string;
  image?: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor?: string;
  physics: {
    frictionMultiplier: number; // Ex: 1.15 para +15% de atrito
    curveMultiplier: number;    // Ex: 1.35 para +35% de curva (Jabulani)
    speedMultiplier: number;    // Ex: 1.12 para +12% de velocidade (Meteoro)
    precisionBonus: number;     // Ex: 0.10 para +10% de precisão (Brazuca / Ouro)
    dribbleBonus: number;       // Ex: 0.08 para +8% de controle (Cyber Neon)
    rainImmune?: boolean;       // Imune à penalidade de chuva (Laranja)
    trailType: 'classic' | 'jabulani' | 'brazuca' | 'fire' | 'cyber' | 'gold' | 'neon';
  };
}

export type DilemmaCategory = 'press' | 'locker' | 'personal' | 'sponsor' | 'board';
export type DilemmaTone = 'humble' | 'cocky' | 'aggressive' | 'rational' | 'calm' | 'firm' | 'professional';

export interface DilemmaConsequence {
  // Modo Jogador
  coachTrust?: number;        // -100 a +100
  fanApproval?: number;       // -100 a +100
  squadChemistry?: number;    // -100 a +100
  familyHappiness?: number;   // -100 a +100
  
  // Modo Treinador
  boardTrust?: number;
  squadMorale?: number;
  mediaReputation?: number;
  
  // Efeitos Gerais
  money?: number;
  moneyChange?: number;
  energy?: number;
  energyChange?: number;
  morale?: number;
  reputation?: number;
  
  // Status Especiais
  isBenched?: boolean;
  benched?: boolean;
  isCaptain?: boolean;
  tempMatchBonus?: number;
  matchAttributeBonus?: Partial<Record<keyof PlayerAttributes, number>>;
  
  // Notícia gerada no feed se a resposta for polêmica/marcante
  newsHeadline?: string;
  newsBody?: string;
  isBreakingNews?: boolean;
}

export interface DilemmaOption {
  id: string;
  text: string;
  tone: DilemmaTone;
  impactPreview: string; // Ex: "Técnico +10 🟢 | Torcida -5 🔴"
  consequences: DilemmaConsequence;
}

export interface DilemmaEvent {
  id: string;
  title: string;
  category: DilemmaCategory;
  speaker: string;
  speakerRole: string;
  speakerAvatar: string;
  situation: string;
  description?: string;
  forMode: 'player' | 'manager' | 'both';
  triggerMoment: 'post_match' | 'pre_derby' | 'slump' | 'transfer_window' | 'weekly_random';
  minWeek?: number;
  options: DilemmaOption[];
}

export interface StaffMember {
  id: string;
  name: string;
  role: 'agent' | 'physio' | 'press';
  title: string;
  weeklyCost: number;
  perkDescription: string;
}

export interface SponsorContract {
  id: string;
  brandName: string;
  weeklyPay: number;
  goalBonus: number;
  weeksRemaining: number;
  logo: string;
  image?: string;
  category?: 'boots' | 'energy' | 'apparel' | 'lifestyle';
  minReputation?: number; // Reputação mínima para assinar
  minOverall?: number;    // OVR mínimo para assinar
  targetDescription?: string; // Ex: "Marcar 10 gols na temporada"
  targetGoal?: number;
  currentProgress?: number;
  targetRewardPay?: number;
  energyRegenBonus?: number;  // Bônus de recuperação de energia semanal
}

export interface NationalTeamData {
  status: 'none' | 'sub_20' | 'senior';
  caps: number;     // Jogos com a Amarelinha
  goals: number;    // Gols pela Seleção
  assists: number;  // Assistências
  trophies: string[]; // Títulos internacionais (Copa do Mundo, Copa América, etc.)
  isCurrentlyCalledUp?: boolean;
  nextMatchOpponent?: string;
}

export interface FreestyleProgress {
  bestScore: number;
  bestChain: number;
  sessions: number;
  totalTricks?: number;
  shells?: number;
  battleWins?: number;
  x1Wins?: number;
  x2Wins?: number;
  pannaWins?: number;
  ruaWins?: number;
  lastSessionId?: string;
  lastRewardWeek?: number;
  lastRewardSeasonYear?: number;
  shellsWeek?: number;
  shellsWeekSeasonYear?: number;
  shellsEarnedThisWeek?: number;
  celebrationId?: string; // comemoração de gol escolhida (desbloqueio por conchas)
  tournamentTitles?: number; // campeonatos de freestyle vencidos (CPU)
  bestTournamentRound?: number;
  customization?: import('@/engine/freestyle').PlayerCustomization;
  lifestyle?: string[]; // itens de vida escolhidos (casa/carro/roupa/bico/celular/colecionável)
  lifeReputation?: number; // moral no bairro/torcida pelas escolhas de vida
  careerRisk?: number; // risco narrativo das tentações da rua (ficção com consequência)
}

export interface PlayerCareerProfile {
  id: string;
  name: string;
  /** Lote 3A: jogadora joga junto (mesmos clubes/modos). Ausência = masculino. */
  gender?: Gender;
  nickname: string;
  age: number;
  position: Position;
  style: PlayerStyle;
  clubId: string;
  isYouthTeam: boolean;
  trainingFocus?: TrainingFocus;
  height: number;             // em cm (ex: 178)
  weight: number;             // em kg (ex: 74)
  preferredFoot: PreferredFoot;
  nationality?: string;       // País de origem (ex: 'Brasil', 'Argentina', etc.)
  skinTone?: number;          // Tom de pele 1 a 5
  preferredKit?: 'home' | 'away'; // Uniforme 1 (Titular) ou 2 (Reserva)
  tacticalRoleBonus?: string; // Diagnóstico tático da posição e pé
  tacticalPros?: string[];    // Pontos positivos da combinação posição/pé
  tacticalCons?: string[];    // Pontos negativos da combinação posição/pé
  goldPlayStyle?: PlayStyleGoldId; // Habilidade de Ouro ativa
  jerseyNumber: number;
  specialties: PlayerSpecialty[]; // até 3 habilidades de ouro
  careerLength: CareerLength;
  matchSimSystem: MatchSimSystem;
  energyDrinksCount: number;  // Latinhas de energético no inventário (NSS - total)
  nrgInventory?: NRGInventory; // Inventário individual das 4 latinhas do NSS (Verde, Azul, Rosa, Amarela)
  activeBoot?: BootItem;      // Chuteira equipada com bônus e desgaste
  staff: {
    agent?: StaffMember;
    physio?: StaffMember;
    press?: StaffMember;
  };
  sponsors: SponsorContract[]; // Patrocinadores ativos
  attributes: PlayerAttributes;
  overall: number;
  potential: number;
  energy: number;          // 0 a 100
  morale: number;          // 0 a 100
  weeklyWage: number;      // Salário semanal em R$
  bankBalance: number;     // Saldo bancário acumulado em R$
  money?: number;           // Alias compatível com bankBalance
  reputation: number;      // 0 a 100
  relationshipManager: number; // 0 a 100 com o técnico
  relationshipFans: number;    // 0 a 100 com a torcida
  relationshipFamily: number;  // 0 a 100 com a família
  boardRelationship?: number;  // Onda C: relação com a diretoria (0 a 100, padrão 60)
  coachTrust?: number;         // Confiança do Técnico (0 a 100, fallback: relationshipManager ?? 60)
  fanApproval?: number;        // Moral com a Torcida (0 a 100, fallback: relationshipFans ?? 60)
  squadChemistry?: number;     // Entrosamento no Vestiário (0 a 100, fallback: 65)
  familyHappiness?: number;    // Vida Pessoal/Família (0 a 100, fallback: relationshipFamily ?? 60)
  isBenched?: boolean;         // Se o atleta virou reserva por baixa confiança do técnico (< 35)
  equippedBootId?: string;     // ID da chuteira equipada
  ownedBootIds?: string[];     // IDs das chuteiras compradas
  equippedBallId?: string;     // ID da bola equipada
  ownedBallIds?: string[];     // IDs das bolas compradas
  tempMatchBonus?: Partial<Record<keyof PlayerAttributes, number>>; // Bônus temporário de preleção/dilema
  stats: {
    matchesPlayed: number;
    goals: number;
    assists: number;
    cleanSheets: number;
    yellowCards: number;
    redCards: number;
    averageRating: number;
  };
  /** Acumulado de carreira (stats acima é só da temporada atual). */
  careerStats?: PlayerCareerProfile['stats'];
  lifestyleAssets: string[]; // Itens comprados
  isCaptain?: boolean;          // Se o atleta carrega a braçadeira oficial de capitão (©️)
  isPenaltyTaker?: boolean;     // Se o atleta é o cobrador oficial de pênaltis (🎯)
  isFreeKickTaker?: boolean;    // Se o atleta é o cobrador oficial de faltas diretas (☄️)
  isCornerTaker?: boolean;      // Se o atleta é o cobrador oficial de escanteios (🚩)
  roleMeritOptOut?: string[];   // Papéis dispensados pelo usuário: revisão semanal não devolve sozinha
  unlockedEpicSkills?: string[]; // IDs das habilidades épicas desbloqueadas por conquistas
  unlockedBadges?: string[];     // IDs das medalhas/conquistas do Hall da Fama
  nationalTeam?: NationalTeamData;// Convocação e histórico na Seleção Brasileira
  youthTournamentFinished?: boolean;
  avatar?: CharacterAvatar;
  isInjured?: boolean;           // Se está lesionado no departamento médico
  injuryWeeks?: number;          // Semanas restantes de recuperação
  injuryType?: string;           // Rótulo da lesão atual (ex.: "Entorse de tornozelo")
  injurySeverity?: 'leve' | 'moderada' | 'grave';
  suspensionMatches?: number;    // Jogos restantes de suspensão por cartão
  yellowAccumulation?: number;   // Amarelos acumulados rumo ao 3º (suspensão)
  careerInjuries?: number;       // Lesões acumuladas na carreira (pesa na aposentadoria)
  retired?: boolean;             // Aposentado na virada de temporada: carreira encerrada
  retiredAge?: number;           // Idade em que pendurou as chuteiras
  /** Dinastia: filho que assumiu após aposentadoria do pai (save antigo: ausente). */
  dynasty?: {
    generation: number; surname: string; parentName: string;
    parentGoals: number; parentMatches: number; parentTrophies: number;
    ancestors: { name: string; goals: number; matches: number; trophies: number }[];
  };
  titles?: Record<string, number>; // Contagem de títulos conquistados por ID de troféu
  secondaryPositions?: Position[]; // Posições secundárias já dominadas (sem penalidade)
  positionAdaptability?: Partial<Record<Position, number>>; // 0 a 100% de adaptação em posições em treino
  trainingPosition?: Position;   // Posição secundária atualmente em treino semanal
  /** Pacotes por posição: estatísticas próprias (defesas, desarmes, dribles…). */
  positionStats?: import('@/engine/positionPacks').PositionSeasonStats;
  /** Histórico de trocas de posição principal. */
  positionHistory?: { position: Position; fromPosition: Position }[];
  /** Evolução do overall semana a semana (gráfico do perfil). */
  overallHistory?: { seasonYear: number; week: number; overall: number }[];
  /** Recordes de distância/velocidade dos lances decisivos + mapa de calor. */
  /** Barra Ousadia do lance decisivo (0–100); save antigo sem o campo = 0. */
  ousadiaBar?: number;
  momentRecords?: {
    longestGoalM: number;
    longestPassM: number;
    hardestShotKmh: number;
    bestDribbleChain: number;
    distanceGoals: number; // gols de 25m+
    shotHeatmap: number[]; // 6 zonas (3 colunas x 2 linhas)
    passHeatmap: number[];
  };
  squadStatus?: SquadRoleStatus; // Status no elenco: reserva, titular ou estrela da equipe
  starterContention?: number;    // Expectativa do Técnico / Disputa pela vaga (0 a 100%)
  tacticalStance?: TacticalStance; // Postura tática individual (atacar, defender, segurar o jogo)
  legendArchetype?: LegendArchetypeId; // Arquétipo de personalidade/lenda inspirada (Messi, CR7, Neymar, Ibra, Vini Jr.)
  signatureTraits?: string[];    // Habilidades únicas de estrelas mundiais
  /** Pontos permanentes de assinatura ganhos com prêmios/Copa/convocação. */
  awardSignaturePoints?: number;
  happiness?: number;            // 0 a 100 (Medidor de Felicidade)
  family?: FamilyMember[];       // Membros da família (namorada, esposa, filhos)
  familyEvents?: FamilyEvent[];
  contractOffer?: ContractOffer; // Oferta de renovação pendente
  isFreeAgent?: boolean;       // Agente livre após rescisão (clubId = último clube)
  contractWeeksRemaining?: number; // Semanas de contrato (save antigo: assume 48)
  freeAgentSinceWeek?: number; // Semana em que ficou sem clube
  trainingGainsWeek?: number;      // Semana (1-48) do contador de treino em minigame
  trainingGainsSeasonYear?: number;
  trainingGainsThisWeek?: number;  // Ganhos de atributo via minigame nesta semana
  freestyle?: FreestyleProgress;  // Circuito da Praia: recordes/conchas do freestyle
  customChallenges?: CustomChallenge[];
  /** Onda B: acumulador fracionário do treino semanal (sem +0 eterno). */
  trainingProgress?: Record<string, number>;
  /** Onda B: recordes reais p/ conquistas (hat-trick, clássicos, invencibilidade). */
  careerRecords?: {
    hatTricks: number;
    derbyPlayed: number;
    derbyWins: number;
    invincibleStreak: number;
    bestInvincibleStreak: number;
    promotedToSenior: boolean;
  };
}

// ============================================================================
// NOVOS TIPOS: GAMEPLAY, STATUS, POSTURA & ARQUÉTIPOS LENDÁRIOS
// ============================================================================
export type SquadRoleStatus = 'reserve' | 'starter' | 'key_player';
export type TacticalStance = 'attack' | 'defend' | 'hold';

export type LegendArchetypeId = 
  | 'messi_genius'    // O Gênio Discreto (estilo Messi)
  | 'cr7_machine'     // A Máquina de Gols (estilo CR7)
  | 'neymar_joy'      // Ousadia & Alegria (estilo Neymar)
  | 'ibra_lion'       // O Leão Arrogante (estilo Ibrahimović)
  | 'vini_lightning'  // O Raio Incansável (estilo Vini Jr.)
  | 'marta_queen';    // A Rainha (estilo Marta) — Lote 3A

export type MatchWeatherType = 'sunny' | 'rainy' | 'snowy' | 'windy';
export type PitchPatternType = 'striped' | 'checkered' | 'circles' | 'varzea' | 'futuristic';

export type InteractivePlayType = 
  | 'penalty'
  | 'free_kick'
  | 'long_shot'
  | 'inside_box'
  | 'header'
  | 'pass_through'
  | 'pass_long'
  | 'pass_cross'
  | 'tackle'
  | 'interception'
  | 'dribble';

export interface SignatureTrait {
  id: string;
  name: string;
  icon: string;
  description: string;
  effectBadge: string;
}

export type ManagerTacticsPhilosophy = 
  | 'attacking'   // Ofensivo
  | 'balanced'    // Equilibrado
  | 'defensive'   // Retranca
  | 'possession'; // Posse de Bola

export interface CharacterAvatar {
  skinTone: string;        // Hex do tom de pele
  hairStyle: 'short' | 'buzz' | 'afro' | 'dreads' | 'undercut' | 'bald' | 'longo' | 'coque' | 'tranca' | 'franja';
  hairColor: string;       // Hex da cor de cabelo
  facialHair: 'none' | 'stubble' | 'beard' | 'mustache';
  clothingStyle: 'jersey' | 'suit' | 'tracksuit';
  jerseyNumber?: number;
  /** Boneco 3D personalizável (opcional: save antigo ganha pelo legado). */
  chibiHair?: 'cornrows' | 'fade' | 'moicano' | 'none';
  tattoo?: boolean;
  kitColor?: string;
}

export type TacticalFormation = '4-3-3' | '4-4-2' | '3-5-2' | '4-2-3-1' | '5-3-2' | '4-1-4-1';

export interface ManagerCareerProfile {
  id: string;
  name: string;
  gender?: Gender;
  age: number;
  archetype: ManagerArchetype;
  philosophy: ManagerTacticsPhilosophy;
  formation: TacticalFormation;
  clubId: string;
  careerLength: CareerLength;
  matchSimSystem: MatchSimSystem;
  reputation: number;          // 0 a 100
  boardConfidence: number;     // 0 a 100 (confiança da diretoria)
  fansConfidence: number;      // 0 a 100 (confiança da torcida)
  boardTrust?: number;         // Confiança da Diretoria (0 a 100, fallback: boardConfidence ?? 60)
  fanApproval?: number;        // Moral com a Torcida (0 a 100, fallback: fansConfidence ?? 60)
  squadMorale?: number;        // Moral do Vestiário (0 a 100, fallback: entrosamento ?? 65)
  mediaReputation?: number;    // Reputação na Imprensa (0 a 100, fallback: reputation ?? 60)
  equippedBallId?: string;     // ID da bola equipada
  ownedBallIds?: string[];     // IDs das bolas compradas
  lastLockerRoomMeetingWeek?: number; // Semana da última reunião de elenco
  scoutingLevel: number;       // 1 a 5
  medicalLevel: number;        // 1 a 5
  stats: {
    matchesPlayed: number;
    wins: number;
    draws: number;
    losses: number;
    titlesWon: number;
  };
  /** Acumulado de carreira (stats acima é só da temporada atual). */
  careerStats?: ManagerCareerProfile['stats'];
  managingNationalTeam?: string; // Ex: 'Brasil' ou 'Argentina' (treinador da Seleção)
  avatar?: CharacterAvatar;
  goldPlayStyle?: ManagerPlayStyleGoldId; // Habilidade de Ouro ativa do Treinador (MasterStyle)
  tacticalFamiliarity?: number;           // 0 a 100 de domínio das jogadas ensaiadas
  tacticalPoints?: number;                // Pontos táticos para upgrades e minijogos
  entrosamento?: number; // 0 a 100% de entrosamento tático da equipe
  highPressure?: boolean; // Pressão alta tática ligada/desligada
  stadiumUpgrades?: {
    comfortLevel: number;    // 1 a 5
    vipLevel: number;        // 1 a 5
    marketingLevel: number;  // 1 a 5
    ticketPrice: number;     // em R$
  };
  trainingUpgrades?: {
    ctLevel: number;         // 1 a 5
    medicalLevel: number;    // 1 a 5
    playerFocus: Record<string, string>; // playerId -> 'finishing' | 'passing' | etc.
  };
  selectedReservesIds?: string[]; // IDs dos 7 reservas escalados para o banco
  titles?: Record<string, number>; // Títulos oficiais conquistados na carreira de treinador
  happiness?: number;              // 0 a 100 (Medidor de Felicidade)
  family?: FamilyMember[];         // Membros da família (esposa, filhos)
  familyEvents?: FamilyEvent[];
  customChallenges?: CustomChallenge[];
  /** Onda B: demonstrativo financeiro real acumulado da temporada. */
  financeLedger?: ManagerFinanceLedger;
  /** Onda B: objetivo da diretoria e estado do cargo. */
  boardObjective?: string;
  boardWarning?: string;
  boardWarningWeek?: number;
  dismissed?: boolean;
  dismissedReason?: string;
  /** Histórico de empregos do treinador (clube, ano, motivo da saída). */
  jobHistory?: { clubId: string; clubName: string; seasonYear: number; reason: string }[];
  deepTrainingFocus?: string;
  deepTrainingWeek?: number;
  deepTrainingRepeat?: number;
  deepTrainingSeasonYear?: number;
  deepPressWeek?: number;
  deepPressSeasonYear?: number;
  setPieceLevel?: number;
  promotedYouth?: string[];
  stadiumLevels?: Record<string, number>;
  careerRecords?: {
    derbyPlayed: number;
    derbyWins: number;
    invincibleStreak: number;
    bestInvincibleStreak: number;
  };
}

/** Fluxo de caixa semanal/temporada do clube do treinador (Onda B). */
export interface ManagerFinanceLedger {
  seasonYear: number;
  weeks: number;
  ticketRevenue: number;
  tvRevenue: number;
  sponsorRevenue: number;
  prizeRevenue: number;
  playerSales: number;
  wages: number;
  staffCosts: number;
  operatingCosts: number;
  playerPurchases: number;
  lastWeekNet: number;
}

export interface LeagueStanding {
  clubId: string;
  clubName: string;
  shortName: string;
  primaryColor: string;
  group?: string; // Grupo em competições de grupos + mata-mata (D, Champions, Seleções)
  played: number;
  wins: number;
  draws: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  points: number;
}

export interface GoalEvent {
  playerId: string;
  playerName: string;
  clubId: string;
  minute: number;
  isPenalty?: boolean;
  assistPlayerId?: string;
  assistPlayerName?: string;
  /** Selo da assinatura do autor (ex.: "Finalizador implacável III · Lenda"). */
  signatureLabel?: string;
  /** Selo da assinatura de quem deu a assistência. */
  assistSignatureLabel?: string;
  /** Gol na reta final de jogo apertado/grande decidido por craque. */
  clutch?: boolean;
}

export interface CardEvent {
  playerId: string;
  playerName: string;
  clubId: string;
  minute: number;
  type: 'yellow' | 'red';
  reason?: string;
}

export interface OffsideEvent {
  playerId: string;
  playerName: string;
  clubId: string;
  minute: number;
  disallowedGoal?: boolean; // Se o lance gerou gol anulado
  varReviewed?: boolean;    // Se passou por revisão do VAR
}

export interface Fixture {
  id: string;
  week: number;
  competition: CompetitionType;
  division?: Division;
  stage?: string; // Ex: 'grupo', '16avos', 'oitavas', 'quartas', 'semi', 'final'
  group?: string; // Grupo da fase de grupos ('A', 'B', ...)
  tieId?: string; // Confronto de mata-mata (ida+volta compartilham o mesmo tieId)
  leg?: 1 | 2; // Jogo de ida (1) ou volta (2) do confronto
  // Vaga de mata-mata ainda não definida: home/awayClubId = 'slot:...' e o
  // rótulo explica quem entra (ex.: '1º do Grupo A', 'Vencedor Oitavas 1').
  // O motor preenche o clube real quando a fase anterior termina.
  homeSlotLabel?: string;
  awaySlotLabel?: string;
  winnerClubId?: string; // Vencedor do confronto (preenchido no jogo decisivo)
  decidedOnPenalties?: boolean;
  homeClubId: string;
  awayClubId: string;
  homeGoals?: number;
  awayGoals?: number;
  isPlayed: boolean;
  isYouth?: boolean;
  scorers?: GoalEvent[];
  cards?: CardEvent[];
  offsides?: OffsideEvent[];
  mvpPlayerId?: string;
  ratings?: Record<string, number>;
}

export interface League {
  id: string;
  name: string;
  division: Division;
  isProOnly: boolean;
  standings: LeagueStanding[];
  fixtures: Fixture[];
}

export interface CopaDoBrasil {
  id: string;
  name: string;
  currentStage: 'oitavas' | 'quartas' | 'semi' | 'final' | 'encerrado';
  fixtures: Fixture[];
  championClubId?: string;
}

export interface Sub20Tournament {
  id: string;
  name: string;
  standings: LeagueStanding[];
  fixtures: Fixture[];
  championClubId?: string;
}

export interface TopScorer {
  playerId: string;
  playerName: string;
  clubId: string;
  clubName: string;
  goals: number;
  assists: number;
  /** Chances criadas (passes pra chance) na competição. Save antigo: ausente = 0. */
  chancesCreated?: number;
  matches: number;
  competition: CompetitionType;
  /** UF do estadual (BA, SP, RJ…): artilharia estadual é por estado, não pooled. */
  group?: string;
}

export type NewsCategory = 
  | 'transfer' 
  | 'match' 
  | 'drama' 
  | 'club' 
  | 'achievement' 
  | 'rodada' 
  | 'destaque' 
  | 'base' 
  | 'titulo'
  | 'recorde'
  | 'entrevista';

export interface ControversyOption {
  id: string;
  text: string;
  quote: string; // Frase de impacto dita pelo jogador
  consequences: {
    morale?: number;
    relationshipManager?: number;
    relationshipFans?: number;
    relationshipFamily?: number;
    boardConfidence?: number;
    reputation?: number;
    bankBalance?: number;
  };
  headline: string;
  newsBody: string;
  mediaCommentary: string; // Comentário de TV (ex: Craque Neto, PVC, Casagrande)
}

export interface ControversyEvent {
  id: string;
  title: string;
  context: string;
  reporterQuestion: string;
  realLifeInspiration: string; // Ex: "Inspirado na clássica resposta do Baixinho Romário"
  options: ControversyOption[];
}

export interface AnsweredControversy {
  event: ControversyEvent;
  chosenOption: ControversyOption;
  week: number;
  seasonYear: number;
  answeredAt: string;
}

export interface NewsItem {
  id: string;
  week: number;
  seasonYear: number;
  category: NewsCategory;
  headline: string;
  body: string;
  clubId?: string;
  quote?: string;
  mediaCommentary?: string;
  realLifeInspiration?: string;
  imageUrl?: string;
  imageCaption?: string;
  portalName?: string;
  videoTeaserUrl?: string;
  authorName?: string;
  likesCount?: number;
  commentsCount?: number;
}

export interface Trophy {
  id: string;
  title: string;
  seasonYear: number;
  category: 'league' | 'cup' | 'individual';
  division?: Division;
  awardedTo: string;
}

export interface CommunityPack {
  id: string;
  title: string;
  author: string;
  description: string;
  version: string;
  clubs: Club[];
  updatedAt: string;
}

export type PlanTier = 'free' | 'pro';

// -------------------------------------------------------------
// PREMIAÇÕES DO FUTEBOL ESTILO BRASFOOT & THE BEST
// -------------------------------------------------------------
export interface AwardCandidate {
  rank: 1 | 2 | 3;
  name: string;
  clubName: string;
  clubPrimaryColor: string;
  clubSecondaryColor: string;
  clubShortName: string;
  statsLabel: string;
  votesPoints: number;
  isUser: boolean;
  avatarIcon?: string;
}

export interface SeasonAwards {
  year: number;
  /** Time do Ano da temporada (11 + banco + técnico). Save antigo sem o campo. */
  teamOfYear?: import('@/engine/teamOfYear').TeamOfYear;
  worldBest: AwardCandidate[];    // Top 3 Bola de Ouro / The Best
  /** Top 3 Chuteira de Ouro (gols de clube na temporada). Save antigo sem o campo. */
  goldenBoot?: AwardCandidate[];
  /** Consequências aplicadas ao jogador nesta virada (fama/bônus/salário/assinatura). */
  userConsequences?: {
    reputation: number; morale: number; bankBonus: number;
    wageMultiplier: number; signaturePoints: number; labels: string[];
  };
  bestManager: AwardCandidate[];  // Top 3 Melhor Técnico do Ano
  bestYouth: AwardCandidate[];    // Top 3 Revelação da Base (Sub-20)
}

export interface ClubRankingItem {
  rank: number;
  clubId: string;
  clubName: string;
  shortName: string;
  primaryColor: string;
  secondaryColor: string;
  division: Division;
  points: number;
  titlesCount: number;
  trend: 'up' | 'down' | 'same';
}

export interface EpicSkill {
  id: string;
  name: string;
  icon: string;
  badge: string;
  description: string;
  unlockCondition: string;
  inGameEffect: string;
  unlocked: boolean;
}

export interface TransferOffer {
  id: string;
  fromClubId: string;
  fromClubName: string;
  division: Division;
  primaryColor: string;
  secondaryColor: string;
  shortName: string;
  weeklyWageOffer: number;
  signingBonus: number; // Luvas financeiras
  contractDurationYears: number;
  roleOffered: string;
  reason: string;
  negotiationRounds?: number; // Rodadas de negociação salarial já usadas
}

export interface FanPost {
  id: string;
  authorHandle: string;
  authorName: string;
  avatarColor: string;
  content: string;
  sentiment: 'praise' | 'criticism' | 'funny' | 'hype';
  likes: number;
  retweets: number;
  isDerby?: boolean;
  createdAtWeek: number;
}

export interface AchievementBadge {
  id: string;
  title: string;
  icon: string;
  category: 'carreira' | 'gols' | 'titulos' | 'selecao' | 'rival';
  description: string;
  bonusRankingPoints: number;
  unlocked: boolean;
  progress?: string;
}

export interface GameChallenge {
  id: string;
  title: string;
  difficulty: 'Fácil' | 'Médio' | 'Difícil' | 'Lendário';
  badge: string;
  description: string;
  scenario: {
    division: Division;
    clubId: string;
    clubName: string;
    startingWeek: number;
    targetGoal: string;
    initialPoints: number;
    currentTablePosition: number;
  };
  rewardPoints: number;
  completed: boolean;
}

export interface GameState {
  mode: 'player' | 'manager';
  generation: number;      // 1 = personagem original, 2 = filho, etc.
  seasonYear: number;      // Ex: 2026
  currentWeek: number;     // 1 a 48 (calendário anual expandido)
  planTier: PlanTier;
  playerProfile?: PlayerCareerProfile;
  managerProfile?: ManagerCareerProfile;
  clubs: Record<string, Club>;
  leagues: Record<Division, League>;
  copaDoBrasil: CopaDoBrasil;
  sub20Tournament: Sub20Tournament;
  allFixtures: Fixture[];
  topScorers: Record<CompetitionType, TopScorer[]>;
  newsFeed: NewsItem[];
  trophies: Trophy[];
  isGuest: boolean;
  promotionModalOpen?: boolean;
  seasonSummaryModalOpen?: boolean;
  nationalTeamModalOpen?: boolean;
  pendingTransferOffer?: TransferOffer;
  pendingControversy?: ControversyEvent;
  controversyHistory?: AnsweredControversy[];
  pendingDilemma?: DilemmaEvent | null;
  dilemmaHistory?: { dilemmaId: string; optionId: string; week?: number; timestamp?: number; answeredAtWeek?: number; seasonYear?: number; }[];
  equippedBallId?: string;
  ownedBallIds?: string[];
  seasonAwardsHistory?: SeasonAwards[];
  clubRankings?: ClubRankingItem[];
  fanPostsFeed?: FanPost[];
  achievements?: AchievementBadge[];
  challenges?: GameChallenge[];
  soundMuted?: boolean;
  /** Qualidade gráfica dos lances (Onda A). Save antigo sem o campo = 'auto'. */
  graphicsQuality?: 'auto' | 'basico' | 'equilibrado' | 'alto' | 'ultra';
  /** Linguagem dos diálogos/resenha. Save antigo sem o campo = 'completa'. */
  languageMode?: 'completa' | 'sem-palavrao';
  /** Preset de navegação por objetivo. Save antigo sem o campo = 'essencial'. */
  navPreset?: 'essencial' | 'carreira' | 'rapido' | 'tecnico' | 'amigos' | 'completo';
  /** Como jogar a partida: inteira lance a lance, só momentos decisivos ou simular. */
  matchPlayPreference?: 'full' | 'moments' | 'simulate';
  freeProTrialUsed?: boolean;
  lastRoundResult?: {
    week: number;
    userFixture?: Fixture;
    otherFixtures: Fixture[];
  };
  roundResultModalOpen?: boolean;
  onlineStats?: OnlineStats;
  rosterPatchVersion?: string;
  realWorldVersion?: string; // Versão da base de dados reais integrada // Versão do Patch de Elencos aplicado (ex: '2026.11')
  // Sistema Anti-Tédio: Fila de Memória Cooldown min 10 eventos
  recentDilemmaIds?: string[];
  recentNewsTemplates?: string[];
  /** Marcos de recorde real já noticiados (aproximando/quebrado), 1x cada. */
  recordNewsSeen?: string[];
  recentCommentaryIds?: string[];
  // Sistema de Injeção de Vício: Missões, Sequência, Reviravoltas e Rivalidade
  flashMissions?: FlashMission[];
  completedFlashMissionsLastMatch?: FlashMission[];
  onFireStreak?: OnFireStreak;
  specialMatchEvent?: SpecialMatchEvent;
  seasonRivalry?: SeasonRivalry;
  tieredAchievements?: TieredAchievement[];
  customPitchPattern?: PitchPatternType; // Padrão visual do gramado (VIP/Pro)
  customWeather?: MatchWeatherType;     // Clima fixado pelo usuário (VIP/Pro)
  currentMatchWeather?: MatchWeatherType;// Clima ativo da partida atual (Sol, Chuva, Neve, Vento)
  lastSeasonSummary?: {
    year: number;
    champions: {
      serieA: string;
      serieB: string;
      serieC: string;
      serieD: string;
      copa: string;
      sub20: string;
      championsLeague?: string;
      libertadores?: string;
      selecoes?: string;
    };
    promoted: Record<string, string[]>;
    relegated: Record<string, string[]>;
  };
  transferWindowStatus?: TransferWindowStatus; // Status da janela de transferências ('open' | 'closed')
  lastTransferProbeWeek?: number;       // Última sondagem de transferência (cooldown)
  lastTransferProbeSeasonYear?: number;
  signedFreeAgentIds?: string[];        // Agentes livres já contratados (não renascem no mercado)
  liveMatchSnapshot?: LiveMatchSnapshot; // Partida ao vivo em andamento (anti-reroll ao fechar/recarregar)
  familyNameInput?: string;   // Para o modal de escolher nome do filho
  lastSavedAt?: string;
  /** Resumo rico do ano simulado de uma vez (botão "Simular temporada"). */
  lastYearSummary?: YearSummary;
  /** Transitório: modal do resumo do ano aberto (não persiste). */
  yearSummaryModalOpen?: boolean;
  /** Transitório: progresso da simulação da temporada (não persiste). */
  seasonSkipProgress?: SeasonSkipProgress | null;
  /** Onda B: cartas de lenda desbloqueadas jogando (sem venda, sem foto/escudo). */
  unlockedLegendCardIds?: string[];
  equippedLegendCardId?: string;
  /** Onda C: história da carreira (relações, capítulos, objetivos, entrevista). */
  careerStory?: CareerStoryState;
}

/** Progresso transitório da simulação da temporada inteira. */
export interface SeasonSkipProgress {
  year: number;
  fromWeek: number;
  currentWeek: number;
  totalWeeks: number;
  matchesSimulated: number;
  /** Onda C: 'decision' = simular até a próxima decisão. */
  mode?: 'season' | 'decision';
}

// ============================================================================
// ONDA C — HISTÓRIA DA CARREIRA (objetivo, entrevista, relações, escada)
// Textos 100% originais do Bola na Rede; mecânicas genéricas redesenhadas.
// ============================================================================

/** Medidores de relação 0–100. No treinador, "tecnico" = comissão técnica. */
export interface RelationshipMeters {
  elenco: number;
  tecnico: number;
  torcida: number;
  diretoria: number;
}

export type RelationshipKey = keyof RelationshipMeters;
export type RelationshipDelta = Partial<Record<RelationshipKey, number>>;

export interface RelationshipChange {
  delta: RelationshipDelta;
  reason: string;
  week: number;
  seasonYear: number;
}

export type ImportantMatchReason =
  | 'final' | 'semi' | 'mata_mata' | 'classico' | 'copa'
  | 'continental' | 'selecao' | 'estreia' | 'reta_final';

export interface MatchObjective {
  id: string;
  label: string;
  kind: 'win' | 'not_lose' | 'goal_participation' | 'rating' | 'clean_sheet' | 'score_goal';
  target?: number;
}

export interface MatchObjectiveCard {
  fixtureId: string;
  week: number;
  seasonYear: number;
  reason: ImportantMatchReason;
  reasonLabel: string;
  title: string;
  primary: MatchObjective;
  secondary: MatchObjective[];
  rewardLabel: string;
}

export interface MatchObjectiveResult {
  card: MatchObjectiveCard;
  primaryDone: boolean;
  secondaryDone: boolean[];
  /** Estrelas de coleção 0–3 — nunca travam avanço de carreira. */
  stars: number;
  rewardDelta: RelationshipDelta;
  summary: string;
}

export interface CareerChapterUnlock {
  id: string;
  seasonYear: number;
  week: number;
}

export interface InterviewOption {
  id: string;
  label: string;
  quote: string;
  delta: RelationshipDelta;
  morale?: number;
  reputation?: number;
  headline: string;
}

export interface InterviewEvent {
  id: string;
  context: string;
  title: string;
  question: string;
  week: number;
  seasonYear: number;
  fixtureId?: string;
  options: InterviewOption[];
}

export type DecisionPauseReason =
  | 'proposta' | 'final' | 'convocacao' | 'lesao'
  | 'entrevista' | 'promocao_base' | 'diretoria' | 'fim_temporada' | 'manual';

export interface DecisionPause {
  reason: DecisionPauseReason;
  label: string;
  week: number;
  seasonYear: number;
  weeksSimulated: number;
  matchesSimulated: number;
}

export interface CareerStoryState {
  relationships: RelationshipMeters;
  lastRelationshipChange?: RelationshipChange;
  chaptersUnlocked: CareerChapterUnlock[];
  objectiveHistory: MatchObjectiveResult[];
  /** Estrelas de objetivo acumuladas (coleção, sem portão). */
  objectiveStars: number;
  pendingInterview?: InterviewEvent;
  interviewHistory: { interviewId: string; optionId: string; week: number; seasonYear: number }[];
  lastDecisionPause?: DecisionPause;
}

export interface DecisionSimResult {
  weeksSimulated: number;
  matchesSimulated: number;
  completedSeason: boolean;
  pause?: DecisionPause;
}

/**
 * Informações daquele ano: resumo gerado ao pular/simular a temporada
 * inteira (ou ao parar no meio). Tudo derivado do estado real do jogo —
 * posição, números do atleta/treinador, evolução, prêmios e destaques.
 */
export interface YearSummary {
  year: number;
  nextYear?: number;
  fromWeek: number;
  toWeek: number;
  weeksSimulated: number;
  matchesSimulated: number;
  /** true quando a temporada fechou e o ano virou; false se parou no meio. */
  completedSeason: boolean;
  mode: 'player' | 'manager';
  club: {
    id?: string;
    name: string;
    divisionBefore?: Division;
    divisionAfter?: Division;
    position?: number;
    points?: number;
    wins?: number;
    draws?: number;
    losses?: number;
    goalsFor?: number;
    goalsAgainst?: number;
    /** Ex.: "Campeão", "Acesso garantido", "Rebaixado", "Permaneceu". */
    outcome?: string;
  };
  player?: {
    name: string;
    matches: number;
    goals: number;
    assists: number;
    yellowCards: number;
    redCards: number;
    averageRating?: number;
    overallBefore: number;
    overallAfter: number;
    ageBefore: number;
    ageAfter: number;
    bankDelta: number;
    promotedToSenior: boolean;
    squadStatus?: SquadRoleStatus;
    attributeDeltas: { key: string; label: string; delta: number }[];
  };
  manager?: {
    name: string;
    matches: number;
    wins: number;
    draws: number;
    losses: number;
    boardConfidenceBefore: number;
    boardConfidenceAfter: number;
  };
  trophiesWon: string[];
  champions?: {
    serieA: string;
    serieB: string;
    serieC: string;
    serieD: string;
    copa: string;
    sub20: string;
  };
  promoted?: Record<string, string[]>;
  relegated?: Record<string, string[]>;
  awards?: {
    worldBest?: string;
    bestManager?: string;
    bestYouth?: string;
    userWonAward?: string;
  };
  topScorers: { playerName: string; clubName: string; goals: number; assists: number }[];
  transferOffer?: string;
}

export interface OnlineStats {
  elo: number;
  division: 'Bronze' | 'Prata' | 'Ouro' | 'Diamante' | 'Mestre';
  wins: number;
  losses: number;
  draws: number;
  rewardWeek?: number;
  rewardSeasonYear?: number;
  rewardsThisWeek?: number;
  winStreak?: number;
  bestWinStreak?: number;
  matchHistory?: {
    id: string;
    opponentName: string;
    opponentClub: string;
    result: 'win' | 'loss' | 'draw';
    score: string;
    date: string;
    eloChange: number;
  }[];
}

export interface OnlineLeaderboardEntry {
  id: string;
  user_id: string;
  username: string;
  mode: 'player' | 'manager';
  trophies_count: number;
  points: number;
  club_name: string;
  season_year: number;
  is_pro?: boolean;
  overall?: number;
  updated_at: string;
}

export interface CommunityPackItem {
  id: string;
  author_id?: string;
  author_name?: string;
  name: string;
  description: string;
  downloads: number;
  likes: number;
  data: Record<string, Partial<Club>>;
  created_at: string;
  is_official?: boolean;
  isOfficial?: boolean;
}

export interface CustomUserMatchResult {
  fixtureId?: string;
  homeScore: number;
  awayScore: number;
  scorers: {
    playerId: string;
    minute: number;
    assistPlayerId?: string;
    playerName?: string;
    assistPlayerName?: string;
  }[];
  ratings?: Record<string, number>;
  mvpPlayerId?: string;
}

// -------------------------------------------------------------
// 1. MISSÕES RELÂMPAGO PRÉ-JOGO (Injeção de Dopamina Curto Prazo)
// -------------------------------------------------------------
export type FlashMissionType = 
  // Modo Jogador
  | 'player_goal_or_assist'
  | 'player_score_goal'
  | 'player_provide_assist'
  | 'player_high_rating'
  | 'player_no_cards'
  | 'player_dribble_success'
  | 'player_brace'
  // Modo Treinador
  | 'manager_clean_sheet'
  | 'manager_away_win'
  | 'manager_speech_hit'
  | 'manager_score_two_plus'
  | 'manager_win_match'
  | 'manager_no_loss'
  | 'manager_win_by_two'
  | 'manager_score_one';

export interface FlashMission {
  id: string;
  type: FlashMissionType;
  title: string;
  description: string;
  icon: string;
  rewardMoney: number;
  rewardXP: number;
  rewardMorale: number;
  completed: boolean;
  forMode: 'player' | 'manager';
}

// -------------------------------------------------------------
// 2. SISTEMA DE SEQUÊNCIA ("EM CHAMAS 🔥")
// -------------------------------------------------------------
export interface OnFireStreak {
  currentStreak: number;
  bestStreak: number;
  isOnFire: boolean;
  multiplier: number; // 1.5x quando ativo
  lastMatchSuccess: boolean;
}

// -------------------------------------------------------------
// 3. REVIRAVOLTAS E JOGOS ESPECIAIS (Plot Twists a cada 4-6 semanas)
// -------------------------------------------------------------
export type SpecialMatchEventType = 
  | 'scout_attendance'     // 👀 Olheiro Europeu na Arquibancada (Nota >= 8.0 gera proposta real)
  | 'high_stakes_derby'     // ⚡ Clássico Lotado / Jogo de 6 Pontos (Recompensa dobrada, pressão máxima)
  | 'golden_opportunity'    // 🚑 Chance de Ouro (Titular suspenso/lesionado - titularidade imediata)
  | 'board_double_bonus';   // 💰 Bicho Dobrado (Diretoria promete premiação dobrada)

export interface SpecialMatchEvent {
  id: string;
  type: SpecialMatchEventType;
  title: string;
  badge: string;
  tagline: string;
  description: string;
  activeWeek: number;
  bonusMultiplier?: number;
  minRatingTarget?: number;
  resolved?: boolean;
  rewardClaimed?: boolean;
}

// -------------------------------------------------------------
// 4. RIVALIDADE PESSOAL NA TEMPORADA
// -------------------------------------------------------------
export interface SeasonRivalry {
  seasonYear: number;
  rivalId: string;
  rivalName: string;
  rivalClubId: string;
  rivalClubName: string;
  rivalClubShortName: string;
  rivalPrimaryColor: string;
  rivalAvatarIcon: string;
  rivalRole: string; // Ex: 'Artilheiro do Palmeiras' ou 'Técnico do Flamengo'
  rivalOverall: number;
  stats: {
    userGoals: number;
    rivalGoals: number;
    userAssists: number;
    rivalAssists: number;
    userAverageRating: number;
    rivalAverageRating: number;
    userWins: number;
    rivalWins: number;
    matchesPlayed: number;
  };
  winnerDetermined?: boolean;
  userWonRivalry?: boolean;
}

// -------------------------------------------------------------
// 5. CENTRAL DE CONQUISTAS & DESAFIOS (Tiers Bronze -> Prata -> Ouro -> Lendário)
// -------------------------------------------------------------
export type AchievementTier = 'bronze' | 'silver' | 'gold' | 'legendary';

export interface TieredAchievement {
  id: string;
  title: string;
  description: string;
  icon: string;
  tier: AchievementTier;
  category: 'goals' | 'matches' | 'titles' | 'derbies' | 'dynasty' | 'skills';
  currentValue: number;
  targetValue: number;
  unlocked: boolean;
  claimed: boolean;
  rewardType: 'money' | 'boot' | 'ball' | 'points';
  rewardValue: number;
  rewardLabel: string;
}

// ============================================================================
// MEGA ATUALIZAÇÃO PARTE 2: FELICIDADE, FAMÍLIA, CONTRATOS, JANELA & PIX
// ============================================================================

export interface FamilyMember {
  id: string;
  name: string;
  relationship: 'namorada' | 'esposa' | 'namorado' | 'marido' | 'filho' | 'filha';
  age: number;
  affinity: number; // 0 a 100
  profession?: string;
  bornWeek?: number;
  bornYear?: number;
  marriedWeek?: number;
  marriedYear?: number;
}

export type FamilyEventType = 
  | 'meet_partner'
  | 'first_date'
  | 'propose'
  | 'wedding'
  | 'baby_born'
  | 'family_trip'
  | 'anniversary'
  | 'breakup';

export interface FamilyEvent {
  type: FamilyEventType;
  week: number;
  year: number;
  description: string;
  happinessImpact: number;
  familyMemberId?: string;
  childName?: string; // nome escolhido pelo jogador
}

export type TransferWindowStatus = 'open' | 'closed';

export interface ContractOffer {
  clubId: string;
  clubName: string;
  weeklyWage: number;
  contractWeeks: number;
  signingBonus: number;
  squadRole: SquadRoleStatus;
}

export interface PixOrder {
  id: string;
  userId: string;
  packageId: string;
  packageName: string;
  amountCents: number;
  status: 'pending' | 'approved' | 'expired' | 'refunded';
  pixCopiaECola?: string;
  qrCodeBase64?: string;
  externalId?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface SupportTicket {
  id: string;
  userId: string;
  category: 'pix_vip' | 'bug' | 'sugestao';
  message: string;
  orderId?: string;
  status: 'aberto' | 'respondido' | 'resolvido';
  createdAt: string;
}

export interface CustomChallenge {
  id: string;
  title: string;
  description: string;
  type: 'goals' | 'assists' | 'matches' | 'rating' | 'clean_sheets' | 'wins' | 'saves' | 'tackles';
  target: number;
  current: number;
  deadlineWeek: number;
  deadlineYear: number;
  rewardMoney: number;
  rewardReputation: number;
  status: 'active' | 'completed' | 'failed';
  createdAtWeek: number;
}





// Snapshot da partida ao vivo em andamento: fechar/recarregar não rerola o
// jogo. Gravado em eventos relevantes (gol, momento resolvido, cartão) e
// limpo ao concluir/abandonar (abandono conta o resultado atual).
export interface LiveMatchLineupEntry {
  id: string;
  name: string;
  position: string;
  overall: number;
  number: number;
  isUser: boolean;
  isCaptain: boolean;
  isPenalty: boolean;
  isFreeKick: boolean;
}

export interface LiveMatchSnapshot {
  fixtureId: string;
  week: number;
  seasonYear: number;
  minute: number;
  homeScore: number;
  awayScore: number;
  scorers: { playerId: string; name: string; minute: number; assistPlayerId?: string; assistPlayerName?: string }[];
  comments: { minute: number; text: string; type: 'goal' | 'chance' | 'card' | 'normal' }[];
  effortLevel: 1 | 2 | 3;
  tacticPosture: 'attacking' | 'balanced' | 'defensive' | 'counter' | 'possession';
  homeLineup: LiveMatchLineupEntry[];
  awayLineup: LiveMatchLineupEntry[];
  homeBenchIds: string[];
  awayBenchIds: string[];
  subsLeft: number;
  homeOffsides: number;
  awayOffsides: number;
  userRatingBonus: number;
  userRatingPenalty: number;
  userInjured: boolean;
  userSentOff: boolean;
  counters: {
    shotsHome: number; shotsAway: number;
    shotsOnTargetHome: number; shotsOnTargetAway: number;
    foulsHome: number; foulsAway: number;
    cornersHome: number; cornersAway: number;
    possessionHomeSum: number; possessionMinutes: number;
  };
  isFinished: boolean;
}
