// ==============================================================================
// BOLA NA REDE: CARREIRA - DYNAMIC NEWS GENERATOR (src/engine/newsGenerator.ts)
// Feed da carreira sem cara de molde: cada tipo de notícia tem um baralho de
// variantes próprias (manchete + corpo) e a memória de recentes
// (recentNewsTemplates, até 40 chaves) impede repetir variante enquanto houver
// outra no baralho. Ritmo por categoria evita a mesma pauta toda semana
// (goleada/hat-trick existem em quase toda rodada com todas as divisões), e
// quando a pauta volta, volta com manchete e corpo novos do baralho.
// Os textos só afirmam o que o jogo sabe (placar, clubes, rodada) ou falam da
// rodada em termos genéricos — nada de fato real inventado.
// ==============================================================================

import { Fixture, NewsItem, GameState, Division } from '@/types/game';

const PORTAIS = ['GE Globo Esporte', 'UOL Esporte', 'Lance!', 'ESPN Brasil', 'Gazeta Esportiva'] as const;
const AUTORES = ['Redação GE', 'André Rizek', 'Mauro Cezar', 'Ana Thaís Matos', 'Fábio Sormani', 'PVC'] as const;

/** Quantas chaves de variante a memória guarda (1 por notícia gerada). */
export const NEWS_TEMPLATE_MEMORY = 40;

/** Esqueleto da manchete p/ comparar repetição percebida (números viram #). */
export function headlineSkeleton(headline: string): string {
  return headline.toLowerCase().replace(/\d+/g, '#').replace(/\s+/g, ' ').trim();
}

/**
 * Anti-repetição entre fontes: notícias que não vêm do baralho semanal
 * (recorde, sequência, diretoria, convocação...) não podem repetir o
 * esqueleto de manchete já no topo do feed nem entre si na mesma semana.
 */
export function dedupeNewsAgainstFeed<T extends { headline: string }>(
  incoming: T[],
  feed: readonly { headline: string }[],
  window = 20,
): T[] {
  const seen = new Set(feed.slice(0, window).map((n) => headlineSkeleton(n.headline)));
  const out: T[] = [];
  for (const item of incoming) {
    const key = headlineSkeleton(item.headline);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}
function randomElement<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randomEngagements() {
  return {
    likesCount: Math.floor(Math.random() * 4500) + 280,
    commentsCount: Math.floor(Math.random() * 850) + 45,
  };
}

interface NewsVariant<Ctx> {
  key: string;
  headline: (ctx: Ctx) => string;
  body: (ctx: Ctx) => string;
}

/**
 * Baralho sem reposição aproximado sem estado novo no save: sorteia entre as
 * variantes que não estão na memória de recentes. Se o baralho inteiro estiver
 * na memória (pool menor que a janela), relaxa pra fora da janela dura; se nem
 * assim sobrar, pega a variante usada há mais tempo (LRU). Chaves legadas de
 * save antigo (ex.: 'tpl_std_fever') continuam valendo como a 1ª variante de
 * cada baralho, então o cooldown antigo é respeitado na migração.
 */
function pickVariant<Ctx>(
  variants: readonly NewsVariant<Ctx>[],
  recentKeys: readonly string[],
): NewsVariant<Ctx> {
  const fresh = variants.filter((v) => !recentKeys.includes(v.key));
  if (fresh.length) return randomElement(fresh);

  // Baralho inteiro na memória: volta a carta usada há mais tempo (LRU), o que
  // maximiza o intervalo até a repetição — em semana quieta, o pool padrão
  // vira um rodízio exato do tamanho do baralho.
  let oldest = variants[0];
  let oldestDistance = -1;
  for (const variant of variants) {
    const distance = recentKeys.length - recentKeys.lastIndexOf(variant.key);
    if (distance > oldestDistance) {
      oldest = variant;
      oldestDistance = distance;
    }
  }
  return oldest;
}

// ---------------------------------------------------------------------------
// Baralhos de variantes (texto próprio, PT-BR)
// ---------------------------------------------------------------------------

interface PromotionCtx { name: string }
const PROMOTION_VARIANTS: readonly NewsVariant<PromotionCtx>[] = [
  {
    key: 'tpl_youth_promotion',
    headline: ({ name }) => `DA BASE AO PROFISSIONAL: ${name} assina e é promovido!`,
    body: () => 'Depois de se destacar nos treinos e nas partidas da categoria de base, a joia assinou o primeiro contrato profissional e passa a treinar com o elenco principal.',
  },
  {
    key: 'tpl_youth_promotion_2',
    headline: ({ name }) => `É DO PROFISSIONAL! ${name} sobe da base e ganha chance no elenco principal`,
    body: () => 'A comissão técnica vinha observando o garoto de perto e decidiu integrá-lo ao grupo. Agora é brigar por minutos entre os profissionais.',
  },
  {
    key: 'tpl_youth_promotion_3',
    headline: ({ name }) => `Olho nele: ${name} deixa a base e vira aposta do time de cima`,
    body: () => 'Quem acompanha a base já conhecia o nome. A promoção confirma o que os treinos mostravam: tem talento pedindo passagem.',
  },
  {
    key: 'tpl_youth_promotion_4',
    headline: ({ name }) => `Primeiro contrato assinado: ${name} é a nova cara do elenco profissional`,
    body: () => 'Caneta no papel e foto com a camisa do time principal. O caminho da base até aqui foi longo — o próximo passo é estrear.',
  },
  {
    key: 'tpl_youth_promotion_5',
    headline: ({ name }) => `A base rendeu: ${name} é promovido e já treina com os profissionais`,
    body: () => 'A diretoria aposta na prata da casa em vez de ir ao mercado. A torcida, que adora ver moleque da base em campo, aprovou a subida.',
  },
];

interface DerbyCtx {
  title: string;
  winner: string;
  loser: string;
  winnerGoals: number;
  loserGoals: number;
  week: number;
}
const DERBY_WIN_VARIANTS: readonly NewsVariant<DerbyCtx>[] = [
  {
    key: 'tpl_derby_epic',
    headline: ({ winner, loser, winnerGoals, loserGoals }) =>
      `DONOS DO CLÁSSICO! ${winner} supera o ${loser} por ${winnerGoals} a ${loserGoals} e faz a festa da torcida!`,
    body: ({ title, week }) => `O ${title} entregou divididas fortes e emoção até o apito final na rodada ${week}. Quem venceu sai com moral pra semana inteira.`,
  },
  {
    key: 'tpl_derby_win_2',
    headline: ({ title, winner, loser, winnerGoals, loserGoals }) =>
      `${title.toUpperCase()} É DO ${winner.toUpperCase()}! ${winnerGoals} a ${loserGoals} sobre o ${loser}`,
    body: () => 'Clássico não se joga, se ganha — e o vencedor entendeu o recado: intensidade do primeiro ao último minuto e arquibancada em festa.',
  },
  {
    key: 'tpl_derby_win_3',
    headline: ({ winner, loser }) => `Noite de clássico, noite do ${winner}: rival ${loser} sai de cabeça baixa`,
    body: ({ winnerGoals, loserGoals }) => `O placar de ${winnerGoals} a ${loserGoals} conta parte da história. A outra parte é a rivalidade: perder clássico dói o dobro e demora a passar.`,
  },
  {
    key: 'tpl_derby_win_4',
    headline: ({ title, winner }) => `Quem manda na cidade? O ${title} respondeu: ${winner}`,
    body: () => 'Zoeira liberada até o próximo encontro. No clássico, três pontos valem também o direito de provocar o rival a semana toda.',
  },
  {
    key: 'tpl_derby_win_5',
    headline: ({ winner, loser, winnerGoals, loserGoals }) =>
      `CLÁSSICO DECIDIDO: ${winner} faz ${winnerGoals} a ${loserGoals} no ${loser} e embala na tabela`,
    body: ({ week }) => `Além da rivalidade, o resultado mexe com a classificação da rodada ${week}. Vitória em clássico costuma valer mais que os três pontos.`,
  },
  {
    key: 'tpl_derby_win_6',
    headline: ({ loser, winner }) => `${loser} tropeça no clássico e vê o ${winner} comemorar`,
    body: () => 'Faltou capricho na hora de decidir e sobrou festa do outro lado. O derrotado terá a semana inteira pra digerir o resultado.',
  },
];

interface DerbyDrawCtx { title: string; home: string; away: string; goals: number; week: number }
const DERBY_DRAW_VARIANTS: readonly NewsVariant<DerbyDrawCtx>[] = [
  {
    key: 'tpl_derby_draw',
    headline: ({ title, home, away, goals }) =>
      `TUDO IGUAL NO ${title.toUpperCase()}! ${home} e ${away} empatam por ${goals} a ${goals}`,
    body: ({ week }) => `Jogo pegado do início ao fim na rodada ${week}, com chances dos dois lados. Ninguém saiu feliz, mas ninguém saiu humilhado.`,
  },
  {
    key: 'tpl_derby_draw_2',
    headline: ({ home, away }) => `Clássico sem dono: ${home} e ${away} ficam no empate`,
    body: () => 'A rivalidade segue sem resposta até o próximo encontro. As duas torcidas vão dizer que mereciam mais — e as duas têm um pouco de razão.',
  },
  {
    key: 'tpl_derby_draw_3',
    headline: ({ title, goals }) => `${title} termina em ${goals} a ${goals} e deixa a decisão pra próxima`,
    body: () => 'Teve tensão, teve chance clara e teve goleiro trabalhando. Só não teve vencedor: o clássico guardou o desempate pra depois.',
  },
  {
    key: 'tpl_derby_draw_4',
    headline: ({ home, away }) => `Empate com gosto de derrota pros dois: ${home} e ${away} dividem os pontos`,
    body: ({ week }) => `Na rodada ${week}, o clássico somou um ponto pra cada lado e muita discussão na mesa de bar. Clássico empatado nunca agrada ninguém por completo.`,
  },
];

interface GoleadaCtx { winner: string; loser: string; winnerGoals: number; loserGoals: number; week: number }
const GOLEADA_VARIANTS: readonly NewsVariant<GoleadaCtx>[] = [
  {
    key: 'tpl_goleada_atropelo',
    headline: ({ winner, loser, winnerGoals, loserGoals }) =>
      `PASSEIO EM CAMPO! ${winner} atropela o ${loser} por ${winnerGoals} a ${loserGoals}!`,
    body: ({ winner, week }) => `Na rodada ${week}, o ${winner} dominou do início ao fim e construiu a goleada com futebol envolvente, pra delírio da torcida.`,
  },
  {
    key: 'tpl_goleada_2',
    headline: ({ winner, winnerGoals, loserGoals }) =>
      `NOITE DE GOLEADA: ${winner} faz ${winnerGoals} a ${loserGoals} e não toma conhecimento do adversário`,
    body: () => 'Quando o time engrena, o placar vira detalhe. Sobrou espaço, sobrou confiança e faltou resposta do outro lado.',
  },
  {
    key: 'tpl_goleada_3',
    headline: ({ loser, winner }) => `Apagão do ${loser}: defesa vaza e ${winner} aproveita sem piedade`,
    body: ({ winnerGoals, loserGoals }) => `O ${winnerGoals} a ${loserGoals} expõe um dia pra esquecer de quem perdeu. Semana de treino fechado e cobrança interna pela frente.`,
  },
  {
    key: 'tpl_goleada_4',
    headline: ({ winner, loser }) => `${winner} sobra em campo e goleia o ${loser} com autoridade`,
    body: () => 'Pressão alta, troca de passes e finalização certeira. Foi daqueles jogos em que tudo que o vencedor tentou deu certo.',
  },
  {
    key: 'tpl_goleada_5',
    headline: ({ winnerGoals, loserGoals, winner, loser }) =>
      `${winnerGoals} a ${loserGoals}! ${winner} transforma o jogo contra o ${loser} em treino de luxo`,
    body: ({ week }) => `A rodada ${week} teve dono: goleada construída cedo e administrada sem sustos até o apito final.`,
  },
  {
    key: 'tpl_goleada_6',
    headline: ({ winner }) => `Show de bola do ${winner}: goleada pra embalar e subir na tabela`,
    body: () => 'Além dos três pontos, o saldo de gols agradece. Goleada assim muda o clima do elenco e da arquibancada.',
  },
  {
    key: 'tpl_goleada_7',
    headline: ({ loser, winner, winnerGoals, loserGoals }) =>
      `Vexame: ${loser} leva ${winnerGoals} a ${loserGoals} do ${winner} e sai vaiado`,
    body: () => 'A torcida perdeu a paciência antes do fim. Agora é juntar os cacos e responder já na próxima rodada.',
  },
  {
    key: 'tpl_goleada_8',
    headline: ({ winner, loser }) => `Sem contestação: ${winner} goleia o ${loser} do primeiro ao último minuto`,
    body: ({ winnerGoals, loserGoals }) => `O ${winnerGoals} a ${loserGoals} foi construído com intensidade e repertório. Quem assistiu viu um time só em campo.`,
  },
];

interface HatTrickCtx { name: string; count: number; week: number }
const HAT_TRICK_VARIANTS: readonly NewsVariant<HatTrickCtx>[] = [
  {
    key: 'tpl_hat_trick',
    headline: ({ name, count }) => `PEDE MÚSICA! ${name} anota ${count} gols e comanda o show!`,
    body: () => 'Atuação de cinema: finalizações cirúrgicas, bola do jogo pra casa e a torcida cantando o nome dele.',
  },
  {
    key: 'tpl_hat_trick_2',
    headline: ({ name, count }) => `NOITE DO ${name.toUpperCase()}: ${count} gols e atuação pra guardar na memória`,
    body: ({ week }) => `A rodada ${week} teve um protagonista absoluto. Quando a bola chegava nele, a rede balançava.`,
  },
  {
    key: 'tpl_hat_trick_3',
    headline: ({ name }) => `Hat-trick de ${name} decide o jogo e levanta a arquibancada`,
    body: ({ count }) => `Foram ${count} gols de quem estava com o pé calibrado. A defesa adversária tentou de tudo e não achou resposta.`,
  },
  {
    key: 'tpl_hat_trick_4',
    headline: ({ name, count }) => `${name} faz ${count}, pede a bola e vira o nome da rodada`,
    body: () => 'Três ou mais gols num jogo só não é pra qualquer um. A atuação entra pra lista das grandes noites da temporada.',
  },
  {
    key: 'tpl_hat_trick_5',
    headline: ({ name }) => `Imparável: ${name} castiga a defesa e sai de campo ovacionado`,
    body: ({ count }) => `Com ${count} gols, ele resolveu sozinho o que o time inteiro tentava. Ovacionado na saída, com justiça.`,
  },
  {
    key: 'tpl_hat_trick_6',
    headline: ({ count, name }) => `${count} gols num jogo só: a noite mágica de ${name}`,
    body: () => 'Tem dia em que tudo entra. Chute colocado, cabeçada, sobra na área: o repertório inteiro apareceu na mesma partida.',
  },
];

interface ZebraCtx {
  winner: string;
  loser: string;
  winnerGoals: number;
  loserGoals: number;
  divisionLabel: string;
}
const ZEBRA_VARIANTS: readonly NewsVariant<ZebraCtx>[] = [
  {
    key: 'tpl_copa_zebra',
    headline: ({ winner, loser }) => `ZEBRA NA COPA DO BRASIL! ${winner} derruba o ${loser}!`,
    body: ({ winner, divisionLabel, winnerGoals, loserGoals }) =>
      `O ${winner}, da ${divisionLabel}, contrariou os prognósticos e venceu o favorito por ${winnerGoals} a ${loserGoals} em noite de mata-mata.`,
  },
  {
    key: 'tpl_copa_zebra_2',
    headline: ({ loser, winner }) => `Favorito eliminado: ${loser} cai diante do ${winner} na Copa`,
    body: () => 'Mata-mata não perdoa descuido. Quem entrou achando que resolveria a qualquer momento viu a classificação escapar.',
  },
  {
    key: 'tpl_copa_zebra_3',
    headline: ({ winner }) => `A Copa é maluca: ${winner} faz história e avança derrubando gigante`,
    body: ({ winnerGoals, loserGoals }) => `O ${winnerGoals} a ${loserGoals} entra pra galeria das noites inesquecíveis do clube. É por jogos assim que a Copa do Brasil é a Copa do Brasil.`,
  },
  {
    key: 'tpl_copa_zebra_4',
    headline: ({ winner, divisionLabel }) => `Da ${divisionLabel} pro Brasil inteiro ver: ${winner} apronta na Copa`,
    body: () => 'Elenco mais barato, torcida empurrando e um plano de jogo executado à risca. A zebra foi construída, não foi sorte.',
  },
  {
    key: 'tpl_copa_zebra_5',
    headline: ({ loser }) => `Noite pra esquecer do ${loser}: eliminação precoce na Copa do Brasil`,
    body: ({ winner }) => `O ${winner} aproveitou as chances que teve e segurou o resultado com raça. Do outro lado, sobra a cobrança.`,
  },
  {
    key: 'tpl_copa_zebra_6',
    headline: ({ winner, loser, winnerGoals, loserGoals }) =>
      `${winner} ${winnerGoals} a ${loserGoals} ${loser}: a zebra que a rodada da Copa guardava`,
    body: () => 'Quem apostou no óbvio perdeu. O mata-mata premiou quem competiu mais, não quem tinha o elenco mais caro.',
  },
];

interface StandardCtx { week: number; year: number }
const STANDARD_VARIANTS: readonly NewsVariant<StandardCtx>[] = [
  {
    key: 'tpl_std_fever',
    headline: ({ week }) => `Rodada ${week} agita torcidas com equilíbrio em todas as divisões do país`,
    body: () => 'A disputa segue intensa no topo da tabela e na briga contra o rebaixamento. Os elencos já preparam os próximos desafios.',
  },
  {
    key: 'tpl_std_tactics',
    headline: ({ week }) => `Equilíbrio tático marca a rodada ${week}: defesas sólidas e gols nos acréscimos`,
    body: () => 'Treinadores apostam em linhas compactas e transições velozes. A corrida pelos pontos ganha contornos dramáticos.',
  },
  {
    key: 'tpl_std_table',
    headline: ({ week }) => `Classificação embolada: cada ponto na rodada ${week} vale ouro na temporada`,
    body: ({ year }) => `Com confrontos diretos decididos no detalhe, a temporada ${year} promete ser uma das mais disputadas dos últimos anos.`,
  },
  {
    key: 'tpl_std_base',
    headline: ({ week }) => `Base em alta: molecada ganha minutos e muda o ritmo da rodada ${week}`,
    body: () => 'Técnicos apostam em jovens da base para acelerar o jogo. A torcida aprova quem corre sem medo de errar.',
  },
  {
    key: 'tpl_std_away',
    headline: ({ week }) => `Visitante indigesto: quem joga fora de casa não quer saber de retranca na rodada ${week}`,
    body: () => 'Contra-ataque virou a arma da rodada. Estádio cheio não intimidou quem soube esperar o erro.',
  },
  {
    key: 'tpl_std_defense',
    headline: ({ week }) => `Zagueiro também decide: defesas seguram a rodada ${week} no detalhe`,
    body: () => 'Não sofrer gol virou troféu. Quem defende bem, pontua — e a tabela sente a diferença.',
  },
  {
    key: 'tpl_std_torcida',
    headline: ({ week }) => `Arquibancada empurra: festa nas arquibancadas marca a rodada ${week}`,
    body: () => 'Bandeirão, bateria e canto até o apito final. O espetáculo fora de campo anda junto com o de dentro.',
  },
  {
    key: 'tpl_std_mercado',
    headline: ({ week }) => `Olheiros de olho: rodada ${week} vira vitrine para a janela de transferências`,
    body: () => 'Quem se destaca agora entra na lista dos clubes maiores. Cada atuação conta na hora de negociar.',
  },
  {
    key: 'tpl_std_goleiros',
    headline: ({ week }) => `Rodada dos goleiros: defesas milagrosas roubam a cena na rodada ${week}`,
    body: () => 'Pênalti defendido, chute à queima-roupa espalmado e saída corajosa no cruzamento. Quem veste a camisa 1 saiu valorizado.',
  },
  {
    key: 'tpl_std_bola_parada',
    headline: ({ week }) => `Bola parada decide: escanteio e falta viram arma principal na rodada ${week}`,
    body: () => 'Com o jogo travado no meio-campo, quem caprichou na bola parada levou os pontos. Treino de jogada ensaiada nunca foi tão valorizado.',
  },
  {
    key: 'tpl_std_banco',
    headline: ({ week }) => `Quem sai do banco decide: substituições mudam jogos na rodada ${week}`,
    body: () => 'Técnico que lê o jogo e mexe bem sai com os três pontos. A rodada premiou quem tinha peça de reposição à altura.',
  },
  {
    key: 'tpl_std_reta_final',
    headline: ({ week }) => `Reta final pegando fogo: rodada ${week} embaralha briga por título e contra o rebaixamento`,
    body: ({ year }) => `Na temporada ${year}, ninguém pode relaxar: a distância entre o sonho e o pesadelo é de poucos pontos.`,
  },
  {
    key: 'tpl_std_meio_campo',
    headline: ({ week }) => `Meio-campo é onde o jogo se ganha: volantes e meias dominam a rodada ${week}`,
    body: () => 'Quem controlou o setor central controlou o placar. Marcação, saída de bola e passe entre linhas fizeram a diferença.',
  },
  {
    key: 'tpl_std_laterais',
    headline: ({ week }) => `Laterais viraram pontas: corredores do campo decidem a rodada ${week}`,
    body: () => 'Cruzamento, apoio e chegada na área: o lateral moderno ataca tanto quanto defende — e a rodada mostrou isso.',
  },
  {
    key: 'tpl_std_var',
    headline: ({ week }) => `Apito e vídeo: rodada ${week} tem lances polêmicos e muita reclamação`,
    body: () => 'Pênalti revisado, gol anulado por centímetros e técnico expulso por reclamar. A arbitragem voltou ao centro do debate.',
  },
  {
    key: 'tpl_std_calendario',
    headline: ({ week }) => `Calendário apertado cobra preço: elenco rodado vira necessidade na rodada ${week}`,
    body: () => 'Jogo atrás de jogo, viagem atrás de viagem. Quem tem elenco curto sente na perna — e no resultado.',
  },
  {
    key: 'tpl_std_contra_ataque',
    headline: ({ week }) => `Velocidade mata: contra-ataques fulminantes marcam a rodada ${week}`,
    body: () => 'Roubou, acelerou, decidiu. As transições rápidas foram o caminho mais curto até o gol nesta rodada.',
  },
  {
    key: 'tpl_std_centroavante',
    headline: ({ week }) => `Camisa 9 em falta: rodada ${week} reacende debate sobre o centroavante clássico`,
    body: () => 'Time que tem referência na área resolve jogo travado. Quem não tem, gira a bola e reza por um cruzamento salvador.',
  },
  {
    key: 'tpl_std_pressao',
    headline: ({ week }) => `Pressão pós-perda vira regra: rodada ${week} premia quem morde sem a bola`,
    body: () => 'Recuperar a bola no campo de ataque virou a jogada mais eficiente do futebol atual — e os números da rodada confirmam.',
  },
  {
    key: 'tpl_std_torcida_fora',
    headline: ({ week }) => `Torcida visitante faz barulho: rodada ${week} tem festa também no setor de fora`,
    body: () => 'Viajar atrás do time virou ritual. Quem foi, cantou os noventa minutos e voltou pra casa com história pra contar.',
  },
  {
    key: 'tpl_std_estreias',
    headline: ({ week }) => `Caras novas em campo: reforços estreiam e mudam a cara dos times na rodada ${week}`,
    body: () => 'Contratação boa é a que entra e resolve. A rodada mostrou que reforço certo vale mais que reforço caro.',
  },
  {
    key: 'tpl_std_empates',
    headline: ({ week }) => `Rodada do empate: ninguém quer perder e a tabela anda devagar na rodada ${week}`,
    body: () => 'Medo de perder maior que vontade de ganhar. O resultado é jogo amarrado e ponto dividido pra todo lado.',
  },
  {
    key: 'tpl_std_segundo_tempo',
    headline: ({ week }) => `Jogo se decide no segundo tempo: rodada ${week} tem viradas e gols depois do intervalo`,
    body: () => 'Quem voltou ligado do vestiário levou vantagem. O intervalo virou o momento mais importante da partida.',
  },
  {
    key: 'tpl_std_categoria_base2',
    headline: ({ week }) => `De olho no futuro: rodada ${week} confirma safra promissora nas categorias de base`,
    body: ({ year }) => `A temporada ${year} vai revelando nomes que a torcida ainda vai cantar por anos. Formar bem virou estratégia, não luxo.`,
  },  {
    key: 'tpl_std_chuva',
    headline: ({ week }) => `Campo pesado, jogo truncado: chuva e gramado viram personagens da rodada ${week}`,
    body: () => 'Quem se adaptou ao piso escorregadio levou vantagem. Futebol bonito nem sempre sobrevive ao tempo ruim — o resultado, sim.',
  },
  {
    key: 'tpl_std_capitao',
    headline: ({ week }) => `Braçadeira pesa: capitães assumem a bronca e decidem na rodada ${week}`,
    body: () => 'Liderança não aparece na estatística, mas aparece no placar. A rodada premiou time com capitão presente.',
  },
  {
    key: 'tpl_std_sub20',
    headline: ({ week }) => `Sub-20 pedindo passagem: rodada ${week} tem garoto estreando e deixando boa impressão`,
    body: () => 'Estreia com personalidade vale mais que estreia com gol. A base segue entregando jogador pronto pra pressão.',
  },
  {
    key: 'tpl_std_escanteio_curto',
    headline: ({ week }) => `Detalhe que vira gol: rodada ${week} mostra força das jogadas ensaiadas`,
    body: () => 'Escanteio curto, falta ensaiada, lateral cobrado rápido. Quem treina o detalhe colhe ponto que os outros deixam na mesa.',
  },
  {
    key: 'tpl_std_mandante',
    headline: ({ week }) => `Mando de campo voltou a pesar: rodada ${week} premia quem joga em casa`,
    body: () => 'Arquibancada cheia, gramado conhecido e viagem do adversário. Em casa, o favoritismo voltou a aparecer no placar.',
  },
  {
    key: 'tpl_std_artilharia',
    headline: ({ week }) => `Briga pela artilharia esquenta: rodada ${week} mexe no topo da lista de goleadores`,
    body: ({ year }) => `Na temporada ${year}, cada gol muda o nome no topo. A disputa pelo troféu de artilheiro promete ir até a última rodada.`,
  },
];

/** Tamanhos dos baralhos, expostos pra teste de regressão anti-repetição. */
export const NEWS_VARIANT_COUNTS = {
  promotion: PROMOTION_VARIANTS.length,
  derbyWin: DERBY_WIN_VARIANTS.length,
  derbyDraw: DERBY_DRAW_VARIANTS.length,
  goleada: GOLEADA_VARIANTS.length,
  hatTrick: HAT_TRICK_VARIANTS.length,
  zebra: ZEBRA_VARIANTS.length,
  standard: STANDARD_VARIANTS.length,
} as const;

// ---------------------------------------------------------------------------
// Geração semanal
// ---------------------------------------------------------------------------

/**
 * Analisa os resultados da rodada e gera manchetes dinâmicas, sem repetir
 * variante enquanto o baralho da categoria tiver carta nova.
 */
export function generateWeeklyNews(
  state: GameState,
  weekFixtures: Fixture[],
  promotedPlayerName?: string
): { news: NewsItem[]; updatedRecentTemplates: string[] } {
  const news: NewsItem[] = [];
  const week = state.currentWeek;
  const year = state.seasonYear;

  // Memória anti-repetição: chaves das últimas notícias (save antigo pode ter
  // só 10, ou chaves legadas — pickVariant trata os dois casos).
  const recentTemplates = state.recentNewsTemplates || [];
  const memory: string[] = [...recentTemplates];
  const newUsedTemplates: string[] = [];

  // Ritmo por categoria: distância mínima (em notícias) desde a última da
  // mesma pauta. Sem isso, goleada e hat-trick — que acontecem em quase toda
  // rodada — dominariam o feed e o baralho giraria rápido demais.
  const categoryReady = (prefix: string, minDistance: number) => {
    for (let i = memory.length - 1; i >= 0; i--) {
      if (memory[i].startsWith(prefix)) return memory.length - 1 - i >= minDistance;
    }
    return true;
  };

  const take = <Ctx,>(variants: readonly NewsVariant<Ctx>[], ctx: Ctx) => {
    const variant = pickVariant(variants, memory);
    memory.push(variant.key);
    newUsedTemplates.push(variant.key);
    return { headline: variant.headline(ctx), body: variant.body(ctx) };
  };

  // 1. Notícia de Promoção do Jogador (se ocorreu nesta semana)
  if (promotedPlayerName) {
    const { headline, body } = take(PROMOTION_VARIANTS, { name: promotedPlayerName });
    const eng = randomEngagements();
    news.push({
      id: `news-promo-${week}-${Date.now()}`,
      week,
      seasonYear: year,
      category: 'base',
      headline,
      body,
      imageUrl: '/images/news/base.webp',
      imageCaption: 'Novo talento é apresentado na sala de imprensa com a camisa oficial',
      portalName: randomElement(PORTAIS),
      authorName: randomElement(AUTORES),
      likesCount: eng.likesCount * 3,
      commentsCount: eng.commentsCount * 2,
    });
  }

  // 2. Notícia de Clássico Regional da Rodada (Derby)
  const derbyFixture = weekFixtures.find((f) => {
    if (!f.isPlayed) return false;
    const h = state.clubs[f.homeClubId];
    const a = state.clubs[f.awayClubId];
    return (h?.rivalClubIds && h.rivalClubIds.includes(f.awayClubId)) ||
           (a?.rivalClubIds && a.rivalClubIds.includes(f.homeClubId));
  });

  if (derbyFixture && categoryReady('tpl_derby', 5)) {
    const home = state.clubs[derbyFixture.homeClubId];
    const away = state.clubs[derbyFixture.awayClubId];
    if (home && away) {
      const derbyTitle = home.derbyName || away.derbyName || `Clássico ${home.shortName} x ${away.shortName}`;
      const hGoals = derbyFixture.homeGoals || 0;
      const aGoals = derbyFixture.awayGoals || 0;
      const eng = randomEngagements();

      const { headline, body } = hGoals === aGoals
        ? take(DERBY_DRAW_VARIANTS, { title: derbyTitle, home: home.name, away: away.name, goals: hGoals, week })
        : take(DERBY_WIN_VARIANTS, {
            title: derbyTitle,
            winner: hGoals > aGoals ? home.name : away.name,
            loser: hGoals > aGoals ? away.name : home.name,
            winnerGoals: Math.max(hGoals, aGoals),
            loserGoals: Math.min(hGoals, aGoals),
            week,
          });

      news.push({
        id: `news-derby-${week}-${Date.now()}`,
        week,
        seasonYear: year,
        category: 'destaque',
        headline,
        body,
        imageUrl: '/images/news/estadio.webp',
        portalName: randomElement(PORTAIS),
        authorName: randomElement(AUTORES),
        likesCount: eng.likesCount * 3,
        commentsCount: eng.commentsCount * 3,
      });
    }
  }

  // 3. Busca por Goleadas (diferença >= 3 gols), fora o jogo já contado como clássico
  const goleada = weekFixtures.find((f) =>
    f.isPlayed &&
    f.id !== derbyFixture?.id &&
    Math.abs((f.homeGoals || 0) - (f.awayGoals || 0)) >= 3
  );

  if (goleada && categoryReady('tpl_goleada', 7)) {
    const homeWon = (goleada.homeGoals || 0) > (goleada.awayGoals || 0);
    const winnerClub = homeWon ? state.clubs[goleada.homeClubId] : state.clubs[goleada.awayClubId];
    const loserClub = homeWon ? state.clubs[goleada.awayClubId] : state.clubs[goleada.homeClubId];
    const hScore = Math.max(goleada.homeGoals || 0, goleada.awayGoals || 0);
    const lScore = Math.min(goleada.homeGoals || 0, goleada.awayGoals || 0);

    if (winnerClub && loserClub) {
      const { headline, body } = take(GOLEADA_VARIANTS, {
        winner: winnerClub.name,
        loser: loserClub.name,
        winnerGoals: hScore,
        loserGoals: lScore,
        week,
      });
      const eng = randomEngagements();
      news.push({
        id: `news-goleada-${week}-${Date.now()}`,
        week,
        seasonYear: year,
        category: 'rodada',
        headline,
        body,
        clubId: winnerClub.id,
        imageUrl: '/images/news/gol.webp',
        videoTeaserUrl: '/videos/news/gol-loop.mp4',
        imageCaption: `Festa nas arquibancadas com a vitória maiúscula do ${winnerClub.name}`,
        portalName: randomElement(PORTAIS),
        authorName: randomElement(AUTORES),
        likesCount: eng.likesCount * 2,
        commentsCount: eng.commentsCount * 2,
      });
    }
  }

  // 4. Hat-Trick: uma notícia por semana, do maior artilheiro da rodada
  //    (antes: uma por jogador, com a mesma manchete repetida na mesma semana)
  let bestHatTrick: { name: string; count: number } | undefined;
  for (const f of weekFixtures) {
    if (!f.scorers || f.scorers.length < 3) continue;
    const countMap: Record<string, { count: number; name: string }> = {};
    for (const s of f.scorers) {
      if (!countMap[s.playerId]) countMap[s.playerId] = { count: 0, name: s.playerName };
      countMap[s.playerId].count++;
    }
    for (const scorer of Object.values(countMap)) {
      if (scorer.count >= 3 && (!bestHatTrick || scorer.count > bestHatTrick.count)) {
        bestHatTrick = scorer;
      }
    }
  }

  if (bestHatTrick && news.length < 4 && categoryReady('tpl_hat_trick', 7)) {
    const { headline, body } = take(HAT_TRICK_VARIANTS, {
      name: bestHatTrick.name,
      count: bestHatTrick.count,
      week,
    });
    const eng = randomEngagements();
    news.push({
      id: `news-hattrick-${week}-${Date.now()}-${bestHatTrick.name}`,
      week,
      seasonYear: year,
      category: 'destaque',
      headline,
      body,
      imageUrl: '/images/news/drible.webp',
      videoTeaserUrl: '/videos/news/drible-loop.mp4',
      imageCaption: `${bestHatTrick.name} celebrou a tripleta com a torcida`,
      portalName: randomElement(PORTAIS),
      authorName: randomElement(AUTORES),
      likesCount: eng.likesCount * 4,
      commentsCount: eng.commentsCount * 3,
    });
  }

  // 5. Zebra na Copa do Brasil (mandante ou visitante de divisão menor vencendo)
  const divRank: Record<Division, number> = {
    A: 4, B: 3, C: 2, D: 1, EUROPA: 5,
    PL: 5, CHAMPIONSHIP: 4,
    LALIGA: 5, SEGUNDA_ESP: 4,
    SERIE_A_ITA: 5, SERIE_B_ITA: 4,
    BUNDESLIGA: 5, BUNDESLIGA_2: 4,
    LIGUE_1: 5, LIGUE_2: 4,
    MLS: 4, SAUDI_PRO: 5, PORTUGAL: 5, HOLANDA: 4, ARGENTINA: 4, MEXICO: 4, SELECOES: 5, MUNDO: 4,
  };
  const zebraFixture = weekFixtures.find((f) => {
    if (f.competition !== 'copa_brasil' || !f.isPlayed) return false;
    const home = state.clubs[f.homeClubId];
    const away = state.clubs[f.awayClubId];
    if (!home || !away) return false;
    const homeRank = divRank[home.division] || 1;
    const awayRank = divRank[away.division] || 1;
    return ((f.homeGoals || 0) > (f.awayGoals || 0) && homeRank < awayRank) ||
           ((f.awayGoals || 0) > (f.homeGoals || 0) && awayRank < homeRank);
  });

  if (zebraFixture && categoryReady('tpl_copa_zebra', 3)) {
    const home = state.clubs[zebraFixture.homeClubId];
    const away = state.clubs[zebraFixture.awayClubId];
    const homeWon = (zebraFixture.homeGoals || 0) > (zebraFixture.awayGoals || 0);
    const winner = homeWon ? home : away;
    const loser = homeWon ? away : home;
    if (winner && loser) {
      const divisionLabel = ['A', 'B', 'C', 'D'].includes(winner.division)
        ? `Série ${winner.division}`
        : winner.division;
      const { headline, body } = take(ZEBRA_VARIANTS, {
        winner: winner.name,
        loser: loser.name,
        winnerGoals: Math.max(zebraFixture.homeGoals || 0, zebraFixture.awayGoals || 0),
        loserGoals: Math.min(zebraFixture.homeGoals || 0, zebraFixture.awayGoals || 0),
        divisionLabel,
      });
      const eng = randomEngagements();
      news.push({
        id: `news-zebra-${week}-${Date.now()}`,
        week,
        seasonYear: year,
        category: 'destaque',
        headline,
        body,
        clubId: winner.id,
        imageUrl: '/images/news/estadio.webp',
        imageCaption: `Estádio em êxtase com a classificação histórica do ${winner.name}`,
        portalName: randomElement(PORTAIS),
        authorName: randomElement(AUTORES),
        likesCount: eng.likesCount * 3,
        commentsCount: eng.commentsCount * 3,
      });
    }
  }

  // 6. Notícia padrão da rodada se nenhuma especial tiver sido criada
  if (news.length === 0) {
    const { headline, body } = take(STANDARD_VARIANTS, { week, year });
    const eng = randomEngagements();
    news.push({
      id: `news-standard-${week}-${Date.now()}`,
      week,
      seasonYear: year,
      category: 'rodada',
      headline,
      body,
      imageUrl: '/images/news/torcida.webp',
      imageCaption: 'Torcedores lotam as arenas pelo Brasil afora na rodada',
      portalName: randomElement(PORTAIS),
      authorName: randomElement(AUTORES),
      likesCount: eng.likesCount,
      commentsCount: eng.commentsCount,
    });
  }

  // Memória de recentes: guarda as últimas NEWS_TEMPLATE_MEMORY chaves
  const updatedRecentTemplates = [...recentTemplates, ...newUsedTemplates].slice(-NEWS_TEMPLATE_MEMORY);

  return { news, updatedRecentTemplates };
}

/** Manchete de relação: técnico/torcida viram notícia quando saem do neutro. */
export function relationshipHeadline(name: string, manager: number, fans: number): string | null {
  if (manager >= 85) return `${name} é o queridinho do técnico: confiança total no vestiário`;
  if (manager <= 25) return `Clima pesado: ${name} perde espaço com o técnico`;
  if (fans >= 85) return `Torcida abraça ${name}: nome gritado na arquibancada`;
  if (fans <= 25) return `Torcida cobra ${name} após sequência fraca`;
  return null;
}
