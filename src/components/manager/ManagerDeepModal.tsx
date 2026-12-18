'use client';

import { useModalDismiss } from '@/hooks/useModalDismiss';
// Treinador profundo: treino semanal, coletiva, base/olheiro e estádio evolutivo.
import React, { useMemo, useState } from 'react';
import { useGameStore } from '@/store/gameStore';
import {
  DEFAULT_STADIUM, STADIUM_AREAS, StadiumArea, StadiumLevels, TRAINING_FOCUSES, TrainingFocus,
  pressQuestionForWeek, scoutReport, stadiumEconomics, stadiumTier, upgradeCost, weeklyTrainingOutcome,
} from '@/engine/managerDeep';

const fmt = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });

export function ManagerDeepModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  useModalDismiss(isOpen, onClose);
  const manager = useGameStore((s) => s.managerProfile);
  const clubs = useGameStore((s) => s.clubs);
  const currentWeek = useGameStore((s) => s.currentWeek);
  const seasonYear = useGameStore((s) => s.seasonYear);
  const updateManagerDeep = useGameStore((s) => s.updateManagerDeep);
  const promoteYouthProspect = useGameStore((s) => s.promoteYouthProspect);
  const [tab, setTab] = useState<'treino' | 'coletiva' | 'base' | 'estadio'>('treino');
  const [msg, setMsg] = useState('');
  const club = manager ? clubs[manager.clubId] : undefined;
  const levels: StadiumLevels = useMemo(
    () => ({ ...DEFAULT_STADIUM, ...((manager?.stadiumLevels ?? {}) as Partial<StadiumLevels>) }),
    [manager?.stadiumLevels],
  );
  const tier = stadiumTier(levels);
  const ticketPrice = manager?.stadiumUpgrades?.ticketPrice ?? 30;
  const econ = stadiumEconomics(levels, ticketPrice, manager?.fanApproval ?? manager?.fansConfidence ?? 60);
  const press = pressQuestionForWeek(manager?.id ?? 'treinador', currentWeek);
  const prospects = scoutReport(manager?.id ?? 'treinador', currentWeek, manager?.scoutingLevel ?? 1);
  if (!isOpen || !manager) return null;

  const clamp = (v: number) => Math.max(0, Math.min(100, v));
  const trainedThisWeek = manager.deepTrainingWeek === currentWeek && manager.deepTrainingSeasonYear === seasonYear;
  const pressedThisWeek = manager.deepPressWeek === currentWeek && manager.deepPressSeasonYear === seasonYear;
  const doTraining = (focus: TrainingFocus) => {
    if (trainedThisWeek) { setMsg('Treino da semana já feito — próximo foco só na semana que vem.'); return; }
    const repeat = manager.deepTrainingFocus === focus ? (manager.deepTrainingRepeat ?? 1) + 1 : 1;
    const out = weeklyTrainingOutcome(focus, repeat, manager.trainingUpgrades?.ctLevel ?? levels.ct);
    updateManagerDeep({
      deepTrainingFocus: focus, deepTrainingWeek: currentWeek, deepTrainingSeasonYear: seasonYear, deepTrainingRepeat: repeat,
      entrosamento: clamp((manager.entrosamento ?? 60) + out.entrosamento),
      squadMorale: clamp((manager.squadMorale ?? 65) + out.morale),
      setPieceLevel: Math.min(100, (manager.setPieceLevel ?? 40) + out.setPiece),
    });
    setMsg(`${out.message} Entrosamento ${out.entrosamento >= 0 ? '+' : ''}${out.entrosamento}, moral ${out.morale >= 0 ? '+' : ''}${out.morale}, bola parada +${out.setPiece}, risco de lesão ${out.injuryRisk}%.`);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-2" role="dialog" aria-label="Treinador completo">
      <div className="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-3xl bg-zinc-950 border border-emerald-500/40 p-4 space-y-3 text-zinc-100">
        <div className="flex items-center gap-2">
          <h3 className="text-base font-black flex-1">🧑‍🏫 Treinador completo — {club?.name ?? 'Clube'} • Semana {currentWeek}/{seasonYear}</h3>
          <button type="button" onClick={onClose} className="px-3 py-2 rounded-xl bg-zinc-800 font-black cursor-pointer" aria-label="Fechar">✕</button>
        </div>
        <p className="text-[11px] text-zinc-400">
          Orçamento <b className="text-emerald-300">{fmt(club?.budget ?? 0)}</b> • Diretoria {Math.round(manager.boardTrust ?? manager.boardConfidence)} • Torcida {Math.round(manager.fanApproval ?? manager.fansConfidence)} • Moral {Math.round(manager.squadMorale ?? 65)} • Entrosamento {Math.round(manager.entrosamento ?? 60)}% • Bola parada {Math.round(manager.setPieceLevel ?? 40)}
          {manager.boardObjective ? <> • Meta: <b>{manager.boardObjective}</b></> : null}
        </p>
        <div className="flex flex-wrap gap-1.5">
          {([['treino', '🏋️ Treino semanal'], ['coletiva', '🎤 Coletiva'], ['base', '🌱 Base / Olheiro'], ['estadio', '🏟️ Estádio / CT']] as const).map(([id, label]) => (
            <button key={id} type="button" onClick={() => setTab(id)}
              className={`px-3 py-2 rounded-xl text-xs font-black cursor-pointer ${tab === id ? 'bg-emerald-500 text-black' : 'bg-zinc-800'}`}>{label}</button>
          ))}
        </div>
        {msg && <p className="text-xs font-bold text-emerald-300" aria-live="polite">{msg}</p>}

        {tab === 'treino' && (
          <div className="space-y-2">
            <p className="text-xs text-zinc-400">Um foco por semana, com consequência. Repetir o mesmo foco cansa o elenco. Foco atual: <b>{manager.deepTrainingFocus ?? 'nenhum'}</b>{trainedThisWeek ? ' (já treinou esta semana — um foco por semana)' : ''}</p>
            <div className="grid sm:grid-cols-2 gap-2">
              {TRAINING_FOCUSES.map((f) => (
                <button key={f.id} type="button" disabled={trainedThisWeek} onClick={() => doTraining(f.id)}
                  className={`text-left rounded-2xl p-3 border cursor-pointer ${manager.deepTrainingFocus === f.id ? 'border-emerald-400 bg-emerald-500/15' : 'border-zinc-800 bg-zinc-900 hover:border-emerald-500/50'}`}>
                  <b>{f.icon} {f.name}</b>
                  <span className="block text-[11px] text-emerald-300 mt-1">▲ {f.gain}</span>
                  <span className="block text-[11px] text-amber-300">▼ {f.cost}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {tab === 'coletiva' && (
          <div className="space-y-2">
            <p className="text-sm font-black">🎤 {press.question}</p>{pressedThisWeek && <p className="text-xs text-amber-300">Coletiva da semana já respondida — próxima na semana que vem.</p>}
            {press.choices.map((choice) => (
              <button key={choice.label} type="button" disabled={pressedThisWeek}
                onClick={() => {
                  if (pressedThisWeek) return;
                  updateManagerDeep({
                    deepPressWeek: currentWeek, deepPressSeasonYear: seasonYear,
                    boardTrust: clamp((manager.boardTrust ?? manager.boardConfidence) + choice.board),
                    fanApproval: clamp((manager.fanApproval ?? manager.fansConfidence) + choice.fans),
                    squadMorale: clamp((manager.squadMorale ?? 65) + choice.morale),
                    mediaReputation: clamp((manager.mediaReputation ?? manager.reputation) + choice.media),
                  });
                  setMsg(`${choice.consequence} (diretoria ${choice.board >= 0 ? '+' : ''}${choice.board}, torcida ${choice.fans >= 0 ? '+' : ''}${choice.fans}, moral ${choice.morale >= 0 ? '+' : ''}${choice.morale})`);
                }}
                className="block w-full text-left rounded-2xl p-3 bg-zinc-900 border border-zinc-800 hover:border-fuchsia-500/60 cursor-pointer">
                <b>{choice.label}</b>
                <span className="block text-[11px] text-zinc-400 mt-0.5">Trade-off visível: diretoria {choice.board}, torcida {choice.fans}, moral {choice.morale}, imprensa {choice.media}</span>
              </button>
            ))}
          </div>
        )}

        {tab === 'base' && (
          <div className="space-y-2">
            <p className="text-xs text-zinc-400">Relatório do olheiro (nível {manager.scoutingLevel}) — base/Sub-20 do teu clube. Promover coloca o jovem no elenco profissional de verdade.</p>
            {prospects.map((p) => {
              const promoted = (manager.promotedYouth ?? []).includes(p.id);
              return (
                <div key={p.id} className="rounded-2xl p-3 bg-zinc-900 border border-zinc-800 flex items-center gap-3">
                  <span className="text-2xl">🌱</span>
                  <span className="flex-1 text-xs"><b>{p.name}</b> • {p.age} anos • {p.position}<br />
                    <span className="text-zinc-400">OVR {p.overall} → potencial {p.potential}. {p.note}</span></span>
                  <button type="button" disabled={promoted}
                    onClick={() => {
                      const res = promoteYouthProspect(p);
                      setMsg(res.success ? `${res.message} A molecada da comunidade comemorou.` : res.message);
                    }}
                    className="px-3 py-2 rounded-xl bg-emerald-500 text-black text-xs font-black disabled:opacity-40 cursor-pointer">
                    {promoted ? 'Promovido ✓' : 'Promover'}
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {tab === 'estadio' && (
          <div className="space-y-2">
            <div className="rounded-2xl bg-gradient-to-b from-sky-900 to-emerald-950 border border-emerald-500/30 p-3 text-center">
              <p className="text-3xl">{tier.icon}</p>
              <p className="font-black">{tier.name}</p>
              <p className="text-[11px] text-zinc-300">Capacidade {econ.capacity.toLocaleString('pt-BR')} • público estimado {econ.attendance.toLocaleString('pt-BR')} • bilheteria/jogo {fmt(econ.ticketRevenue)} • manutenção {fmt(econ.maintenance)} • líquido {fmt(econ.net)}</p>
              <p className="text-[10px] text-zinc-400">Do campo de terra da favela à arena: cada obra sai do orçamento do clube.</p>
            </div>
            {STADIUM_AREAS.map((area) => {
              const level = levels[area.id];
              const cost = upgradeCost(level);
              return (
                <div key={area.id} className="rounded-2xl p-3 bg-zinc-900 border border-zinc-800 flex items-center gap-3">
                  <span className="text-xl">{area.icon}</span>
                  <span className="flex-1 text-xs"><b>{area.name}</b> — nível {level}/5 {'●'.repeat(level)}{'○'.repeat(5 - level)}<br />
                    <span className="text-zinc-400">{area.benefit}</span></span>
                  <button type="button" disabled={level >= 5}
                    onClick={() => {
                      const next: StadiumLevels = { ...levels, [area.id]: Math.min(5, level + 1) as StadiumLevels[StadiumArea] };
                      const res = updateManagerDeep({ stadiumLevels: next }, -cost);
                      setMsg(res.success ? `${area.name} subiu pro nível ${level + 1} por ${fmt(cost)}. ${area.benefit}.` : res.message);
                    }}
                    className="px-3 py-2 rounded-xl bg-amber-400 text-black text-xs font-black disabled:opacity-40 cursor-pointer">
                    {level >= 5 ? 'Máximo' : `Melhorar ${fmt(cost)}`}
                  </button>
                </div>
              );
            })}
          </div>
        )}
        <p className="text-[10px] text-zinc-500">Divisões/acesso, elenco/contratos, transferências, tática, calendário/copas e estatísticas seguem nos modais Elenco, Tática, Mercado, Finanças e Carreira — este pacote completa treino, coletiva, base e estádio.</p>
      </div>
    </div>
  );
}
