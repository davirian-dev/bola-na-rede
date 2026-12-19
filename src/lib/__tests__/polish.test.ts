import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { haptic, HAPTIC } from '../haptics';

const read = (rel: string) => readFileSync(path.resolve(__dirname, '../../..', rel), 'utf8');

describe('polimento sem função nova (18/12/2026)', () => {
  it('haptic não quebra sem window/navigator.vibrate e padrões são curtos', () => {
    expect(() => haptic(HAPTIC.kick)).not.toThrow();
    expect(HAPTIC.kick).toBeLessThanOrEqual(30);
    const goalTotal = (HAPTIC.goal as readonly number[]).reduce((a, b) => a + b, 0);
    expect(goalTotal).toBeLessThanOrEqual(200);
  });

  it('dashboard não importa estaticamente os pesados sob demanda', () => {
    const dash = read('src/app/dashboard/page.tsx');
    for (const heavy of [
      "from '@/components/game/LiveMatchModal'",
      "from '@/components/game/MomentPlayMinigame'",
      "from '@/components/game/FreestyleMinigame'",
      "from '@/components/game/NSSPenaltyMinigame'",
      "from '@/components/game/AvatarCreatorModal'",
    ]) {
      // Só pode aparecer dentro de import() dinâmico, nunca import estático.
      expect(dash).not.toContain(`} ${heavy}`);
      expect(dash).toContain(`import('${heavy.slice(6, -1)}')`);
    }
    expect(dash).toContain('lazyComponent');
  });

  it('modal de partida usa Phaser lazy', () => {
    const modal = read('src/components/game/LiveMatchModal.tsx');
    expect(modal).toContain('PhaserPitchMinigameLazy');
    expect(modal).not.toContain("from '@/components/match/PhaserPitchMinigame';");
  });

  it('lance decisivo tem som e vibração', () => {
    const moment = read('src/components/game/MomentPlayMinigame.tsx');
    expect(moment).toContain('sound.playKickPower');
    expect(moment).toContain('sound.playGoal');
    expect(moment).toContain('haptic(HAPTIC.goal)');
  });

  it('minigames NSS têm watchdog de lance', () => {
    for (const f of [
      'NSSLongShotMinigame',
      'NSSFreeKickMinigame',
      'NSSPenaltyMinigame',
      'NSSHeaderMinigame',
      'NSSInsideBoxMinigame',
      'NSSPassMinigame',
    ]) {
      expect(read(`src/components/game/${f}.tsx`)).toContain('useShotWatchdog(');
    }
  });

  it('tutorial é diálogo acessível com foco e progresso', () => {
    const tut = read('src/components/onboarding/QuickTutorial.tsx');
    expect(tut).toContain('role="dialog"');
    expect(tut).toContain('aria-modal="true"');
    expect(tut).toContain('role="progressbar"');
    expect(tut).toContain('nextButtonRef.current?.focus()');
  });
});

describe('fatiar dashboard sem função nova (18/12/2026 noite)', () => {
  it('modais sob demanda fora do import estático e com gate de abertura', () => {
    const dash = read('src/app/dashboard/page.tsx');
    for (const name of [
      'NSSPlayerShopModal', 'TrophyRoomModal', 'ManagerRosterModal',
      'ManagerTransferModal', 'ManagerFinancesModal', 'TacticsBoard',
      'AchievementsModal', 'DilemmaModal', 'RoundResultModal',
    ]) {
      expect(dash).not.toMatch(new RegExp(`import \\{ ${name} \\} from`));
      expect(dash).toContain(`const ${name} = lazyComponent(`);
    }
    // Gate: modal fechado nem monta (chunk não baixa no load).
    expect(dash).toContain('{isShopModalOpen && (');
    expect(dash).toContain('{isTrophyRoomOpen && (');
    expect(dash).toContain('{pendingDilemma && (');
  });

  it('supabase só baixa sob demanda', () => {
    const client = read('src/lib/supabase/client.ts');
    expect(client).not.toContain("from '@supabase/ssr';\nimport type");
    expect(client).toContain("await import('@supabase/ssr')");
    expect(client).toContain('export async function getSupabase');
  });

  it('lazyComponent tem cache e placeholder inline', () => {
    const lazy = read('src/components/lazyComponent.tsx');
    expect(lazy).toContain('let cached');
    expect(lazy).toContain('inline = false');
  });

  it('dashboard lembra a aba (continuar de onde parou)', () => {
    const dash = read('src/app/dashboard/page.tsx');
    expect(dash).toContain("localStorage.getItem('bnr_dashboard_tab')");
    expect(dash).toContain("localStorage.setItem('bnr_dashboard_tab', tab)");
  });
});
