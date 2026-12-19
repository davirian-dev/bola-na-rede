import { describe, expect, it } from 'vitest';
import { buildBugReportMessage, deviceSummary, validateBugReport } from '@/lib/bugReport';

describe('reporte de bug', () => {
  it('valida descrição mínima', () => {
    expect(validateBugReport({ kind: 'bug', description: 'oi' })).toBeTruthy();
    expect(validateBugReport({ kind: 'bug', description: 'tela ficou preta ao jogar' })).toBeNull();
  });

  it('mensagem pronta com contexto p/ reproduzir', () => {
    const msg = buildBugReportMessage({
      kind: 'travou',
      description: 'apertei Jogar e congelou',
      steps: 'Dashboard → Jogar',
      route: '/dashboard',
      viewport: '390×844',
      userAgent: 'Mozilla/5.0 (Linux; Android 14) Chrome/120 Safari/537',
    });
    expect(msg).toContain('Travou');
    expect(msg).toContain('/dashboard');
    expect(msg).toContain('390×844');
    expect(msg).toContain('Android · Chrome');
  });

  it('resumo do aparelho sem expor user agent inteiro', () => {
    expect(deviceSummary('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) Safari/604')).toBe('iOS · Safari');
    expect(deviceSummary('')).toContain('desconhecido');
  });
});
