// Diálogos de resenha (Salvador/Brasil) — companheiro, técnico, torcida,
// rival, repórter, família, rua, Arena e treinador. Cada escolha tem
// consequência real (moral/relação/reputação/manchete) via dilemmaEngine.
import type { DilemmaEvent, DilemmaOption, DilemmaTone, DilemmaConsequence } from '@/types/game';

type Opt = [string, DilemmaTone, DilemmaConsequence];
const o = ([text, tone, consequences]: Opt, i: number): DilemmaOption => ({
  id: `opt_${i + 1}`, text, tone, consequences,
  impactPreview: '',
});
const d = (e: Omit<DilemmaEvent, 'options'>, options: Opt[]): DilemmaEvent => ({
  ...e, options: options.map(o),
});

export const RESENHA_DIALOGUES: DilemmaEvent[] = [
  d({ id: 'r_locker_companheiro_cobra', title: 'Vestiário: companheiro te cobra', category: 'locker',
    speaker: 'Capitão do elenco', speakerRole: 'Companheiro de time', speakerAvatar: '🧢',
    situation: '"Oxe, véi, tu some quando o jogo aperta, porra. Se ligue: a gente precisa de tu chamando a bola, tá ligado?"',
    forMode: 'player', triggerMoment: 'weekly_random' }, [
    ['"Tá certo, meu rei. Me cobra mesmo que eu respondo em campo."', 'humble', { squadChemistry: 12, morale: 6, coachTrust: 5 }],
    ['"Relaxa, pivete. Quando a bola chegar, eu broco. Resenha depois."', 'cocky', { squadChemistry: -6, morale: 8, fanApproval: 4 }],
    ['"Porra, tu fala como se jogasse sozinho. Se ligue no teu também, véi."', 'aggressive', { squadChemistry: -14, coachTrust: -8, morale: 4, newsHeadline: 'CLIMA PESADO! Craque rebate capitão no vestiário: "Se ligue no teu também"', newsBody: 'A discussão vazou e a resenha do elenco virou manchete.', isBreakingNews: true }],
  ]),
  d({ id: 'r_locker_tecnico_bronca', title: 'Treino: bronca do professor', category: 'locker',
    speaker: 'Técnico', speakerRole: 'Comandante', speakerAvatar: '📋',
    situation: '"Oxe, vai ficar olhando a bola passar, é? Acompanha a marcação, porra! Se ligue ou senta no banco, véi."',
    forMode: 'player', triggerMoment: 'weekly_random' }, [
    ['Baixar a cabeça e correr o dobro no treino.', 'professional' as DilemmaTone, { coachTrust: 14, morale: 4, energy: -5 }],
    ['"Calma, professor. Errei, mas no jogo eu broco, tá ligado?"', 'calm', { coachTrust: 2, squadChemistry: 6 }],
    ['"Porra, só eu erro aqui, é? Se ligue nos outros também!"', 'aggressive', { coachTrust: -18, squadChemistry: -8, isBenched: true, newsHeadline: 'BARRADO! Discussão com técnico tira craque do time', newsBody: 'A bronca no treino virou crise e o jogador foi pro banco.', isBreakingNews: true }],
  ]),
  d({ id: 'r_locker_tecnico_elogio', title: 'Vestiário: elogio do professor', category: 'locker',
    speaker: 'Técnico', speakerRole: 'Comandante', speakerAvatar: '📋',
    situation: '"Massa, garoto. Tu brocou no treino, véi. É assim que se ganha a camisa: sem resenha fora de hora."',
    forMode: 'player', triggerMoment: 'weekly_random' }, [
    ['"Valeu, professor. Pé no chão e bora pro próximo."', 'humble', { coachTrust: 12, squadChemistry: 8, morale: 8 }],
    ['"Eu sei, meu rei. Craque é craque, tá ligado?"', 'cocky', { coachTrust: -6, morale: 10, fanApproval: 6 }],
    ['Dividir o elogio com o elenco inteiro.', 'calm', { squadChemistry: 14, coachTrust: 8, morale: 6 }],
  ]),
  d({ id: 'r_press_torcida_vaia', title: 'Saída de campo: vaia da torcida', category: 'press',
    speaker: 'Torcida na grade', speakerRole: 'Arquibancada', speakerAvatar: '📣',
    situation: '"Porra, véi, corre atrás da bola! A gente paga ingresso, se ligue! Tá barril te defender assim!"',
    forMode: 'player', triggerMoment: 'post_match' }, [
    ['Aplaudir a torcida e pedir desculpa com a mão no peito.', 'humble', { fanApproval: 12, morale: 4, coachTrust: 5 }],
    ['"Se ligue, eu deixo tudo em campo! Domingo eu broco, anota aí!"', 'firm', { fanApproval: 6, morale: 10, reputation: 5 }],
    ['Mandar a torcida calar a boca e sair xingando.', 'aggressive', { fanApproval: -22, coachTrust: -10, reputation: -8, newsHeadline: 'GUERRA COM A TORCIDA! Craque xinga arquibancada na saída de campo', newsBody: 'O gesto viralizou e a diretoria cobrou postura.', isBreakingNews: true }],
  ]),
  d({ id: 'r_press_torcida_idolo', title: 'Grade do estádio: torcida te chama', category: 'press',
    speaker: 'Torcida na grade', speakerRole: 'Arquibancada', speakerAvatar: '📣',
    situation: '"É o pivete de Salvador, porra! Tu brocou, meu rei! A gente canta teu nome a semana inteira, véi!"',
    forMode: 'player', triggerMoment: 'post_match' }, [
    ['Ir até a grade, jogar a camisa e abraçar a galera.', 'calm', { fanApproval: 16, morale: 10, reputation: 6 }],
    ['"Resenha massa, véi! Domingo tem mais, tá ligado?"', 'cocky', { fanApproval: 12, morale: 12 }],
    ['Sair direto pro vestiário sem olhar pra arquibancada.', 'rational', { fanApproval: -10, coachTrust: 6 }],
  ]),
  d({ id: 'r_press_rival_pre_classico', title: 'Pré-clássico: rival provoca', category: 'press',
    speaker: 'Zagueiro rival', speakerRole: 'Adversário do clássico', speakerAvatar: '😤',
    situation: '"Oxe, tu acha que aqui é pelada de bairro, é, pivete? Domingo tu não passa por mim nem fodendo, se ligue."',
    forMode: 'player', triggerMoment: 'pre_derby' }, [
    ['"Fala muito, joga pouco, véi. Domingo a gente conversa em campo."', 'firm', { morale: 12, fanApproval: 10, reputation: 6 }],
    ['"Resenha massa, meu rei. Mas quem broca no clássico sou eu, tá ligado?"', 'cocky', { fanApproval: 14, morale: 10, coachTrust: -5, newsHeadline: 'PROVOCOU! "Quem broca no clássico sou eu", dispara craque', newsBody: 'A resenha pré-clássico incendiou as torcidas.', isBreakingNews: true }],
    ['Ignorar e focar no treino, sem dar manchete pro rival.', 'professional' as DilemmaTone, { coachTrust: 12, morale: 5 }],
  ]),
  d({ id: 'r_press_rival_pos', title: 'Zona mista: rival reconhece', category: 'press',
    speaker: 'Zagueiro rival', speakerRole: 'Adversário', speakerAvatar: '🤝',
    situation: '"Porra, véi, tu brocou hoje. Tentei te parar na porrada e na resenha e não deu. Massa demais, pivete."',
    forMode: 'player', triggerMoment: 'post_match' }, [
    ['"Valeu, meu rei. Clássico é barril, mas respeito é respeito."', 'humble', { reputation: 10, fanApproval: 8, squadChemistry: 6 }],
    ['"Eu avisei, tá ligado? Freguês não tem vez comigo, véi."', 'cocky', { fanApproval: 12, reputation: 4, coachTrust: -6 }],
    ['Trocar camisa e sair abraçado na resenha.', 'calm', { reputation: 8, morale: 8 }],
  ]),
  d({ id: 'r_press_reporter_polemica', title: 'Coletiva: pergunta capciosa', category: 'press',
    speaker: 'Repórter da coletiva', speakerRole: 'Imprensa esportiva', speakerAvatar: '🎙️',
    situation: '"Se ligue, a resenha da semana é que tu tá de saída. Oxe, vai abandonar o barco no meio do campeonato, véi?"',
    forMode: 'player', triggerMoment: 'weekly_random' }, [
    ['"Massa a pergunta, mas meu foco é aqui, meu rei. O resto é resenha."', 'calm', { fanApproval: 10, coachTrust: 8, reputation: 5 }],
    ['"Porra, vocês inventam cada uma... Se ligue: eu fico e broco aqui."', 'firm', { fanApproval: 14, morale: 8, reputation: 4, newsHeadline: '"EU FICO E BROCO AQUI!" Craque desmente saída na coletiva', newsBody: 'A resposta direta virou o assunto da rodada.', isBreakingNews: true }],
    ['Deixar no ar: "Futuro a Deus pertence, tá ligado?"', 'cocky', { fanApproval: -12, coachTrust: -8, reputation: 6 }],
  ]),
  d({ id: 'r_personal_familia_orgulho', title: 'Casa: família na resenha', category: 'personal',
    speaker: 'Mãe', speakerRole: 'Família', speakerAvatar: '🏠',
    situation: '"Oxe, meu filho, tu brocou! A rua inteira comentando, véi. Só se ligue: fama é massa, mas pé no chão, tá ligado?"',
    forMode: 'player', triggerMoment: 'weekly_random' }, [
    ['Almoçar em casa e ouvir a resenha da família inteira.', 'calm', { familyHappiness: 16, morale: 10, energy: 6 }],
    ['"Relaxa, mãe. Craque da família agora é barril dobrado!"', 'cocky', { familyHappiness: 8, morale: 12 }],
    ['Faltar o almoço pra ficar na resenha com os parceiros.', 'rational', { familyHappiness: -14, squadChemistry: 6, morale: 4 }],
  ]),
  d({ id: 'r_personal_rua_bairro', title: 'Bairro: molecada da rua te para', category: 'personal',
    speaker: 'Molecada do bairro', speakerRole: 'Rua de origem', speakerAvatar: '⚽',
    situation: '"Oxe, pivete, lembra da quadra da esquina? Tu já era barril ali, véi! Joga uma altinha com a gente, porra!"',
    forMode: 'player', triggerMoment: 'weekly_random' }, [
    ['Descer do carro e jogar altinha com a molecada.', 'calm', { fanApproval: 14, familyHappiness: 8, morale: 12, reputation: 6 }],
    ['"Massa, meu rei, mas hoje é treino. Domingo eu volto, tá ligado?"', 'firm', { fanApproval: 6, coachTrust: 6 }],
    ['Passar direto, fingindo que não viu ninguém.', 'rational', { fanApproval: -14, familyHappiness: -8, newsHeadline: 'ESQUECEU A ORIGEM? Craque passa direto pelo bairro e revolta molecada', newsBody: 'O vídeo da rua viralizou e a resenha cobrou humildade.', isBreakingNews: true }],
  ]),
  d({ id: 'r_locker_altinha_resenha', title: 'Treino leve: roda de altinha', category: 'locker',
    speaker: 'Companheiro de elenco', speakerRole: 'Roda de altinha', speakerAvatar: '🪀',
    situation: '"Oxe, segura essa bola, véi! Deixou cair, paga a resenha do churrasco, porra! Se ligue que o vento tá barril."',
    forMode: 'player', triggerMoment: 'weekly_random' }, [
    ['Entrar na roda e brocar nas embaixadinhas.', 'cocky', { squadChemistry: 12, morale: 10 }],
    ['"Massa, mas vou guardar a perna pro jogo, meu rei."', 'professional' as DilemmaTone, { coachTrust: 8, energy: 5, squadChemistry: -4 }],
    ['Apostar o churrasco e perder de propósito pra resenha render.', 'calm', { squadChemistry: 16, morale: 8, money: -300 }],
  ]),
  d({ id: 'r_press_arena_x1', title: 'Arena X1: rival chama pro duelo', category: 'press',
    speaker: 'Rival da Arena', speakerRole: 'X1 da rua', speakerAvatar: '🥊',
    situation: '"Vem pro X1, véi! Aqui não tem desculpa, é tu e eu, porra! Tomou caneta, ficou puto? Levanta e tenta de novo, pivete."',
    forMode: 'player', triggerMoment: 'weekly_random' }, [
    ['"Bora, meu rei. Resenha boa é assim: provocou, sustenta."', 'cocky', { morale: 12, fanApproval: 8, energy: -6 }],
    ['"Se ligue, meu foco é o campeonato. X1 depois, tá ligado?"', 'professional' as DilemmaTone, { coachTrust: 10, morale: 3 }],
    ['"Porra, tu não aguenta nem a altinha comigo, véi."', 'aggressive', { fanApproval: 10, morale: 10, reputation: -4, newsHeadline: 'TRETA NA ARENA! Craque humilha rival do X1 na resenha', newsBody: 'O desafio viralizou entre a molecada do freestyle.', isBreakingNews: true }],
  ]),
  d({ id: 'r_locker_vestiario_pre_jogo', title: 'Vestiário: silêncio antes do jogo', category: 'locker',
    speaker: 'Capitão do elenco', speakerRole: 'Companheiro de time', speakerAvatar: '🧢',
    situation: '"Silêncio, porra! Resenha acabou, meu rei. Barril é o que espera lá fora — a gente é mais barril ainda, tá ligado?"',
    forMode: 'player', triggerMoment: 'pre_derby' }, [
    ['Puxar o grito junto e bater no peito.', 'firm', { squadChemistry: 12, morale: 12 }],
    ['Ficar no teu canto, fone no ouvido, concentrado.', 'rational', { morale: 6, coachTrust: 4, squadChemistry: -4 }],
    ['Soltar uma resenha pra quebrar o gelo do vestiário.', 'calm', { squadChemistry: 10, morale: 8 }],
  ]),
  d({ id: 'r_press_seca_resenha', title: 'Coletiva: seca vira resenha', category: 'press',
    speaker: 'Repórter da coletiva', speakerRole: 'Imprensa esportiva', speakerAvatar: '🎙️',
    situation: '"Oxe, véi, a resenha na arquibancada é que a bola tá fugindo de tu. Se ligue: quando sai esse gol, meu rei?"',
    forMode: 'player', triggerMoment: 'slump' }, [
    ['"Massa a resenha, mas gol sai com trabalho. Tô devendo e vou pagar."', 'humble', { fanApproval: 8, coachTrust: 8, morale: 6 }],
    ['"Porra, uma hora ela entra e vocês vão ter que me engolir, tá ligado?"', 'aggressive', { fanApproval: 10, morale: 12, coachTrust: -6, newsHeadline: '"VÃO TER QUE ME ENGOLIR!" Atacante rebate resenha da seca', newsBody: 'A frase virou promessa cobrada a cada rodada.', isBreakingNews: true }],
    ['"Pergunta pro professor, véi. Eu só cumpro a função."', 'rational', { coachTrust: -10, fanApproval: -6 }],
  ]),
  // ---- Treinador ----
  d({ id: 'r_m_locker_elenco_resenha', title: 'Vestiário: elenco na resenha', category: 'locker',
    speaker: 'Capitão do elenco', speakerRole: 'Liderança do time', speakerAvatar: '🧢',
    situation: '"Oxe, professor, o clima tá massa, véi. Mas se ligue: a molecada tá achando o treino barril demais, porra."',
    forMode: 'manager', triggerMoment: 'weekly_random' }, [
    ['"Resenha boa é time ganhando, meu rei. Treino segue forte."', 'firm', { squadMorale: 8, boardTrust: 6 }],
    ['Aliviar a carga e fazer roda de altinha pra soltar o elenco.', 'calm', { squadMorale: 14, mediaReputation: 4 }],
    ['"Porra, quem não aguenta pede pra sair, tá ligado?"', 'aggressive', { squadMorale: -16, mediaReputation: -6, newsHeadline: 'TREINADOR EXPLODE: "Quem não aguenta pede pra sair"', newsBody: 'A frase vazou do vestiário e virou crise.', isBreakingNews: true }],
  ]),
  d({ id: 'r_m_press_torcida_cobra', title: 'Coletiva: torcida cobra o treinador', category: 'press',
    speaker: 'Repórter da coletiva', speakerRole: 'Imprensa esportiva', speakerAvatar: '🎙️',
    situation: '"Se ligue, professor: a arquibancada tá pistola, véi. Oxe, o time vai brocar quando, meu rei?"',
    forMode: 'manager', triggerMoment: 'slump' }, [
    ['"Massa a cobrança, torcida tem direito. Trabalho e resposta em campo."', 'humble', { fanApproval: 10, boardTrust: 6, mediaReputation: 8 }],
    ['"Porra, ninguém aqui tá de resenha. A gente vai virar essa porra, tá ligado?"', 'aggressive', { fanApproval: 12, squadMorale: 8, mediaReputation: -6, newsHeadline: '"VAMOS VIRAR ESSA PORRA!" Treinador promete reação', newsBody: 'A coletiva incendiou a torcida e o elenco.', isBreakingNews: true }],
    ['Culpar o elenco e a arbitragem na coletiva.', 'rational', { squadMorale: -14, fanApproval: -8, boardTrust: -6 }],
  ]),
  d({ id: 'r_m_press_rival_tecnico', title: 'Pré-clássico: técnico rival provoca', category: 'press',
    speaker: 'Técnico rival', speakerRole: 'Adversário do clássico', speakerAvatar: '😤',
    situation: '"Oxe, o time dele é só resenha, véi. Domingo a gente mostra quem é barril de verdade, se ligue."',
    forMode: 'manager', triggerMoment: 'pre_derby' }, [
    ['"Fala muito, meu rei. Domingo o campo responde, tá ligado?"', 'firm', { fanApproval: 10, squadMorale: 10, mediaReputation: 6 }],
    ['Ignorar a provocação e fechar o treino.', 'professional' as DilemmaTone, { boardTrust: 8, squadMorale: 5 }],
    ['"Porra nenhuma, freguês é ele. Anota aí, véi."', 'cocky', { fanApproval: 14, squadMorale: 8, boardTrust: -6, newsHeadline: 'GUERRA DE TÉCNICOS! "Freguês é ele", dispara comandante', newsBody: 'A resenha pré-clássico dominou a semana.', isBreakingNews: true }],
  ]),
];
