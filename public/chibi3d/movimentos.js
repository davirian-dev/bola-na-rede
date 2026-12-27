// Bola na Rede — movimentos 3D autorais (procedurais) pro rig chibi de 15 ossos.
// Licença: código e poses criados pra este projeto; nenhum asset de terceiros.
// Técnica anti-regressão: offsets de rotação aplicados DEPOIS do AnimationMixer
// sobre a pose do clipe base (Idle/Chute/Apresentacao do .glb). Nada muda no
// modelo, materiais, personalização ou clips aprovados — movimento novo é camada.
// Eixos (personagem de frente pra +Z, bola em +Z):
//   perna/braço pra frente = X negativo · tronco/cabeça inclina frente = X positivo
//   giro do tronco = Y · inclinação lateral = Z. Valores em graus.
(function (root) {
  "use strict";
  var BONES = ["Hips","Spine","Chest","Neck","Head",
    "UpperArmL","ForearmL","UpperArmR","ForearmR",
    "ThighL","ShinL","FootL","ThighR","ShinR","FootR"];

  // keyframes: [tempoNormalizado, {osso:[x,y,z]graus}], root: [x,y,z,rotZgraus]
  function K(t, pose, rootPose) { return { t: t, pose: pose || {}, root: rootPose || [0,0,0,0] }; }

  var CLIPS = {
    corrida: { label: "Corrida", dur: 0.64, loop: true, base: "Idle", ball: false, keys: [
      K(0.00, {ThighL:[-82,0,0],ShinL:[52,0,0],ThighR:[54,0,0],ShinR:[78,0,0],
        UpperArmL:[52,0,-8],ForearmL:[-72,0,0],UpperArmR:[-58,0,8],ForearmR:[-84,0,0],
        Chest:[16,-18,0],Head:[-8,10,0]}, [0,0.09,0,3]),
      K(0.25, {ThighL:[-8,0,0],ShinL:[72,0,0],ThighR:[-18,0,0],ShinR:[24,0,0],
        UpperArmL:[-6,0,-6],ForearmL:[-64,0,0],UpperArmR:[4,0,6],ForearmR:[-64,0,0],
        Chest:[12,0,0],Head:[-7,0,0]}, [0,-0.03,0,0]),
      K(0.50, {ThighL:[54,0,0],ShinL:[82,0,0],ThighR:[-82,0,0],ShinR:[46,0,0],
        UpperArmL:[-58,0,-8],ForearmL:[-84,0,0],UpperArmR:[52,0,8],ForearmR:[-72,0,0],
        Chest:[16,18,0],Head:[-8,-10,0]}, [0,0.09,0,-3]),
      K(0.75, {ThighL:[-18,0,0],ShinL:[24,0,0],ThighR:[-8,0,0],ShinR:[72,0,0],
        UpperArmL:[4,0,-6],ForearmL:[-64,0,0],UpperArmR:[-6,0,6],ForearmR:[-64,0,0],
        Chest:[12,0,0],Head:[-7,0,0]}, [0,-0.03,0,0])
    ]},
    conducao: { label: "Condução", dur: 0.8, loop: true, base: "Idle", ball: true, contact: 0.5, keys: [
      K(0.00, {ThighL:[-38,0,-4],ShinL:[30,0,0],ThighR:[24,0,4],ShinR:[48,0,0],
        UpperArmL:[26,0,-14],ForearmL:[-40,0,0],UpperArmR:[-30,0,14],ForearmR:[-46,0,0],
        Chest:[14,-10,3],Head:[16,6,0]}, [0,0.03,0,2]),
      K(0.25, {ThighL:[-6,0,-4],ShinL:[58,0,0],ThighR:[-26,0,10],ShinR:[18,0,0],FootR:[-24,0,0],
        UpperArmL:[-4,0,-16],ForearmL:[-44,0,0],UpperArmR:[8,0,16],ForearmR:[-42,0,0],
        Chest:[16,4,-3],Head:[18,-4,0]}, [0,-0.04,0,-2]),
      K(0.50, {ThighL:[24,0,-4],ShinL:[48,0,0],ThighR:[-38,0,4],ShinR:[30,0,0],
        UpperArmL:[-30,0,-14],ForearmL:[-46,0,0],UpperArmR:[26,0,14],ForearmR:[-40,0,0],
        Chest:[14,10,-3],Head:[16,-6,0]}, [0,0.03,0,-2]),
      K(0.75, {ThighL:[-26,0,-10],ShinL:[18,0,0],FootL:[-24,0,0],ThighR:[-6,0,4],ShinR:[58,0,0],
        UpperArmL:[8,0,-16],ForearmL:[-42,0,0],UpperArmR:[-4,0,16],ForearmR:[-44,0,0],
        Chest:[16,-4,3],Head:[18,4,0]}, [0,-0.04,0,2])
    ]},
    passe: { label: "Passe", dur: 1.0, loop: false, base: "Idle", ball: true, contact: 0.45, keys: [
      K(0.00, {}, [0,0,0,0]),
      K(0.28, {ThighR:[36,0,6],ShinR:[58,0,0],ThighL:[-10,0,-4],ShinL:[16,0,0],
        UpperArmL:[-34,0,-18],UpperArmR:[30,0,18],Chest:[6,-16,0],Head:[12,0,0]}, [-0.04,-0.05,0,-3]),
      K(0.45, {ThighR:[-78,0,-10],ShinR:[4,0,0],FootR:[-30,0,0],ThighL:[6,0,-4],ShinL:[10,0,0],
        UpperArmL:[28,0,-20],UpperArmR:[-26,0,20],Chest:[10,14,0],Head:[14,0,0]}, [0.03,0.02,0.06,3]),
      K(0.68, {ThighR:[-58,0,-14],ShinR:[34,0,0],UpperArmL:[36,0,-22],UpperArmR:[-34,0,22],
        Chest:[12,20,0],Head:[10,0,0]}, [0.05,0.05,0.10,4]),
      K(1.00, {}, [0,0,0,0])
    ]},
    cabecada: { label: "Cabeçada", dur: 1.1, loop: false, base: "Idle", ball: true, contact: 0.55, keys: [
      K(0.00, {}, [0,0,0,0]),
      K(0.30, {ThighL:[-24,0,-5],ThighR:[-24,0,5],ShinL:[44,0,0],ShinR:[44,0,0],
        UpperArmL:[42,0,-10],UpperArmR:[42,0,10],Chest:[-8,0,0],Head:[-24,0,0]}, [0,-0.14,0,0]),
      K(0.55, {ThighL:[16,0,-6],ThighR:[-30,0,6],ShinL:[30,0,0],ShinR:[52,0,0],
        UpperArmL:[-52,0,-26],UpperArmR:[-52,0,26],ForearmL:[-24,0,0],ForearmR:[-24,0,0],
        Chest:[18,0,0],Head:[34,0,0]}, [0,0.44,0.05,0]),
      K(0.78, {ThighL:[-14,0,-5],ThighR:[-14,0,5],ShinL:[26,0,0],ShinR:[26,0,0],
        UpperArmL:[-10,0,-30],UpperArmR:[-10,0,30],Chest:[8,0,0],Head:[10,0,0]}, [0,-0.06,0.08,0]),
      K(1.00, {}, [0,0,0.08,0])
    ]},
    comemoracao: { label: "Comemoração", dur: 1.6, loop: true, base: "Idle", ball: false, keys: [
      K(0.00, {ThighL:[-18,0,-6],ThighR:[-18,0,6],ShinL:[34,0,0],ShinR:[34,0,0],
        UpperArmL:[30,0,-14],UpperArmR:[30,0,14],Chest:[6,0,0],Head:[-8,0,0]}, [0,-0.10,0,0]),
      K(0.30, {ThighL:[20,0,-10],ShinL:[58,0,0],ThighR:[-34,0,8],ShinR:[24,0,0],
        UpperArmL:[-20,0,-155],UpperArmR:[-20,0,155],ForearmL:[-18,0,0],ForearmR:[-18,0,0],
        Chest:[-10,0,5],Head:[-18,0,-5]}, [0,0.38,0,5]),
      K(0.55, {ThighL:[-24,0,-6],ShinL:[40,0,0],ThighR:[-24,0,6],ShinR:[40,0,0],
        UpperArmL:[-20,0,-128],UpperArmR:[-20,0,128],Chest:[4,0,-4],Head:[-10,0,4]}, [0,-0.08,0,-4]),
      K(0.80, {ThighL:[-34,0,-8],ShinL:[24,0,0],ThighR:[20,0,10],ShinR:[58,0,0],
        UpperArmL:[-20,0,-155],UpperArmR:[-20,0,155],Chest:[-10,0,-5],Head:[-18,0,5]}, [0,0.38,0,-5])
    ]},
    embaixadinha: { label: "Embaixadinha", dur: 1.2, loop: true, base: "Idle", ball: true, contact: 0.25, keys: [
      K(0.00, {ThighR:[-70,0,5],ShinR:[50,0,0],FootR:[-18,0,0],ThighL:[4,0,-5],ShinL:[12,0,0],
        UpperArmL:[-8,0,-34],UpperArmR:[-8,0,34],ForearmL:[-30,0,0],ForearmR:[-30,0,0],
        Chest:[8,-6,2],Head:[22,0,0]}, [0,0.02,0,2]),
      K(0.25, {ThighR:[-20,0,4],ShinR:[30,0,0],ThighL:[-8,0,-5],ShinL:[20,0,0],
        UpperArmL:[-14,0,-38],UpperArmR:[-2,0,30],Chest:[10,0,-2],Head:[26,0,0]}, [0,-0.04,0,-2]),
      K(0.50, {ThighL:[-70,0,-5],ShinL:[50,0,0],FootL:[-18,0,0],ThighR:[4,0,5],ShinR:[12,0,0],
        UpperArmL:[-8,0,-34],UpperArmR:[-8,0,34],ForearmL:[-30,0,0],ForearmR:[-30,0,0],
        Chest:[8,6,-2],Head:[22,0,0]}, [0,0.02,0,-2]),
      K(0.75, {ThighL:[-20,0,-4],ShinL:[30,0,0],ThighR:[-8,0,5],ShinR:[20,0,0],
        UpperArmL:[-2,0,-30],UpperArmR:[-14,0,38],Chest:[10,0,2],Head:[26,0,0]}, [0,-0.04,0,2])
    ]},
    elastico: { label: "Elástico", dur: 1.1, loop: false, base: "Idle", ball: true, contact: 0.5, keys: [
      K(0.00, {Chest:[12,0,0],Head:[18,0,0],UpperArmL:[0,0,-24],UpperArmR:[0,0,24]}, [0,-0.04,0,0]),
      K(0.30, {ThighR:[-36,0,46],ShinR:[20,0,0],FootR:[0,0,30],ThighL:[-16,0,-6],ShinL:[28,0,0],
        Chest:[14,-18,-8],Head:[20,10,0],UpperArmL:[-30,0,-34],UpperArmR:[24,0,30]}, [-0.10,-0.06,0,-6]),
      K(0.50, {ThighR:[-42,0,-50],ShinR:[14,0,0],FootR:[0,0,-34],ThighL:[-20,0,-6],ShinL:[34,0,0],
        Chest:[16,22,10],Head:[20,-12,0],UpperArmL:[28,0,-30],UpperArmR:[-34,0,36]}, [0.12,-0.04,0.05,7]),
      K(0.75, {ThighR:[-48,0,-10],ShinR:[36,0,0],ThighL:[18,0,-4],ShinL:[44,0,0],
        Chest:[12,10,4],Head:[12,0,0],UpperArmL:[-24,0,-20],UpperArmR:[20,0,20]}, [0.16,0.04,0.14,3]),
      K(1.00, {}, [0.16,0,0.18,0])
    ]},
    // Drible (pedalada, Etapa 2): perna circula por fora da bola duas vezes,
    // corpo baixo e ombro vendendo o lado falso; sai conduzindo pro outro lado.
    drible: { label: "Drible", dur: 1.2, loop: false, base: "Idle", ball: true, contact: 0.82, keys: [
      K(0.00, {ThighR:[-58,0,44],ShinR:[36,0,0],FootR:[0,0,18],ThighL:[-14,0,-8],ShinL:[30,0,0],
        Chest:[22,-26,-10],Head:[20,8,0],UpperArmL:[-52,0,-42],UpperArmR:[44,0,40],ForearmL:[-38,0,0],ForearmR:[-38,0,0]}, [-0.06,-0.07,0,-4]),
      K(0.22, {ThighR:[-74,0,-48],ShinR:[22,0,0],FootR:[0,0,-22],ThighL:[-20,0,-8],ShinL:[38,0,0],
        Chest:[24,28,11],Head:[22,-10,0],UpperArmL:[46,0,-40],UpperArmR:[-54,0,42],ForearmL:[-42,0,0],ForearmR:[-42,0,0]}, [0.08,-0.09,0.02,5]),
      K(0.44, {ThighL:[-58,0,-44],ShinL:[36,0,0],FootL:[0,0,-18],ThighR:[-14,0,8],ShinR:[30,0,0],
        Chest:[22,26,10],Head:[20,-8,0],UpperArmL:[44,0,-40],UpperArmR:[-52,0,42],ForearmL:[-38,0,0],ForearmR:[-38,0,0]}, [0.06,-0.07,0.04,4]),
      K(0.66, {ThighL:[-74,0,48],ShinL:[22,0,0],FootL:[0,0,22],ThighR:[-20,0,8],ShinR:[38,0,0],
        Chest:[24,-28,-11],Head:[22,10,0],UpperArmL:[-54,0,-42],UpperArmR:[46,0,40],ForearmL:[-42,0,0],ForearmR:[-42,0,0]}, [-0.08,-0.09,0.06,-5]),
      K(0.82, {ThighR:[-46,0,-14],ShinR:[16,0,0],FootR:[-22,0,0],ThighL:[16,0,-6],ShinL:[44,0,0],
        Chest:[14,20,8],Head:[14,-12,0],UpperArmL:[30,0,-24],UpperArmR:[-32,0,34],ForearmL:[-40,0,0],ForearmR:[-40,0,0]}, [0.14,-0.02,0.16,6]),
      K(1.00, {ThighR:[-58,0,44],ShinR:[36,0,0],FootR:[0,0,18],ThighL:[-14,0,-8],ShinL:[30,0,0],
        Chest:[22,-26,-10],Head:[20,8,0],UpperArmL:[-52,0,-42],UpperArmR:[44,0,40],ForearmL:[-38,0,0],ForearmR:[-38,0,0]}, [-0.06,-0.07,0,-4])
    ]},
    chapeu: { label: "Chapéu", dur: 1.2, loop: false, base: "Idle", ball: true, contact: 0.42, keys: [
      K(0.00, {Chest:[12,0,0],Head:[18,0,0]}, [0,-0.04,0,0]),
      K(0.25, {ThighR:[-38,0,6],ShinR:[64,0,0],FootR:[26,0,0],ThighL:[-14,0,-6],ShinL:[26,0,0],
        Chest:[16,-10,0],Head:[24,6,0],UpperArmL:[-24,0,-28],UpperArmR:[18,0,28]}, [0,-0.08,0,-3]),
      K(0.42, {ThighR:[-80,0,5],ShinR:[14,0,0],FootR:[-46,0,0],ThighL:[8,0,-6],ShinL:[18,0,0],
        Chest:[6,8,0],Head:[-6,0,0],UpperArmL:[22,0,-30],UpperArmR:[-26,0,30]}, [0,0.10,0.04,3]),
      K(0.70, {ThighL:[-44,0,-6],ShinL:[40,0,0],ThighR:[22,0,6],ShinR:[52,0,0],
        Chest:[10,0,0],Head:[-18,0,0],UpperArmL:[-36,0,-24],UpperArmR:[-36,0,24]}, [0,0.06,0.22,0]),
      K(1.00, {}, [0,0,0.30,0])
    ]},
    goleiro: { label: "Defesa do goleiro", dur: 1.4, loop: false, base: "Idle", ball: true, contact: 0.52, keys: [
      K(0.00, {ThighL:[-26,0,-12],ThighR:[-26,0,12],ShinL:[46,0,0],ShinR:[46,0,0],
        UpperArmL:[-38,0,-20],UpperArmR:[-38,0,20],ForearmL:[-34,0,0],ForearmR:[-34,0,0],
        Chest:[16,0,0],Head:[-8,0,0]}, [0,-0.12,0,0]),
      K(0.28, {ThighL:[-34,0,-16],ThighR:[-18,0,10],ShinL:[58,0,0],ShinR:[34,0,0],
        UpperArmL:[-30,0,-26],UpperArmR:[-44,0,16],Chest:[14,0,-8],Head:[-6,0,6]}, [-0.08,-0.16,0,-6]),
      K(0.52, {ThighL:[28,0,-8],ShinL:[24,0,0],ThighR:[-12,0,14],ShinR:[40,0,0],
        UpperArmL:[-158,0,-18],UpperArmR:[-146,0,10],ForearmL:[-8,0,0],ForearmR:[-14,0,0],
        Chest:[2,0,-26],Head:[0,0,14]}, [-0.42,0.26,0.05,-38]),
      K(0.78, {ThighL:[36,0,-6],ShinL:[36,0,0],ThighR:[10,0,16],ShinR:[48,0,0],
        UpperArmL:[-132,0,-24],UpperArmR:[-118,0,18],Chest:[8,0,-30],Head:[4,0,16]}, [-0.52,-0.28,0.08,-52]),
      K(1.00, {ThighL:[-20,0,-10],ThighR:[-20,0,10],ShinL:[38,0,0],ShinR:[38,0,0],
        UpperArmL:[-30,0,-24],UpperArmR:[-30,0,24],Chest:[12,0,0],Head:[-4,0,0]}, [-0.30,-0.08,0.08,0])
    ]},
    carrinho: { label: "Carrinho", dur: 1.3, loop: false, base: "Idle", ball: true, contact: 0.5, keys: [
      K(0.00, {Chest:[10,0,0],Head:[10,0,0]}, [0,0,0,0]),
      K(0.28, {ThighR:[-44,0,6],ShinR:[40,0,0],ThighL:[24,0,-6],ShinL:[52,0,0],
        UpperArmL:[-34,0,-24],UpperArmR:[28,0,24],Chest:[12,-12,0],Head:[8,6,0]}, [0,0.02,0.08,-3]),
      K(0.50, {ThighR:[-86,0,5],ShinR:[4,0,0],FootR:[-20,0,0],ThighL:[38,0,-14],ShinL:[86,0,0],
        UpperArmL:[44,0,-38],UpperArmR:[-52,0,34],Chest:[-16,14,-10],Head:[-6,-8,6]}, [0,-0.34,0.30,10]),
      K(0.75, {ThighR:[-58,0,6],ShinR:[22,0,0],ThighL:[28,0,-12],ShinL:[74,0,0],
        UpperArmL:[30,0,-44],UpperArmR:[-30,0,40],Chest:[-8,8,-8],Head:[0,-4,4]}, [0,-0.30,0.42,8]),
      K(1.00, {}, [0,0,0.42,0])
    ]},
    // Around the World: perna gira em volta da bola no ar (freestyle).
    around: { label: "Around", dur: 1.4, loop: true, base: "Idle", ball: true, contact: 0.0, keys: [
      K(0.00, {ThighR:[-52,0,12],ShinR:[34,0,0],FootR:[-20,0,0],ThighL:[4,0,-6],ShinL:[14,0,0],
        UpperArmL:[-10,0,-38],UpperArmR:[-10,0,38],ForearmL:[-28,0,0],ForearmR:[-28,0,0],
        Chest:[10,-8,3],Head:[24,6,0]}, [0,0.02,0,3]),
      K(0.25, {ThighR:[-38,0,70],ShinR:[58,0,0],FootR:[-10,0,24],ThighL:[-6,0,-6],ShinL:[22,0,0],
        UpperArmL:[-22,0,-44],UpperArmR:[6,0,30],Chest:[12,-16,-6],Head:[26,10,0]}, [-0.05,-0.03,0,-5]),
      K(0.50, {ThighR:[-72,0,-16],ShinR:[88,0,0],FootR:[16,0,-18],ThighL:[6,0,-6],ShinL:[16,0,0],
        UpperArmL:[8,0,-32],UpperArmR:[-24,0,42],Chest:[8,10,5],Head:[22,-8,0]}, [0.04,0.05,0,5]),
      K(0.75, {ThighR:[-26,0,-34],ShinR:[46,0,0],FootR:[-26,0,-10],ThighL:[-4,0,-6],ShinL:[20,0,0],
        UpperArmL:[-16,0,-40],UpperArmR:[-4,0,36],Chest:[11,4,-3],Head:[25,-4,0]}, [0,-0.02,0,-3])
    ]},
    // Clipper: bola presa entre calcanhar e panturrilha, equilíbrio e solta.
    clipper: { label: "Clipper", dur: 1.6, loop: false, base: "Idle", ball: true, contact: 0.34, keys: [
      K(0.00, {Chest:[10,0,0],Head:[20,0,0],UpperArmL:[0,0,-26],UpperArmR:[0,0,26]}, [0,-0.03,0,0]),
      K(0.20, {ThighR:[-44,0,16],ShinR:[52,0,0],FootR:[-24,0,0],ThighL:[-10,0,-6],ShinL:[24,0,0],
        Chest:[12,-10,4],Head:[24,8,0],UpperArmL:[-18,0,-40],UpperArmR:[10,0,34]}, [0,-0.05,0,4]),
      K(0.42, {ThighR:[-68,0,22],ShinR:[104,0,0],FootR:[30,0,14],ThighL:[2,0,-7],ShinL:[14,0,0],
        Chest:[6,-14,8],Head:[16,10,-6],UpperArmL:[-30,0,-52],UpperArmR:[-6,0,48],
        ForearmL:[-22,0,0],ForearmR:[-22,0,0]}, [0.03,0.06,0,7]),
      K(0.66, {ThighR:[-64,0,20],ShinR:[98,0,0],FootR:[26,0,12],ThighL:[-8,0,-7],ShinL:[26,0,0],
        Chest:[8,-8,-6],Head:[18,6,6],UpperArmL:[-12,0,-46],UpperArmR:[-22,0,52]}, [-0.03,-0.02,0,-6]),
      K(0.86, {ThighR:[-58,0,8],ShinR:[30,0,0],FootR:[-34,0,0],ThighL:[8,0,-6],ShinL:[20,0,0],
        Chest:[10,6,0],Head:[8,-4,0],UpperArmL:[16,0,-34],UpperArmR:[-20,0,38]}, [0,0.08,0.05,2]),
      K(1.00, {}, [0,0,0.08,0])
    ]},
    // Rainbow: bola sobe pelo calcanhar e passa por cima da cabeça.
    rainbow: { label: "Rainbow", dur: 1.3, loop: false, base: "Idle", ball: true, contact: 0.45, keys: [
      K(0.00, {Chest:[12,0,0],Head:[16,0,0],UpperArmL:[0,0,-24],UpperArmR:[0,0,24]}, [0,-0.04,0,0]),
      K(0.26, {ThighR:[42,0,8],ShinR:[74,0,0],FootR:[34,0,0],ThighL:[-22,0,-6],ShinL:[38,0,0],
        Chest:[20,-14,0],Head:[26,10,0],UpperArmL:[-34,0,-30],UpperArmR:[22,0,30]}, [0,-0.10,-0.04,-4]),
      K(0.45, {ThighR:[-58,0,6],ShinR:[24,0,0],FootR:[-40,0,0],ThighL:[14,0,-6],ShinL:[30,0,0],
        Chest:[2,16,0],Head:[-20,-10,0],UpperArmL:[28,0,-36],UpperArmR:[-38,0,36]}, [0,0.16,0.08,4]),
      K(0.72, {ThighL:[-48,0,-6],ShinL:[44,0,0],ThighR:[24,0,6],ShinR:[56,0,0],
        Chest:[10,24,0],Head:[-24,-14,0],UpperArmL:[-44,0,-28],UpperArmR:[-44,0,28]}, [0,0.10,0.28,0]),
      K(1.00, {}, [0,0,0.36,0])
    ]},
    // Dança: comemoração dançando, passo lateral e braços alternados.
    danca: { label: "Dança", dur: 1.6, loop: true, base: "Idle", ball: false, keys: [
      K(0.00, {ThighL:[-16,0,-14],ShinL:[30,0,0],ThighR:[-8,0,8],ShinR:[18,0,0],
        UpperArmL:[-24,0,-162],ForearmL:[-36,0,0],UpperArmR:[26,0,34],ForearmR:[-52,0,0],
        Chest:[4,-14,8],Head:[-6,10,-10]}, [-0.10,0.04,0,6]),
      K(0.25, {ThighL:[-24,0,-8],ShinL:[44,0,0],ThighR:[-24,0,8],ShinR:[44,0,0],
        UpperArmL:[-30,0,-96],ForearmL:[-58,0,0],UpperArmR:[-30,0,96],ForearmR:[-58,0,0],
        Chest:[8,0,0],Head:[2,0,0]}, [0,-0.08,0,0]),
      K(0.50, {ThighR:[-16,0,14],ShinR:[30,0,0],ThighL:[-8,0,-8],ShinL:[18,0,0],
        UpperArmR:[-24,0,162],ForearmR:[-36,0,0],UpperArmL:[26,0,-34],ForearmL:[-52,0,0],
        Chest:[4,14,-8],Head:[-6,-10,10]}, [0.10,0.04,0,-6]),
      K(0.75, {ThighL:[-30,0,-10],ShinL:[52,0,0],ThighR:[-12,0,10],ShinR:[24,0,0],
        UpperArmL:[-44,0,-118],ForearmL:[-24,0,0],UpperArmR:[-44,0,118],ForearmR:[-24,0,0],
        Chest:[-4,0,0],Head:[-14,0,0]}, [0,0.14,0,0])
    ]},
    // Bicicleta: corpo no ar de costas, perna por cima da cabeça.
    bicicleta: { label: "Bicicleta", dur: 1.4, loop: false, base: "Idle", ball: true, contact: 0.55, keys: [
      K(0.00, {Chest:[10,0,0],Head:[14,0,0]}, [0,-0.04,0,0]),
      K(0.28, {ThighL:[-52,0,-8],ShinL:[64,0,0],ThighR:[30,0,8],ShinR:[48,0,0],
        Chest:[-14,0,0],Head:[-22,0,0],UpperArmL:[-70,0,-40],UpperArmR:[-70,0,40]}, [0,0.22,0.06,0]),
      K(0.55, {ThighR:[-96,0,6],ShinR:[16,0,0],FootR:[-30,0,0],ThighL:[-38,0,-10],ShinL:[72,0,0],
        Chest:[-34,0,0],Head:[-30,0,0],UpperArmL:[36,0,-52],UpperArmR:[36,0,52]}, [0,0.40,0.14,0]),
      K(0.80, {ThighR:[-52,0,8],ShinR:[58,0,0],ThighL:[-24,0,-8],ShinL:[44,0,0],
        Chest:[-10,0,0],Head:[-12,0,0],UpperArmL:[-20,0,-44],UpperArmR:[-20,0,44]}, [0,-0.16,0.22,0]),
      K(1.00, {}, [0,0,0.26,0])
    ]},
    // Voleio: bola cai e pega de primeira no ar.
    voleio: { label: "Voleio", dur: 1.1, loop: false, base: "Idle", ball: true, contact: 0.5, keys: [
      K(0.00, {Chest:[8,-8,0],Head:[-14,6,0]}, [0,-0.03,0,0]),
      K(0.30, {ThighR:[40,0,10],ShinR:[66,0,0],ThighL:[-16,0,-6],ShinL:[26,0,0],
        Chest:[10,-22,6],Head:[-10,12,0],UpperArmL:[-44,0,-30],UpperArmR:[34,0,30]}, [-0.05,-0.07,0,-5]),
      K(0.50, {ThighR:[-88,0,-6],ShinR:[8,0,0],FootR:[-36,0,0],ThighL:[18,0,-6],ShinL:[34,0,0],
        Chest:[14,24,-8],Head:[6,-12,0],UpperArmL:[42,0,-36],UpperArmR:[-48,0,36]}, [0.05,0.14,0.08,6]),
      K(0.74, {ThighR:[-64,0,-14],ShinR:[42,0,0],Chest:[16,30,-6],Head:[8,-8,0],
        UpperArmL:[50,0,-40],UpperArmR:[-40,0,40]}, [0.07,0.04,0.16,5]),
      K(1.00, {}, [0.05,0,0.20,0])
    ]},
    // Akka: toque lateral rápido, corpo balança pro outro lado.
    akka: { label: "Akka", dur: 1.0, loop: false, base: "Idle", ball: true, contact: 0.42, keys: [
      K(0.00, {Chest:[14,0,0],Head:[22,0,0],UpperArmL:[0,0,-28],UpperArmR:[0,0,28]}, [0,-0.05,0,0]),
      K(0.24, {ThighR:[-34,0,-30],ShinR:[26,0,0],FootR:[0,0,-36],ThighL:[-18,0,-6],ShinL:[32,0,0],
        Chest:[16,18,10],Head:[24,-12,0],UpperArmL:[30,0,-36],UpperArmR:[-32,0,38]}, [0.10,-0.07,0,8]),
      K(0.42, {ThighR:[-40,0,48],ShinR:[18,0,0],FootR:[0,0,42],ThighL:[-22,0,-6],ShinL:[38,0,0],
        Chest:[14,-24,-12],Head:[22,14,0],UpperArmL:[-38,0,-42],UpperArmR:[30,0,34]}, [-0.14,-0.03,0.04,-9]),
      K(0.70, {ThighR:[-56,0,14],ShinR:[40,0,0],ThighL:[16,0,-5],ShinL:[48,0,0],
        Chest:[12,-10,-4],Head:[14,6,0],UpperArmL:[-26,0,-30],UpperArmR:[22,0,28]}, [-0.18,0.05,0.16,-4]),
      K(1.00, {}, [-0.16,0,0.20,0])
    ]},
    // Tristeza: cabeça baixa, mãos nos joelhos, ombros caídos.
    tristeza: { label: "Tristeza", dur: 1.8, loop: true, base: "Idle", ball: false, keys: [
      K(0.00, {ThighL:[-20,0,-8],ShinL:[36,0,0],ThighR:[-20,0,8],ShinR:[36,0,0],
        UpperArmL:[-38,0,-12],ForearmL:[-14,0,0],UpperArmR:[-38,0,12],ForearmR:[-14,0,0],
        Chest:[26,0,0],Head:[38,0,0]}, [0,-0.12,0,0]),
      K(0.50, {ThighL:[-24,0,-8],ShinL:[42,0,0],ThighR:[-24,0,8],ShinR:[42,0,0],
        UpperArmL:[-42,0,-10],ForearmL:[-10,0,0],UpperArmR:[-42,0,10],ForearmR:[-10,0,0],
        Chest:[30,4,2],Head:[44,-6,4]}, [0,-0.16,0,2])
    ]},
    // Lateral (throw-in Mixamo/Anderson como referencia; pose autoral):
    // bola atras da cabeca com as duas maos, tronco arqueia e solta pra frente.
    lateral: { label: "Lateral", dur: 1.4, loop: false, base: "Idle", ball: true, contact: 0.55, keys: [
      K(0.00, {UpperArmL:[-30,0,-158],UpperArmR:[-30,0,158],ForearmL:[-40,0,0],ForearmR:[-40,0,0],
        Chest:[-12,0,0],Head:[-18,0,0],ThighL:[-14,0,-6],ThighR:[10,0,6],ShinL:[24,0,0],ShinR:[18,0,0]}, [0,0.02,-0.06,0]),
      K(0.32, {UpperArmL:[-44,0,-166],UpperArmR:[-44,0,166],ForearmL:[-52,0,0],ForearmR:[-52,0,0],
        Chest:[-20,0,0],Head:[-24,0,0],ThighL:[-20,0,-6],ShinL:[34,0,0]}, [0,-0.04,-0.10,0]),
      K(0.55, {UpperArmL:[-88,0,-52],UpperArmR:[-88,0,52],ForearmL:[-8,0,0],ForearmR:[-8,0,0],
        Chest:[24,0,0],Head:[10,0,0],ThighL:[-30,0,-6],ThighR:[24,0,6],ShinL:[40,0,0],ShinR:[52,0,0]}, [0,0.10,0.12,0]),
      K(0.78, {UpperArmL:[-52,0,-28],UpperArmR:[-52,0,28],Chest:[16,0,0],Head:[6,0,0],
        ThighL:[-22,0,-6],ThighR:[8,0,6],ShinL:[32,0,0],ShinR:[28,0,0]}, [0,-0.02,0.20,0]),
      K(1.00, {}, [0,0,0.22,0])
    ]},
    // Penalti (soccer penalty kick Mixamo/Anderson como referencia): corrida
    // curta, parada, chute colocado e giro de comemoracao contida.
    penalti: { label: "Pênalti", dur: 1.6, loop: false, base: "Idle", ball: true, contact: 0.62, keys: [
      K(0.00, {ThighL:[-56,0,-5],ShinL:[64,0,0],ThighR:[34,0,5],ShinR:[70,0,0],
        UpperArmL:[36,0,-16],UpperArmR:[-40,0,16],Chest:[14,-12,0],Head:[16,8,0]}, [0,0.05,-0.30,2]),
      K(0.30, {ThighL:[28,0,-5],ShinL:[58,0,0],ThighR:[-48,0,5],ShinR:[36,0,0],
        UpperArmL:[-38,0,-16],UpperArmR:[34,0,16],Chest:[12,12,0],Head:[18,-8,0]}, [0,0.03,-0.08,-2]),
      K(0.48, {ThighR:[48,0,8],ShinR:[82,0,0],ThighL:[-18,0,-7],ShinL:[22,0,0],
        UpperArmL:[-52,0,-24],UpperArmR:[44,0,24],Chest:[8,-24,4],Head:[20,14,0]}, [-0.06,-0.06,0.02,-4]),
      K(0.62, {ThighR:[-92,0,-8],ShinR:[6,0,0],FootR:[-34,0,0],ThighL:[10,0,-7],ShinL:[14,0,0],
        UpperArmL:[48,0,-30],UpperArmR:[-54,0,30],Chest:[14,28,-6],Head:[12,-14,0]}, [0.04,0.08,0.10,5]),
      K(0.85, {ThighR:[-66,0,-18],ShinR:[44,0,0],UpperArmL:[-30,0,-120],UpperArmR:[-30,0,120],
        Chest:[-6,18,0],Head:[-16,-10,0]}, [0.06,0.22,0.18,4]),
      K(1.00, {}, [0.04,0,0.20,0])
    ]},
    // Dominio (receive soccerball Mixamo): pe sobe, amortece e bola cola no chao.
    dominio: { label: "Domínio", dur: 1.2, loop: false, base: "Idle", ball: true, contact: 0.42, keys: [
      K(0.00, {Chest:[8,0,0],Head:[-16,0,0],UpperArmL:[0,0,-30],UpperArmR:[0,0,30]}, [0,0,0,0]),
      K(0.28, {ThighR:[-62,0,8],ShinR:[38,0,0],FootR:[-42,0,0],ThighL:[-12,0,-7],ShinL:[24,0,0],
        Chest:[12,-10,3],Head:[4,8,0],UpperArmL:[-24,0,-42],UpperArmR:[16,0,38]}, [0,0.04,0.04,3]),
      K(0.48, {ThighR:[-48,0,6],ShinR:[66,0,0],FootR:[18,0,0],ThighL:[-16,0,-7],ShinL:[30,0,0],
        Chest:[16,-6,2],Head:[18,4,0],UpperArmL:[-16,0,-46],UpperArmR:[8,0,42]}, [0,-0.03,0.08,2]),
      K(0.74, {ThighR:[-24,0,5],ShinR:[30,0,0],FootR:[-10,0,0],Chest:[14,0,0],Head:[24,0,0],
        UpperArmL:[0,0,-34],UpperArmR:[0,0,34]}, [0,-0.05,0.12,0]),
      K(1.00, {}, [0,0,0.14,0])
    ]},
    // Queda e levantar (soccer trip/fallen/standing up Mixamo): tropeca, cai
    // sentado e levanta com apoio das maos.
    queda: { label: "Queda", dur: 1.8, loop: false, base: "Idle", ball: false, keys: [
      K(0.00, {ThighL:[-48,0,-5],ShinL:[40,0,0],ThighR:[26,0,5],ShinR:[56,0,0],Chest:[14,0,0],Head:[10,0,0]}, [0,0.03,0,0]),
      K(0.26, {ThighL:[-70,0,-10],ShinL:[18,0,0],ThighR:[-30,0,14],ShinR:[74,0,0],
        UpperArmL:[-120,0,-52],UpperArmR:[52,0,44],Chest:[30,-16,10],Head:[22,10,-8]}, [0.08,-0.10,0.14,12]),
      K(0.50, {ThighL:[-82,0,-22],ShinL:[52,0,0],ThighR:[-76,0,24],ShinR:[58,0,0],
        UpperArmL:[46,0,-58],UpperArmR:[46,0,58],ForearmL:[-18,0,0],ForearmR:[-18,0,0],
        Chest:[-8,0,0],Head:[-14,0,0]}, [0,-0.42,0.30,0]),
      K(0.76, {ThighL:[-64,0,-14],ShinL:[88,0,0],ThighR:[-40,0,12],ShinR:[96,0,0],
        UpperArmL:[-44,0,-34],UpperArmR:[30,0,40],Chest:[34,10,0],Head:[24,-8,0]}, [0,-0.24,0.36,-4]),
      K(1.00, {}, [0,0,0.40,0])
    ]},
    // Cartao (yellow/red card Anderson): braco erguido mostrando o cartao,
    // outro apontando, postura firme de arbitro.
    cartao: { label: "Cartão", dur: 1.6, loop: false, base: "Idle", ball: false, keys: [
      K(0.00, {UpperArmR:[24,0,22],ForearmR:[-72,0,0],Chest:[4,-8,0],Head:[2,10,0]}, [0,0,0,0]),
      K(0.30, {UpperArmR:[-24,0,168],ForearmR:[-6,0,0],UpperArmL:[-64,0,-30],ForearmL:[-8,0,0],
        Chest:[-4,-14,0],Head:[-8,16,0],ThighL:[-12,0,-8],ThighR:[8,0,8],ShinL:[18,0,0],ShinR:[16,0,0]}, [0,0.04,0.04,-2]),
      K(0.62, {UpperArmR:[-20,0,172],ForearmR:[-4,0,0],UpperArmL:[-72,0,-26],ForearmL:[-6,0,0],
        Chest:[-2,-10,0],Head:[0,12,0]}, [0,0.02,0.06,0]),
      K(0.84, {UpperArmR:[-28,0,148],ForearmR:[-28,0,0],UpperArmL:[-40,0,-28],Chest:[2,-6,0],Head:[2,8,0]}, [0,0,0.06,0]),
      K(1.00, {}, [0,0,0.06,0])
    ]},
    // Pegada do goleiro (goalkeeper catch/scoop Mixamo): agacha, encaixa no
    // peito e protege a bola.
    pegada: { label: "Pegada", dur: 1.3, loop: false, base: "Idle", ball: true, contact: 0.45, keys: [
      K(0.00, {ThighL:[-28,0,-13],ThighR:[-28,0,13],ShinL:[50,0,0],ShinR:[50,0,0],
        UpperArmL:[-42,0,-18],UpperArmR:[-42,0,18],ForearmL:[-30,0,0],ForearmR:[-30,0,0],
        Chest:[16,0,0],Head:[-6,0,0]}, [0,-0.13,0,0]),
      K(0.30, {ThighL:[-36,0,-14],ThighR:[-36,0,14],ShinL:[62,0,0],ShinR:[62,0,0],
        UpperArmL:[-78,0,-10],UpperArmR:[-78,0,10],ForearmL:[-18,0,0],ForearmR:[-18,0,0],
        Chest:[22,0,0],Head:[2,0,0]}, [0,-0.18,0.06,0]),
      K(0.52, {ThighL:[-30,0,-12],ThighR:[-30,0,12],ShinL:[52,0,0],ShinR:[52,0,0],
        UpperArmL:[-58,0,-6],UpperArmR:[-58,0,6],ForearmL:[-96,0,0],ForearmR:[-96,0,0],
        Chest:[26,0,0],Head:[16,0,0]}, [0,-0.10,0.10,0]),
      K(0.80, {ThighL:[-18,0,-10],ThighR:[-18,0,10],ShinL:[30,0,0],ShinR:[30,0,0],
        UpperArmL:[-50,0,-8],UpperArmR:[-50,0,8],ForearmL:[-104,0,0],ForearmR:[-104,0,0],
        Chest:[14,0,0],Head:[6,0,0]}, [0,0,0.12,0]),
      K(1.00, {}, [0,0,0.12,0])
    ]},
    // Lancamento do goleiro (goalkeeper overhand throw Mixamo): arma o braco
    // atras e arremessa por cima.
    lancamento: { label: "Lançamento", dur: 1.3, loop: false, base: "Idle", ball: true, contact: 0.55, keys: [
      K(0.00, {UpperArmR:[-40,0,30],ForearmR:[-84,0,0],UpperArmL:[-30,0,-24],Chest:[6,14,0],Head:[-4,-10,0]}, [0,0,0,0]),
      K(0.30, {UpperArmR:[-36,0,152],ForearmR:[-72,0,0],UpperArmL:[-58,0,-30],
        Chest:[-10,28,-6],Head:[-12,-18,0],ThighL:[-24,0,-7],ThighR:[16,0,7],ShinL:[36,0,0],ShinR:[30,0,0]}, [-0.05,-0.05,-0.06,-4]),
      K(0.55, {UpperArmR:[-92,0,58],ForearmR:[-10,0,0],UpperArmL:[34,0,-34],
        Chest:[24,-26,8],Head:[8,16,0],ThighL:[-36,0,-7],ThighR:[28,0,7],ShinL:[44,0,0],ShinR:[64,0,0]}, [0.05,0.10,0.14,5]),
      K(0.80, {UpperArmR:[-36,0,26],ForearmR:[-24,0,0],UpperArmL:[18,0,-30],Chest:[18,-14,4],Head:[6,8,0]}, [0.04,0,0.20,3]),
      K(1.00, {}, [0.02,0,0.22,0])
    ]},
    // Chute forte (power kick Anderson / kick soccerball Mixamo): arco maior
    // que o passe, tronco gira e perna atravessa.
    chuteforte: { label: "Chute forte", dur: 1.2, loop: false, base: "Idle", ball: true, contact: 0.55, keys: [
      K(0.00, {Chest:[10,-10,0],Head:[14,8,0]}, [0,0,-0.10,0]),
      K(0.30, {ThighR:[62,0,10],ShinR:[104,0,0],ThighL:[-24,0,-7],ShinL:[30,0,0],
        UpperArmL:[-66,0,-28],UpperArmR:[52,0,28],Chest:[6,-34,6],Head:[16,20,0]}, [-0.07,-0.08,0.02,-6]),
      K(0.55, {ThighR:[-104,0,-6],ShinR:[4,0,0],FootR:[-38,0,0],ThighL:[16,0,-7],ShinL:[20,0,0],
        UpperArmL:[62,0,-36],UpperArmR:[-68,0,36],Chest:[18,36,-8],Head:[8,-18,0]}, [0.05,0.14,0.16,7]),
      K(0.80, {ThighR:[-78,0,-24],ShinR:[52,0,0],UpperArmL:[54,0,-42],UpperArmR:[-48,0,42],
        Chest:[20,44,-6],Head:[6,-14,0]}, [0.08,0.06,0.30,6]),
      K(1.00, {}, [0.05,0,0.34,0])
    ]}
  };

  function smooth(a, b, u) { u = u * u * (3 - 2 * u); return a + (b - a) * u; }
  function poseAt(name, timeSec) {
    var clip = CLIPS[name]; if (!clip) return null;
    var t = clip.loop ? ((timeSec % clip.dur) + clip.dur) % clip.dur / clip.dur
                      : Math.min(1, Math.max(0, timeSec / clip.dur));
    var keys = clip.keys, i = 0;
    while (i < keys.length - 1 && keys[i + 1].t <= t) i++;
    var a = keys[i], b = keys[Math.min(i + 1, keys.length - 1)];
    if (clip.loop && t > keys[keys.length - 1].t) { a = keys[keys.length - 1]; b = keys[0]; }
    var span = (b.t > a.t ? b.t - a.t : 1 - a.t + b.t) || 1;
    var u = Math.min(1, Math.max(0, ((t - a.t + 1) % 1) / span));
    var pose = {}, rootPose = [0,0,0,0];
    BONES.forEach(function (bone) {
      var va = a.pose[bone] || [0,0,0], vb = b.pose[bone] || [0,0,0];
      pose[bone] = [smooth(va[0],vb[0],u), smooth(va[1],vb[1],u), smooth(va[2],vb[2],u)];
    });
    for (var j = 0; j < 4; j++) rootPose[j] = smooth(a.root[j], b.root[j], u);
    return { clip: clip, t: t, pose: pose, root: rootPose };
  }

  // Aplica sobre a pose do mixer. Chamar DEPOIS de glbMixer.update/setTime.
  // playerRoot: grupo do boneco (bob/deslocamento); bones: mapa nome->THREE.Bone.
  function apply(THREE, bones, playerRoot, baseRootPos, name, timeSec, weight) {
    var w = weight === undefined ? 1 : Math.max(0, Math.min(1, weight));
    var p = poseAt(name, timeSec); if (!p) return null;
    var q = new THREE.Quaternion(), e = new THREE.Euler();
    BONES.forEach(function (bone) {
      var b = bones[bone]; if (!b) return;
      var v = p.pose[bone], r = Math.PI / 180;
      e.set(v[0] * r * w, v[1] * r * w, v[2] * r * w, "XYZ"); q.setFromEuler(e);
      b.quaternion.multiply(q);
    });
    if (playerRoot && baseRootPos) {
      playerRoot.position.set(baseRootPos.x + p.root[0] * w,
        baseRootPos.y + p.root[1] * w, baseRootPos.z + p.root[2] * w);
      playerRoot.rotation.z = p.root[3] * Math.PI / 180 * w;
    }
    return p;
  }

  var api = { BONES: BONES, CLIPS: CLIPS, poseAt: poseAt, apply: apply };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.BNRMovimentos = api;
})(typeof window !== "undefined" ? window : globalThis);
