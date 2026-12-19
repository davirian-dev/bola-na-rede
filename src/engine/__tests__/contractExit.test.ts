import { describe, it, expect } from 'vitest';
import { rescissionQuote, negotiateWage, freeAgentBaseWage } from '../contractExit';

describe('rescisão', () => {
  it('multa é metade dos salários restantes com teto', () => {
    expect(rescissionQuote({ weeklyWage: 1000, contractWeeksRemaining: 48 }).fine).toBe(24000);
    expect(rescissionQuote({ weeklyWage: 1000, contractWeeksRemaining: 200 }).fine).toBe(26000);
  });
  it('base rescinde sem multa; save antigo assume 48 semanas', () => {
    expect(rescissionQuote({ weeklyWage: 1200, isYouthTeam: true }).fine).toBe(0);
    expect(rescissionQuote({ weeklyWage: 1000 }).weeksRemaining).toBe(48);
  });
  it('relação boa = mágoa maior', () => {
    const boa = rescissionQuote({ weeklyWage: 1000, boardRelationship: 90, relationshipFans: 90 });
    const ruim = rescissionQuote({ weeklyWage: 1000, boardRelationship: 30, relationshipFans: 30 });
    expect(boa.boardDelta).toBeLessThan(ruim.boardDelta);
    expect(boa.fansDelta).toBeLessThan(ruim.fansDelta);
  });
});

describe('negociação salarial', () => {
  it('aceita +15% quando rng favorece e cabe no teto', () => {
    const r = negotiateWage({ currentOffer: 10000, division: 'B', overall: 75, minOverallForClub: 64, roundsUsed: 0, rng: () => 0 });
    expect(r.accepted).toBe(true);
    expect(r.weeklyWageOffer).toBe(11500);
  });
  it('recusa mantém proposta original; teto barra; 2 rodadas encerram', () => {
    expect(negotiateWage({ currentOffer: 10000, division: 'B', overall: 64, minOverallForClub: 64, roundsUsed: 0, rng: () => 0.99 }).weeklyWageOffer).toBe(10000);
    expect(negotiateWage({ currentOffer: 8000, division: 'D', overall: 60, minOverallForClub: 48, roundsUsed: 0, rng: () => 0 }).accepted).toBe(false);
    expect(negotiateWage({ currentOffer: 10000, division: 'B', overall: 90, minOverallForClub: 64, roundsUsed: 2, rng: () => 0 }).accepted).toBe(false);
  });
  it('base de agente livre cresce com OVR', () => {
    expect(freeAgentBaseWage(90)).toBeGreaterThan(freeAgentBaseWage(60));
  });
});
