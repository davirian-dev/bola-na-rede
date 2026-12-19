import { describe,it,expect } from 'vitest';
import { seasonPhaseForWeek,nextTransferWindowLabel,applyVacationToPlayer } from '../seasonPhases';
import { signatureTraitForStar,signatureEffect,legendAttributes,earnedSignatureLevel,signatureLevelForOverall,withSignatureLevel } from '../starPower';
import { applyRealWorldData } from '@/data/realWorldIntegration';
import { calculateOverall } from '@/lib/calculations';
import type { Player } from '@/types/game';

describe('fases/férias/janela',()=>{
 it('mapeia pré, janelas, decisão e férias',()=>{
  expect(seasonPhaseForWeek(1).id).toBe('pre_temporada');
  expect(seasonPhaseForWeek(24).transferWindowOpen).toBe(true);
  expect(seasonPhaseForWeek(30).transferWindowOpen).toBe(false);
  expect(seasonPhaseForWeek(46).id).toBe('decisao');
  expect(seasonPhaseForWeek(49).id).toBe('ferias');
  expect(nextTransferWindowLabel(10)).toContain('semana 22');
 });
 it('férias recupera sem curar lesão grave inteira',()=>{
  const p={energy:40,morale:60,injuryWeeks:10,isInjured:true,yellowAccumulation:2,suspensionMatches:1,isSuspended:true} as Player;
  const v=applyVacationToPlayer(p);
  expect(v.energy).toBeGreaterThanOrEqual(88); expect(v.injuryWeeks).toBe(8); expect(v.isSuspended).toBe(false);
 });
});
describe('assinatura craque/lenda',()=>{
 it('estilo certo por nome/posição e teto balanceado',()=>{
  expect(signatureTraitForStar('Lionel Messi','PD',88)).toBe('trait_supernatural_vision');
  expect(signatureTraitForStar('Manuel Neuer','GOL',90)).toBe('trait_wall_keeper');
  expect(signatureTraitForStar('Jogador Comum','ATA',80)).toBeUndefined();
  const e=signatureEffect({overall:98,signatureTraits:['trait_relentless_finisher','trait_box_hunter']});
  expect(e.scorerBoost).toBeLessThanOrEqual(2.3); expect(e.attack).toBeLessThanOrEqual(1.0);
  expect(e.scorerBoost).toBeGreaterThan(1.9); // roubado de verdade no nível III
 });
 it('atributos lenda coerentes com posição',()=>{
  const messi=legendAttributes('PD',98,'Lionel Messi');
  expect(messi.playmaker).toBeGreaterThan(95); expect(messi.defending).toBeLessThan(75);
  const maldini=legendAttributes('ZAG',94,'Paolo Maldini');
  expect(maldini.defending).toBeGreaterThan(95); expect(maldini.finishing).toBeLessThan(80);
 });
});
describe('elenco real titulares/reservas',()=>{
 it('23 jogadores, 11 titulares, banco com sobra, OVR bate atributo',()=>{
  const clubs=applyRealWorldData({});
  const club=Object.values(clubs).find(c=>c.roster.length>=23)!;
  expect(club.roster.length).toBeGreaterThanOrEqual(23);
  expect(club.lineup).toHaveLength(11);
  expect(club.roster.filter(p=>p.position==='GOL').length).toBeGreaterThanOrEqual(2);
  for(const p of club.roster.slice(0,11)) expect(Math.abs(calculateOverall(p.position,p.attributes)-p.overall)).toBeLessThanOrEqual(2);
 });
});

describe('diferencial mensurável sem quebrar',()=>{
 it('craque assina mais gols que igual sem assinatura, dentro do teto', async ()=>{
  const { pickWeightedPlayer } = await import('../quickSim');
  const mk=(id:string,trait?:string)=>({id,name:id,position:'ATA',overall:92,signatureTraits:trait?[trait]:undefined} as Player);
  const lineup=[mk('craque','trait_relentless_finisher'),mk('igual')];
  let seed=42; const rng=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648;};
  let craque=0; const N=4000;
  for(let i=0;i<N;i++){ if(pickWeightedPlayer(lineup,{ATA:10},rng,(p)=>signatureEffect(p).scorerBoost)?.id==='craque') craque++; }
  const share=craque/N;
  expect(share).toBeGreaterThan(0.60); expect(share).toBeLessThan(0.72);
 });
});
describe('assinatura em 3 níveis conquistados',()=>{
 it('NPC: nível pelo OVR; efeito cresce I<II<III',()=>{
  expect(signatureLevelForOverall(88)).toBe(1);
  expect(signatureLevelForOverall(92)).toBe(2);
  expect(signatureLevelForOverall(97)).toBe(3);
  const at=(lvl:number)=>signatureEffect({overall:92,signatureTraits:[`trait_relentless_finisher:${lvl}`]}).scorerBoost;
  expect(at(1)).toBeLessThan(at(2)); expect(at(2)).toBeLessThan(at(3));
  expect(at(3)).toBeGreaterThan(1.85);
 });
 it('jogador conquista: estreia I, craque II, lenda III',()=>{
  const estreia=earnedSignatureLevel({overall:62,reputation:10,stats:{goals:0,assists:0,matchesPlayed:0,averageRating:6}});
  const craque=earnedSignatureLevel({overall:86,reputation:60,stats:{goals:45,assists:20,matchesPlayed:110,averageRating:7.3}});
  const lenda=earnedSignatureLevel({overall:92,reputation:90,stats:{goals:150,assists:60,matchesPlayed:320,averageRating:7.6}});
  expect(estreia).toBe(1); expect(craque).toBe(2); expect(lenda).toBe(3);
  expect(withSignatureLevel(['trait_king_of_dribble'],3)).toEqual(['trait_king_of_dribble:3']);
  expect(withSignatureLevel(['trait_king_of_dribble:1'],2)).toEqual(['trait_king_of_dribble:2']);
 });
 it('simulação: time igual com lenda destaca sem quebrar a tabela', async ()=>{
  const { simulateMatch } = await import('../quickSim');
  const ATTRS={pace:70,dribbling:70,tackling:60,defending:60,attacking:70,finishing:70,passing:70,positioning:70,heading:65,crossing:65,shooting:70,jumping:65,playmaker:65,elasticity:50};
  const POS=['GOL','LD','ZAG','ZAG','LE','VOL','MC','MEI','PD','ATA','PE'] as const;
  const mkClub=(id:string,withLegend:boolean)=>{
    const roster=POS.map((pos,i)=>({id:`${id}-${i}`,name:`${id}-${i}`,age:25,position:pos,attributes:{...ATTRS},
      overall:pos==='ATA'?92:75,potential:95,energy:90,morale:75,marketValue:1,wage:1,contractWeeks:52,isYouth:false,
      signatureTraits:withLegend&&pos==='ATA'?['trait_relentless_finisher:3']:undefined} as unknown as Player));
    return {id,name:id,shortName:id,primaryColor:'#000',secondaryColor:'#fff',division:'A',reputation:75,budget:1,
      wageBudget:1,stadiumName:'E',stadiumCapacity:1,stadiumLevel:1,roster,youthRoster:[],
      lineup:roster.map((p)=>p.id),rivalClubIds:[]} as never;
  };
  let seed=12345; const rng=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648;};
  let homeWins=0,draws=0,goals=0,legendGoals=0,homeGoals=0; const N=6000;
  for(let i=0;i<N;i++){
    const r=simulateMatch(mkClub('casa',true),mkClub('fora',false),false,undefined,{rng});
    if(r.homeGoals>r.awayGoals)homeWins++; else if(r.homeGoals===r.awayGoals)draws++;
    goals+=r.homeGoals+r.awayGoals; homeGoals+=r.homeGoals;
    legendGoals+=r.scorers.filter((g)=>g.playerId==='casa-9').length;
  }
  // Destaque: a lenda assina fatia grande dos gols do time dela.
  expect(legendGoals/Math.max(1,homeGoals)).toBeGreaterThan(0.27);
  expect(legendGoals/Math.max(1,homeGoals)).toBeLessThan(0.5);
  // Tabela viva: vitória não vira certeza, empate e média de gols sãos.
  expect(homeWins/N).toBeGreaterThan(0.42); expect(homeWins/N).toBeLessThan(0.62);
  expect(draws/N).toBeGreaterThan(0.18);
  expect(goals/N).toBeGreaterThan(2.0); expect(goals/N).toBeLessThan(3.1);
 });
});
