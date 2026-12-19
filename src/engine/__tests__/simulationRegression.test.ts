import { describe, expect, it } from 'vitest';
import { calculateSeasonAwards } from '@/engine/awardsEngine';
import { useGameStore } from '@/store/gameStore';
import type { Club, GameState } from '@/types/game';

const club = (id:string,name:string,coachName:string,coachRating:number,youthAge=19):Club=>({
 id,name,shortName:id.slice(0,3).toUpperCase(),primaryColor:'#111',secondaryColor:'#fff',division:'A',reputation:80,
 coachName,coachRating,budget:0,roster:[],youthRoster:[{id:`${id}-y`,name:`Jovem ${name}`,age:youthAge,position:'ATA',overall:78,potential:90,attributes:{} as never,stats:{goals:9,assists:4,matches:20,averageRating:7.6}} as never],
} as unknown as Club);

describe('regressões da simulação completa',()=>{
 it('prêmios de técnico e revelação saem da temporada, não de nomes fixos',()=>{
  const a=club('aaa','Alpha','Técnico Alpha',91);const b=club('bbb','Beta','Técnico Beta',88,17);
  const state={seasonYear:2040,mode:'manager',clubs:{aaa:a,bbb:b},leagues:{A:{division:'A',standings:[
   {clubId:'aaa',wins:25,draws:5,losses:8,points:80},{clubId:'bbb',wins:18,draws:8,losses:12,points:62}]}},
   topScorers:{},playerProfile:undefined,managerProfile:undefined} as unknown as GameState;
  const awards=calculateSeasonAwards(state,{champA:a,champCopa:b,champSub20:b});
  expect(awards.bestManager[0].name).toBe('Técnico Alpha');
  expect(awards.bestManager.map(x=>x.name)).not.toContain('Abel Ferreira');
  expect(awards.bestYouth[0].name).toBe('Jovem Beta');
  expect(awards.bestYouth.map(x=>x.name)).not.toContain('Estêvão Willian');
 });
 it('treinador demitido não avança nem simula temporada por cima',async()=>{
  const store=useGameStore.getState();store.setPlanTier('pro');
  store.startManagerCareer({name:'Demitido Teste',age:45,philosophy:'balanced',formation:'4-3-3',clubId:'pal'});
  const m=useGameStore.getState().managerProfile!;
  useGameStore.setState({managerProfile:{...m,dismissed:true,dismissedReason:'teste'}});
  const week=useGameStore.getState().currentWeek;
  useGameStore.getState().advanceWeek();
  expect(useGameStore.getState().currentWeek).toBe(week);
  await expect(useGameStore.getState().simulateSeason()).resolves.toBeNull();
 },30000);
});
