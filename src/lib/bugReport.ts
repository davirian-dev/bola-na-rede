// Reporte de bug do Bola na Rede: monta mensagem pronta p/ e-mail do Davi.
// Nada é enviado em silêncio — o jogador revisa e manda pelo canal dele.

export type BugReportKind = 'bug' | 'travou' | 'visual' | 'sugestao';

export const BUG_REPORT_KINDS: { id: BugReportKind; label: string }[] = [
  { id: 'bug', label: 'Bug / erro' },
  { id: 'travou', label: 'Travou / não responde' },
  { id: 'visual', label: 'Tela cortada / visual' },
  { id: 'sugestao', label: 'Sugestão' },
];

export interface BugReportInput {
  kind: BugReportKind;
  description: string;
  steps?: string;
  route?: string;
  viewport?: string;
  screen?: string;
  userAgent?: string;
  /** Brave se disfarça de Chrome no user agent; só navigator.brave entrega. */
  isBrave?: boolean;
}

export function validateBugReport(input: BugReportInput): string | null {
  if (!input.description || input.description.trim().length < 8) {
    return 'Conta em uma frase o que aconteceu (mínimo 8 letras).';
  }
  if (input.description.length > 1200) return 'Resumo muito longo — encurta um pouco.';
  return null;
}

/** Resumo curto do aparelho, sem expor nada além do necessário p/ reproduzir. */
export function deviceSummary(userAgent: string, isBrave = false): string {
  const ua = userAgent || '';
  const os = /Android/i.test(ua) ? 'Android'
    : /iPhone|iPad/i.test(ua) ? 'iOS'
    : /Windows/i.test(ua) ? 'Windows'
    : /Macintosh/i.test(ua) ? 'macOS'
    : /Linux/i.test(ua) ? 'Linux' : 'aparelho desconhecido';
  const browser = isBrave ? 'Brave'
    : /Edg\//i.test(ua) ? 'Edge'
    : /SamsungBrowser/i.test(ua) ? 'Samsung Internet'
    : /Firefox/i.test(ua) ? 'Firefox'
    : /Chrome/i.test(ua) ? 'Chrome'
    : /Safari/i.test(ua) ? 'Safari' : 'navegador desconhecido';
  return `${os} · ${browser}`;
}

const DEFAULT_BUG_REPORT_EMAIL = (process.env.NEXT_PUBLIC_BUG_REPORT_EMAIL || '').trim();

/**
 * Destino do reporte: e-mail configurado na Vercel
 * (NEXT_PUBLIC_BUG_REPORT_EMAIL) ou, sem configuração, o e-mail conhecido
 * do Davi. Nunca cai no canal de vendas/comprovante.
 */
export function bugReportContactUrl(
  message: string,
  email = process.env.NEXT_PUBLIC_BUG_REPORT_EMAIL || DEFAULT_BUG_REPORT_EMAIL,
): string {
  const recipient = email.trim() || DEFAULT_BUG_REPORT_EMAIL;
  return `mailto:${recipient}?subject=${encodeURIComponent('Bola na Rede — reporte de bug')}&body=${encodeURIComponent(message)}`;
}

export function buildBugReportMessage(input: BugReportInput): string {
  const kindLabel = BUG_REPORT_KINDS.find((k) => k.id === input.kind)?.label || 'Bug';
  const lines = [
    `🐞 Bola na Rede — ${kindLabel}`,
    '',
    `O que aconteceu: ${input.description.trim()}`,
  ];
  if (input.steps?.trim()) lines.push(`Como reproduzir: ${input.steps.trim()}`);
  lines.push('');
  if (input.route) lines.push(`Tela: ${input.route}`);
  if (input.viewport) lines.push(`Janela do navegador: ${input.viewport}`);
  if (input.screen) lines.push(`Resolução do aparelho: ${input.screen}`);
  if (input.userAgent) lines.push(`Aparelho: ${deviceSummary(input.userAgent, input.isBrave)}`);
  lines.push('', 'Print ou vídeo do erro ajuda demais 🙏');
  return lines.join('\n');
}
