'use client';

// Circuito da Praia — freestyle/futebol arte do Bola na Rede.
// Pista de cones/bonecos em praia/rua (cenário próprio, farol genérico),
// joystick MOVE à esquerda + gesto SKILL à direita, cadeia de truques,
// Caderno da Pelada com desbloqueio por conchas e batalha 1x1 contra CPU.

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useGameStore } from '@/store/gameStore';
import {
  CELEBRATIONS, FREESTYLE_TRICKS, FreestyleMode, FreestyleResult, SkillDirection,
  SCENARIOS, ScenarioId, celebrationById, celebrationPose, celebrationShareText,
  chainMultiplier, cpuBattleScore, dribbleBook, duelBonusForTrick, duelShotChance,
  finishDuel, finishFreestyle, generateTrack, judgeTrick, narrationLine,
  playerLook, scenarioById, styleRanking, trickForDirection, unlockedTricks,
} from '@/engine/freestyle';
import { QUALITY_OPTIONS, resolveQuality } from '@/engine/momentPhysics';

interface Props {
  seed: string;
  attributes?: Record<string, number | undefined>;
  homeColor?: string;
  playerInitials?: string;
  shells?: number;
  bestScore?: number;
  celebrationId?: string;
  playerName?: string;
  onSelectCelebration?: (id: string) => void;
  onResult: (result: FreestyleResult) => void;
  onClose: () => void;
}

interface Hud {
  score: number; chain: number; time: number; progress: number;
  message: string; finished: boolean; shells: number;
}

export function FreestyleMinigame({ seed, attributes, homeColor = '#10b981', playerInitials = '10', shells = 0, bestScore = 0, celebrationId, playerName = 'Você', onSelectCelebration, onResult, onClose }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const qualitySetting = useGameStore((s) => s.graphicsQuality ?? 'auto');
  const setGraphicsQuality = useGameStore((s) => s.setGraphicsQuality);
  const [mode, setMode] = useState<FreestyleMode>('circuito');
  const [scenarioId, setScenarioId] = useState<ScenarioId>('praia-itapua');
  const [percussion, setPercussion] = useState(false);
  const [showBook, setShowBook] = useState(false);
  const [showCelebrations, setShowCelebrations] = useState(false);
  const celebrateAt = useRef(0);
  const [run, setRun] = useState(0);
  const [hud, setHud] = useState<Hud>({ score: 0, chain: 0, time: 75, progress: 0, message: 'Conduza driblando os cones e bonecos até o gol!', finished: false, shells: 0 });
  const dribbling = attributes?.dribbling ?? attributes?.overall ?? 65;
  const cpuScore = cpuBattleScore(seed, 1);
  const gameRef = useRef({
    x: 0, z: 0, move: 0, score: 0, chain: 0, bestChain: 0, tricks: 0,
    lastTrickId: null as string | null, time: 75, hits: 0, invulnUntil: 0,
    trickUntil: 0, message: '', finished: false, reported: false,
    passed: new Set<number>(), ballY: 0.4, ballVy: 0, startedAt: 0, goals: 0, cpuGoals: 0, defenderX: 0.3, defender2X: -0.4, gkX: 0, shots: 0,
  });
  const skillStart = useRef<{ x: number; y: number; t: number } | null>(null);
  const joyStart = useRef<{ x: number } | null>(null);

  const reset = useCallback((nextMode: FreestyleMode, nextRun: number) => {
    gameRef.current = {
      x: 0, z: 0, move: 0, score: 0, chain: 0, bestChain: 0, tricks: 0,
      lastTrickId: null, time: nextMode === 'embaixadinha' ? 45 : (nextMode === 'x1' || nextMode === 'x2') ? 90 : 75, hits: 0,
      invulnUntil: 0, trickUntil: 0, message: '', finished: false, reported: false,
      passed: new Set(), ballY: 0.4, ballVy: 0, startedAt: performance.now(), goals: 0, cpuGoals: 0, defenderX: 0.3, defender2X: -0.4, gkX: 0, shots: 0,
    };
    setHud({ score: 0, chain: 0, time: nextMode === 'embaixadinha' ? 45 : (nextMode === 'x1' || nextMode === 'x2') ? 90 : 75, progress: 0, message: nextMode === 'embaixadinha' ? 'Toque SKILL ↑ no ritmo pra manter a bola no ar!' : 'Conduza driblando até o gol!', finished: false, shells: 0 });
    void nextRun;
  }, []);

  const doSkill = useCallback((direction: SkillDirection, fast = false) => {
    const g = gameRef.current;
    if (g.finished) return;
    const now = performance.now();
    const track = generateTrack(seed, 1);
    const nearDefender = track.some((o) => o.kind === 'boneco' && Math.abs(o.z - g.z) < 0.09 && Math.abs(o.x - g.x) < 0.45);
    if (mode === 'embaixadinha' && direction === 'up') {
      const timing = Math.abs(g.ballY - 0.12);
      if (timing > 0.35) { g.message = 'Fora do ritmo — a bola caiu!'; g.chain = 0; g.ballY = 0.4; g.ballVy = 0; return; }
      g.ballVy = 1.6 + Math.min(0.7, g.chain * 0.03);
    }
    const trick = trickForDirection(direction, shells, fast);
    const judged = judgeTrick({ trick, lastTrickId: g.lastTrickId, chain: g.chain, nearDefender, dribbling });
    const duelBonus = (mode === 'x1' || mode === 'x2') ? duelBonusForTrick(trick.id, nearDefender) : 0;
    g.score += judged.points + duelBonus;
    g.chain = judged.chain;
    g.bestChain = Math.max(g.bestChain, g.chain);
    g.tricks += 1;
    g.lastTrickId = trick.id;
    g.message = `${judged.label} +${judged.points + duelBonus}${duelBonus ? ' (bônus do drible!)' : ''} ${g.chain >= 3 ? narrationLine('trick', seed, g.tricks) : ''}`;
    g.invulnUntil = now + 900;
    g.trickUntil = now + 550;
    if (direction === 'left') g.x = Math.max(-1, g.x - 0.28);
    if (direction === 'right') g.x = Math.min(1, g.x + 0.28);
  }, [dribbling, mode, seed, shells]);


  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let hudAt = 0;
    const track = generateTrack(seed, 1);
    const loop = (now: number) => {
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      const g = gameRef.current;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (canvas && ctx) {
        const quality = resolveQuality(qualitySetting, {
          hardwareConcurrency: navigator.hardwareConcurrency, deviceMemory: (navigator as Navigator & { deviceMemory?: number }).deviceMemory,
          screenWidth: window.innerWidth,
        });
        if (!g.finished) {
          g.time -= dt;
          if (mode === 'embaixadinha') {
            g.ballVy -= 2.6 * dt;
            g.ballY += g.ballVy * dt;
            if (g.ballY <= 0) { g.ballY = 0.4; g.ballVy = 0; g.chain = 0; g.message = 'A bola caiu — recomeça a sequência!'; }
            g.z = Math.min(1, g.tricks / 30);
          } else {
            const scenario = scenarioById(scenarioId);
            g.x = Math.max(-1, Math.min(1, g.x + g.move * dt * 1.7 * scenario.grip));
            g.z += dt * (0.016 + Math.min(0.01, g.chain * 0.0012)) * scenario.speed;
            if (mode === 'x1' || mode === 'x2') {
              // Defensor(es) CPU perseguem com atraso; goleiro acompanha a bola.
              g.defenderX += Math.max(-dt * 0.9, Math.min(dt * 0.9, g.x - g.defenderX));
              g.defender2X += Math.max(-dt * 0.7, Math.min(dt * 0.7, -g.x * 0.7 - g.defender2X));
              g.gkX += Math.max(-dt * 1.1, Math.min(dt * 1.1, g.x * 0.8 - g.gkX));
              const tackled = g.z > 0.35 && g.z < 0.92 && Math.abs(g.defenderX - g.x) < 0.13 && now > g.invulnUntil;
              if (tackled) {
                g.cpuGoals += 1; g.chain = 0; g.z = 0.05; g.shots += 1;
                g.message = `Desarmado! CPU ${g.cpuGoals} x ${g.goals} você. ${narrationLine('miss', seed, g.shots)}`;
                g.invulnUntil = now + 1500;
              }
            }
            for (const o of track) {
              if (g.passed.has(o.id) || o.z > g.z) continue;
              g.passed.add(o.id);
              const dist = Math.abs(o.x - g.x);
              if (o.kind === 'portao' && dist < 0.55) { g.score += 150; g.message = 'Portão limpo! +150'; }
              else if (dist < 0.17 && now > g.invulnUntil) {
                g.hits += 1; g.chain = 0; g.score = Math.max(0, g.score - 120);
                g.message = o.kind === 'boneco' ? 'O boneco te parou! Use SKILL perto dele.' : 'Derrubou o cone! Sequência quebrada.';
                g.invulnUntil = now + 1000;
              } else if (dist >= 0.17 && dist < 0.4) { g.score += 40; }
            }
          }
          const isDuel = mode === 'x1' || mode === 'x2';
          if (isDuel && g.z >= 1 && !g.finished) {
            g.shots += 1;
            const chance = duelShotChance({ dribbling, chain: g.chain, lastTrickId: g.lastTrickId, mode });
            const roll = ((g.shots * 37 + Math.round(g.score)) % 100) / 100;
            if (roll < chance) {
              g.goals += 1; g.score += 500;
              g.message = `${narrationLine('goal', seed, g.shots)} Você ${g.goals} x ${g.cpuGoals} CPU`;
              celebrateAt.current = now;
            } else {
              g.message = narrationLine('miss', seed, g.shots);
            }
            g.z = 0.05; g.chain = 0;
          }
          const done = g.time <= 0 || (!isDuel && g.z >= 1) || g.hits >= 3 || (isDuel && (g.goals >= 3 || g.cpuGoals >= 3));
          if (done) {
            g.finished = true;
            const finishedTrack = isDuel ? g.goals > g.cpuGoals : g.z >= 1;
            if (finishedTrack && mode !== 'embaixadinha' && !isDuel) g.score += 500;
            if (isDuel) g.score += finishDuel(g.goals, g.cpuGoals).bonus;
            const result = finishFreestyle({
              sessionId: `freestyle-${seed}-${mode}-${run}`,
              mode, score: g.score, bestChain: g.bestChain, tricks: g.tricks,
              finished: finishedTrack || mode === 'embaixadinha' || isDuel, cpuScore,
            });
            g.message = isDuel
              ? g.goals > g.cpuGoals ? `${mode.toUpperCase()} é seu! ${g.goals} x ${g.cpuGoals} na CPU 🏆` : g.goals === g.cpuGoals ? `Empate no ${mode.toUpperCase()}: ${g.goals} x ${g.cpuGoals}` : `CPU levou o ${mode.toUpperCase()}: ${g.cpuGoals} x ${g.goals}. Tenta a caneta!`
              : mode === 'batalha'
              ? result.wonBattle ? `Você venceu a batalha! ${g.score} x ${cpuScore} da CPU` : `CPU levou: ${cpuScore} x ${g.score}. Tenta variar os truques!`
              : finishedTrack ? 'Chegou no gol! +500 de chegada' : 'Fim da sessão — veja suas conchas';
            setHud({ score: g.score, chain: g.chain, time: Math.max(0, g.time), progress: Math.min(1, g.z), message: g.message, finished: true, shells: result.shells });
            if (finishedTrack || result.wonBattle) celebrateAt.current = now;
            if (!g.reported) { g.reported = true; onResult(result); }
          }
        }
        drawScene(ctx, canvas.width, canvas.height, g, track, mode, homeColor, playerInitials, Math.round(quality.crowd * 24), now, celebrationById(celebrationId, shells), celebrateAt.current, scenarioById(scenarioId), seed);
        if (now - hudAt > 120 && !g.finished) {
          hudAt = now;
          setHud({ score: g.score, chain: g.chain, time: Math.max(0, g.time), progress: Math.min(1, g.z), message: g.message || hud.message, finished: false, shells: 0 });
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, run, seed, qualitySetting, homeColor, playerInitials, scenarioId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const g = gameRef.current;
      if (e.key === 'ArrowLeft') g.move = -1;
      if (e.key === 'ArrowRight') g.move = 1;
      if (e.key === 'a' || e.key === 'A') doSkill('left');
      if (e.key === 'd' || e.key === 'D') doSkill('right');
      if (e.key === 'w' || e.key === 'W' || e.key === ' ') { e.preventDefault(); doSkill('up'); }
      if (e.key === 's' || e.key === 'S') doSkill('down');
    };
    const onUp = (e: KeyboardEvent) => { if (e.key.startsWith('Arrow')) gameRef.current.move = 0; };
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onUp);
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('keyup', onUp); };
  }, [doSkill]);

  useEffect(() => {
    if (!percussion) return;
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    let step = 0;
    const tick = () => {
      const t = ctx.currentTime;
      const osc = ctx.createOscillator(); const gain = ctx.createGain();
      // Percussão original sintetizada: surdo grave + caixa aguda alternando.
      osc.frequency.value = step % 4 === 0 ? 72 : step % 2 === 0 ? 180 : 320;
      gain.gain.setValueAtTime(step % 4 === 0 ? 0.22 : 0.08, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(gain); gain.connect(ctx.destination); osc.start(t); osc.stop(t + 0.18);
      step += 1;
    };
    tick();
    const id = window.setInterval(tick, 240);
    return () => { window.clearInterval(id); void ctx.close(); };
  }, [percussion]);

  const ranking = styleRanking(Math.max(bestScore, hud.score), seed);
  const unlocked = unlockedTricks(shells);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-1.5">
        {([['circuito', '🏖️ Circuito'], ['embaixadinha', '⚽ Embaixadinha'], ['batalha', '🥊 Batalha CPU'], ['x1', '⚔️ X1'], ['x2', '👥 X2']] as [FreestyleMode, string][]).map(([id, label]) => (
          <button key={id} type="button" onClick={() => { setMode(id); reset(id, run); }}
            className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer ${mode === id ? 'bg-amber-400 text-zinc-950' : 'bg-secondary text-muted-foreground'}`}>{label}</button>
        ))}
        <button type="button" onClick={() => setShowBook((v) => !v)} className="px-2.5 py-1.5 rounded-xl text-[11px] font-bold bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 cursor-pointer">
          📖 Livro de Dribles ({unlocked.length}/{FREESTYLE_TRICKS.length})
        </button>
        <button type="button" onClick={() => setShowCelebrations((v) => !v)} className="px-2.5 py-1.5 rounded-xl text-[11px] font-bold bg-pink-500/15 text-pink-300 border border-pink-500/30 cursor-pointer">
          🎉 Comemoração: {celebrationById(celebrationId, shells).icon} {celebrationById(celebrationId, shells).name}
        </button>
        <select aria-label="Cenário" value={scenarioId} onChange={(e) => setScenarioId(e.target.value as ScenarioId)}
          className="bg-emerald-500/15 text-emerald-200 border border-emerald-500/30 rounded-xl px-2 py-1.5 text-[11px] font-bold">
          {SCENARIOS.map((c) => <option key={c.id} value={c.id}>{c.icon} {c.name}</option>)}
        </select>
        <button type="button" onClick={() => setPercussion((v) => !v)} className="px-2.5 py-1.5 rounded-xl text-[11px] font-bold bg-secondary cursor-pointer">{percussion ? '🥁 Percussão ON' : '🥁 Percussão'}</button>
        <select aria-label="Qualidade gráfica" value={qualitySetting} onChange={(e) => setGraphicsQuality(e.target.value as typeof qualitySetting)}
          className="ml-auto bg-secondary rounded-xl px-2 py-1.5 text-[11px] font-bold">
          {QUALITY_OPTIONS.map((q) => <option key={q.id} value={q.id}>{q.label}</option>)}
        </select>
      </div>

      <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] font-bold" aria-live="polite">
        <span>🏆 {hud.score} pts</span>
        <span>🔥 Sequência {hud.chain} (x{chainMultiplier(hud.chain).toFixed(2).replace('.', ',')})</span>
        <span>⏱️ {Math.ceil(hud.time)}s</span>
        <span>🐚 {shells} conchas</span>
        {mode === 'batalha' && <span>CPU: {cpuScore} pts</span>}
        {(mode === 'x1' || mode === 'x2') && <span>⚽ Você {gameRef.current.goals} x {gameRef.current.cpuGoals} CPU (primeiro a 3)</span>}
        <span>{scenarioById(scenarioId).icon} {scenarioById(scenarioId).description}</span>
        {bestScore > 0 && <span>Recorde: {bestScore}</span>}
      </div>
      <div className="h-2 rounded-full bg-secondary overflow-hidden" aria-label="Progresso da pista">
        <div className="h-full bg-amber-400 transition-all" style={{ width: `${Math.round(hud.progress * 100)}%` }} />
      </div>
      <p className="text-xs font-semibold text-amber-300 min-h-4" aria-live="polite">{hud.message}</p>

      <div className="relative select-none">
        <canvas ref={canvasRef} width={560} height={400} className="w-full rounded-2xl border border-amber-400/40 touch-none" aria-label="Pista freestyle na praia com cones e bonecos" />
        {/* MOVE: joystick esquerdo */}
        <div
          aria-label="Joystick mover"
          className="absolute bottom-3 left-3 w-24 h-24 rounded-full bg-black/35 border border-white/40 backdrop-blur-sm touch-none flex items-center justify-center text-white text-[10px] font-black"
          onPointerDown={(e) => { joyStart.current = { x: e.clientX }; (e.target as HTMLElement).setPointerCapture(e.pointerId); }}
          onPointerMove={(e) => { if (joyStart.current) gameRef.current.move = Math.max(-1, Math.min(1, (e.clientX - joyStart.current.x) / 36)); }}
          onPointerUp={() => { joyStart.current = null; gameRef.current.move = 0; }}
          onPointerCancel={() => { joyStart.current = null; gameRef.current.move = 0; }}
        >◀ MOVE ▶</div>
        {/* SKILL: gesto à direita */}
        <div
          aria-label="Área de gesto skill: deslize numa direção"
          className="absolute bottom-3 right-3 w-24 h-24 rounded-full bg-amber-400/25 border border-amber-300/70 backdrop-blur-sm touch-none flex items-center justify-center text-amber-100 text-[10px] font-black"
          onPointerDown={(e) => { skillStart.current = { x: e.clientX, y: e.clientY, t: performance.now() }; }}
          onPointerUp={(e) => {
            const s = skillStart.current; skillStart.current = null;
            if (!s) return;
            const dx = e.clientX - s.x; const dy = e.clientY - s.y;
            const dist = Math.hypot(dx, dy);
            if (dist < 14) { doSkill('up'); return; }
            const fast = dist / Math.max(1, performance.now() - s.t) > 0.55;
            doSkill(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'), fast);
          }}
        >✨ SKILL</div>
      </div>

      <div className="grid grid-cols-4 gap-1.5" aria-label="Truques por botão (alternativa ao gesto)">
        {([['left', '◀ Pedalada'], ['up', '▲ Chapéu'], ['down', mode === 'x2' ? '▼ Tabela c/ parceiro' : '▼ Lambreta'], ['right', '▶ Corte']] as [SkillDirection, string][]).map(([dir, label]) => (
          <button key={dir} type="button" onClick={() => doSkill(dir, true)} className="py-2.5 rounded-xl bg-secondary text-[11px] font-bold cursor-pointer active:bg-amber-400 active:text-zinc-950">{label}</button>
        ))}
      </div>
      <p className="text-[10px] text-muted-foreground">Esquerda conduz, direita faz o truque. Variar o truque sobe a Sequência da Resenha; repetir esfria. Teclado: setas movem, A/W/S/D fazem truque.</p>

      {hud.finished && (
        <div className="rounded-2xl border border-amber-400/40 bg-amber-400/10 p-3 space-y-2">
          <p className="text-sm font-black">Fim: {hud.score} pts • +{hud.shells} concha(s) 🐚</p>
          <div className="text-[11px] space-y-0.5">
            <p className="font-bold">Ranking de estilo (CPU, não é online):</p>
            {ranking.map((r, i) => <p key={r.name} className={r.you ? 'text-amber-300 font-black' : ''}>{i + 1}. {r.name} — {r.score}</p>)}
          </div>
          <p className="text-xs font-bold">🎉 Comemoração do gol: {celebrationById(celebrationId, shells).icon} {celebrationById(celebrationId, shells).name}</p>
          <div className="flex flex-wrap gap-1.5">
            <button type="button" onClick={() => { const next = run + 1; setRun(next); reset(mode, next); }} className="px-3 py-2 rounded-xl bg-amber-400 text-zinc-950 text-xs font-black cursor-pointer">Jogar de novo</button>
            <a href={`https://wa.me/?text=${encodeURIComponent(celebrationShareText(playerName, celebrationById(celebrationId, shells), hud.score))}`} target="_blank" rel="noreferrer" className="px-3 py-2 rounded-xl bg-emerald-500 text-white text-xs font-black">Compartilhar no WhatsApp</a>
          </div>
        </div>
      )}

      {showBook && (
        <div className="rounded-2xl border border-cyan-500/30 p-3 space-y-2 max-h-80 overflow-y-auto">
          <p className="text-xs font-black">📖 Livro de Dribles — desbloqueia com conchas jogando 🐚</p>
          {dribbleBook().map((group) => (
            <div key={group.level} className="space-y-1.5">
              <p className="text-[11px] font-black text-cyan-300">{group.label}</p>
              {group.tricks.map((t) => {
                const open = shells >= t.unlockShells;
                return (
                  <div key={t.id} className={`text-[11px] rounded-xl p-2 flex items-center gap-2 ${open ? 'bg-secondary' : 'bg-secondary/40 opacity-60'}`}>
                    <span className="text-base">{open ? '⚽' : '🔒'}</span>
                    <span className="flex-1"><b>{t.name}</b> <span className="text-amber-300">{'★'.repeat(t.stars)}{'☆'.repeat(5 - t.stars)}</span><br /><span className="text-muted-foreground">{t.description}</span></span>
                    <span className="text-center"><b>{t.gestureIcons}</b><br /><span className="text-muted-foreground">{t.gesture}</span></span>
                    <b className="text-amber-300">{open ? `${t.points} pts` : `🐚 ${t.unlockShells}`}</b>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      )}

      {showCelebrations && (
        <div className="rounded-2xl border border-pink-500/30 p-3 space-y-1.5 max-h-80 overflow-y-auto">
          <p className="text-xs font-black">🎉 Comemorações de gol — escolha a sua, desbloqueia com conchas 🐚</p>
          {CELEBRATIONS.map((c) => {
            const open = shells >= c.unlockShells;
            const selected = celebrationById(celebrationId, shells).id === c.id;
            return (
              <div key={c.id} className={`text-[11px] rounded-xl p-2 flex items-center gap-2 ${selected ? 'bg-pink-500/20 border border-pink-400/50' : open ? 'bg-secondary' : 'bg-secondary/40 opacity-60'}`}>
                <span className="text-xl">{open ? c.icon : '🔒'}</span>
                <span className="flex-1"><b>{c.name}</b> <span className="text-amber-300">{'★'.repeat(c.stars)}{'☆'.repeat(5 - c.stars)}</span><br /><span className="text-muted-foreground">{c.description}</span></span>
                {open ? (
                  <>
                    <button type="button" onClick={() => { onSelectCelebration?.(c.id); celebrateAt.current = performance.now(); }} className="px-2 py-1.5 rounded-lg bg-pink-500 text-white font-black cursor-pointer">{selected ? '▶ De novo' : 'Escolher + testar'}</button>
                  </>
                ) : <b className="text-amber-300">🐚 {c.unlockShells}</b>}
              </div>
            );
          })}
          <p className="text-[10px] text-muted-foreground">A escolhida toca quando você chega no gol do circuito ou vence a batalha. Compartilhe no fim da sessão.</p>
        </div>
      )}

      <button type="button" onClick={onClose} className="text-[11px] font-bold text-muted-foreground cursor-pointer">Fechar freestyle</button>
    </div>
  );
}

function drawScene(
  ctx: CanvasRenderingContext2D, w: number, h: number,
  g: { x: number; z: number; chain: number; trickUntil: number; ballY: number; defenderX?: number; defender2X?: number; gkX?: number },
  track: ReturnType<typeof generateTrack>, mode: FreestyleMode,
  homeColor: string, initials: string, particles: number, now: number,
  celebration?: ReturnType<typeof celebrationById>, celebrateAt = 0,
  scenario = scenarioById(undefined), seed = 'pelada',
) {
  // Céu, mar e farol genérico (cenário próprio de praia)
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.45);
  sky.addColorStop(0, scenario.sky); sky.addColorStop(1, '#fef3c7');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h * 0.45);
  ctx.fillStyle = '#0ea5e9'; ctx.fillRect(0, h * 0.3, w, h * 0.15);
  ctx.fillStyle = 'rgba(255,255,255,.75)';
  for (let i = 0; i < Math.min(24, particles); i++) ctx.fillRect((i * 67 + now / 60) % w, h * 0.32 + (i % 4) * 7, 22, 2);
  // Farol listrado desenhado por nós
  ctx.fillStyle = '#f8fafc'; ctx.fillRect(w * 0.84, h * 0.08, 20, 92);
  ctx.fillStyle = '#111827';
  for (let i = 0; i < 3; i++) ctx.fillRect(w * 0.84, h * 0.08 + 14 + i * 28, 20, 12);
  ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(w * 0.84 + 10, h * 0.08 - 4, 7, 0, Math.PI * 2); ctx.fill();
  // Bandeirinhas verde-amarelas genéricas + torcida da comunidade
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < 18; i++) {
      ctx.fillStyle = i % 2 ? '#facc15' : '#16a34a';
      const bx = (i / 18) * w + (row ? 14 : 0); const by = 14 + row * 20 + Math.sin(i) * 3;
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + 16, by); ctx.lineTo(bx + 8, by + 13); ctx.closePath(); ctx.fill();
    }
  }
  const looks = [playerLook(seed, 1), playerLook(seed, 2), playerLook(seed, 3), playerLook(seed, 4)];
  for (let i = 0; i < Math.min(36, particles + 12); i++) {
    const look = looks[i % looks.length];
    ctx.fillStyle = look.skin;
    ctx.beginPath(); ctx.arc(12 + (i * 37) % (w - 24), h * 0.4 + (i % 3) * 9, 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = i % 2 ? '#16a34a' : '#facc15';
    ctx.fillRect(8 + (i * 37) % (w - 24), h * 0.4 + 4 + (i % 3) * 9, 8, 7);
  }
  // Areia + pista
  ctx.fillStyle = scenario.ground; ctx.fillRect(0, h * 0.45, w, h * 0.55);
  ctx.fillStyle = 'rgba(0,0,0,.14)';
  ctx.beginPath();
  ctx.moveTo(w * 0.38, h * 0.45); ctx.lineTo(w * 0.62, h * 0.45); ctx.lineTo(w * 0.96, h); ctx.lineTo(w * 0.04, h); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = scenario.line; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(w * 0.38, h * 0.45); ctx.lineTo(w * 0.04, h); ctx.moveTo(w * 0.62, h * 0.45); ctx.lineTo(w * 0.96, h); ctx.stroke();

  const project = (x: number, z: number) => {
    const rel = Math.max(0, z - g.z);
    const scale = 1 / (1 + rel * 5.5);
    return { px: w / 2 + x * w * 0.42 * scale, py: h * 0.45 + (1 - scale) * h * 0.52, scale };
  };
  // Gol ao fundo
  const goal = project(0, 1);
  ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(2, 5 * goal.scale + 1);
  ctx.strokeRect(goal.px - 70 * goal.scale - 18, goal.py - 52 * goal.scale - 12, 140 * goal.scale + 36, 52 * goal.scale + 12);
  // Obstáculos
  for (const o of [...track].sort((a, b) => b.z - a.z)) {
    if (o.z < g.z - 0.02) continue;
    const { px, py, scale } = project(o.x, o.z);
    const s = Math.max(0.25, scale);
    if (o.kind === 'cone') {
      ctx.fillStyle = '#f97316';
      ctx.beginPath(); ctx.moveTo(px, py - 30 * s); ctx.lineTo(px - 13 * s, py); ctx.lineTo(px + 13 * s, py); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.fillRect(px - 8 * s, py - 16 * s, 16 * s, 5 * s);
    } else if (o.kind === 'portao') {
      ctx.fillStyle = '#06b6d4'; ctx.fillRect(px - 3 * s, py - 44 * s, 6 * s, 44 * s);
      ctx.beginPath(); ctx.arc(px, py - 48 * s, 6 * s, 0, Math.PI * 2); ctx.fill();
    } else {
      // Boneco de treino
      ctx.fillStyle = '#dc2626'; ctx.fillRect(px - 14 * s, py - 62 * s, 28 * s, 40 * s);
      ctx.fillStyle = '#fca5a5'; ctx.beginPath(); ctx.arc(px, py - 72 * s, 11 * s, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#111827'; ctx.lineWidth = 5 * s;
      ctx.beginPath(); ctx.moveTo(px - 8 * s, py - 22 * s); ctx.lineTo(px - 12 * s, py); ctx.moveTo(px + 8 * s, py - 22 * s); ctx.lineTo(px + 12 * s, py); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.font = `900 ${Math.max(9, 18 * s)}px sans-serif`; ctx.textAlign = 'center';
      ctx.fillText('X', px, py - 36 * s);
    }
  }
  // X1/X2: defensor(es), goleiro e parceiro (diversidade de tons/cabelos)
  if (mode === 'x1' || mode === 'x2') {
    const drawActor = (ax: number, az: number, color: string, label: string, idx: number) => {
      const pr = project(ax, az); const sc = Math.max(0.35, pr.scale);
      const look = playerLook(seed, idx);
      ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(pr.px, pr.py + 4, 22 * sc, 5 * sc, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#111827'; ctx.lineWidth = 6 * sc; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(pr.px - 6 * sc, pr.py - 24 * sc); ctx.lineTo(pr.px - 12 * sc, pr.py);
      ctx.moveTo(pr.px + 6 * sc, pr.py - 24 * sc); ctx.lineTo(pr.px + 12 * sc, pr.py); ctx.stroke();
      ctx.fillStyle = color; ctx.fillRect(pr.px - 17 * sc, pr.py - 58 * sc, 34 * sc, 36 * sc);
      ctx.fillStyle = look.skin; ctx.beginPath(); ctx.arc(pr.px, pr.py - 68 * sc, 11 * sc, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = look.hair; ctx.beginPath(); ctx.arc(pr.px, pr.py - 74 * sc, 11 * sc, Math.PI, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = `900 ${Math.max(8, 15 * sc)}px sans-serif`; ctx.textAlign = 'center';
      ctx.fillText(label, pr.px, pr.py - 34 * sc);
    };
    drawActor(g.gkX ?? 0, 0.97, '#facc15', 'GK', 5);
    drawActor(g.defenderX ?? 0.3, Math.min(0.92, g.z + 0.22), '#dc2626', 'X', 6);
    if (mode === 'x2') {
      drawActor(g.defender2X ?? -0.4, Math.min(0.92, g.z + 0.34), '#991b1b', 'X', 7);
      drawActor(Math.max(-1, Math.min(1, -g.x * 0.8)), Math.max(0, g.z - 0.04), '#16a34a', '9', 8);
    }
  }
  // Jogador (costas) + bola
  const celebrating = celebrateAt > 0 && now - celebrateAt < 2600;
  const pose = celebrating && celebration ? celebrationPose(celebration.anim, (now - celebrateAt) / 2600) : null;
  const px = w / 2 + g.x * w * 0.34 + (pose ? pose.sway : 0);
  const py = h * 0.86;
  const tricking = now < g.trickUntil;
  const bob = Math.sin(now / 130) * 3 - (pose ? pose.jump : 0);
  ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(px, py + 34, 34, 8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#111827'; ctx.lineWidth = 9; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(px - 8, py + 8); ctx.lineTo(px - 16, py + 34);
  ctx.moveTo(px + 8, py + 8); ctx.lineTo(px + (tricking ? 30 : 16), py + (tricking ? 18 : 34));
  ctx.stroke();
  const squash = pose ? 1 - pose.kneel * 0.35 - pose.sit * 0.45 : 1;
  const spinScale = pose && pose.spin ? Math.abs(Math.cos(pose.spin)) * 0.7 + 0.3 : 1;
  ctx.save();
  ctx.translate(px, py + bob); ctx.rotate(pose ? pose.lean : 0); ctx.translate(-px, -(py + bob));
  ctx.fillStyle = homeColor; ctx.fillRect(px - 24 * spinScale, py - 42 * squash + bob, 48 * spinScale, 52 * squash);
  // Braços da comemoração (ângulo procedural)
  if (pose) {
    ctx.strokeStyle = homeColor; ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(px - 22, py - 34 + bob); ctx.lineTo(px - 22 - Math.sin(pose.armL) * 34, py - 34 + bob - Math.cos(pose.armL) * 34 + 20);
    ctx.moveTo(px + 22, py - 34 + bob); ctx.lineTo(px + 22 + Math.sin(pose.armR) * 34, py - 34 + bob - Math.cos(pose.armR) * 34 + 20);
    ctx.stroke();
    if (celebration) { ctx.font = '900 26px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(celebration.icon, px, py - 96 + bob); }
  }
  ctx.restore();
  ctx.fillStyle = '#fff'; ctx.font = '900 22px sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(initials, px, py - 8 + bob);
  const myLook = playerLook(seed, 0);
  ctx.fillStyle = myLook.skin; ctx.beginPath(); ctx.arc(px, py - 58 + bob, 15, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = myLook.hair; ctx.beginPath(); ctx.arc(px, py - 66 + bob, 15, Math.PI, Math.PI * 2); ctx.fill();
  const ballLift = (mode === 'embaixadinha' ? g.ballY * 90 : tricking ? 26 : 0) * scenario.bounce;
  const bx = px + 30; const by = py + 30 - ballLift;
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(bx, by, 13, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#111827';
  ctx.beginPath(); ctx.arc(bx, by, 5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(bx - 8, by - 6, 3, 0, Math.PI * 2); ctx.arc(bx + 8, by + 5, 3, 0, Math.PI * 2); ctx.fill();
  if (g.chain >= 3) {
    ctx.fillStyle = '#f59e0b'; ctx.font = '900 20px sans-serif';
    ctx.fillText(`🔥 x${chainMultiplier(g.chain).toFixed(2).replace('.', ',')}`, w / 2, 30);
  }
}
