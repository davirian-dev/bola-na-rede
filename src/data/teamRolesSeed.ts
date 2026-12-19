// ==============================================================================
// BOLA NA REDE: CARREIRA - CAPITÃES E BATEDORES REAIS (src/data/teamRolesSeed.ts)
// Capitão, batedor de pênalti, cobrador de falta e de escanteio dos times
// famosos/seleções, como na vida real (base 2026). Só nome factual, sem
// foto/escudo. Quem não está aqui (ou saiu do elenco) cai no fallback do
// engine/teamRoles.ts: melhor atributo pra função, entre os titulares.
// Vice-capitão entra quando o capitão real não está no elenco do jogo.
// ==============================================================================

export interface RealTeamRoles {
  captain: string;
  penalty: string;
  freeKick: string;
  corner: string;
}

export const REAL_TEAM_ROLES: Record<string, RealTeamRoles> = {
  // ---- Brasil Série A ----
  fla: { captain: 'Bruno Henrique', penalty: 'Arrascaeta', freeKick: 'Arrascaeta', corner: 'Arrascaeta' },
  pal: { captain: 'Gustavo Gómez', penalty: 'Raphael Veiga', freeKick: 'Raphael Veiga', corner: 'Joaquín Piquerez' },
  cru: { captain: 'Lucas Romero', penalty: 'Matheus Pereira', freeKick: 'Matheus Pereira', corner: 'Matheus Pereira' },
  flu: { captain: 'Thiago Silva', penalty: 'Germán Cano', freeKick: 'Paulo Henrique Ganso', corner: 'Paulo Henrique Ganso' },
  bot: { captain: 'Marlon Freitas', penalty: 'Artur', freeKick: 'Marlon Freitas', corner: 'Artur' },
  bah: { captain: 'Everton Ribeiro', penalty: 'Willian José', freeKick: 'Everton Ribeiro', corner: 'Everton Ribeiro' },
  sao: { captain: 'Jonathan Calleri', penalty: 'Luciano', freeKick: 'Lucas Moura', corner: 'Oscar' },
  gre: { captain: 'Walter Kannemann', penalty: 'Martin Braithwaite', freeKick: 'Edenilson', corner: 'Edenilson' },
  cam: { captain: 'Hulk', penalty: 'Hulk', freeKick: 'Hulk', corner: 'Gustavo Scarpa' },
  san: { captain: 'Neymar', penalty: 'Neymar', freeKick: 'Neymar', corner: 'Neymar' },
  cor: { captain: 'Gustavo Henrique', penalty: 'Memphis Depay', freeKick: 'Rodrigo Garro', corner: 'Rodrigo Garro' },
  vas: { captain: 'Pablo Vegetti', penalty: 'Pablo Vegetti', freeKick: 'Philippe Coutinho', corner: 'Philippe Coutinho' },
  int: { captain: 'Alan Patrick', penalty: 'Alan Patrick', freeKick: 'Alan Patrick', corner: 'Alan Patrick' },
  red: { captain: 'Pedro Henrique', penalty: 'Eduardo Sasha', freeKick: 'Jhon Jhon', corner: 'Jhon Jhon' },
  mirassol: { captain: 'Danielzinho', penalty: 'Reinaldo', freeKick: 'Reinaldo', corner: 'Danielzinho' },
  cap: { captain: 'Léo Pelé', penalty: 'Julimar', freeKick: 'Bruno Zapelli', corner: 'Bruno Zapelli' },
  coritiba: { captain: 'Maicon', penalty: 'Josué', freeKick: 'Josué', corner: 'Lucas Ronier' },
  vit: { captain: 'Lucas Arcanjo', penalty: 'Renato Kayzer', freeKick: 'Erick', corner: 'Erick' },

  // ---- Europa / mundo famosos ----
  mci: { captain: 'Bernardo Silva', penalty: 'Erling Haaland', freeKick: 'Phil Foden', corner: 'Phil Foden' },
  rma: { captain: 'Federico Valverde', penalty: 'Kylian Mbappé', freeKick: 'Federico Valverde', corner: 'Trent Alexander-Arnold' },
  bar: { captain: 'Frenkie de Jong', penalty: 'Robert Lewandowski', freeKick: 'Raphinha', corner: 'Raphinha' },
  bay: { captain: 'Manuel Neuer', penalty: 'Harry Kane', freeKick: 'Joshua Kimmich', corner: 'Joshua Kimmich' },
  psg: { captain: 'Marquinhos', penalty: 'Ousmane Dembélé', freeKick: 'Vitinha', corner: 'Ousmane Dembélé' },
  ars: { captain: 'Martin Ødegaard', penalty: 'Bukayo Saka', freeKick: 'Martin Ødegaard', corner: 'Declan Rice' },
  liv: { captain: 'Virgil van Dijk', penalty: 'Mohamed Salah', freeKick: 'Dominik Szoboszlai', corner: 'Dominik Szoboszlai' },
  int_mil: { captain: 'Lautaro Martínez', penalty: 'Hakan Çalhanoğlu', freeKick: 'Hakan Çalhanoğlu', corner: 'Federico Dimarco' },
  atm: { captain: 'José María Giménez', penalty: 'Julián Álvarez', freeKick: 'Antoine Griezmann', corner: 'Antoine Griezmann' },
  ben: { captain: 'Nicolás Otamendi', penalty: 'Vangelis Pavlidis', freeKick: 'Georgiy Sudakov', corner: 'Fredrik Aursnes' },
  porto: { captain: 'Diogo Costa', penalty: 'Samu Aghehowa', freeKick: 'Gabri Veiga', corner: 'Gabri Veiga' },
  che: { captain: 'Reece James', penalty: 'Cole Palmer', freeKick: 'Cole Palmer', corner: 'Pedro Neto' },
  bvb: { captain: 'Julian Brandt', penalty: 'Serhou Guirassy', freeKick: 'Julian Brandt', corner: 'Julian Brandt' },
  nap: { captain: 'Giovanni Di Lorenzo', penalty: 'Romelu Lukaku', freeKick: 'Kevin De Bruyne', corner: 'Kevin De Bruyne' },
  juv: { captain: 'Manuel Locatelli', penalty: 'Dušan Vlahović', freeKick: 'Kenan Yıldız', corner: 'Kenan Yıldız' },
  mil: { captain: 'Mike Maignan', penalty: 'Christian Pulisic', freeKick: 'Luka Modrić', corner: 'Luka Modrić' },
  sporting_cp: { captain: 'Morten Hjulmand', penalty: 'Luis Javier Suárez', freeKick: 'Pedro Gonçalves', corner: 'Pedro Gonçalves' },
  b04: { captain: 'Robert Andrich', penalty: 'Patrik Schick', freeKick: 'Alejandro Grimaldo', corner: 'Alejandro Grimaldo' },
  mun: { captain: 'Bruno Fernandes', penalty: 'Bruno Fernandes', freeKick: 'Bruno Fernandes', corner: 'Bryan Mbeumo' },
  new: { captain: 'Bruno Guimarães', penalty: 'Anthony Gordon', freeKick: 'Bruno Guimarães', corner: 'Sandro Tonali' },
  tot: { captain: 'Cristian Romero', penalty: 'Dominic Solanke', freeKick: 'James Maddison', corner: 'James Maddison' },
  avl: { captain: 'John McGinn', penalty: 'Ollie Watkins', freeKick: 'Youri Tielemans', corner: 'Youri Tielemans' },
  ath: { captain: 'Iñaki Williams', penalty: 'Oihan Sancet', freeKick: 'Oihan Sancet', corner: 'Nico Williams' },
  villarreal: { captain: 'Dani Parejo', penalty: 'Ayoze Pérez', freeKick: 'Dani Parejo', corner: 'Alberto Moleiro' },
  rbl: { captain: 'Péter Gulácsi', penalty: 'Christoph Baumgartner', freeKick: 'David Raum', corner: 'David Raum' },
  vfb: { captain: 'Jeff Chabot', penalty: 'Deniz Undav', freeKick: 'Maximilian Mittelstädt', corner: 'Angelo Stiller' },
  sge: { captain: 'Robin Koch', penalty: 'Jonathan Burkardt', freeKick: 'Mario Götze', corner: 'Ritsu Dōan' },
  ata: { captain: 'Giorgio Scalvini', penalty: 'Gianluca Scamacca', freeKick: 'Charles De Ketelaere', corner: 'Ademola Lookman' },
  rom: { captain: 'Lorenzo Pellegrini', penalty: 'Paulo Dybala', freeKick: 'Paulo Dybala', corner: 'Matías Soulé' },
  asm: { captain: 'Denis Zakaria', penalty: 'Folarin Balogun', freeKick: 'Maghnes Akliouche', corner: 'Maghnes Akliouche' },
  ajax: { captain: 'Kenneth Taylor', penalty: 'Wout Weghorst', freeKick: 'Oscar Gloukh', corner: 'Mika Godts' },
  psv: { captain: 'Joey Veerman', penalty: 'Ricardo Pepi', freeKick: 'Joey Veerman', corner: 'Ivan Perišić' },
  om: { captain: 'Leonardo Balerdi', penalty: 'Mason Greenwood', freeKick: 'Angel Gomes', corner: 'Angel Gomes' },

  // ---- América / Ásia famosos ----
  river_plate: { captain: 'Enzo Pérez', penalty: 'Sebastián Driussi', freeKick: 'Juan Fernando Quintero', corner: 'Marcos Acuña' },
  boca_juniors: { captain: 'Leandro Paredes', penalty: 'Edinson Cavani', freeKick: 'Leandro Paredes', corner: 'Exequiel Zeballos' },
  racing: { captain: 'Santiago Sosa', penalty: 'Adrián Martínez', freeKick: 'Gastón Martirena', corner: 'Gastón Martirena' },
  inter_miami: { captain: 'Lionel Messi', penalty: 'Lionel Messi', freeKick: 'Lionel Messi', corner: 'Lionel Messi' },
  america_mx: { captain: 'Henry Martín', penalty: 'Henry Martín', freeKick: 'Álvaro Fidalgo', corner: 'Alejandro Zendejas' },
  cruz_azul: { captain: 'Erik Lira', penalty: 'Ángel Sepúlveda', freeKick: 'José Paradela', corner: 'Carlos Rotondi' },
  tigres: { captain: 'André-Pierre Gignac', penalty: 'André-Pierre Gignac', freeKick: 'Juan Brunetta', corner: 'Juan Brunetta' },
  monterrey: { captain: 'Sergio Ramos', penalty: 'Germán Berterame', freeKick: 'Sergio Canales', corner: 'Sergio Canales' },
  toluca: { captain: 'Alexis Vega', penalty: 'Paulinho', freeKick: 'Alexis Vega', corner: 'Alexis Vega' },
  al_nassr: { captain: 'Cristiano Ronaldo', penalty: 'Cristiano Ronaldo', freeKick: 'Cristiano Ronaldo', corner: 'Marcelo Brozović' },
  al_hilal: { captain: 'Rúben Neves', penalty: 'Marcos Leonardo', freeKick: 'Rúben Neves', corner: 'Rúben Neves' },
  al_ahli_sa: { captain: 'Édouard Mendy', penalty: 'Ivan Toney', freeKick: 'Riyad Mahrez', corner: 'Riyad Mahrez' },

  // ---- Seleções ----
  brasil: { captain: 'Marquinhos', penalty: 'Raphinha', freeKick: 'Raphinha', corner: 'Raphinha' },
  argentina: { captain: 'Lionel Messi', penalty: 'Lionel Messi', freeKick: 'Lionel Messi', corner: 'Lionel Messi' },
  uruguai: { captain: 'Federico Valverde', penalty: 'Darwin Núñez', freeKick: 'Giorgian de Arrascaeta', corner: 'Giorgian de Arrascaeta' },
  colombia: { captain: 'James Rodríguez', penalty: 'James Rodríguez', freeKick: 'James Rodríguez', corner: 'James Rodríguez' },
  chile: { captain: 'Arturo Vidal', penalty: 'Alexis Sánchez', freeKick: 'Alexis Sánchez', corner: 'Alexis Sánchez' },
  paraguai: { captain: 'Gustavo Gómez', penalty: 'Antonio Sanabria', freeKick: 'Miguel Almirón', corner: 'Miguel Almirón' },
  equador: { captain: 'Enner Valencia', penalty: 'Enner Valencia', freeKick: 'Kendry Páez', corner: 'Kendry Páez' },
  franca: { captain: 'Kylian Mbappé', penalty: 'Kylian Mbappé', freeKick: 'Michael Olise', corner: 'Ousmane Dembélé' },
  inglaterra: { captain: 'Harry Kane', penalty: 'Harry Kane', freeKick: 'Cole Palmer', corner: 'Bukayo Saka' },
  espanha: { captain: 'Rodri', penalty: 'Mikel Oyarzabal', freeKick: 'Lamine Yamal', corner: 'Nico Williams' },
  alemanha: { captain: 'Joshua Kimmich', penalty: 'Kai Havertz', freeKick: 'Florian Wirtz', corner: 'Joshua Kimmich' },
  portugal: { captain: 'Cristiano Ronaldo', penalty: 'Cristiano Ronaldo', freeKick: 'Bruno Fernandes', corner: 'Bruno Fernandes' },
  italia: { captain: 'Gianluigi Donnarumma', penalty: 'Mateo Retegui', freeKick: 'Federico Dimarco', corner: 'Federico Dimarco' },
  holanda: { captain: 'Virgil van Dijk', penalty: 'Memphis Depay', freeKick: 'Memphis Depay', corner: 'Cody Gakpo' },
  belgica: { captain: 'Kevin De Bruyne', penalty: 'Romelu Lukaku', freeKick: 'Kevin De Bruyne', corner: 'Leandro Trossard' },
  croacia: { captain: 'Luka Modrić', penalty: 'Luka Modrić', freeKick: 'Luka Modrić', corner: 'Ivan Perišić' },
  dinamarca: { captain: 'Kasper Schmeichel', penalty: 'Rasmus Højlund', freeKick: 'Christian Eriksen', corner: 'Christian Eriksen' },
  suica: { captain: 'Granit Xhaka', penalty: 'Breel Embolo', freeKick: 'Granit Xhaka', corner: 'Granit Xhaka' },
  austria: { captain: 'David Alaba', penalty: 'Marko Arnautović', freeKick: 'Marcel Sabitzer', corner: 'Marcel Sabitzer' },
  polonia: { captain: 'Robert Lewandowski', penalty: 'Robert Lewandowski', freeKick: 'Piotr Zieliński', corner: 'Piotr Zieliński' },
  ucrania: { captain: 'Anatoliy Trubin', penalty: 'Artem Dovbyk', freeKick: 'Oleksandr Zinchenko', corner: 'Oleksandr Zinchenko' },
  turquia: { captain: 'Hakan Çalhanoğlu', penalty: 'Hakan Çalhanoğlu', freeKick: 'Hakan Çalhanoğlu', corner: 'Arda Güler' },
  suecia: { captain: 'Victor Lindelöf', penalty: 'Viktor Gyökeres', freeKick: 'Dejan Kulusevski', corner: 'Dejan Kulusevski' },
  noruega: { captain: 'Martin Ødegaard', penalty: 'Erling Haaland', freeKick: 'Martin Ødegaard', corner: 'Martin Ødegaard' },
  servia: { captain: 'Aleksandar Mitrović', penalty: 'Aleksandar Mitrović', freeKick: 'Sergej Milinković-Savić', corner: 'Sergej Milinković-Savić' },
  escocia: { captain: 'Andrew Robertson', penalty: 'Scott McTominay', freeKick: 'John McGinn', corner: 'Andrew Robertson' },
  hungria: { captain: 'Dominik Szoboszlai', penalty: 'Dominik Szoboszlai', freeKick: 'Dominik Szoboszlai', corner: 'Dominik Szoboszlai' },
  estados_unidos: { captain: 'Tyler Adams', penalty: 'Christian Pulisic', freeKick: 'Christian Pulisic', corner: 'Christian Pulisic' },
  mexico: { captain: 'Edson Álvarez', penalty: 'Santiago Giménez', freeKick: 'Hirving Lozano', corner: 'Hirving Lozano' },
  canada: { captain: 'Alphonso Davies', penalty: 'Jonathan David', freeKick: 'Stephen Eustáquio', corner: 'Alphonso Davies' },
  marrocos: { captain: 'Achraf Hakimi', penalty: 'Brahim Díaz', freeKick: 'Achraf Hakimi', corner: 'Brahim Díaz' },
  senegal: { captain: 'Kalidou Koulibaly', penalty: 'Sadio Mané', freeKick: 'Sadio Mané', corner: 'Ismaïla Sarr' },
  nigeria: { captain: 'Wilfred Ndidi', penalty: 'Victor Osimhen', freeKick: 'Ademola Lookman', corner: 'Alex Iwobi' },
  egito: { captain: 'Mohamed Salah', penalty: 'Mohamed Salah', freeKick: 'Mohamed Salah', corner: 'Omar Marmoush' },
  argelia: { captain: 'Riyad Mahrez', penalty: 'Riyad Mahrez', freeKick: 'Riyad Mahrez', corner: 'Riyad Mahrez' },
  camaroes: { captain: 'Vincent Aboubakar', penalty: 'Vincent Aboubakar', freeKick: 'Bryan Mbeumo', corner: 'Bryan Mbeumo' },
  japao: { captain: 'Wataru Endo', penalty: 'Ayase Ueda', freeKick: 'Takefusa Kubo', corner: 'Takefusa Kubo' },
  coreia_do_sul: { captain: 'Son Heung-min', penalty: 'Son Heung-min', freeKick: 'Son Heung-min', corner: 'Lee Kang-in' },
  ira: { captain: 'Ehsan Hajsafi', penalty: 'Mehdi Taremi', freeKick: 'Saman Ghoddos', corner: 'Saman Ghoddos' },
  australia: { captain: 'Mathew Ryan', penalty: 'Mitchell Duke', freeKick: 'Craig Goodwin', corner: 'Craig Goodwin' },
  arabia_saudita: { captain: 'Salem Al-Dawsari', penalty: 'Salem Al-Dawsari', freeKick: 'Salem Al-Dawsari', corner: 'Salem Al-Dawsari' },
};
