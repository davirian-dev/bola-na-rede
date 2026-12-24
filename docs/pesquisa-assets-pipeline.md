# Pesquisa de assets/pipeline — personagens e movimento (23/12/2026)

Feita antes de fechar o lote de movimento da partida. Pergunta: como dar
personagem + movimento aos 22 da partida ao vivo sem pesar no celular
fraco e sem risco de licença?

## O que já existe no projeto (inventário)

| Pipeline | Onde | Peso | Qualidade |
|---|---|---|---|
| Chibi 3D GLB (corpo-base + 3 cabelos, esqueleto próprio) | `public/chibi3d/assets/*.glb` (+ cópias `.b64`) | corpo 2,0 MB; cabelo 0,27–0,32 MB cada; pasta 7,3 MB | só onde o 3D é chamado (editor/altinha 3D) |
| Sprites chibi assados 256 | `src/engine/chibiAssets256.ts` (+ costas 652 KB) | ~2,0 MB de TS/base64, import dinâmico | Equilibrado |
| Sprites chibi assados 384 | `src/engine/chibiAssets384.ts` (+ costas/extras ~1,9 MB) | ~4,1 MB de TS/base64, import dinâmico | Alto/Ultra |
| Procedural em código (canvas/Phaser Graphics) | Arena, minigames, e agora `src/engine/matchVisuals.ts` | **0 KB de download** (~8 KB gzip de código) | todas, incl. Básico |

`chibiPackForQuality`: Básico = `null` (zero download, regra travada),
Equilibrado = 256, Alto/Ultra = 384. Os 26 movimentos do chibi só
apareciam em editor, Altinha/Freestyle, lance decisivo e no usuário da
partida — os outros 21 eram pontinhos de 4,5 px parados.

## Opções externas de licença limpa (pesquisa 23/12/2026)

- **Quaternius** — Universal Base Characters (6 humanoides masc/fem,
  rig humanoide retargetável) e Universal Animation Library (120+
  animações num esqueleto único), **CC0** nos kits gratuitos: uso
  comercial sem atribuição. Alguns kits pagos usam licença própria
  (QAL) que barra redistribuir o asset cru — conferir kit a kit.
  Fonte: quaternius.com/packs/universalbasecharacters.html
- **Kenney** — tudo **CC0**; Mini Characters (26 modelos animados,
  ~700–900 triângulos, pack ~2,4 MB ⇒ ~90 KB/modelo) e Blocky
  Characters (1 modelo, 18 skins, 27 clipes, zip ~2 MB). GLB na maioria
  dos packs; packs animados antigos são FBX (converter antes).
- **Mixamo (Adobe)** — personagens/animações royalty-free **dentro do
  jogo** (inclusive comercial), sem crédito; **proibido redistribuir os
  arquivos crus** (asset pack, template, download solto) e proibido
  treinar IA com o conteúdo. Ou seja: assar sprite/render do Mixamo no
  nosso boneco (como já fazemos no Alto/Ultra) é o caminho seguro;
  commitar FBX/GLB cru do Mixamo em repo público seria redistribuição.
  Fonte: FAQ oficial do Mixamo + FAQ de licenciamento da comunidade Adobe.

## Custo no celular (estimativa por qualidade)

| Qualidade | Personagens da partida | Download extra | Custo/frame |
|---|---|---|---|
| Básico | 22 mini-jogadores procedurais | 0 KB | ~22 desenhos canvas simples |
| Equilibrado | idem + sprite chibi 256 do usuário | pack 256 (import dinâmico, já existia) | idem + 1 sprite |
| Alto/Ultra | idem + sprite chibi 384 do usuário | pack 384 (já existia) | idem + 1 sprite |
| (futuro) 3D em campo | GLB retargetado ×22 instanciado | +2 MB corpo + cabelos | GPU/skinning ×22 — só com prova em aparelho fraco |

Retarget com esqueleto único (Quaternius UAL ou o nosso chibi) é o
caminho se um dia os 22 virarem 3D: um rig, clipes compartilhados,
instanciamento. Hoje isso custaria ≥2 MB e risco de FPS no Android
fraco pra um campo de 320×150 px onde cada jogador tem ~18 px de altura
— detalhe de modelo 3D nem aparece nesse tamanho.

## Decisão do lote

Procedural em código para os 22 (variantes determinísticas de pele,
cabelo — longo/coque/trança/afro/dreads —, gênero e kit), mantendo o
sprite chibi do usuário quando o pacote da qualidade existe. É o mais
leve (0 KB), licença 100% nossa, funciona no Básico e não mexe no save.
Quaternius/Kenney CC0 ficam como reserva catalogada pra um futuro lote
3D; Mixamo continua só assado, nunca cru no repo.
