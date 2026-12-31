// Cena 3D leve da Altinha (lazy: three + assets só nesta rota, e só depois
// do toque no Básico). Roda com 5 bonecos chibi aprovados (o mesmo corpo
// golden de public/chibi3d, com as animações dele: embaixadinha, chute,
// comemoração, freestyle) vestidos Brasil/favela, sem escudo oficial —
// boneco antigo/genérico fora (Davi 24/12). Cenário praia + arquibancada/
// refletor/placar/banco/casa CC0 (etapa E, import dinâmico só Alto/Ultra).
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { ETAPA_C_B64 } from './etapaCAssets';
import { ETAPA_D_B64 } from './etapaDAssets';

export type AltinhaAction = 'idle' | 'embaixadinha' | 'chute' | 'comemorar' | 'correr' | 'drible' | 'goleiro';
export type AltinhaQuality = 'basico' | 'equilibrado' | 'alto' | 'ultra';

function bufferFrom(b64: string): ArrayBuffer {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes.buffer;
}
const buffer = (key: string) => bufferFrom(ETAPA_C_B64[key] ?? ETAPA_D_B64[key]);

// Ultra = DPR nativo do aparelho (sem teto), pedido do Davi 23/12: puxar o máximo.
const DPR: Record<AltinhaQuality, number> = { basico: 1, equilibrado: 1.25, alto: 1.5, ultra: Number.POSITIVE_INFINITY };
const SHADOW: Record<AltinhaQuality, number> = { basico: 512, equilibrado: 1024, alto: 1024, ultra: 2048 };
// Ângulos da roda (rad): jogador na frente-esquerda, parceiro frente-direita,
// extras fechando o círculo atrás. Todos olhando pro centro.
const RODA_ANGULOS = [Math.PI * 0.78, Math.PI * 0.22, -Math.PI * 0.18, -Math.PI * 0.5, -Math.PI * 0.82];
const RODA_RAIO = 1.95;

type Player = {
  obj: THREE.Object3D;
  mixer: THREE.AnimationMixer;
  actions: Map<string, THREE.AnimationAction>;
  current: THREE.AnimationAction | null;
  alvo: { x: number; z: number; rotY: number };
  play: (name: string, loop?: boolean) => void;
};

export async function createAltinhaScene(
  canvas: HTMLCanvasElement,
  quality: AltinhaQuality,
  onJuggle: () => void,
) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: quality !== 'basico' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x87c5e8);
  scene.fog = new THREE.Fog(0x87c5e8, 20, 46);
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
  camera.position.set(0, 2.9, 9.3);
  camera.lookAt(0, 1.0, 0);

  scene.add(new THREE.HemisphereLight(0xffffff, 0x3a7d44, 1.15));
  const sun = new THREE.DirectionalLight(0xfff2d9, 2.25);
  sun.position.set(5, 8, 4);
  sun.castShadow = quality !== 'basico';
  sun.shadow.mapSize.set(SHADOW[quality], SHADOW[quality]);
  sun.shadow.camera.left = -7; sun.shadow.camera.right = 7;
  sun.shadow.camera.top = 7; sun.shadow.camera.bottom = -7;
  sun.shadow.bias = -0.0005;
  scene.add(sun);
  // Luz de recorte (rim light) atrás dos chibis pra separar silhueta do fundo
  const rimLight = new THREE.DirectionalLight(0xcfe8ff, 0.85);
  rimLight.position.set(-4, 5, -6);
  scene.add(rimLight);

  // Chão: areia da praia + círculo de altinha verde
  const sand = new THREE.Mesh(
    new THREE.CircleGeometry(17, 40),
    new THREE.MeshStandardMaterial({ color: 0xe8d29a }),
  );
  sand.rotation.x = -Math.PI / 2;
  sand.receiveShadow = true;
  scene.add(sand);
  const pitch = new THREE.Mesh(
    new THREE.CircleGeometry(3.1, 40),
    new THREE.MeshStandardMaterial({ color: 0x2e9e4f }),
  );
  pitch.rotation.x = -Math.PI / 2;
  pitch.position.y = 0.01;
  pitch.receiveShadow = true;
  scene.add(pitch);
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(2.95, 3.1, 48),
    new THREE.MeshBasicMaterial({ color: 0xffffff }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.02;
  scene.add(ring);

  // Favela ao fundo: casinhas coloridas (procedural, sem asset de terceiro)
  const houseColors = [0xf2a65a, 0x7fb3d5, 0xf7dc6f, 0xec7063, 0x82e0aa, 0xbb8fce, 0xf5b7b1, 0xaed6f1];
  const extras = new THREE.Group();
  for (let i = 0; i < 14; i++) {
    const h = 1.3 + ((i * 37) % 10) / 5;
    const house = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, h, 1.2),
      new THREE.MeshStandardMaterial({ color: houseColors[i % houseColors.length] }),
    );
    house.position.set(-10 + i * 1.55, h / 2, -10.5 - (i % 3));
    extras.add(house);
  }
  scene.add(extras);

  const manager = new THREE.LoadingManager();
  manager.setURLModifier((url) =>
    url.includes('colormap.png') ? `data:image/png;base64,${ETAPA_C_B64.colormap}` : url,
  );
  const gltf = new GLTFLoader(manager);
  const loadGlb = async (url: string) => {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`asset ${url}: ${res.status}`);
    return gltf.parseAsync(await res.arrayBuffer(), '');
  };
  const [chibiGltf, hairCornrows, hairFade, hairMoicano, bolaGltf, golGltf, palmeiraGltf, coneGltf] = await Promise.all([
    loadGlb('/chibi3d/assets/corpo-base.glb'),
    loadGlb('/chibi3d/assets/hair-cornrows.glb'),
    loadGlb('/chibi3d/assets/hair-degrade.glb'),
    loadGlb('/chibi3d/assets/hair-moicano.glb'),
    gltf.parseAsync(buffer('bola'), ''),
    gltf.parseAsync(buffer('gol'), ''),
    gltf.parseAsync(buffer('palmeira'), ''),
    gltf.parseAsync(buffer('cone'), ''),
  ]);
  const HAIRS = [hairCornrows.scene, hairFade.scene, hairMoicano.scene];

  const place = (obj: THREE.Object3D, x: number, z: number, scale: number, rotY = 0) => {
    obj.position.set(x, 0, z);
    obj.scale.setScalar(scale);
    obj.rotation.y = rotY;
    obj.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = true; });
    scene.add(obj);
    return obj;
  };
  const fitHeight = (obj: THREE.Object3D, target: number) => {
    const box = new THREE.Box3().setFromObject(obj);
    const size = box.getSize(new THREE.Vector3());
    return target / (size.y || 1);
  };

  // Gol mini atrás, palmeiras e cones CC0
  place(golGltf.scene, 0, -5.6, 1.6);
  const palmScale = fitHeight(palmeiraGltf.scene, 3.4);
  const palmL = place(palmeiraGltf.scene, -4.1, -3.1, palmScale);
  const palmR = place(palmeiraGltf.scene.clone(), 4.1, -3.1, palmScale * 1.1, 2.4);
  const cones = new THREE.Group();
  [[-2.6, 1.9], [2.6, 1.9], [-3.3, -0.6], [3.3, -0.6]].forEach(([x, z]) => {
    const c = coneGltf.scene.clone();
    c.position.set(x, 0, z);
    c.scale.setScalar(2.2);
    cones.add(c);
  });
  scene.add(cones);

  // Recolor por nome de material (identidade Brasil/favela, sem escudo oficial)
  const dress = (obj: THREE.Object3D, recolor: Record<string, number>, skin?: number) => {
    obj.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = true;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const cloned = mats.map((m) => {
        const mat = (m as THREE.MeshStandardMaterial).clone();
        if (recolor[mat.name] !== undefined) {
          mat.color.setHex(recolor[mat.name]);
          mat.vertexColors = false;
        }
        if (skin !== undefined && (mat.name === 'Skin' || mat.name === 'Skin_Darker')) mat.color.setHex(skin);
        return mat;
      });
      mesh.material = Array.isArray(mesh.material) ? cloned : cloned[0];
    });
  };

  // Nomes internos antigos -> clipes reais do chibi aprovado.
  const CLIP: Record<string, string> = {
    Idle: 'Idle',
    embaixadinha: 'FreestyleEmbaixadinha',
    juggling: 'FreestyleEmbaixadinha',
    Kick_Right: 'Chute',
    Kick_Left: 'Chute',
    Wave: 'Comemoracao',
    drible: 'FreestyleVoltaAoMundo',
    goleiro: 'Apresentacao',
    Run: 'Idle', // sem clipe de corrida no corpo golden: bob procedural no frame
  };
  const CHIBI_H = 1.55;
  const makePlayer = (
    slot: number,
    kit: { primary: number; shorts: number; skin: number; hair: number; hairColor: number },
  ): Player => {
    const angle = RODA_ANGULOS[slot];
    const home = { x: Math.cos(angle) * RODA_RAIO, z: Math.sin(angle) * RODA_RAIO };
    const obj = new THREE.Group();
    const model = cloneSkinned(chibiGltf.scene);
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const scale = CHIBI_H / (size.y || 1);
    model.scale.setScalar(scale);
    model.position.y = -box.min.y * scale;
    dress(model, { KitPrimary: kit.primary, Shorts: kit.shorts }, kit.skin);
    obj.add(model);
    obj.position.set(home.x, 0, home.z);
    obj.rotation.y = Math.atan2(-home.x, -home.z);
    scene.add(obj);
    // Cabelo aprovado encaixado no osso Head (mesmo fit do chibi3d, reescalado)
    let head: THREE.Object3D | null = null;
    model.traverse((o) => { if (o.name === 'Head') head = o; });
    if (head) {
      const hair = HAIRS[kit.hair % HAIRS.length].clone();
      dress(hair, { Hair: kit.hairColor });
      const f = CHIBI_H / 3.0;
      hair.scale.setScalar(1.24 * f);
      hair.position.set(0, 2.60 * f, -0.04 * f);
      obj.add(hair);
      obj.updateMatrixWorld(true);
      (head as THREE.Object3D).attach(hair);
    }
    const mixer = new THREE.AnimationMixer(model);
    const actions = new Map<string, THREE.AnimationAction>();
    chibiGltf.animations.forEach((clip) => actions.set(clip.name, mixer.clipAction(clip)));
    const player: Player = {
      obj, mixer, actions, current: null,
      alvo: { x: home.x, z: home.z, rotY: obj.rotation.y },
      play(name: string, loop = true) {
        const next = actions.get(CLIP[name] ?? name) ?? actions.get('Idle');
        if (!next || next === player.current) return;
        next.reset();
        next.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
        next.clampWhenFinished = !loop;
        next.fadeIn(0.18).play();
        player.current?.fadeOut(0.18);
        player.current = next;
      },
    };
    return player;
  };
  const homeOf = (slot: number) => {
    const angle = RODA_ANGULOS[slot];
    const x = Math.cos(angle) * RODA_RAIO;
    const z = Math.sin(angle) * RODA_RAIO;
    return { x, z, rotY: Math.atan2(-x, -z) };
  };

  // Roda inteira de chibi aprovado: kits Brasil/favela, peles e cabelos variados
  const jogador = makePlayer(0, { primary: 0xffdf00, shorts: 0x002776, skin: 0xa06a42, hair: 0, hairColor: 0x140d08 });
  const parceiro = makePlayer(1, { primary: 0x009739, shorts: 0xffdf00, skin: 0x8d5524, hair: 1, hairColor: 0x140d08 });
  const players: Player[] = [
    jogador,
    parceiro,
    makePlayer(2, { primary: 0x002776, shorts: 0xf5f5f5, skin: 0x6b4423, hair: 2, hairColor: 0x1a1a2e }),
    makePlayer(3, { primary: 0xf5f5f5, shorts: 0x009739, skin: 0xc68642, hair: 1, hairColor: 0x3a2a1c }),
    makePlayer(4, { primary: 0xec7063, shorts: 0x1a1a2e, skin: 0xf1c27d, hair: 0, hairColor: 0x140d08 }),
  ];
  jogador.play('Idle');
  parceiro.play('embaixadinha');

  // Etapa E: cenário estádio/casa (Alto/Ultra).
  // Básico não baixa esse chunk e fica com a dupla da etapa D.
  const cenarioE = new THREE.Group();
  scene.add(cenarioE);
  let etapaELoaded = false;
  let etapaELoading = false;
  const loadEtapaE = async () => {
    if (etapaELoaded || etapaELoading) return;
    etapaELoading = true;
    try {
      const { ETAPA_E_B64 } = await import('./etapaEAssets');
      const parse = (key: string) => gltf.parseAsync(bufferFrom(ETAPA_E_B64[key]), '');
      const [arquibancada, refletor, placar, banco, casa] = await Promise.all([
        parse('arquibancada'), parse('refletor'), parse('placar'), parse('banco'), parse('casa'),
      ]);
      // Personagens da etapa E eram modelos antigos: fora. A roda já é
      // toda de chibi aprovado; aqui entra só o cenário.
      // Cenário: arquibancada mini atrás do gol, refletores, placar, banco, casinha
      const stand = arquibancada.scene;
      stand.scale.setScalar(fitHeight(stand, 2.6));
      stand.position.set(-3.4, 0, -8.2);
      stand.rotation.y = 0.35;
      cenarioE.add(stand);
      const stand2 = arquibancada.scene.clone();
      stand2.scale.copy(stand.scale);
      stand2.position.set(3.4, 0, -8.2);
      stand2.rotation.y = -0.35;
      cenarioE.add(stand2);
      [-4.9, 4.9].forEach((x) => {
        const f = refletor.scene.clone();
        f.scale.setScalar(fitHeight(f, 4.6));
        f.position.set(x, 0, -6.4);
        f.rotation.y = x < 0 ? 0.5 : -0.5;
        cenarioE.add(f);
      });
      const score = placar.scene;
      score.scale.setScalar(fitHeight(score, 2.2));
      score.position.set(4.7, 0, -4.8);
      score.rotation.y = -0.6;
      cenarioE.add(score);
      const bench = banco.scene;
      bench.scale.setScalar(fitHeight(bench, 1.5));
      bench.position.set(-4.8, 0, -4.4);
      bench.rotation.y = 0.9;
      cenarioE.add(bench);
      [[-6.4, -7.0, 0.5], [6.4, -7.4, -0.5]].forEach(([x, z, r]) => {
        const h = casa.scene.clone();
        h.scale.setScalar(fitHeight(h, 3.0));
        h.position.set(x, 0, z);
        h.rotation.y = r;
        cenarioE.add(h);
      });
      cenarioE.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = true; });
      etapaELoaded = true;
      applyQualityVisibility();
      syncAction();
    } catch (err) {
      console.error('altinha-3d etapa E', err);
    } finally {
      etapaELoading = false;
    }
  };

  const bola = bolaGltf.scene;
  bola.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = true; });
  scene.add(bola);
  const ballBox = new THREE.Box3().setFromObject(bola);
  const ballSize = ballBox.getSize(new THREE.Vector3()).y || 1;
  const baseBallScale = 0.24 / ballSize;
  bola.scale.setScalar(baseBallScale);

  // Sombra + anel de aterrissagem dinâmico sob a bola (melhora leitura de timing e game feel)
  const ballShadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.24, 24),
    new THREE.MeshBasicMaterial({ color: 0x052010, transparent: true, opacity: 0.42, depthWrite: false }),
  );
  ballShadow.rotation.x = -Math.PI / 2;
  ballShadow.position.y = 0.025;
  scene.add(ballShadow);

  const landingRing = new THREE.Mesh(
    new THREE.RingGeometry(0.24, 0.31, 32),
    new THREE.MeshBasicMaterial({ color: 0x22e07a, transparent: true, opacity: 0.55, depthWrite: false }),
  );
  landingRing.rotation.x = -Math.PI / 2;
  landingRing.position.y = 0.03;
  scene.add(landingRing);

  let action: AltinhaAction = 'idle';
  let actionTime = 0;
  let lastPass = -1;
  let kickPunch = 0;
  const clock = new THREE.Clock();
  let raf = 0;
  let disposed = false;

  const rodaPlayers = () => (quality === 'alto' || quality === 'ultra' ? players : players.slice(0, 2));
  // Ordem da bola na roda: pula de um pro outro sem voltar pro mesmo
  const passOrder = [0, 2, 4, 1, 3];
  const receiverOf = (pass: number) => {
    const roda = rodaPlayers();
    if (roda.length <= 2) return roda[pass % 2];
    return players[passOrder[pass % passOrder.length] % players.length];
  };

  function applyQualityVisibility() {
    sun.castShadow = quality !== 'basico';
    palmL.visible = quality !== 'basico';
    palmR.visible = quality === 'ultra';
    cones.visible = quality !== 'basico';
    extras.visible = quality !== 'basico';
    // Cenário pesado (arquibancada/placar) e roda cheia: só Alto/Ultra,
    // inclusive ao descer de qualidade com a cena já carregada.
    cenarioE.visible = quality === 'alto' || quality === 'ultra';
    players.forEach((p, i) => { p.obj.visible = quality === 'alto' || quality === 'ultra' || i < 2; });
  }

  function syncAction() {
    const next = action;
    players.forEach((p, i) => { p.alvo = homeOf(i); });
    if (next === 'idle') {
      jogador.play('Idle');
      parceiro.play('juggling');
      players.slice(2).forEach((p) => p.play('Idle'));
    }
    if (next === 'embaixadinha') {
      players.forEach((p) => p.play('Idle'));
    }
    if (next === 'chute' || next === 'goleiro') {
      jogador.alvo = { x: -0.75, z: 0.6, rotY: Math.PI };
      parceiro.alvo = { x: 0.3, z: -4.2, rotY: 0 };
      jogador.play('Kick_Right', false);
      parceiro.play('goleiro');
      players.slice(2).forEach((p) => p.play('Wave'));
    }
    if (next === 'comemorar') {
      players.forEach((p) => p.play('Wave'));
    }
    if (next === 'correr') {
      jogador.alvo = { x: 0, z: 0.6, rotY: 0 };
      parceiro.alvo = { x: 1.6, z: -0.4, rotY: 0 };
      jogador.play('Run');
      parceiro.play('Run');
      players.slice(2).forEach((p) => p.play('Run'));
    }
    if (next === 'drible') {
      jogador.play('Idle');
      parceiro.play('drible');
      players.slice(2).forEach((p) => p.play('Idle'));
    }
  }

  const resize = () => {
    const w = canvas.clientWidth || 390;
    const h = canvas.clientHeight || 480;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, DPR[quality]));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  resize();
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  applyQualityVisibility();
  if (quality === 'alto' || quality === 'ultra') void loadEtapaE();

  const frame = () => {
    if (disposed) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 0.05);
    actionTime += dt;
    players.forEach((p) => {
      p.mixer.update(dt);
      if (action === 'correr') p.obj.position.y = Math.abs(Math.sin(actionTime * 7)) * 0.06;
      else if (p.obj.position.y !== 0) p.obj.position.y = 0;
      const k = Math.min(1, dt * 2.5);
      p.obj.position.x += (p.alvo.x - p.obj.position.x) * k;
      p.obj.position.z += (p.alvo.z - p.obj.position.z) * k;
      let dRot = p.alvo.rotY - p.obj.rotation.y;
      while (dRot > Math.PI) dRot -= Math.PI * 2;
      while (dRot < -Math.PI) dRot += Math.PI * 2;
      p.obj.rotation.y += dRot * k;
    });

    const t = actionTime;
    if (action === 'embaixadinha') {
      const passDur = 1.05;
      const pass = Math.floor(t / passDur);
      const phase = (t % passDur) / passDur;
      const from = receiverOf(pass);
      const to = receiverOf(pass + 1);
      if (pass !== lastPass) {
        lastPass = pass;
        kickPunch = 1;
        if (pass > 0) onJuggle();
        // Quem recebe toca: pé, joelho (mocap) ou embaixadinha Anderson
        const toque = pass % 5;
        if (toque === 3) to.play('embaixadinha');
        else if (toque === 4) to.play('juggling');
        else to.play(pass % 2 === 0 ? 'Kick_Right' : 'Kick_Left', false);
        players.forEach((p) => { if (p !== to && p.current && !p.current.loop) p.play('Idle'); });
      }
      const altura = pass % 5 === 3 ? 0.85 : 0.4; // joelho sobe mais que o pé
      const fx = from.obj.position.x * 0.82;
      const fz = from.obj.position.z * 0.82;
      const tx = to.obj.position.x * 0.82;
      const tz = to.obj.position.z * 0.82;
      bola.position.set(
        fx + (tx - fx) * phase,
        altura + Math.sin(phase * Math.PI) * 0.85,
        fz + (tz - fz) * phase,
      );
      bola.rotation.x += dt * 6;
      bola.rotation.z += dt * 3;
    } else if (action === 'chute') {
      const phase = Math.min(t / 1.5, 1);
      if (phase < 0.25) bola.position.set(-0.1, 0.12, 1.0);
      else {
        const p = (phase - 0.25) / 0.75;
        bola.position.set(-0.1 + p * 0.5, 0.12 + Math.sin(p * Math.PI) * 1.1, 1.0 - p * 6.2);
        bola.rotation.x -= dt * 14;
      }
    } else if (action === 'comemorar') {
      bola.position.set(0, 0.12 + Math.abs(Math.sin(t * 3.2)) * 0.5, 0.4);
      bola.rotation.y += dt * 3;
    } else if (action === 'correr') {
      bola.position.set(0.35, 0.12 + Math.abs(Math.sin(t * 7)) * 0.08, 1.2 + Math.sin(t * 3.5) * 0.25);
      bola.rotation.x += dt * 9;
    } else if (action === 'drible') {
      bola.position.set(
        parceiro.obj.position.x + Math.sin(t * 2.4) * 0.35,
        0.12 + Math.abs(Math.sin(t * 4.8)) * 0.22,
        parceiro.obj.position.z + 0.55,
      );
      bola.rotation.x += dt * 8;
    } else if (action === 'goleiro') {
      const phase = (t % 2.4) / 2.4;
      if (phase < 0.2) bola.position.set(-0.1, 0.12, 1.0);
      else {
        const p = (phase - 0.2) / 0.8;
        bola.position.set(-0.1 - p * 0.7, 0.12 + Math.sin(p * Math.PI) * 0.9, 1.0 - p * 5.6);
        bola.rotation.x -= dt * 14;
      }
    } else {
      bola.position.set(0, 0.12 + Math.abs(Math.sin(t * 2.6)) * 0.3, 0.3);
    }

    // Game feel: sombra e anel de queda sincronizados com altura + punch de impacto
    kickPunch = Math.max(0, kickPunch - dt * 5.2);
    const ballH = Math.max(0, bola.position.y - 0.12);
    const shadowScale = Math.max(0.45, 1.05 - ballH * 0.34);
    ballShadow.position.x = bola.position.x;
    ballShadow.position.z = bola.position.z;
    ballShadow.scale.setScalar(shadowScale);
    (ballShadow.material as THREE.MeshBasicMaterial).opacity = Math.max(0.14, 0.44 - ballH * 0.16);

    landingRing.position.x = bola.position.x;
    landingRing.position.z = bola.position.z;
    const ringScale = 0.85 + Math.min(1.1, ballH * 0.55) + kickPunch * 0.25;
    landingRing.scale.setScalar(ringScale);
    (landingRing.material as THREE.MeshBasicMaterial).opacity = Math.min(0.85, 0.28 + kickPunch * 0.48 + (ballH < 0.38 ? 0.25 : 0));

    // Squash & stretch leve no toque da bola
    const squash = 1 + kickPunch * 0.14;
    const stretch = 1 - kickPunch * 0.08;
    bola.scale.set(baseBallScale * squash, baseBallScale * stretch, baseBallScale * squash);

    // Câmera acompanha levemente a bola com micro zoom-punch no contato
    const targetCamX = Math.sin(t * 0.22) * 0.35 + bola.position.x * 0.18;
    camera.position.x += (targetCamX - camera.position.x) * Math.min(1, dt * 4);
    camera.position.z = 9.3 - kickPunch * 0.16;
    camera.lookAt(bola.position.x * 0.15, 1.0, 0);
    if (typeof document !== 'undefined' && document.hidden) return;
    renderer.render(scene, camera);
  };
  frame();

  return {
    setAction(next: AltinhaAction) {
      action = next;
      actionTime = 0;
      lastPass = -1;
      syncAction();
    },
    setQuality(next: AltinhaQuality) {
      quality = next;
      const shadowSize = SHADOW[next];
      if (sun.shadow.mapSize.x !== shadowSize) {
        sun.shadow.mapSize.set(shadowSize, shadowSize);
        if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
      }
      sun.castShadow = next !== 'basico';
      if (next === 'ultra') {
        const maxAniso = renderer.capabilities.getMaxAnisotropy();
        scene.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          const mats = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
          mats.forEach((m) => {
            const map = (m as THREE.MeshStandardMaterial).map;
            if (map && map.anisotropy !== maxAniso) { map.anisotropy = maxAniso; map.needsUpdate = true; }
          });
        });
      }
      applyQualityVisibility();
      if (next === 'alto' || next === 'ultra') void loadEtapaE();
      resize();
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      observer.disconnect();
      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        const mat = mesh.material;
        if (mat) {
          const mats = Array.isArray(mat) ? mat : [mat];
          for (const m of mats) {
            const std = m as unknown as Record<string, unknown>;
            for (const key of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap']) {
              const tex = std[key] as THREE.Texture | undefined;
              if (tex && typeof tex.dispose === 'function') tex.dispose();
            }
            m.dispose();
          }
        }
      });
      sun.shadow.map?.dispose();
      renderer.dispose();
    },
  };
}
