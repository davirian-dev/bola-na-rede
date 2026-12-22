'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useGameStore } from '@/store/gameStore';
import { buildHeirInheritance, legacyManagerOffers } from '@/engine/heirLegacy';
import { formatCurrency } from '@/lib/calculations';

/** Tela de aposentadoria/legado: filho assume, virar técnico ou nova carreira. */
export function RetirementLegacy() {
  const profile = useGameStore((s) => s.playerProfile);
  const trophies = useGameStore((s) => s.trophies);
  const clubs = useGameStore((s) => s.clubs);
  const generation = useGameStore((s) => s.generation);
  const continueAsHeir = useGameStore((s) => s.continueAsHeir);
  const continueAsManager = useGameStore((s) => s.continueAsManager);
  const [childName, setChildName] = useState('');
  const [msg, setMsg] = useState('');

  const heir = useMemo(
    () => (profile ? buildHeirInheritance(profile, trophies.length) : null),
    [profile, trophies.length],
  );
  const offers = useMemo(
    () => (profile ? legacyManagerOffers(profile, trophies.length, clubs) : []),
    [profile, trophies.length, clubs],
  );
  if (!profile?.retired || !heir) return null;
  const cs = profile.careerStats;

  return (
    <section className="bnr-card border-amber-500/60 p-5 space-y-4" aria-label="Aposentadoria e legado">
      <div>
        <p className="text-[10px] font-black uppercase tracking-widest text-amber-400">
          Fim de uma era • Geração {generation || 1}
        </p>
        <h2 className="font-display text-2xl font-black">{profile.name} pendurou as chuteiras</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Aos {profile.retiredAge || profile.age} anos: {cs?.matchesPlayed ?? 0} jogos, {cs?.goals ?? 0} gols,{' '}
          {cs?.assists ?? 0} assistências, {trophies.length} título(s) e {formatCurrency(profile.bankBalance)} no banco.
          Como a dinastia continua?
        </p>
        {profile.dynasty && (
          <p className="text-xs text-amber-300/90 mt-1">
            Legado acumulado da família {profile.dynasty.surname}:{' '}
            {profile.dynasty.ancestors.reduce((a, x) => a + x.goals, 0) + (cs?.goals ?? 0)} gols em{' '}
            {profile.dynasty.ancestors.length + 1} geração(ões)
            {profile.dynasty.ancestors.map((a) => ` • ${a.name}: ${a.goals} gols`).join('')}
          </p>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-emerald-500/50 p-4 space-y-2">
          <h3 className="font-display font-black">👶 Filho assume</h3>
          <p className="text-xs text-muted-foreground">
            {heir.legacyLabel}. Entra na base aos 16 com potencial {heir.potential}, reputação{' '}
            {heir.startingReputation} e {formatCurrency(heir.inheritedMoney)} de estrutura.
          </p>
          <input
            value={childName}
            onChange={(e) => setChildName(e.target.value)}
            placeholder={heir.suggestedName}
            aria-label="Nome do filho"
            className="w-full rounded-xl bg-secondary px-3 py-2 text-sm"
          />
          <button
            type="button"
            onClick={() => setMsg(continueAsHeir(childName).message)}
            className="w-full min-h-12 rounded-xl bg-emerald-500 text-zinc-950 font-black text-sm uppercase"
          >
            Continuar com o filho
          </button>
        </div>

        <div className="rounded-2xl border border-sky-500/50 p-4 space-y-2">
          <h3 className="font-display font-black">📋 Virar técnico</h3>
          <p className="text-xs text-muted-foreground">Seu legado abriu estas portas:</p>
          {offers.map((o) => (
            <button
              key={o.clubId}
              type="button"
              onClick={() => setMsg(continueAsManager(o.clubId).message)}
              className="w-full min-h-12 rounded-xl bg-sky-500/15 border border-sky-500/50 px-3 py-2 text-left"
            >
              <span className="block text-sm font-black">{o.clubName} • Série {o.division}</span>
              <span className="block text-[11px] text-muted-foreground">{o.reason}</span>
            </button>
          ))}
        </div>

        <div className="rounded-2xl border border-border p-4 space-y-2">
          <h3 className="font-display font-black">🔄 Nova carreira</h3>
          <p className="text-xs text-muted-foreground">Começar do zero, outro nome, outra história.</p>
          <Link
            href="/jogar"
            className="flex min-h-12 items-center justify-center rounded-xl bg-secondary font-black text-sm uppercase"
          >
            Nova carreira
          </Link>
        </div>
      </div>
      {msg && <p className="text-sm font-bold text-emerald-400" role="status">{msg}</p>}
    </section>
  );
}
