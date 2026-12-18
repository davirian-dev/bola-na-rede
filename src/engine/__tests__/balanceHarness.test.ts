import { describe, expect, it } from 'vitest';
import { balanceReportMarkdown, runBalanceHarness } from '@/engine/balanceHarness';

describe('harness de balanceamento (regressão de equilíbrio)', () => {
  const report = runBalanceHarness();

  it('todas as métricas dentro do alvo', () => {
    // Relatório no output do teste p/ leitura antes/depois de ajuste.
    console.log(balanceReportMarkdown(report));
    for (const verdict of report.verdicts) {
      expect(
        verdict.ok,
        `${verdict.target.label}: ${verdict.value} fora de ${verdict.target.min}–${verdict.target.max}`,
      ).toBe(true);
    }
  });

  it('nenhum lance é impossível nem garantido (atributo 70)', () => {
    for (const type of report.byMomentType) {
      expect(type.successRate, type.typeId).toBeGreaterThan(0.02);
      expect(type.successRate, type.typeId).toBeLessThan(0.99);
    }
  });

  it('elite acerta mais que mediano', () => {
    expect(report.metrics.moment_success_elite).toBeGreaterThan(report.metrics.moment_success_mid);
  });
});
