// Diferencial de craque/lenda: assinatura pelo estilo, ROUBADA no lance dela.
// Destaque forte em autoria/assistência e força do time, com teto de time
// (managerEngine) pra tabela não virar hierarquia determinística.
import type { Player, PlayerAttributes, Position } from '@/types/game';

export interface SignatureEffect { scorerBoost:number; assistBoost:number; attack:number; defense:number; label:string; }
const EFFECTS: Record<string, SignatureEffect> = {
  trait_supernatural_vision:{scorerBoost:1.45,assistBoost:1.95,attack:0.75,defense:0,label:'Visão sobrenatural'},
  trait_relentless_finisher:{scorerBoost:2.0,assistBoost:1.08,attack:0.85,defense:0,label:'Finalizador implacável'},
  trait_king_of_dribble:{scorerBoost:1.65,assistBoost:1.6,attack:0.75,defense:0,label:'Rei do drible'},
  trait_box_hunter:{scorerBoost:1.9,assistBoost:1.03,attack:0.8,defense:0.05,label:'Caçador de área'},
  trait_pure_explosion:{scorerBoost:1.6,assistBoost:1.55,attack:0.7,defense:0,label:'Explosão pura'},
  trait_supersonic_speed:{scorerBoost:1.75,assistBoost:1.3,attack:0.7,defense:0,label:'Velocidade supersônica'},
  trait_absolute_maestro:{scorerBoost:1.2,assistBoost:2.0,attack:0.8,defense:0.15,label:'Maestro absoluto'},
  trait_wall:{scorerBoost:1.05,assistBoost:1.03,attack:0.08,defense:1.0,label:'Muralha'},
  trait_wall_keeper:{scorerBoost:1,assistBoost:1.12,attack:0,defense:1.15,label:'Goleiro muralha'},
  trait_engine:{scorerBoost:1.2,assistBoost:1.35,attack:0.4,defense:0.6,label:'Motor do meio-campo'},
  trait_aerial_dominance:{scorerBoost:1.65,assistBoost:1.03,attack:0.55,defense:0.4,label:'Domínio aéreo'},
};

const NAME_TRAITS: Record<string,string> = {
  'lionel messi':'trait_supernatural_vision','cristiano ronaldo':'trait_relentless_finisher',
  'neymar':'trait_king_of_dribble','neymar jr':'trait_king_of_dribble','zlatan ibrahimovic':'trait_box_hunter',
  'vinicius jr':'trait_pure_explosion','vinicius junior':'trait_pure_explosion','kylian mbappe':'trait_supersonic_speed',
  'erling haaland':'trait_box_hunter','kevin de bruyne':'trait_absolute_maestro','luka modric':'trait_absolute_maestro',
  'manuel neuer':'trait_wall_keeper','alisson':'trait_wall_keeper','thibaut courtois':'trait_wall_keeper',
  'virgil van dijk':'trait_wall','ruben dias':'trait_wall','william saliba':'trait_wall',
  "n'golo kante":'trait_engine','rodri':'trait_engine','declan rice':'trait_engine',
  'harry kane':'trait_box_hunter','robert lewandowski':'trait_relentless_finisher','mohamed salah':'trait_pure_explosion',
  'lamine yamal':'trait_king_of_dribble','jude bellingham':'trait_engine','florian wirtz':'trait_supernatural_vision',
  'jamal musiala':'trait_king_of_dribble','bukayo saka':'trait_pure_explosion','phil foden':'trait_supernatural_vision',
};
const norm=(s:string)=>s.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();

export function signatureTraitForStar(name:string, position:Position, overall:number, attrs?:PlayerAttributes): string|undefined {
  const named = NAME_TRAITS[norm(name)]; if (named) return named;
  if (overall < 87) return undefined;
  if (position==='GOL') return 'trait_wall_keeper';
  if (position==='ZAG') return (attrs?.heading??0)>=88 ? 'trait_aerial_dominance' : 'trait_wall';
  if (position==='LD'||position==='LE') return (attrs?.pace??0)>=88 ? 'trait_pure_explosion' : 'trait_engine';
  if (position==='VOL'||position==='MC') return (attrs?.playmaker??0)>=88 ? 'trait_absolute_maestro' : 'trait_engine';
  if (position==='MEI') return 'trait_absolute_maestro';
  if (position==='ATA') return (attrs?.heading??0)>=90 ? 'trait_aerial_dominance' : 'trait_relentless_finisher';
  return (attrs?.pace??0)>=92 ? 'trait_supersonic_speed' : 'trait_king_of_dribble';
}

// ---------------------------------------------------------------------------
// Assinatura em 3 níveis: I Craque, II Estrela, III Lenda.
// Craque/lenda NPC: nível pelo OVR (87+ I, 90+ II, 95+ III).
// Jogador do usuário: CONQUISTA pelo que faz em campo (earnedSignatureLevel)
// — não nasce roubado, vira roubado. Nível explícito vai no id: "trait_x:2".
// ---------------------------------------------------------------------------
export type SignatureLevel = 1|2|3;
const LEVEL_FACTOR: Record<SignatureLevel,number> = {1:0.6, 2:0.85, 3:1.15};
export const SIGNATURE_LEVEL_LABEL: Record<SignatureLevel,string> = {1:'I · Craque',2:'II · Estrela',3:'III · Lenda'};

export function parseSignatureTrait(raw:string): {id:string; level?:SignatureLevel} {
  const m = /^(trait_[a-z_]+)(?::([123]))?$/.exec(raw.trim());
  if (!m) return {id:raw};
  return {id:m[1], level: m[2] ? Number(m[2]) as SignatureLevel : undefined};
}
export function signatureLevelForOverall(overall:number): SignatureLevel {
  return overall>=95 ? 3 : overall>=90 ? 2 : 1;
}
export interface EarnedSignatureInput {
  overall:number; reputation?:number;
  /** Prêmios/Copa/convocação acumulados (awardSignaturePoints do perfil). */
  awardPoints?:number;
  stats?: {goals?:number; assists?:number; cleanSheets?:number; matchesPlayed?:number; matches?:number; averageRating?:number};
}
/** Pontos de conquista: produção + longevidade + nota + fama + OVR. */
export function earnedSignaturePoints(input:EarnedSignatureInput): number {
  const st=input.stats||{};
  const production=(st.goals||0)+(st.assists||0)+(st.cleanSheets||0)*1.5;
  const matches=(st.matchesPlayed??st.matches??0)/10;
  const rating=Math.max(0,(st.averageRating||6)-6.5)*20;
  const fame=(input.reputation||0)/5;
  const ovr=Math.max(0,input.overall-82)*2;
  return production+matches+rating+fame+ovr+Math.max(0,input.awardPoints||0);
}
export function earnedSignatureLevel(input:EarnedSignatureInput): SignatureLevel {
  const pts=earnedSignaturePoints(input);
  return pts>=140 ? 3 : pts>=70 ? 2 : 1;
}
/** Carimba o nível conquistado nos ids (sem nível = deriva do OVR). */
export function withSignatureLevel(traits:string[]|undefined, level:SignatureLevel): string[]|undefined {
  if(!traits?.length) return traits;
  return traits.map((t)=>`${parseSignatureTrait(t).id}:${level}`);
}

export function signatureEffect(player:Pick<Player,'signatureTraits'|'overall'>): SignatureEffect {
  const base:SignatureEffect={scorerBoost:1,assistBoost:1,attack:0,defense:0,label:''};
  for (const raw of player.signatureTraits||[]) {
    const {id,level}=parseSignatureTrait(raw);
    const e=EFFECTS[id]; if(!e) continue;
    // Escala com OVR (87 metade, 92 80%, 95+ máximo) × nível da assinatura
    // (I 0.6 · II 0.85 · III 1.15). Teto duro: empilhar não vira cheat.
    const lvl=level??signatureLevelForOverall(player.overall);
    const scale=Math.max(0.5,Math.min(1,(player.overall-80)/15))*LEVEL_FACTOR[lvl];
    base.scorerBoost=Math.min(2.3,base.scorerBoost+(e.scorerBoost-1)*scale);
    base.assistBoost=Math.min(2.3,base.assistBoost+(e.assistBoost-1)*scale);
    base.attack=Math.min(1.0,base.attack+e.attack*scale);
    base.defense=Math.min(1.2,base.defense+e.defense*scale);
    base.label=`${e.label} ${SIGNATURE_LEVEL_LABEL[lvl]}`;
  }
  return base;
}

/** Atributos de lenda coerentes com posição/estilo (ranking e cartas). */
export function legendAttributes(position:Position, overall:number, name=''): PlayerAttributes {
  const trait=signatureTraitForStar(name,position,Math.max(overall,90));
  const atk=['ATA','PD','PE','MEI'].includes(position), def=['ZAG','LD','LE','VOL'].includes(position);
  const v=(d:number)=>Math.max(35,Math.min(99,overall+d));
  const attrs:PlayerAttributes={pace:v(atk?3:def?-5:0),dribbling:v(atk?5:def?-14:0),tackling:v(def?5:atk?-30:-8),
    defending:v(def?6:atk?-32:-10),attacking:v(atk?5:def?-24:0),finishing:v(position==='ATA'?5:atk?0:-20),
    passing:v(['MEI','MC','VOL'].includes(position)?5:0),positioning:v(3),heading:v(['ZAG','ATA'].includes(position)?4:-7),
    crossing:v(['LD','LE','PD','PE'].includes(position)?5:-5),shooting:v(atk?4:-15),jumping:v(1),
    playmaker:v(position==='MEI'?6:atk?-2:-12),elasticity:position==='GOL'?v(5):v(-38)};
  // Assinatura aparece no atributo certo, sem inflar todos.
  if(trait==='trait_supernatural_vision'){attrs.playmaker=v(7);attrs.dribbling=v(7);attrs.passing=v(6);}
  if(trait==='trait_relentless_finisher'){attrs.finishing=v(7);attrs.shooting=v(7);attrs.jumping=v(6);}
  if(trait==='trait_king_of_dribble'){attrs.dribbling=v(8);attrs.pace=v(5);}
  if(trait==='trait_supersonic_speed'){attrs.pace=v(8);attrs.finishing=v(4);}
  if(trait==='trait_absolute_maestro'){attrs.passing=v(7);attrs.playmaker=v(7);}
  if(trait==='trait_wall'||trait==='trait_wall_keeper'){attrs.defending=v(7);attrs.positioning=v(6);if(position==='GOL')attrs.elasticity=v(7);}
  if(trait==='trait_engine'){attrs.tackling=v(6);attrs.passing=v(5);attrs.positioning=v(5);}
  return attrs;
}
export function legendSignatureLabel(name:string,position:Position,overall:number):string|undefined{
  const id=signatureTraitForStar(name,position,Math.max(overall,90));
  return id?EFFECTS[id]?.label:undefined;
}
