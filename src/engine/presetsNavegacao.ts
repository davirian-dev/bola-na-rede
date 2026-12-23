// Modo Essencial + presets por objetivo (23/12/2026).
// Camadas sem apagar função: a primeira tela tem 1 decisão (Continuar),
// 3 portas (Jogar/Treinar/Resenha) e o menu completo continua na busca/Mais.
export type NavPreset = 'essencial' | 'carreira' | 'rapido' | 'tecnico' | 'amigos' | 'completo';
export type Porta = 'jogar' | 'treinar' | 'resenha';

export interface NavItem { id: string; label: string; href: string; porta: Porta; keywords: string }

export const NAV_ITEMS: NavItem[] = [
  { id: 'continuar', label: 'Continuar carreira', href: '/dashboard', porta: 'jogar', keywords: 'painel dashboard carreira continuar' },
  { id: 'arena', label: 'Arena X1', href: '/online', porta: 'jogar', keywords: 'x1 duelo online sala amigos' },
  { id: 'altinha', label: 'Altinha', href: '/altinha-3d', porta: 'treinar', keywords: 'embaixadinha timing freestyle' },
  { id: 'desafios', label: 'Desafios', href: '/desafios', porta: 'jogar', keywords: 'desafio diario cenario' },
  { id: 'lendas', label: 'Lendas', href: '/lendas', porta: 'jogar', keywords: 'lendas cartas historico feminino' },
  { id: 'treino-chute', label: 'Treino de chute', href: '/arena-2d', porta: 'treinar', keywords: 'treino chute fundamento' },
  { id: 'ligas', label: 'Ligas e tabelas', href: '/competicoes', porta: 'jogar', keywords: 'competicoes tabela brasileirao' },
  { id: 'calendario', label: 'Calendário', href: '/calendario', porta: 'jogar', keywords: 'jogos rodada calendario' },
  { id: 'transferencias', label: 'Transferências', href: '/transferencias', porta: 'jogar', keywords: 'mercado proposta rescisao emprestimo tecnico' },
  { id: 'elenco', label: 'Elenco e táticas', href: '/dashboard#elenco', porta: 'jogar', keywords: 'elenco tatica formacao tecnico ficha' },
  { id: 'gestao', label: 'Gestão e vida', href: '/dashboard#gestao', porta: 'resenha', keywords: 'vida casa diretoria financas tecnico' },
  { id: 'noticias', label: 'Notícias e resenha', href: '/noticias', porta: 'resenha', keywords: 'noticias manchete jornal resenha' },
  { id: 'ranking', label: 'Rankings', href: '/ranking', porta: 'resenha', keywords: 'ranking premios comunidade' },
  { id: 'ranking-comunidade', label: 'Ranking da comunidade', href: '/online?aba=ranking', porta: 'resenha', keywords: 'ranking comunidade amigos sala' },
  { id: 'pontuacao', label: 'Pontuação', href: '/pontuacao', porta: 'resenha', keywords: 'pontos score' },
  { id: 'editor', label: 'Editor', href: '/editor', porta: 'resenha', keywords: 'editor personagem avatar' },
  { id: 'loja', label: 'Loja Pix', href: '/loja-pix', porta: 'resenha', keywords: 'loja pro vip pix' },
  { id: 'nova-carreira', label: 'Nova carreira', href: '/jogar', porta: 'jogar', keywords: 'nova carreira comecar jogadora treinadora' },
  { id: 'suporte', label: 'Suporte', href: '/suporte', porta: 'resenha', keywords: 'suporte ajuda' },
];

export const PORTAS: { id: Porta; label: string; hint: string }[] = [
  { id: 'jogar', label: 'Jogar', hint: 'Carreira, Arena, Lendas' },
  { id: 'treinar', label: 'Treinar', hint: 'Altinha e fundamentos' },
  { id: 'resenha', label: 'Resenha', hint: 'Notícias, ranking, vida' },
];

export const PRESETS: { id: NavPreset; label: string; hint: string; itemIds: string[] }[] = [
  { id: 'essencial', label: 'Essencial', hint: 'Só o que importa pra começar', itemIds: ['continuar', 'altinha', 'desafios'] },
  { id: 'carreira', label: 'Quero carreira', hint: 'Subir de divisão e virar lenda', itemIds: ['continuar', 'ligas', 'calendario', 'transferencias', 'elenco', 'noticias'] },
  { id: 'rapido', label: 'Minigame rápido', hint: 'Sessão curta, direto ao ponto', itemIds: ['altinha', 'desafios', 'arena', 'treino-chute'] },
  { id: 'tecnico', label: 'Quero ser técnico', hint: 'Elenco, tática e mercado', itemIds: ['continuar', 'elenco', 'transferencias', 'gestao', 'ligas', 'calendario'] },
  { id: 'amigos', label: 'Jogar com amigos', hint: 'Sala, ranking e cartão', itemIds: ['arena', 'ranking-comunidade', 'desafios', 'ranking'] },
  { id: 'completo', label: 'Tudo', hint: 'Menu completo, sem esconder nada', itemIds: NAV_ITEMS.map((i) => i.id) },
];

export function resolveNavPreset(v: unknown): NavPreset {
  return PRESETS.some((p) => p.id === v) ? (v as NavPreset) : 'essencial';
}
export function itensDoPreset(preset: NavPreset): NavItem[] {
  const p = PRESETS.find((x) => x.id === preset) ?? PRESETS[0];
  return p.itemIds.map((id) => NAV_ITEMS.find((i) => i.id === id)!).filter(Boolean);
}
export function itensDaPorta(porta: Porta): NavItem[] {
  return NAV_ITEMS.filter((i) => i.porta === porta);
}
const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export function buscarItens(query: string): NavItem[] {
  const q = norm(query.trim());
  if (!q) return NAV_ITEMS;
  return NAV_ITEMS.filter((i) => norm(`${i.label} ${i.keywords}`).includes(q));
}
