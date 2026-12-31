import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import type { useGameStore as UseGameStore } from '../gameStore';
import type { BootItem, Club, PlayerCareerProfile } from '@/types/game';

const memoryStorage = new Map<string, string>();
(globalThis as Record<string, unknown>).localStorage = {
  getItem: (k: string) => memoryStorage.get(k) ?? null,
  setItem: (k: string, v: string) => void memoryStorage.set(k, v),
  removeItem: (k: string) => void memoryStorage.delete(k),
};

let useGameStore: typeof UseGameStore;
beforeAll(async () => {
  ({ useGameStore } = await import('../gameStore'));
  (useGameStore as unknown as { persist: { setOptions: (o: unknown) => void } }).persist.setOptions({
    storage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
  });
}, 60_000);

describe('Auditoria 2026-12-31 — Segurança Loja & Modo Treinador', () => {
  beforeEach(() => {
    useGameStore.setState({
      mode: 'player',
      planTier: 'free',
      currentWeek: 5,
      seasonYear: 2026,
      isGuest: true,
      clubs: {
        c1: {
          id: 'c1', name: 'Clube 1', shortName: 'CL1', primaryColor: '#000', secondaryColor: '#fff',
          division: 'A', reputation: 70, budget: 50_000_000, wageBudget: 1_000_000,
          stadiumName: 'Arena', stadiumCapacity: 20000, stadiumLevel: 1, roster: [], youthRoster: [],
        } as unknown as Club,
      },
      playerProfile: {
        id: 'player-user-1',
        name: 'Davi',
        nickname: 'Davi',
        age: 20,
        position: 'ATA',
        clubId: 'c1',
        bankBalance: 10_000,
        energyDrinksCount: 0,
        lifestyleAssets: [],
      } as unknown as PlayerCareerProfile,
      managerProfile: undefined,
    });
  });

  it('rejeita custo negativo ou quantidade inválida em buyEnergyDrink', () => {
    const res = useGameStore.getState().buyEnergyDrink(1, -500_000, 'classic');
    expect(res.success).toBe(false);
    expect(useGameStore.getState().playerProfile?.bankBalance).toBe(10_000);
  });

  it('rejeita preço negativo/forjado em buyAndEquipBoot', () => {
    const fakeBoot = {
      id: 'fake-boot',
      name: 'Chuteira Hack',
      price: -100_000,
      durabilityMatches: 20,
      bonusAttribute: 'finishing',
      bonusValue: 2,
    } as unknown as BootItem;
    const res = useGameStore.getState().buyAndEquipBoot(fakeBoot);
    expect(res.success).toBe(false);
    expect(useGameStore.getState().playerProfile?.bankBalance).toBe(10_000);
  });

  it('bloqueia upgradeClubFacility no Modo Jogador sem debitar orçamento do clube', () => {
    const res = useGameStore.getState().upgradeClubFacility('ct');
    expect(res.success).toBe(false);
    expect(useGameStore.getState().clubs.c1.budget).toBe(50_000_000);
  });

  it('hardening de segurança: sem IP/hash/e-mail hardcoded e com migration RLS/entitlement', () => {
    const nextCfg = fs.readFileSync(path.resolve(process.cwd(), 'next.config.ts'), 'utf8');
    expect(nextCfg).not.toContain('77.216.198.126');
    expect(nextCfg).toContain('CLONE_BEACON_ORIGIN');

    const painelSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/app/painel-ao-vivo/page.tsx'), 'utf8');
    expect(painelSrc).not.toContain('661ee681');
    expect(painelSrc).toContain('getUser');

    const migPath = path.resolve(process.cwd(), 'supabase/migrations/20261231_06_audit_rls_and_leaderboard.sql');
    expect(fs.existsSync(migPath)).toBe(true);
    const migSql = fs.readFileSync(migPath, 'utf8');
    expect(migSql).toContain('get_my_entitlement');
    expect(migSql).toContain('auth.uid() = id');

    const chibiSrc = fs.readFileSync(path.resolve(process.cwd(), 'public/chibi3d/app.js'), 'utf8');
    expect(chibiSrc).toContain('assets/');

    const kitSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/editor/CommunityKitHub.tsx'), 'utf8');
    expect(kitSrc).toContain('512 * 1024');
    expect(kitSrc).toContain('data:image\\/(png|jpeg|webp);base64,');
  });
});
