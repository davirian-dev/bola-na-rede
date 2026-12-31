import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { cpuBattleScore, styleRanking, tournamentOpponent } from '@/engine/freestyle';
import { salesChannel, salesContactUrl, salesPixEmail, SALES_PIX_EMAIL } from '@/lib/whatsappSales';
import { migratePersistedState } from '@/store/saveFile';
import { generateBrazilDatabase } from '@/data/brazilSeed';
import { generateEuropeanClubs } from '@/data/europeanLeaguesSeed';
import { generateGlobalClubs } from '@/data/globalLeaguesSeed';
import { applyRealWorldData } from '@/data/realWorldIntegration';
import { generateAnnualCalendar } from '@/engine/calendar';

// Lote P0 da auditoria completa 21/12/2026 (playtest S23+ + rotas).
describe('P0 item 3 — DGX duplicado contra si mesmo na Série D', () => {
  const clubs = applyRealWorldData({
    ...generateBrazilDatabase().clubs,
    ...generateEuropeanClubs(),
    ...generateGlobalClubs(),
  });

  it('sigla única em todo o Brasil A–D (acesso/rebaixamento não colide)', () => {
    const brasil = Object.values(clubs).filter((c) => ['A', 'B', 'C', 'D'].includes(c.division));
    const seen = new Map<string, string>();
    for (const club of brasil) {
      expect(seen.has(club.shortName), `${club.shortName}: ${seen.get(club.shortName)} x ${club.name}`).toBe(false);
      seen.set(club.shortName, club.name);
    }
    expect(clubs['decisao_goiana']?.shortName).toBe('DGO');
    expect(clubs['democrata_gv']?.shortName).toBe('DGV');
  });

  it('nenhum fixture do calendário anual é time contra si mesmo', () => {
    const { allFixtures: fixtures } = generateAnnualCalendar(clubs, 2026);
    expect(fixtures.length).toBeGreaterThan(1000);
    for (const f of fixtures) {
      if (f.homeClubId.startsWith('slot:') || f.awayClubId.startsWith('slot:')) continue;
      expect(f.homeClubId, f.id).not.toBe(f.awayClubId);
    }
  });

  it('save antigo com DGX migra p/ siglas distintas; sigla editada fica', () => {
    const migrated = migratePersistedState({
      clubs: {
        decisao_goiana: { id: 'decisao_goiana', shortName: 'DGX' },
        democrata_gv: { id: 'democrata_gv', shortName: 'DGX' },
        sampaio_correa: { id: 'sampaio_correa', shortName: 'MEU' },
      },
    }, 1);
    const mClubs = migrated.clubs as Record<string, { shortName: string }>;
    expect(mClubs.decisao_goiana.shortName).toBe('DGO');
    expect(mClubs.democrata_gv.shortName).toBe('DGV');
    expect(mClubs.sampaio_correa.shortName).toBe('MEU');
  });
});

describe('P0 item 7 — freestyle final/batalha nível 5 vencível', () => {
  it('batalha nível 5 fica abaixo de sessão excelente (12–14 mil)', () => {
    for (let i = 0; i < 200; i++) {
      const score = cpuBattleScore(`seed-${i}`, 5);
      expect(score).toBeGreaterThanOrEqual(10200);
      expect(score).toBeLessThanOrEqual(11800);
      expect(score).toBeLessThan(12000);
    }
    for (let i = 0; i < 50; i++) {
      expect(cpuBattleScore(`seed-${i}`, 1)).toBeLessThanOrEqual(7000);
      // Progressão monotônica por nível na mesma seed não é garantida pelo
      // rng, mas o teto de cada nível sobe.
      expect(cpuBattleScore(`seed-${i}`, 5)).toBeGreaterThan(cpuBattleScore(`seed-${i}`, 1));
    }
  });

  it('FINAL do torneio vencível com 12 mil; oitavas acessíveis', () => {
    for (let i = 0; i < 200; i++) {
      expect(tournamentOpponent(`seed-${i}`, 3).targetScore).toBeLessThanOrEqual(12000);
      expect(tournamentOpponent(`seed-${i}`, 3).targetScore).toBeGreaterThanOrEqual(10800);
      expect(tournamentOpponent(`seed-${i}`, 0).targetScore).toBeLessThanOrEqual(5700);
    }
  });

  it('ranking de estilo não passa do teto de sessão excelente', () => {
    for (let i = 0; i < 50; i++) {
      for (const row of styleRanking(0, `seed-${i}`)) {
        if (!row.you) expect(row.score).toBeLessThanOrEqual(11500);
      }
    }
  });
});

describe('P0 item 4 — venda quebrada (mailto sem destinatário)', () => {
  it('sem número de WhatsApp, pedido cai no e-mail Pix do modal PRO', () => {
    // Ambiente de teste não tem NEXT_PUBLIC_WHATSAPP_VENDAS/PIX_KEY.
    expect(salesChannel()).toBe('email');
    const url = salesContactUrl('Quero comprar o Pacote Craque', 'vendas@example.com');
    expect(url.startsWith('mailto:vendas@example.com?')).toBe(true);
    expect(url).not.toContain('mailto:?');
  });

  it('fallback inválido/vazio nunca gera mailto sem destinatário', () => {
    for (const bad of ['', '   ', 'nao-e-email', undefined]) {
      expect(salesPixEmail(bad)).toBe(SALES_PIX_EMAIL);
      expect(salesContactUrl('oi', bad)).toContain(`mailto:${SALES_PIX_EMAIL}?`);
    }
    expect(salesPixEmail('outro@exemplo.com')).toBe('outro@exemplo.com');
  });

  it('loja não promete WhatsApp sem número configurado', () => {
    const page = readFileSync(new URL('../../app/loja-pix/page.tsx', import.meta.url), 'utf8');
    expect(page).toContain('salesChannel()');
    expect(page).toContain('Pedir por e-mail (Pix)');
    expect(page).not.toContain('>Pedir no WhatsApp<');
  });
});

import {
  createCompressedStorage,
  inspectMainSave,
  isCorruptRawSave,
  quarantineCorruptMainSave,
  recoverMainSave,
  saveSlotKey,
  SAVE_BACKUP_KEY,
  SAVE_STORAGE_KEY,
  type StorageLike,
} from '@/store/saveFile';

function memoryStorage(initial: Record<string, string> = {}): StorageLike & { data: Map<string, string> } {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

const validPersist = JSON.stringify({
  state: {
    mode: 'player', seasonYear: 2026, currentWeek: 3, generation: 1,
    playerProfile: { name: 'Teste', clubId: 'agu' },
    clubs: { agu: { id: 'agu', name: 'Águia de Marabá' } },
    leagues: {}, allFixtures: [],
  },
  version: 1,
});

describe('P0 item 5 — save corrompido sem tela infinita nem perda silenciosa', () => {
  it('detecta corrupção LZ e JSON puro inválido', () => {
    expect(isCorruptRawSave('LZ:@@@corrompido@@@')).toBe(true);
    expect(isCorruptRawSave('{"state":')).toBe(true);
    expect(isCorruptRawSave('lixo')).toBe(true);
    expect(isCorruptRawSave(validPersist)).toBe(false);
    expect(isCorruptRawSave(null)).toBe(false);
  });

  it('persist não sobrescreve save corrompido (carreira não some em silêncio)', () => {
    const storage = memoryStorage({ [SAVE_STORAGE_KEY]: 'LZ:@@@corrompido@@@' });
    const compressed = createCompressedStorage(() => storage);
    expect(compressed.getItem(SAVE_STORAGE_KEY)).toBeNull();
    compressed.setItem(SAVE_STORAGE_KEY, validPersist);
    expect(storage.data.get(SAVE_STORAGE_KEY)).toBe('LZ:@@@corrompido@@@');
    expect(storage.data.get(`${SAVE_STORAGE_KEY}:corrupt-backup`)).toBe('LZ:@@@corrompido@@@');
  });

  it('inspeciona e recupera de slot válido; corrompido vai p/ quarentena', () => {
    const storage = memoryStorage({
      [SAVE_STORAGE_KEY]: '{"state":',
      [saveSlotKey(2)]: validPersist,
      [SAVE_BACKUP_KEY]: 'lixo',
    });
    const inspection = inspectMainSave(storage);
    expect(inspection.status).toBe('corrupt');
    expect(inspection.recoverable).toHaveLength(1);
    expect(inspection.recoverable[0]).toMatchObject({ source: 'slot', slot: 2 });

    expect(recoverMainSave(storage, { source: 'slot', slot: 2 })).toBe(true);
    expect(storage.data.get(SAVE_STORAGE_KEY)).toBe(validPersist);
    expect(storage.data.get(`${SAVE_STORAGE_KEY}:corrupt-backup`)).toBe('{"state":');
    expect(inspectMainSave(storage).status).toBe('ok');
  });

  it('quarentena explícita guarda o bruto e libera começar de novo', () => {
    const storage = memoryStorage({ [SAVE_STORAGE_KEY]: 'lixo' });
    expect(quarantineCorruptMainSave(storage)).toBe(true);
    expect(storage.data.has(SAVE_STORAGE_KEY)).toBe(false);
    expect(storage.data.get(`${SAVE_STORAGE_KEY}:corrupt-backup`)).toBe('lixo');
    // Save válido nunca é quarentenado.
    const ok = memoryStorage({ [SAVE_STORAGE_KEY]: validPersist });
    expect(quarantineCorruptMainSave(ok)).toBe(false);
    expect(ok.data.get(SAVE_STORAGE_KEY)).toBe(validPersist);
  });

  it('recuperação recusa cópia inválida sem tocar no principal', () => {
    const storage = memoryStorage({
      [SAVE_STORAGE_KEY]: 'lixo',
      [saveSlotKey(1)]: '{"state":{}}',
    });
    expect(inspectMainSave(storage).recoverable).toHaveLength(0);
    expect(recoverMainSave(storage, { source: 'slot', slot: 1 })).toBe(false);
    expect(storage.data.get(SAVE_STORAGE_KEY)).toBe('lixo');
  });
});
