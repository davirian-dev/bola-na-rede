'use client';

import { useModalDismiss } from '@/hooks/useModalDismiss';

import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { CharacterAvatar, Gender } from '@/types/game';
import { AvatarDisplay } from './AvatarDisplay';
import { Chibi3D } from './Chibi3D';
import { CHIBI_AGE_PHASES, CHIBI_MOVES, chibiAgeLabel, chibiHairForHairStyle, type Chibi3dScene, type ChibiMove } from '@/engine/chibiAge';
import { useGameStore } from '@/store/gameStore';
import { useIsMounted } from '@/hooks/useIsMounted';
import { Sparkles, Check, X, User } from 'lucide-react';
import confetti from 'canvas-confetti';

interface AvatarCreatorModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialAvatar?: CharacterAvatar;
  onSave?: (avatar: CharacterAvatar) => void;
  characterName?: string;
  clubName?: string;
  clubPrimaryColor?: string;
  clubSecondaryColor?: string;
  /** Gênero escolhido na criação; sem ele, cai no perfil salvo. */
  gender?: Gender;
}

const SKIN_TONES = [
  { label: 'Marfim Claro', hex: '#fde5d2' },
  { label: 'Clara Natural', hex: '#f5cba7' },
  { label: 'Média / Parda', hex: '#c68b59' },
  { label: 'Morena / Bronze', hex: '#9e673a' },
  { label: 'Negra', hex: '#6a3b1f' },
  { label: 'Negra Retinta', hex: '#3a1e12' },
];

const HAIR_STYLES = [
  { id: 'short', label: 'Curto Clássico' },
  { id: 'undercut', label: 'Degradê / Disfarçado' },
  { id: 'buzz', label: 'Raspado / Militar' },
  { id: 'afro', label: 'Black Power / Afro' },
  { id: 'dreads', label: 'Dreads / Tranças' },
  { id: 'bald', label: 'Careca' },
  { id: 'longo', label: 'Longo Solto' },
  { id: 'coque', label: 'Coque' },
  { id: 'tranca', label: 'Trança Lateral' },
  { id: 'franja', label: 'Franja' },
] as const;

const HAIR_COLORS = [
  { label: 'Preto Natural', hex: '#18181b' },
  { label: 'Castanho Escuro', hex: '#3e2723' },
  { label: 'Castanho Dourado', hex: '#795548' },
  { label: 'Loiro Dourado', hex: '#d4a373' },
  { label: 'Platinado / Nevou', hex: '#f4f4f5' },
  { label: 'Ruivo / Acobreado', hex: '#991b1b' },
  { label: 'Azul Real (Ousado)', hex: '#2563eb' },
  { label: 'Verde Neon (Craque)', hex: '#10b981' },
];

const FACIAL_HAIR = [
  { id: 'none', label: 'Sem Barba' },
  { id: 'stubble', label: 'Barba Sombreada' },
  { id: 'beard', label: 'Barba Completa' },
  { id: 'mustache', label: 'Bigode' },
] as const;

export function AvatarCreatorModal({
  isOpen,
  onClose,
  initialAvatar,
  onSave,
  characterName,
  clubName,
  clubPrimaryColor,
  clubSecondaryColor,
  gender,
}: AvatarCreatorModalProps) {
  useModalDismiss(isOpen, onClose);
  const mode = useGameStore((s) => s.mode);
  const playerProfile = useGameStore((s) => s.playerProfile);
  const managerProfile = useGameStore((s) => s.managerProfile);
  const clubs = useGameStore((s) => s.clubs);

  const activeClubId = mode === 'player' ? playerProfile?.clubId : managerProfile?.clubId;
  // Na criação o perfil salvo ainda não existe (ou é de outra carreira):
  // quem manda é a escolha da ficha, passada por prop.
  const effectiveGender = gender ?? (mode === 'player' ? playerProfile?.gender : managerProfile?.gender);
  const currentClub = activeClubId ? clubs[activeClubId] : null;

  const [avatar, setAvatar] = useState<CharacterAvatar>(
    initialAvatar ||
    playerProfile?.avatar ||
    managerProfile?.avatar || {
      skinTone: '#c68b59',
      hairStyle: 'short',
      hairColor: '#18181b',
      facialHair: 'none',
      clothingStyle: mode === 'manager' ? 'suit' : 'jersey',
      jerseyNumber: playerProfile?.jerseyNumber || 10,
    }
  );

  const mounted = useIsMounted();
  const [previewAge, setPreviewAge] = useState<number>(
    mode === 'player' ? (playerProfile?.age || 21) : (managerProfile?.age || 40)
  );
  const [scene3d, setScene3d] = useState<Chibi3dScene>(
    (initialAvatar?.clothingStyle || (mode === 'manager' ? 'suit' : 'jersey')) === 'suit' ? 'terno' : 'campo'
  );
  const [move3d, setMove3d] = useState<ChibiMove>('');

  // Trava scroll da página ao abrir modal
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  // Sincroniza só na abertura: se o avatar do pai mudar com o modal aberto
  // (store atualizando por trás), a edição em andamento NÃO pode ser apagada.
  const wasOpenRef = useRef(false);
  useEffect(() => {
    const justOpened = isOpen && !wasOpenRef.current;
    wasOpenRef.current = isOpen;
    if (!justOpened || !initialAvatar) return;
    const rafId = requestAnimationFrame(() => {
      setAvatar(initialAvatar);
    });
    return () => cancelAnimationFrame(rafId);
  }, [initialAvatar, isOpen]);

  if (!isOpen || !mounted) return null;

  const displayName = characterName || (mode === 'player' ? playerProfile?.name : managerProfile?.name) || 'Seu Personagem';
  const displayClub = clubName || currentClub?.name || 'Clube Profissional';
  const primaryCol = clubPrimaryColor || currentClub?.primaryColor || '#10b981';
  const secondaryCol = clubSecondaryColor || currentClub?.secondaryColor || '#ffffff';

  const handleSave = () => {
    // Salva no Zustand
    if (mode === 'player' && playerProfile) {
      // Pele numérica (minigames) e camisa acompanham o avatar editado:
      // sem isso o boneco muda num lugar e fica velho no outro.
      const skinId = SKIN_TONES.findIndex((t) => t.hex === avatar.skinTone) + 1;
      useGameStore.setState({
        playerProfile: {
          ...playerProfile,
          avatar,
          ...(skinId > 0 ? { skinTone: skinId } : {}),
          ...(avatar.jerseyNumber ? { jerseyNumber: Math.max(1, Math.min(99, avatar.jerseyNumber)) } : {}),
        },
      });
    } else if (managerProfile) {
      useGameStore.setState({
        managerProfile: {
          ...managerProfile,
          avatar,
        },
      });
    }

    onSave?.(avatar);
    confetti({ particleCount: 40, spread: 60, origin: { y: 0.6 } });
    onClose();
  };

  return createPortal(
    <div className="fixed inset-0 z-[99999] flex overflow-y-auto p-3 sm:p-5 bg-black/85 backdrop-blur-md animate-in fade-in duration-200">
      <div className="m-auto bg-zinc-950 text-foreground border border-border/80 rounded-3xl max-w-xl w-full p-5 sm:p-7 shadow-2xl relative flex flex-col max-h-[92dvh] overflow-y-auto">
        
        {/* Cabeçalho */}
        <div className="flex items-center justify-between border-b border-border pb-3 mb-4">
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-xl bg-emerald-500/15 text-emerald-400">
              <User className="w-4 h-4" />
            </span>
            <div>
              <h3 className="font-display text-base font-black text-foreground">
                Personalização Visual do Personagem
              </h3>
              <p className="text-[11px] text-muted-foreground">
                {effectiveGender === 'feminino'
                  ? 'Customize seu tom de pele, cabelo e estilo de uniforme'
                  : 'Customize seu tom de pele, cabelo, barba e estilo de uniforme'}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-secondary text-muted-foreground hover:text-foreground cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Prévia do Avatar Central com Nome, Clube e Envelhecimento */}
        <div className="flex flex-col items-center justify-center py-4 bg-secondary/40 rounded-2xl border border-border/60 mb-5 relative">
          <Chibi3D
            avatar={avatar}
            age={previewAge}
            name={displayName}
            number={avatar.jerseyNumber || playerProfile?.jerseyNumber || 10}
            kitColor={avatar.kitColor || primaryCol}
            scene={scene3d}
            move={move3d}
            className="w-full h-[300px] rounded-2xl"
            fallback={(
              <div className="flex h-[300px] w-full items-center justify-center">
                <AvatarDisplay avatar={avatar} age={previewAge} size="xl"
                  clubPrimaryColor={primaryCol} clubSecondaryColor={secondaryCol} />
              </div>
            )}
          />
          <div className="mt-3 flex flex-wrap justify-center gap-1.5" role="tablist" aria-label="Cena do boneco 3D">
            {([
              ['campo', 'Em Campo'],
              ['apresentacao', 'Apresentação'],
              ['terno', 'Terno VIP'],
              ['chute', 'Chute'],
              ['comemoracao', 'Comemoração'],
              ['embaixadinha', 'Embaixadinha'],
              ['volta-ao-mundo', 'Volta ao Mundo'],
              ['arco-iris', 'Arco-Íris'],
              ['giro-pe', 'Giro no Pé'],
              ['sole-stall', 'Sole Stall'],
              ['bola-cabeca', 'Bola na Cabeça'],
            ] as [Chibi3dScene, string][]).map(([id, label]) => (
              <button key={id} type="button" role="tab" aria-selected={scene3d === id}
                onClick={() => { setScene3d(id); if (id !== 'campo') setMove3d(''); }}
                className={`rounded-full border px-3 py-1.5 text-[11px] font-black cursor-pointer ${scene3d === id ? 'bg-emerald-500 text-zinc-950 border-emerald-500' : 'bg-secondary/60 border-border text-muted-foreground'}`}>
                {label}
              </button>
            ))}
          </div>
          <div className="mt-2 flex flex-wrap justify-center gap-1.5" role="tablist" aria-label="Movimento do boneco 3D">
            {CHIBI_MOVES.map((m) => (
              <button key={m.id || 'parado'} type="button" role="tab" aria-selected={move3d === m.id}
                onClick={() => { setMove3d(m.id); if (m.id) setScene3d('campo'); }}
                className={`rounded-full border px-3 py-1.5 text-[11px] font-black cursor-pointer ${move3d === m.id ? 'bg-emerald-500 text-zinc-950 border-emerald-500' : 'bg-secondary/60 border-border text-muted-foreground'}`}>
                {m.label}
              </button>
            ))}
          </div>
          <span className="text-sm font-black text-foreground mt-2.5">
            {displayName}
          </span>
          <span className="text-xs font-semibold text-emerald-400">
            {displayClub}
          </span>

          {/* Controle de Prévia de Idade / Envelhecimento */}
          <div className="w-full px-4 sm:px-8 mt-3 pt-3 border-t border-border/50">
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="font-bold text-muted-foreground flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                Simulação de Envelhecimento:
              </span>
              <span className="font-black text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/30">
                {previewAge} anos • {chibiAgeLabel(previewAge)}
              </span>
            </div>

            <input
              type="range"
              min={10}
              max={45}
              value={previewAge}
              onChange={(e) => setPreviewAge(Number(e.target.value))}
              className="w-full accent-emerald-500 cursor-pointer h-2 bg-secondary rounded-lg"
            />

            <div className="flex items-center justify-between gap-1 mt-2">
              {CHIBI_AGE_PHASES.map((phase) => phase.age).map((agePreset) => (
                <button
                  key={agePreset}
                  type="button"
                  onClick={() => setPreviewAge(agePreset)}
                  className={`text-[10px] font-bold py-1 px-2 rounded-lg border transition-all cursor-pointer ${
                    previewAge === agePreset
                      ? 'bg-emerald-500 text-zinc-950 border-emerald-500 font-black'
                      : 'bg-secondary/60 border-border text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {agePreset}a
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Opções de Customização */}
        <div className="space-y-4">
          {/* 1. Tom de Pele */}
          <div>
            <label className="text-xs font-black uppercase tracking-wider text-muted-foreground block mb-2">
              Tom de Pele
            </label>
            <div className="flex items-center gap-2.5 overflow-x-auto pb-1 no-scrollbar">
              {SKIN_TONES.map((t) => (
                <button
                  key={t.hex}
                  type="button"
                  onClick={() => setAvatar({ ...avatar, skinTone: t.hex })}
                  className={`w-9 h-9 rounded-full border-2 transition-transform cursor-pointer shrink-0 ${
                    avatar.skinTone === t.hex ? 'border-emerald-500 scale-110 shadow-md shadow-emerald-500/25 ring-2 ring-emerald-500/30' : 'border-border'
                  }`}
                  style={{ backgroundColor: t.hex }}
                  title={t.label}
                />
              ))}
            </div>
          </div>

          {/* 2. Estilo de Cabelo do avatar 2D (sincroniza o boneco 3D aproximado) */}
          <div>
            <label className="text-xs font-black uppercase tracking-wider text-muted-foreground block mb-1">
              Corte de Cabelo do Avatar 2D
            </label>
            <p className="text-[11px] text-muted-foreground mb-2">
              Muda o avatar 2D (perfil) e ajusta o boneco 3D pro corte mais parecido.
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {HAIR_STYLES.map((h) => (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => setAvatar({ ...avatar, hairStyle: h.id, chibiHair: chibiHairForHairStyle(h.id) })}
                  className={`p-2 rounded-xl text-xs font-bold border transition-all cursor-pointer text-left ${
                    avatar.hairStyle === h.id
                      ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-400'
                      : 'bg-secondary/60 border-border text-foreground hover:bg-secondary'
                  }`}
                >
                  {h.label}
                </button>
              ))}
            </div>
          </div>

          {/* 3. Cor do Cabelo */}
          {avatar.hairStyle !== 'bald' && (
            <div>
              <label className="text-xs font-black uppercase tracking-wider text-muted-foreground block mb-2">
                Cor do Cabelo
              </label>
              <div className="flex items-center gap-2.5 overflow-x-auto pb-1 no-scrollbar">
                {HAIR_COLORS.map((c) => (
                  <button
                    key={c.hex}
                    type="button"
                    onClick={() => setAvatar({ ...avatar, hairColor: c.hex })}
                    className={`w-8 h-8 rounded-full border-2 transition-transform cursor-pointer shrink-0 ${
                      avatar.hairColor === c.hex ? 'border-emerald-500 scale-110 shadow-md ring-2 ring-emerald-500/30' : 'border-border'
                    }`}
                    style={{ backgroundColor: c.hex }}
                    title={c.label}
                  />
                ))}
              </div>
            </div>
          )}

          {/* 4. Barba & Bigode (some pra jogadora/treinadora) */}
          {effectiveGender !== 'feminino' && (
          <div>
            <label className="text-xs font-black uppercase tracking-wider text-muted-foreground block mb-2">
              Barba & Bigode
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {FACIAL_HAIR.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setAvatar({ ...avatar, facialHair: f.id })}
                  className={`p-2 rounded-xl text-xs font-bold border transition-all cursor-pointer text-center ${
                    avatar.facialHair === f.id
                      ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-400'
                      : 'bg-secondary/60 border-border text-foreground hover:bg-secondary'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
          )}

          {/* 5. Estilo de Roupa */}
          <div>
            <label className="text-xs font-black uppercase tracking-wider text-muted-foreground block mb-2">
              Vestimenta
            </label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setAvatar({ ...avatar, clothingStyle: 'jersey' })}
                className={`p-2.5 rounded-xl text-xs font-bold border transition-all cursor-pointer text-center ${
                  avatar.clothingStyle === 'jersey'
                    ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-400'
                    : 'bg-secondary/60 border-border text-foreground hover:bg-secondary'
                }`}
              >
                👕 Camisa do Clube
              </button>
              <button
                type="button"
                onClick={() => setAvatar({ ...avatar, clothingStyle: 'suit' })}
                className={`p-2.5 rounded-xl text-xs font-bold border transition-all cursor-pointer text-center ${
                  avatar.clothingStyle === 'suit'
                    ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-400'
                    : 'bg-secondary/60 border-border text-foreground hover:bg-secondary'
                }`}
              >
                👔 Terno de Técnico
              </button>
              <button
                type="button"
                onClick={() => setAvatar({ ...avatar, clothingStyle: 'tracksuit' })}
                className={`p-2.5 rounded-xl text-xs font-bold border transition-all cursor-pointer text-center ${
                  avatar.clothingStyle === 'tracksuit'
                    ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-400'
                    : 'bg-secondary/60 border-border text-foreground hover:bg-secondary'
                }`}
              >
                🧥 Agasalho de Treino
              </button>
            </div>
          </div>
        </div>

        {/* Boneco 3D: cabelo, tatuagem, kit e número (salva no save) */}
        <div className="mt-5 space-y-4 border-t border-border pt-4">
          <div>
            <label className="text-xs font-black uppercase tracking-wider text-muted-foreground block mb-1">Corte de Cabelo do Boneco 3D</label>
            <p className="text-[11px] text-muted-foreground mb-2">
              Muda o boneco 3D da prévia/campo e ajusta o avatar 2D pro corte mais parecido.
            </p>
            <div className="grid grid-cols-4 gap-2">
              {([['cornrows', 'Cornrows'], ['fade', 'Degradê'], ['moicano', 'Moicano'], ['none', 'Sem']] as const).map(([id, label]) => (
                <button key={id} type="button"
                  onClick={() => setAvatar({ ...avatar, chibiHair: id, hairStyle: id === 'cornrows' ? 'dreads' : id === 'none' ? 'bald' : 'undercut' })}
                  className={`p-2 rounded-xl text-xs font-bold border cursor-pointer ${(avatar.chibiHair ?? (avatar.hairStyle === 'dreads' || avatar.hairStyle === 'afro' ? 'cornrows' : avatar.hairStyle === 'bald' ? 'none' : 'fade')) === id ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-400' : 'bg-secondary/60 border-border text-foreground'}`}>
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap items-end gap-4">
            <div>
              <label className="text-xs font-black uppercase tracking-wider text-muted-foreground block mb-2">Tatuagem</label>
              <button type="button" onClick={() => setAvatar({ ...avatar, tattoo: !(avatar.tattoo ?? true) })}
                className={`p-2 px-4 rounded-xl text-xs font-bold border cursor-pointer ${(avatar.tattoo ?? true) ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-400' : 'bg-secondary/60 border-border text-foreground'}`}>
                {(avatar.tattoo ?? true) ? 'Ligada' : 'Desligada'}
              </button>
            </div>
            <div>
              <label className="text-xs font-black uppercase tracking-wider text-muted-foreground block mb-2">Número</label>
              <input type="number" min={1} max={99} value={avatar.jerseyNumber || 10}
                onChange={(e) => setAvatar({ ...avatar, jerseyNumber: Math.max(1, Math.min(99, Number(e.target.value) || 10)) })}
                className="w-20 rounded-xl border border-border bg-secondary px-3 py-2 text-sm font-bold" />
            </div>
            <div>
              <label className="text-xs font-black uppercase tracking-wider text-muted-foreground block mb-2">Cor do Kit</label>
              <div className="flex items-center gap-2">
                {['#16a34a', '#dc2626', '#2563eb', '#facc15', '#111827', '#f8fafc', '#9333ea', '#ea580c'].map((c) => (
                  <button key={c} type="button" aria-label={`Kit ${c}`}
                    onClick={() => setAvatar({ ...avatar, kitColor: c })}
                    className={`h-8 w-8 rounded-full border-2 cursor-pointer ${(avatar.kitColor || primaryCol) === c ? 'border-emerald-400 ring-2 ring-emerald-500/40' : 'border-border'}`}
                    style={{ backgroundColor: c }} />
                ))}
              </div>
            </div>
          </div>
          <p className="text-[11px] text-muted-foreground">A idade acompanha a carreira sozinha: criança da rua, base, adulto, auge, veterano e lenda. No Básico o boneco 3D não baixa.</p>
        </div>

        {/* Botão Salvar */}
        <div className="mt-6 pt-4 border-t border-border flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="py-2.5 px-4 rounded-xl bg-secondary hover:bg-secondary/80 text-foreground font-bold text-xs cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="py-2.5 px-6 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-black text-xs uppercase tracking-wider flex items-center gap-1.5 shadow-md shadow-emerald-500/20 cursor-pointer transition-transform active:scale-95"
          >
            <Check className="w-4 h-4" />
            Salvar Aparência
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
