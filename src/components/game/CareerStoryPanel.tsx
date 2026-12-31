'use client';

// ==============================================================================
// BOLA NA REDE: HISTÓRIA DA CARREIRA (Onda C)
// Escada base→D→C→B→A→Europa/seleção, capítulos, medidores de relação
// elenco/técnico/torcida/diretoria com efeito legível, cartão de objetivo
// do próximo jogo importante e entrevista/coletiva com trade-off.
// Acessível: medidores com role=progressbar, botões grandes, aria-live.
// ==============================================================================

import React, { useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { BookOpen, Check, Flag, Mic, Star, Target, X } from 'lucide-react';
import { useGameStore } from '@/store/gameStore';
import { useModalDismiss } from '@/hooks/useModalDismiss';
import { ChibiCharacter } from '@/components/game/ChibiCharacter';
import {
  CAREER_CHAPTERS,
  RELATIONSHIP_EFFECTS,
  RELATIONSHIP_LABELS,
  buildObjectiveCard,
  careerLadder,
  deriveRelationships,
  ensureCareerStory,
  relationshipGameplayEffects,
} from '@/engine/careerStory';
import type { RelationshipDelta, RelationshipKey } from '@/types/game';

const METER_ORDER: RelationshipKey[] = ['elenco', 'tecnico', 'torcida', 'diretoria'];

function meterTone(value: number): string {
  if (value >= 75) return 'bg-emerald-500';
  if (value >= 55) return 'bg-lime-500';
  if (value >= 40) return 'bg-amber-500';
  return 'bg-rose-500';
}

export function deltaLabel(delta: RelationshipDelta, mode: 'player' | 'manager'): string {
  return (Object.entries(delta) as [RelationshipKey, number][])
    .filter(([, v]) => v !== 0)
    .map(([key, v]) => {
      const label = key === 'tecnico' && mode === 'manager' ? 'Comissão' : RELATIONSHIP_LABELS[key];
      return `${label} ${v > 0 ? `+${v}` : v}`;
    })
    .join(' · ');
}

/** Painel da história: escada, capítulos, relações e objetivo. */
export function CareerStoryPanel() {
  const state = useGameStore(
    useShallow((s) => ({
      mode: s.mode,
      playerProfile: s.playerProfile,
      managerProfile: s.managerProfile,
      clubs: s.clubs,
      careerStory: s.careerStory,
      trophies: s.trophies,
      seasonYear: s.seasonYear,
      currentWeek: s.currentWeek,
    })),
  );
  const dismissDecisionPause = useGameStore((s) => s.dismissDecisionPause);
  const [showChapters, setShowChapters] = useState(false);

  if (!state.playerProfile && !state.managerProfile) return null;

  const story = ensureCareerStory(state as unknown as Parameters<typeof ensureCareerStory>[0]);
  const meters = deriveRelationships(state as unknown as Parameters<typeof deriveRelationships>[0]);
  const fx = relationshipGameplayEffects(meters);
  const ladder = careerLadder(state as unknown as Parameters<typeof careerLadder>[0]);
  const objective = buildObjectiveCard(state as unknown as Parameters<typeof buildObjectiveCard>[0]);
  const lastObjective = story.objectiveHistory[0];
  const unlockedIds = new Set(story.chaptersUnlocked.map((c) => c.id));
  const currentChapter = [...CAREER_CHAPTERS].reverse().find((c) => unlockedIds.has(c.id));

  return (
    <section
      aria-label="História da carreira"
      className="p-5 rounded-2xl bg-card border border-border shadow-sm space-y-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <ChibiCharacter action="corrida" className="h-24 w-12 shrink-0 object-contain drop-shadow-[0_6px_10px_rgba(0,0,0,0.4)]" label="Seu chibi na jornada da carreira" />
        <div className="flex-1 min-w-0">
          <h3 className="font-display text-base font-black text-foreground flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-emerald-500" aria-hidden />
            História da carreira
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            {currentChapter ? `${currentChapter.title} — ${currentChapter.description}` : 'Sua trajetória está começando.'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {story.objectiveStars > 0 && (
            <span className="px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-500 text-[11px] font-black flex items-center gap-1">
              <Star className="w-3.5 h-3.5" aria-hidden />
              {story.objectiveStars} estrela{story.objectiveStars > 1 ? 's' : ''} de objetivo
            </span>
          )}
          <button
            type="button"
            onClick={() => setShowChapters((v) => !v)}
            aria-expanded={showChapters}
            className="min-h-11 px-3 rounded-xl bg-secondary border border-border text-foreground text-xs font-bold cursor-pointer"
          >
            {showChapters ? 'Esconder capítulos' : `Capítulos (${unlockedIds.size}/${CAREER_CHAPTERS.length})`}
          </button>
        </div>
      </div>

      {story.lastDecisionPause && (
        <div
          role="status"
          className="p-3.5 rounded-xl bg-sky-500/10 border border-sky-500/40 flex items-start justify-between gap-3"
        >
          <p className="text-xs text-foreground">
            <strong className="font-black">Simulação parou numa decisão:</strong>{' '}
            {story.lastDecisionPause.label}
            {story.lastDecisionPause.weeksSimulated > 0
              ? ` (após ${story.lastDecisionPause.weeksSimulated} semana${story.lastDecisionPause.weeksSimulated > 1 ? 's' : ''} simulada${story.lastDecisionPause.weeksSimulated > 1 ? 's' : ''})`
              : ''}
            .
          </p>
          <button
            type="button"
            onClick={dismissDecisionPause}
            aria-label="Fechar aviso de decisão"
            className="min-h-11 min-w-11 p-2 rounded-lg hover:bg-secondary text-muted-foreground cursor-pointer shrink-0 flex items-center justify-center"
          >
            <X className="w-4 h-4" aria-hidden />
          </button>
        </div>
      )}

      {/* Escada de carreira */}
      <div>
        <ol
          aria-label="Escada da carreira: base, Série D, C, B, A, Europa e seleção"
          className="flex items-center gap-1 overflow-x-auto pb-1 no-scrollbar"
        >
          {ladder.steps.map((step, idx) => (
            <React.Fragment key={step.id}>
              {idx > 0 && <span aria-hidden className="text-muted-foreground text-xs shrink-0">→</span>}
              <li
                aria-current={step.status === 'current' ? 'step' : undefined}
                className={`shrink-0 px-2.5 py-1.5 rounded-full text-[11px] font-black border flex items-center gap-1 ${
                  step.status === 'current'
                    ? 'bg-emerald-500 text-zinc-950 border-emerald-500'
                    : step.status === 'done'
                      ? 'bg-emerald-500/15 text-emerald-500 border-emerald-500/40'
                      : step.status === 'next'
                        ? 'bg-amber-500/15 text-amber-500 border-amber-500/40'
                        : 'bg-secondary text-muted-foreground border-border'
                }`}
              >
                {step.status === 'done' && <Check className="w-3 h-3" aria-hidden />}
                {step.label}
                {step.status === 'current' && <span className="sr-only">(você está aqui)</span>}
              </li>
            </React.Fragment>
          ))}
        </ol>
        <p className="text-xs text-muted-foreground mt-1.5 flex items-center gap-1.5">
          <Flag className="w-3.5 h-3.5 text-amber-500 shrink-0" aria-hidden />
          <span><strong className="text-foreground">Próximo degrau:</strong> {ladder.nextObjective}</span>
        </p>
      </div>

      {showChapters && (
        <ol className="grid grid-cols-1 sm:grid-cols-2 gap-2" aria-label="Capítulos da carreira">
          {CAREER_CHAPTERS.map((chapter) => {
            const unlock = story.chaptersUnlocked.find((c) => c.id === chapter.id);
            return (
              <li
                key={chapter.id}
                className={`p-3 rounded-xl border text-left ${
                  unlock ? 'bg-emerald-500/10 border-emerald-500/30' : 'bg-secondary/50 border-border opacity-70'
                }`}
              >
                <p className="text-xs font-black text-foreground flex items-center gap-1.5">
                  {unlock
                    ? <Check className="w-3.5 h-3.5 text-emerald-500" aria-hidden />
                    : <span aria-hidden className="w-3.5 text-center text-muted-foreground">·</span>}
                  {chapter.title}
                </p>
                <p className="text-[11px] text-muted-foreground mt-0.5">{chapter.description}</p>
                {unlock && (
                  <p className="text-[10px] text-emerald-500 font-bold mt-1">
                    Aberto na semana {unlock.week} de {unlock.seasonYear}
                  </p>
                )}
              </li>
            );
          })}
        </ol>
      )}

      {/* Medidores de relação */}
      <div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {METER_ORDER.map((key) => {
            const label = key === 'tecnico' && state.mode === 'manager'
              ? 'Comissão técnica'
              : RELATIONSHIP_LABELS[key];
            const change = story.lastRelationshipChange?.delta[key];
            return (
              <div key={key} className="space-y-1">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs font-black text-foreground">{label}</span>
                  <span className="text-xs font-mono font-bold text-muted-foreground">
                    {meters[key]}/100
                    {change ? (
                      <span className={change > 0 ? 'text-emerald-500' : 'text-rose-500'}>
                        {' '}({change > 0 ? `+${change}` : change})
                      </span>
                    ) : null}
                  </span>
                </div>
                <div
                  role="progressbar"
                  aria-label={`Relação com ${label.toLowerCase()}: ${meters[key]} de 100`}
                  aria-valuenow={meters[key]}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  className="h-2.5 rounded-full bg-secondary overflow-hidden"
                >
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${meterTone(meters[key])}`}
                    style={{ width: `${meters[key]}%` }}
                  />
                </div>
                <p className="text-[11px] text-muted-foreground">{RELATIONSHIP_EFFECTS[key]}</p>
              </div>
            );
          })}
        </div>
        <p className="text-[11px] text-muted-foreground mt-2" aria-live="polite">
          {story.lastRelationshipChange
            ? `Última mudança: ${story.lastRelationshipChange.reason} — ${deltaLabel(story.lastRelationshipChange.delta, state.mode)}. `
            : ''}
          Efeito agora: força do time {fx.teamStrengthBonus >= 0 ? '+' : ''}{fx.teamStrengthBonus} OVR
          {state.mode === 'player'
            ? `, disputa por vaga ${fx.contentionPerWeek >= 0 ? '+' : ''}${fx.contentionPerWeek}/semana`
            : `, paciência da diretoria +${fx.boardPatienceWeeks} semana${fx.boardPatienceWeeks === 1 ? '' : 's'}`}.
        </p>
      </div>

      {/* Cartão de objetivo do próximo jogo importante */}
      {objective ? (
        <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/40 space-y-2">
          <p className="text-xs font-black uppercase tracking-wider text-amber-500 flex items-center gap-1.5">
            <Target className="w-4 h-4" aria-hidden />
            Objetivo do jogo importante
          </p>
          <p className="font-display text-sm font-black text-foreground">{objective.title}</p>
          <ul className="text-xs text-foreground space-y-1">
            <li><strong>Principal:</strong> {objective.primary.label}</li>
            {objective.secondary.map((o) => (
              <li key={o.id} className="text-muted-foreground">
                <strong className="text-foreground">Secundário:</strong> {o.label}
              </li>
            ))}
          </ul>
          <p className="text-[11px] text-muted-foreground">{objective.rewardLabel}</p>
        </div>
      ) : lastObjective ? (
        <p className="text-xs text-muted-foreground" aria-live="polite">
          <strong className="text-foreground">Último objetivo:</strong> {lastObjective.card.title} —{' '}
          {lastObjective.summary} ({lastObjective.stars}/3 estrelas)
        </p>
      ) : null}
    </section>
  );
}

/** Modal da entrevista/coletiva com trade-off visível antes de responder. */
export function InterviewModal() {
  const interview = useGameStore((s) => s.careerStory?.pendingInterview);
  const mode = useGameStore((s) => s.mode);
  const answerInterview = useGameStore((s) => s.answerInterview);
  const dismissInterview = useGameStore((s) => s.dismissInterview);
  const [feedback, setFeedback] = useState<string | null>(null);
  // Escape/voltar = sair sem declarar (mesmo efeito do botão X).
  useModalDismiss(Boolean(interview), () => { dismissInterview(); setFeedback(null); });

  if (!interview) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-3 sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="interview-title"
        className="bg-card border border-border rounded-3xl p-5 sm:p-6 max-w-lg w-full shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-black uppercase tracking-widest text-sky-400 flex items-center gap-1.5">
              <Mic className="w-3.5 h-3.5" aria-hidden />
              Entrevista
            </p>
            <h2 id="interview-title" className="font-display text-lg font-black text-foreground mt-1">
              {interview.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => { dismissInterview(); setFeedback(null); }}
            aria-label="Sair sem declarar (torcida −2, técnico +1)"
            className="min-h-11 min-w-11 p-2 rounded-lg hover:bg-secondary text-muted-foreground cursor-pointer flex items-center justify-center"
          >
            <X className="w-5 h-5" aria-hidden />
          </button>
        </div>

        <p className="text-sm text-foreground bg-secondary/60 border border-border rounded-xl p-3.5">
          “{interview.question}”
        </p>
        <p className="text-[11px] text-muted-foreground">
          Não tem resposta certa: cada uma agrada alguém e cobra de outro. O efeito aparece antes de você escolher.
        </p>

        <div className="space-y-2">
          {interview.options.map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => {
                const res = answerInterview(option.id);
                setFeedback(res.message);
              }}
              className="w-full min-h-11 text-left p-3.5 rounded-xl bg-secondary hover:bg-secondary/80 border border-border cursor-pointer space-y-1 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <span className="text-sm font-black text-foreground block">{option.label}</span>
              <span className="text-xs text-muted-foreground block">“{option.quote}”</span>
              <span className="text-[11px] font-bold text-sky-400 block">
                {deltaLabel(option.delta, mode)}
                {option.morale ? ` · Moral ${option.morale > 0 ? `+${option.morale}` : option.morale}` : ''}
                {option.reputation ? ` · Reputação +${option.reputation}` : ''}
              </span>
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => { dismissInterview(); setFeedback(null); }}
          className="w-full min-h-11 py-2.5 px-4 rounded-xl bg-transparent border border-border text-muted-foreground font-bold text-sm cursor-pointer"
        >
          Sair sem declarar (Torcida −2 · {mode === 'manager' ? 'Comissão' : 'Técnico'} +1)
        </button>
        {feedback && <p role="status" className="text-xs text-emerald-500 font-semibold">{feedback}</p>}
      </div>
    </div>
  );
}
