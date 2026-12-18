# Licenças — Etapa A do Bola na Rede (18/12/2026)

| Arquivo | Origem | Licença |
|---|---|---|
| `audio/chute.wav`, `audio/apito.wav`, `audio/gol.wav`, `audio/ponto.wav`, `audio/clique-ui.wav`, `audio/torcida-curta.wav` | gerados por nós por síntese em 18/12/2026 (torcida = ruído com swell, não gravação) | próprios, sem restrição |
| `ui/trophy.png`, `ui/medal1.png`, `ui/star.png` | Kenney Game Icons (kenney.nl/assets/game-icons), PNG White 2x | CC0 |
| `ui/button-primary-green.png` | Kenney UI Pack (kenney.nl/assets/ui-pack), Green/Default/button_rectangle_depth_gradient.png | CC0 |
| `ui/button-accent-yellow.png` | Kenney UI Pack, Yellow/Default/button_rectangle_depth_gradient.png | CC0 |
| `ui/button-neutral-grey.png` | Kenney UI Pack, Grey/Default/button_rectangle_depth_gradient.png | CC0 |

CC0 = domínio público, uso comercial sem crédito obrigatório. Ao aplicar no jogo, copiar esta tabela para o `assets/LICENCAS.md` do repo.

## Etapa B (18/12/2026)

| Asset aplicado | Origem | Licença |
|---|---|---|
| Texturas de chão areia/terra/asfalto/grama/tijolo (embutidas lazy em `src/lib/etapaBAssets.ts`, webp 384px) | Poly Haven (aerial_sand, baseball_playground, aerial_asphalt_01, leafy_grass, brick_wall_001), diffuse 1k | CC0 |
| Torcida real no gol/comemoração | FoolBoyMedia via Freesound (crowd-cheer) | CC0 |
| Jingle de desbloqueio | Kenney Music Jingles (jingles_NES00) | CC0 |
| Partículas spark/flare | Kenney Particle Pack | CC0 |
| Fonte display Anton nos títulos | Google Fonts (Anton) | OFL |

Não aplicado nesta etapa (segue na biblioteca, sem renderizador 3D no jogo hoje): estádio/campo 3D, cidade/carro/casa RP, palmeiras, HDRI. Entram quando houver cena 3D (etapa C).

## Etapa C (18/12/2026) — cena 3D /altinha-3d

| Asset aplicado | Origem | Licença |
|---|---|---|
| Jogador 3D (embutido lazy em `src/lib/etapaCAssets.ts`, animações Idle/Kick/Wave/Run) | Quaternius Ultimate Modular Men (CasualCharacter) via Poly Pizza | CC0 |
| Embaixadinha mocap (stall soccerball, FBX sem skin) | Mixamo (conta do Davi, Soccer Game Pack) | Termos Adobe/Mixamo: uso em projeto comercial permitido, sem redistribuir o asset bruto |
| Bola, gol mini | 3DAssets.dev Football Soccer Club Grounds | CC0 |
| Palmeira | Kenney Pirate Kit | CC0 |
| Cone de treino | Kenney City Kit Roads | CC0 |
| Renderizador 3D | three.js | MIT |

Não aplicado ainda (segue na biblioteca): pack Anderson Rohr (21 FBX), restante do
Soccer Game Pack Mixamo (54), estádio/cidade/casa 3D completos, HDRI. Entram nas
próximas cenas 3D (retarget dedicado no Blender quando houver personagem final).

## Etapa D (18/12/2026) — parceiro vestido + Anderson Rohr leve

| Asset aplicado | Origem | Licença |
|---|---|---|
| Parceiro 3D vestido (clone recolorido do jogador, camisa verde/calça amarela) | Quaternius Ultimate Modular Men (CasualCharacter) via Poly Pizza | CC0 |
| Clips mocap retargetados embutidos lazy (`src/lib/etapaDAssets.ts`, 122 KB): embaixadinha | Mixamo stall soccerball (conta do Davi), retarget nosso | Termos Adobe/Mixamo: uso em projeto comercial permitido, sem redistribuir o asset bruto |
| Clips juggling/drible/goleiro (trechos decimados 24fps dos FBX de 6,9/3,9/4,1 MB) | Anderson Rohr Free Mocap Pack 05: Soccer (Gumroad US$ 0) | Grátis pessoal+comercial, sem crédito obrigatório, proibido redistribuir/revender o pack |

Não aplicado ainda: restante do pack Anderson (18 animações), restante do Soccer
Game Pack Mixamo, estádio/cidade/casa 3D completos, HDRI.

## Etapa E (18/12/2026) — roda de altinha com 5 + cenário estádio/casa

| Asset aplicado | Origem | Licença |
|---|---|---|
| 3 personagens da roda (Beach/Hoodie/Punk recoloridos, sem animações duplicadas, quantizados; embutidos lazy em `src/lib/etapaEAssets.ts`, import dinâmico só Alto/Ultra) | Quaternius Ultimate Modular Men via Poly Pizza | CC0 |
| Arquibancada mini, refletor, placar, banco de reservas | 3DAssets.dev Football Soccer Club Grounds | CC0 |
| Casinha de bairro (clonada 2x) | Kenney City Kit Suburban (building-type-h) | CC0 |
| Clips da roda (embaixadinha/juggling) | Mixamo stall soccerball + Anderson Rohr, retarget da etapa D reusado | Termos Adobe/Mixamo e Anderson Rohr (ver etapa D) |

Básico não baixa o chunk da etapa E (roda fica com a dupla da etapa D, sem
sombra/cenário extra). Não aplicado ainda: restante do pack Anderson (18
animações), restante do Soccer Game Pack Mixamo, estádio/cidade completos, HDRI.
