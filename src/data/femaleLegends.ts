// Lote 3A (23/12/2026): melhores jogadoras nas lendas, estilo FIFA misto.
// Nome factual + era, sem foto/escudo/uniforme oficial. As 7 que já
// existiam nas 176 (Marta, Prinz, Sinclair, Wambach, Cristiane, Rapinoe,
// Formiga) NÃO duplicam aqui — só ganham a marca de gênero abaixo.
export const EXISTING_FEMALE_LEGENDS = new Set([
  'Marta', 'Birgit Prinz', 'Christine Sinclair', 'Abby Wambach',
  'Cristiane', 'Megan Rapinoe', 'Formiga',
]);

/** [nome, era, posição, OVR] — mesma tupla de REAL_LEGENDS. */
export const FEMALE_LEGENDS: [string, string, string, number][] = [
  ['Aitana Bonmatí', 'Barcelona / Espanha 2021-2025', 'MEI', 96],
  ['Alexia Putellas', 'Barcelona / Espanha 2019-2024', 'MEI', 95],
  ['Sam Kerr', 'Chelsea / Austrália 2019-2024', 'ATA', 94],
  ['Ada Hegerberg', 'Lyon / Noruega 2016-2024', 'ATA', 94],
  ['Caroline Graham Hansen', 'Barcelona / Noruega 2019-2025', 'PD', 93],
  ['Wendie Renard', 'Lyon / França 2011-2024', 'ZAG', 93],
  ['Hope Solo', 'Seattle Reign / EUA 2011-2016', 'GOL', 92],
  ['Lucy Bronze', 'Chelsea e Barcelona / Inglaterra 2017-2025', 'LD', 92],
  ['Patri Guijarro', 'Barcelona / Espanha 2021-2025', 'VOL', 92],
  ['Homare Sawa', 'INAC Kobe / Japão 1993-2015', 'MEI', 92],
  ['Alex Morgan', 'Orlando Pride / EUA 2011-2024', 'ATA', 92],
  ['Mapi León', 'Barcelona / Espanha 2019-2025', 'ZAG', 91],
  ['Keira Walsh', 'Chelsea e Barcelona / Inglaterra 2022-2025', 'VOL', 91],
  ['Dzsenifer Marozsán', 'Lyon / Alemanha 2016-2023', 'MEI', 91],
  ['Nadine Angerer', 'Portland Thorns / Alemanha 2003-2015', 'GOL', 90],
  ['Sakina Karchaoui', 'PSG / França 2021-2025', 'LE', 90],
  ['Amandine Henry', 'Lyon / França 2011-2023', 'VOL', 90],
  ['Debinha', 'Kansas City Current / Brasil 2017-2024', 'PD', 90],
  ['Rafaelle Souza', 'Orlando Pride e Arsenal / Brasil 2019-2024', 'ZAG', 89],
  ['Andressa Alves', 'Corinthians e Roma / Brasil 2019-2025', 'PE', 89],
];
