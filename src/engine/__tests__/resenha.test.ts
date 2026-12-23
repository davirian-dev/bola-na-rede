import { describe, it, expect } from 'vitest';
import {
  filterProfanity, hasProfanity, applyLanguageToDilemma,
  pickResenhaLine, interpretSituation, RESENHA_LINES, normalizeLanguageMode,
  regionFromClub, pickRegionalLine, REGIONAL_LINES,
} from '@/engine/resenha';
import { RESENHA_DIALOGUES } from '@/data/resenhaDialogues';
import { DILEMMAS_DATABASE } from '@/data/dilemmas';
import { applyDilemmaResolution } from '@/engine/dilemmaEngine';
import type { GameState } from '@/types/game';

describe('resenha: filtro de linguagem', () => {
  it('completa mantém palavrão; sem-palavrao suaviza mantendo sentido', () => {
    const t = 'Porra, véi, tu brocou pra caralho!';
    expect(filterProfanity(t, 'completa')).toBe(t);
    const clean = filterProfanity(t, 'sem-palavrao');
    expect(hasProfanity(clean)).toBe(false);
    expect(clean).toContain('brocou');
  });
  it('menor em cena suaviza mesmo no modo completo', () => {
    expect(hasProfanity(filterProfanity('Que merda, véi', 'completa', { minorInScene: true }))).toBe(false);
  });
  it('normalize: save antigo/inválido cai em completa', () => {
    expect(normalizeLanguageMode(undefined)).toBe('completa');
    expect(normalizeLanguageMode('lixo')).toBe('completa');
    expect(normalizeLanguageMode('sem-palavrao')).toBe('sem-palavrao');
  });
  it('applyLanguageToDilemma filtra situação/opções/manchete sem mutar original', () => {
    const d0 = RESENHA_DIALOGUES.find((x) => x.id === 'r_press_rival_pre_classico')!;
    const shown = applyLanguageToDilemma(d0, 'sem-palavrao', 24);
    expect(hasProfanity(shown.situation)).toBe(false);
    expect(hasProfanity(d0.situation)).toBe(true);
    const kid = applyLanguageToDilemma(d0, 'completa', 15);
    expect(hasProfanity(kid.situation)).toBe(false);
  });
});

describe('resenha: banco e seleção', () => {
  it('muitas falas por contexto, com gíria de Salvador', () => {
    const all = Object.values(RESENHA_LINES).flat();
    expect(all.length).toBeGreaterThanOrEqual(50);
    const joined = all.join(' ').toLowerCase();
    for (const g of ['oxe', 'véi', 'massa', 'resenha', 'barril', 'brocou', 'se ligue', 'tá ligado', 'pivete']) {
      expect(joined).toContain(g);
    }
  });
  it('pick não repete as recentes', () => {
    const recent = RESENHA_LINES.rival.slice(0, -1);
    expect(pickResenhaLine('rival', recent, () => 0)).toBe(RESENHA_LINES.rival.at(-1));
  });
  it('diálogos novos entraram no banco geral, ids únicos, 3 opções com consequência', () => {
    expect(RESENHA_DIALOGUES.length).toBeGreaterThanOrEqual(15);
    const ids = DILEMMAS_DATABASE.map((d) => d.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const d of RESENHA_DIALOGUES) {
      expect(d.options.length).toBe(3);
      for (const opt of d.options) expect(Object.keys(opt.consequences).length).toBeGreaterThan(0);
    }
    const tones = new Set(RESENHA_DIALOGUES.flatMap((d) => d.options.map((o) => o.tone)));
    for (const t of ['humble', 'cocky', 'aggressive', 'calm', 'firm', 'professional']) expect(tones.has(t as never)).toBe(true);
  });
});

describe('resenha: interpretação e consequência', () => {
  it('mesma situação, leituras diferentes por moral/relação/idade/divisão', () => {
    expect(interpretSituation({ age: 14 }).tone).toBe('humilde');
    expect(interpretSituation({ result: 'loss', fanApproval: 20 }).tone).toBe('puto');
    expect(interpretSituation({ result: 'win', fanApproval: 90 }).tone).toBe('resenha');
    expect(interpretSituation({ coachTrust: 20 }).tone).toBe('professional');
    expect(interpretSituation({ division: 'serie_d' }).tone).toBe('provocador');
    const lines = new Set([
      interpretSituation({ age: 14 }).line, interpretSituation({ result: 'loss', fanApproval: 20 }).line,
      interpretSituation({ coachTrust: 20 }).line, interpretSituation({}).line,
    ]);
    expect(lines.size).toBe(4);
  });
  it('escolha provocadora mexe em torcida/moral e vira manchete', () => {
    const dilemma = RESENHA_DIALOGUES.find((x) => x.id === 'r_press_rival_pre_classico')!;
    const state = {
      mode: 'player', currentWeek: 10, seasonYear: 2026, newsFeed: [],
      playerProfile: {
        coachTrust: 60, relationshipManager: 60, fanApproval: 60, relationshipFans: 60,
        squadChemistry: 65, familyHappiness: 60, relationshipFamily: 60,
        bankBalance: 1000, energy: 80, morale: 60, reputation: 50,
      },
    } as unknown as GameState;
    const out = applyDilemmaResolution(state, dilemma, dilemma.options[1]);
    expect(out.playerProfile!.fanApproval).toBeGreaterThan(60);
    expect(out.playerProfile!.morale).toBeGreaterThan(60);
    expect(out.newsFeed?.[0].headline).toContain('PROVOCOU');
  });
});

describe('resenha regional: Salvador manda, resto é tempero', () => {
  it('padrão e clube baiano são Bahia; outros estados pelo clube', () => {
    expect(regionFromClub()).toBe('bahia');
    expect(regionFromClub('bahia')).toBe('bahia');
    expect(regionFromClub('flamengo')).toBe('rio');
    expect(regionFromClub('gremio')).toBe('sul');
    expect(regionFromClub('remo_pa')).toBe('norte');
    expect(REGIONAL_LINES.bahia.length).toBeGreaterThan(REGIONAL_LINES.rio.length);
  });
  it('fora da Bahia a maioria segue baiana; origem explícita mantém sotaque', () => {
    expect(REGIONAL_LINES.bahia).toContain(pickRegionalLine({ clubIdOrName: 'flamengo', rng: () => 0.9 }));
    expect(REGIONAL_LINES.rio).toContain(pickRegionalLine({ origin: 'rio', rng: () => 0 }));
  });
});

describe('resenha: regressões da revisão ECC', () => {
  it('filtro não corrompe palavra legítima (fronteira de palavra)', () => {
    expect(filterProfanity('Disputa de Batedor e reputação', 'sem-palavrao')).toBe('Disputa de Batedor e reputação');
    expect(filterProfanity('na porrada', 'sem-palavrao')).toBe('na porrada');
    expect(hasProfanity('reputação')).toBe(false);
  });
  it('manchete no feed respeita sem-palavrao e menor', () => {
    const dilemma = RESENHA_DIALOGUES.find((x) => x.id === 'r_m_press_torcida_cobra')!;
    const base = {
      mode: 'manager', currentWeek: 5, seasonYear: 2026, newsFeed: [],
      managerProfile: { boardTrust: 60, fanApproval: 60, squadMorale: 60, mediaReputation: 60, reputation: 60 },
    } as unknown as GameState;
    const clean = applyDilemmaResolution({ ...base, languageMode: 'sem-palavrao' } as GameState, dilemma, dilemma.options[1]);
    expect(hasProfanity(clean.newsFeed![0].headline)).toBe(false);
    const full = applyDilemmaResolution({ ...base, languageMode: 'completa' } as GameState, dilemma, dilemma.options[1]);
    expect(hasProfanity(full.newsFeed![0].headline)).toBe(true);
  });
});
