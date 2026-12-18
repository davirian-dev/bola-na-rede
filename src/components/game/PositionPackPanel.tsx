'use client';

// Cartão do pacote da posição: arquétipo, atributos-chave, treino recomendado,
// objetivo, lances decisivos, prêmio, comemoração e (no dashboard)
// estatísticas da posição + troca de posição principal com custo de adaptação.

import { useState } from 'react';
import { packFor, positionSwitchCost, emptyPositionStats } from '@/engine/positionPacks';
import { TRAINABLE_POSITIONS } from '@/engine/positionEngine';
import { PlayerCareerProfile, Position, TrainingFocus } from '@/types/game';

const FOCUS_LABEL: Record<TrainingFocus, string> = {
  finishing: 'Finalização',
  pace: 'Ritmo e drible',
  passing: 'Passe e visão',
  defending: 'Defesa e posicionamento',
  physical: 'Físico',
  rest: 'Descanso',
};

const ATTR_LABEL: Record<string, string> = {
  pace: 'Velocidade', dribbling: 'Drible', tackling: 'Desarme', defending: 'Defesa',
  attacking: 'Ataque', finishing: 'Finalização', passing: 'Passe', positioning: 'Posicionamento',
  heading: 'Cabeceio', crossing: 'Cruzamento', shooting: 'Chute', jumping: 'Salto',
  playmaker: 'Armador', elasticity: 'Elasticidade',
};

export function PositionPackCard({ position }: { position: Position }) {
  const pack = packFor(position);
  return (
    <div className="mt-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-3.5 space-y-2">
      <p className="text-sm font-black">
        {pack.icon} {pack.label} · {pack.archetype}
      </p>
      <p className="text-xs text-muted-foreground">{pack.description}</p>
      <div className="flex flex-wrap gap-1.5">
        {pack.keyAttributes.map((attr) => (
          <span key={attr} className="px-2 py-0.5 rounded-lg bg-secondary border border-border text-[11px] font-bold">
            {ATTR_LABEL[attr] || attr}
          </span>
        ))}
      </div>
      <ul className="text-[11px] text-muted-foreground space-y-0.5">
        <li>🏋️ Treino recomendado: <strong className="text-foreground">{FOCUS_LABEL[pack.recommendedFocus]}</strong> (+15% de ganho)</li>
        <li>🎯 Objetivo típico: {pack.objectives[0].label}</li>
        <li>⚡ Lances decisivos: {pack.decisiveMoments.join(' · ')}</li>
        <li>🏆 Prêmio da posição: <strong className="text-foreground">{pack.award.name}</strong> ({pack.award.metricLabel})</li>
        <li>🎉 Comemoração sugerida: {pack.celebrationLabel}</li>
      </ul>
    </div>
  );
}

export function PositionPackDashboard({
  profile,
  onSwitch,
}: {
  profile: PlayerCareerProfile;
  onSwitch: (position: Position) => { success: boolean; message: string };
}) {
  const pack = packFor(profile.position);
  const stats = { ...emptyPositionStats(), ...(profile.positionStats || {}) };
  const [feedback, setFeedback] = useState<string | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<Position | null>(null);

  const doSwitch = (target: Position) => {
    const result = onSwitch(target);
    setFeedback(result.message);
    setConfirmTarget(null);
  };

  return (
    <div className="space-y-3">
      <PositionPackCard position={profile.position} />

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {pack.statLabels.map(({ key, label }) => (
          <div key={key} className="rounded-xl bg-secondary/60 border border-border p-2.5 text-center">
            <span className="block text-lg font-black">{stats[key]}</span>
            <span className="block text-[10px] font-bold text-muted-foreground uppercase tracking-wide">{label}</span>
          </div>
        ))}
      </div>

      <div className="rounded-2xl bg-secondary/40 border border-border p-3.5 space-y-2.5">
        <span className="text-xs font-bold block">Trocar posição principal (cobra adaptação):</span>
        <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
          {TRAINABLE_POSITIONS.filter((tp) => tp.id !== profile.position).map((tp) => {
            const cost = positionSwitchCost(profile, tp.id);
            return (
              <button
                key={tp.id}
                type="button"
                onClick={() => setConfirmTarget(tp.id)}
                className="min-h-11 p-2 rounded-xl border border-border bg-card hover:border-amber-500/50 text-center cursor-pointer"
                title={cost.label}
              >
                <span className="font-mono font-black text-xs block">{tp.id}</span>
                <span className="text-[9px] text-muted-foreground block">
                  {cost.adaptationWeeks > 0 ? `~${cost.adaptationWeeks} sem · -${cost.overallPenalty} OVR` : 'troca livre'}
                </span>
              </button>
            );
          })}
        </div>
        {confirmTarget && (
          <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 space-y-2">
            <p className="text-xs">
              Virar <strong>{packFor(confirmTarget).label}</strong>? {positionSwitchCost(profile, confirmTarget).label}.
              Custa {positionSwitchCost(profile, confirmTarget).energyCost} de energia
              {positionSwitchCost(profile, confirmTarget).moraleCost > 0
                ? ` e ${positionSwitchCost(profile, confirmTarget).moraleCost} de moral`
                : ''}. A posição antiga vira secundária dominada.
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => doSwitch(confirmTarget)}
                className="min-h-11 px-4 rounded-xl bg-amber-500 text-zinc-950 text-sm font-black cursor-pointer"
              >
                Trocar
              </button>
              <button
                type="button"
                onClick={() => setConfirmTarget(null)}
                className="min-h-11 px-4 rounded-xl bg-secondary border border-border text-sm font-bold cursor-pointer"
              >
                Cancelar
              </button>
            </div>
          </div>
        )}
        {feedback && <p className="text-xs font-bold text-emerald-500">{feedback}</p>}
      </div>
    </div>
  );
}
