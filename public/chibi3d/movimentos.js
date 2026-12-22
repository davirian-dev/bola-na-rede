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
    corrida: { label: "Corrida", dur: 0.72, loop: true, base: "Idle", ball: false, keys: [
      K(0.00, {ThighL:[-64,0,0],ShinL:[44,0,0],ThighR:[42,0,0],ShinR:[62,0,0],
        UpperArmL:[38,0,-6],ForearmL:[-58,0,0],UpperArmR:[-42,0,6],ForearmR:[-70,0,0],
        Chest:[10,-12,0],Head:[-6,8,0]}, [0,0.05,0,2]),
      K(0.25, {ThighL:[-8,0,0],ShinL:[72,0,0],ThighR:[-18,0,0],ShinR:[24,0,0],
        UpperArmL:[-6,0,-6],ForearmL:[-64,0,0],UpperArmR:[4,0,6],ForearmR:[-64,0,0],
        Chest:[12,0,0],Head:[-7,0,0]}, [0,-0.03,0,0]),
      K(0.50, {ThighL:[42,0,0],ShinL:[68,0,0],ThighR:[-64,0,0],ShinR:[38,0,0],
        UpperArmL:[-42,0,-6],ForearmL:[-70,0,0],UpperArmR:[38,0,6],ForearmR:[-58,0,0],
        Chest:[10,12,0],Head:[-6,-8,0]}, [0,0.05,0,-2]),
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
      K(0.45, {ThighR:[-62,0,-8],ShinR:[6,0,0],FootR:[-30,0,0],ThighL:[6,0,-4],ShinL:[10,0,0],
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
        Chest:[-8,0,4],Head:[-16,0,-4]}, [0,0.30,0,4]),
      K(0.55, {ThighL:[-24,0,-6],ShinL:[40,0,0],ThighR:[-24,0,6],ShinR:[40,0,0],
        UpperArmL:[-20,0,-128],UpperArmR:[-20,0,128],Chest:[4,0,-4],Head:[-10,0,4]}, [0,-0.08,0,-4]),
      K(0.80, {ThighL:[-34,0,-8],ShinL:[24,0,0],ThighR:[20,0,10],ShinR:[58,0,0],
        UpperArmL:[-20,0,-155],UpperArmR:[-20,0,155],Chest:[-8,0,-4],Head:[-16,0,4]}, [0,0.30,0,-4])
    ]},
    embaixadinha: { label: "Embaixadinha", dur: 1.2, loop: true, base: "Idle", ball: true, contact: 0.25, keys: [
      K(0.00, {ThighR:[-56,0,4],ShinR:[42,0,0],FootR:[-18,0,0],ThighL:[4,0,-5],ShinL:[12,0,0],
        UpperArmL:[-8,0,-34],UpperArmR:[-8,0,34],ForearmL:[-30,0,0],ForearmR:[-30,0,0],
        Chest:[8,-6,2],Head:[22,0,0]}, [0,0.02,0,2]),
      K(0.25, {ThighR:[-20,0,4],ShinR:[30,0,0],ThighL:[-8,0,-5],ShinL:[20,0,0],
        UpperArmL:[-14,0,-38],UpperArmR:[-2,0,30],Chest:[10,0,-2],Head:[26,0,0]}, [0,-0.04,0,-2]),
      K(0.50, {ThighL:[-56,0,-4],ShinL:[42,0,0],FootL:[-18,0,0],ThighR:[4,0,5],ShinR:[12,0,0],
        UpperArmL:[-8,0,-34],UpperArmR:[-8,0,34],ForearmL:[-30,0,0],ForearmR:[-30,0,0],
        Chest:[8,6,-2],Head:[22,0,0]}, [0,0.02,0,-2]),
      K(0.75, {ThighL:[-20,0,-4],ShinL:[30,0,0],ThighR:[-8,0,5],ShinR:[20,0,0],
        UpperArmL:[-2,0,-30],UpperArmR:[-14,0,38],Chest:[10,0,2],Head:[26,0,0]}, [0,-0.04,0,2])
    ]},
    elastico: { label: "Elástico", dur: 1.1, loop: false, base: "Idle", ball: true, contact: 0.5, keys: [
      K(0.00, {Chest:[12,0,0],Head:[18,0,0],UpperArmL:[0,0,-24],UpperArmR:[0,0,24]}, [0,-0.04,0,0]),
      K(0.30, {ThighR:[-30,0,34],ShinR:[20,0,0],FootR:[0,0,30],ThighL:[-16,0,-6],ShinL:[28,0,0],
        Chest:[14,-18,-8],Head:[20,10,0],UpperArmL:[-30,0,-34],UpperArmR:[24,0,30]}, [-0.10,-0.06,0,-6]),
      K(0.50, {ThighR:[-34,0,-38],ShinR:[14,0,0],FootR:[0,0,-34],ThighL:[-20,0,-6],ShinL:[34,0,0],
        Chest:[16,22,10],Head:[20,-12,0],UpperArmL:[28,0,-30],UpperArmR:[-34,0,36]}, [0.12,-0.04,0.05,7]),
      K(0.75, {ThighR:[-48,0,-10],ShinR:[36,0,0],ThighL:[18,0,-4],ShinL:[44,0,0],
        Chest:[12,10,4],Head:[12,0,0],UpperArmL:[-24,0,-20],UpperArmR:[20,0,20]}, [0.16,0.04,0.14,3]),
      K(1.00, {}, [0.16,0,0.18,0])
    ]},
    chapeu: { label: "Chapéu", dur: 1.2, loop: false, base: "Idle", ball: true, contact: 0.42, keys: [
      K(0.00, {Chest:[12,0,0],Head:[18,0,0]}, [0,-0.04,0,0]),
      K(0.25, {ThighR:[-38,0,6],ShinR:[64,0,0],FootR:[26,0,0],ThighL:[-14,0,-6],ShinL:[26,0,0],
        Chest:[16,-10,0],Head:[24,6,0],UpperArmL:[-24,0,-28],UpperArmR:[18,0,28]}, [0,-0.08,0,-3]),
      K(0.42, {ThighR:[-64,0,4],ShinR:[18,0,0],FootR:[-38,0,0],ThighL:[8,0,-6],ShinL:[18,0,0],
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
      K(0.50, {ThighR:[-72,0,4],ShinR:[6,0,0],FootR:[-20,0,0],ThighL:[38,0,-14],ShinL:[86,0,0],
        UpperArmL:[44,0,-38],UpperArmR:[-52,0,34],Chest:[-16,14,-10],Head:[-6,-8,6]}, [0,-0.34,0.30,10]),
      K(0.75, {ThighR:[-58,0,6],ShinR:[22,0,0],ThighL:[28,0,-12],ShinL:[74,0,0],
        UpperArmL:[30,0,-44],UpperArmR:[-30,0,40],Chest:[-8,8,-8],Head:[0,-4,4]}, [0,-0.30,0.42,8]),
      K(1.00, {}, [0,0,0.42,0])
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
  function apply(THREE, bones, playerRoot, baseRootPos, name, timeSec) {
    var p = poseAt(name, timeSec); if (!p) return null;
    var q = new THREE.Quaternion(), e = new THREE.Euler();
    BONES.forEach(function (bone) {
      var b = bones[bone]; if (!b) return;
      var v = p.pose[bone], r = Math.PI / 180;
      e.set(v[0] * r, v[1] * r, v[2] * r, "XYZ"); q.setFromEuler(e);
      b.quaternion.multiply(q);
    });
    if (playerRoot && baseRootPos) {
      playerRoot.position.set(baseRootPos.x + p.root[0],
        baseRootPos.y + p.root[1], baseRootPos.z + p.root[2]);
      playerRoot.rotation.z = p.root[3] * Math.PI / 180;
    }
    return p;
  }

  var api = { BONES: BONES, CLIPS: CLIPS, poseAt: poseAt, apply: apply };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.BNRMovimentos = api;
})(typeof window !== "undefined" ? window : globalThis);
