import { describe, expect, it } from 'vitest';
import {
  buildBugReportMessage,
  bugReportContactUrl,
  deviceSummary,
  validateBugReport,
} from '@/lib/bugReport';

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

  it('envia por e-mail com assunto de bug, nunca pelo canal de vendas', () => {
    const url = bugReportContactUrl('tela ficou preta', 'davi@example.com');
    expect(url.startsWith('mailto:davi@example.com?')).toBe(true);
    expect(decodeURIComponent(url)).toContain('subject=Bola na Rede — reporte de bug');
    expect(decodeURIComponent(url)).toContain('body=tela ficou preta');
    expect(url).not.toContain('pedido%2Fcomprovante');
  });

  it('sem e-mail configurado, não expõe e-mail hardcoded e mantém mailto seguro', () => {
    const url = bugReportContactUrl('teste de reporte', '  ');
    expect(url.startsWith('mailto:')).toBe(true);
    expect(decodeURIComponent(url)).toContain('subject=Bola na Rede — reporte de bug');
  });

  it('Brave não vira Chrome: user agent igual, isBrave diferencia', () => {
    const uaChrome = 'Mozilla/5.0 (Linux; Android 14; SM-S916B) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36';
    expect(deviceSummary(uaChrome)).toBe('Android · Chrome');
    expect(deviceSummary(uaChrome, true)).toBe('Android · Brave');
    const msg = buildBugReportMessage({
      kind: 'bug',
      description: 'teste no Brave do S23',
      route: '/suporte',
      viewport: '384×679',
      screen: '1080×2340',
      userAgent: uaChrome,
      isBrave: true,
    });
    expect(msg).toContain('Android · Brave');
    expect(msg).toContain('Janela do navegador: 384×679');
    expect(msg).toContain('Resolução do aparelho: 1080×2340');
  });

  it('resumo do aparelho sem expor user agent inteiro', () => {
    expect(deviceSummary('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) Safari/604')).toBe('iOS · Safari');
    expect(deviceSummary('')).toContain('desconhecido');
  });
});
