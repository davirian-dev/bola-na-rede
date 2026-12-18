// Etapa C/D — cena 3D leve da Altinha (lazy: three + assets só nesta rota).
// Jogador e parceiro CC0 (Quaternius) vestidos Brasil/favela, sem escudo oficial.
// Mocap real retargetado: Mixamo (embaixadinha) + Anderson Rohr leve
// (juggling/drible/goleiro decimados). Bola/gol/palmeira/cone CC0.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { ETAPA_C_B64 } from './etapaCAssets';
import { ETAPA_D_B64 } from './etapaDAssets';

export type AltinhaAction = 'idle' | 'embaixadinha' | 'chute' | 'comemorar' | 'correr' | 'drible' | 'goleiro';
export type AltinhaQuality = 'basico' | 'alto' | 'ultra';

function buffer(key: string): ArrayBuffer {
  const bin = atob(ETAPA_C_B64[key] ?? ETAPA_D_B64[key]);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes.buffer;
}

const DPR: Record<AltinhaQuality, number> = { basico: 1, alto: 1.5, ultra: 2 };

export async function createAltinhaScene(
  canvas: HTMLCanvasElement,
  quality: AltinhaQuality,
  onJuggle: () => void,
) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: quality !== 'basico' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x87c5e8);
  scene.fog = new THREE.Fog(0x87c5e8, 18, 42);
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
  camera.position.set(0, 2.1, 7.2);
  camera.lookAt(0, 1.05, 0);

  scene.add(new THREE.HemisphereLight(0xffffff, 0x3a7d44, 1.15));
  const sun = new THREE.DirectionalLight(0xfff2d9, 2.2);
  sun.position.set(5, 8, 4);
  sun.castShadow = quality !== 'basico';
  sun.shadow.mapSize.set(1024, 1024);
  scene.add(sun);

  // Chão: areia da praia + círculo de altinha verde
  const sand = new THREE.Mesh(
    new THREE.CircleGeometry(16, 40),
    new THREE.MeshStandardMaterial({ color: 0xe8d29a }),
  );
  sand.rotation.x = -Math.PI / 2;
  sand.receiveShadow = true;
  scene.add(sand);
  const pitch = new THREE.Mesh(
    new THREE.CircleGeometry(3.4, 40),
    new THREE.MeshStandardMaterial({ color: 0x2e9e4f }),
  );
  pitch.rotation.x = -Math.PI / 2;
  pitch.position.y = 0.01;
  pitch.receiveShadow = true;
  scene.add(pitch);
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(3.25, 3.4, 48),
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
    house.position.set(-10 + i * 1.55, h / 2, -9.5 - (i % 3));
    extras.add(house);
  }
  scene.add(extras);

  const manager = new THREE.LoadingManager();
  manager.setURLModifier((url) =>
    url.includes('colormap.png') ? `data:image/png;base64,${ETAPA_C_B64.colormap}` : url,
  );
  const gltf = new GLTFLoader(manager);
  const [jogadorGltf, bolaGltf, golGltf, palmeiraGltf, coneGltf] = await Promise.all([
    gltf.parseAsync(buffer('jogador'), ''),
    gltf.parseAsync(buffer('bola'), ''),
    gltf.parseAsync(buffer('gol'), ''),
    gltf.parseAsync(buffer('palmeira'), ''),
    gltf.parseAsync(buffer('cone'), ''),
  ]);

  const place = (obj: THREE.Object3D, x: number, z: number, scale: number, rotY = 0) => {
    obj.position.set(x, 0, z);
    obj.scale.setScalar(scale);
    obj.rotation.y = rotY;
    obj.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = true; });
    scene.add(obj);
    return obj;
  };

  // Gol mini atrás, palmeiras e cones CC0
  place(golGltf.scene, 0, -5.2, 1.6);
  const palmBox = new THREE.Box3().setFromObject(palmeiraGltf.scene);
  const palmScale = 3.4 / (palmBox.getSize(new THREE.Vector3()).y || 1);
  const palmL = place(palmeiraGltf.scene, -3.7, -2.9, palmScale);
  const palmR = place(palmeiraGltf.scene.clone(), 3.7, -2.9, palmScale * 1.1, 2.4);
  const cones = new THREE.Group();
  [[-2.2, 1.4], [2.2, 1.4], [-2.9, -0.6], [2.9, -0.6]].forEach(([x, z]) => {
    const c = coneGltf.scene.clone();
    c.position.set(x, 0, z);
    c.scale.setScalar(2.2);
    cones.add(c);
  });
  scene.add(cones);

  // Jogador Quaternius recolorido: camisa amarela, short azul, detalhe verde
  const jogador = jogadorGltf.scene;
  const recolor: Record<string, number> = { White: 0x009739, LightBlue: 0x002776, Red_Dark: 0x009739, LightBrown: 0xffdf00 };
  jogador.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = true;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    mats.forEach((m) => {
      const mat = m as THREE.MeshStandardMaterial;
      if (recolor[mat.name] !== undefined) { mat.color.setHex(recolor[mat.name]); mat.vertexColors = false; }
    });
  });
  jogador.position.set(-1.15, 0, 0);
  scene.add(jogador);
  const mixer = new THREE.AnimationMixer(jogador);
  const actions = new Map<string, THREE.AnimationAction>();
  jogadorGltf.animations.forEach((clip) => {
    const name = clip.name.split('|').pop() ?? clip.name;
    actions.set(name, mixer.clipAction(clip));
  });
  let currentAction: THREE.AnimationAction | null = null;
  const playJogador = (name: string, loop = true) => {
    const next = actions.get(name);
    if (!next || next === currentAction) return;
    next.reset();
    next.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
    next.clampWhenFinished = !loop;
    next.fadeIn(0.18).play();
    currentAction?.fadeOut(0.18);
    currentAction = next;
  };
  playJogador('Idle');

  // Parceiro vestido (etapa D): clone do jogador CC0 recolorido inverso
  // (camisa verde, calça amarela, detalhe azul), sem download extra.
  const parceiro = cloneSkinned(jogador);
  const recolorParceiro: Record<string, number> = {
    White: 0xffdf00, LightBlue: 0xffdf00, Red_Dark: 0x002776, LightBrown: 0x009739,
  };
  parceiro.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = true;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const cloned = mats.map((m) => {
      const mat = (m as THREE.MeshStandardMaterial).clone();
      if (recolorParceiro[mat.name] !== undefined) {
        mat.color.setHex(recolorParceiro[mat.name]);
        mat.vertexColors = false;
      }
      if (mat.name === 'Skin' || mat.name === 'Skin_Darker') mat.color.setHex(0x8d5524);
      return mat;
    });
    mesh.material = Array.isArray(mesh.material) ? cloned : cloned[0];
  });
  parceiro.position.set(1.15, 0, 0);
  parceiro.rotation.y = Math.PI;
  scene.add(parceiro);

  // Clips mocap retargetados (Mixamo + Anderson Rohr leve) + clips do jogador
  const clipsGltf = await gltf.parseAsync(buffer('parceiroClips'), '');
  const parceiroMixer = new THREE.AnimationMixer(parceiro);
  const parceiroActions = new Map<string, THREE.AnimationAction>();
  clipsGltf.animations.forEach((clip) => {
    parceiroActions.set(clip.name, parceiroMixer.clipAction(clip));
  });
  jogadorGltf.animations.forEach((clip) => {
    const name = clip.name.split('|').pop() ?? clip.name;
    if (!parceiroActions.has(name)) parceiroActions.set(name, parceiroMixer.clipAction(clip));
  });
  let parceiroCurrent: THREE.AnimationAction | null = null;
  const playParceiro = (name: string, loop = true) => {
    const next = parceiroActions.get(name);
    if (!next || next === parceiroCurrent) return;
    next.reset();
    next.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
    next.clampWhenFinished = !loop;
    next.fadeIn(0.18).play();
    parceiroCurrent?.fadeOut(0.18);
    parceiroCurrent = next;
  };
  playParceiro('embaixadinha');
  // Posição/rotação alvo do parceiro por ação (lerp no frame)
  let parceiroAlvo = { x: 1.15, z: 0, rotY: Math.PI };

  const bola = bolaGltf.scene;
  bola.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = true; });
  scene.add(bola);
  const ballBox = new THREE.Box3().setFromObject(bola);
  const ballSize = ballBox.getSize(new THREE.Vector3()).y || 1;
  bola.scale.setScalar(0.24 / ballSize);

  let action: AltinhaAction = 'idle';
  let actionTime = 0;
  let lastPass = -1;
  const clock = new THREE.Clock();
  let raf = 0;
  let disposed = false;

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

  const frame = () => {
    if (disposed) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 0.05);
    actionTime += dt;
    mixer.update(dt);
    parceiroMixer.update(dt);
    const duo = action === 'embaixadinha' || action === 'idle' || action === 'drible';
    jogador.position.x += ((duo ? -1.15 : (action === 'chute' || action === 'goleiro') ? -0.75 : 0) - jogador.position.x) * Math.min(1, dt * 3);
    const k = Math.min(1, dt * 2.5);
    parceiro.position.x += (parceiroAlvo.x - parceiro.position.x) * k;
    parceiro.position.z += (parceiroAlvo.z - parceiro.position.z) * k;
    let dRot = parceiroAlvo.rotY - parceiro.rotation.y;
    while (dRot > Math.PI) dRot -= Math.PI * 2;
    while (dRot < -Math.PI) dRot += Math.PI * 2;
    parceiro.rotation.y += dRot * k;

    // Bola sincronizada com a ação
    const t = actionTime;
    if (action === 'embaixadinha') {
      const pass = Math.floor(t / 1.15);
      const phase = (t % 1.15) / 1.15;
      if (pass !== lastPass) {
        lastPass = pass;
        if (pass > 0) onJuggle();
        playJogador(pass % 2 === 0 ? 'Kick_Right' : 'Kick_Left', false);
      }
      const fromX = pass % 2 === 0 ? -1.15 : 1.15;
      const toX = -fromX;
      bola.position.set(
        fromX + (toX - fromX) * phase,
        0.35 + Math.sin(phase * Math.PI) * 0.95,
        0.35,
      );
      bola.rotation.x += dt * 6;
    } else if (action === 'chute') {
      const phase = Math.min(t / 1.5, 1);
      if (phase < 0.25) bola.position.set(0.25, 0.12, 0.45);
      else {
        const p = (phase - 0.25) / 0.75;
        bola.position.set(0.25 + p * 0.4, 0.12 + Math.sin(p * Math.PI) * 1.1, 0.45 - p * 5.4);
        bola.rotation.x -= dt * 14;
      }
    } else if (action === 'comemorar') {
      bola.position.set(0.55, 0.12 + Math.abs(Math.sin(t * 3.2)) * 0.35, 0.45);
      bola.rotation.y += dt * 3;
    } else if (action === 'correr') {
      bola.position.set(0.35, 0.12 + Math.abs(Math.sin(t * 7)) * 0.08, 0.75 + Math.sin(t * 3.5) * 0.25);
      bola.rotation.x += dt * 9;
    } else if (action === 'drible') {
      bola.position.set(
        parceiro.position.x + Math.sin(t * 2.4) * 0.35,
        0.12 + Math.abs(Math.sin(t * 4.8)) * 0.22,
        parceiro.position.z + 0.55,
      );
      bola.rotation.x += dt * 8;
    } else if (action === 'goleiro') {
      const phase = (t % 2.4) / 2.4;
      if (phase < 0.2) bola.position.set(0.25, 0.12, 0.45);
      else {
        const p = (phase - 0.2) / 0.8;
        bola.position.set(0.25 - p * 0.9, 0.12 + Math.sin(p * Math.PI) * 0.9, 0.45 - p * 4.6);
        bola.rotation.x -= dt * 14;
      }
    } else {
      bola.position.set(-0.55, 0.12, 0.45);
    }

    camera.position.x = Math.sin(t * 0.25) * 0.35;
    camera.lookAt(0, 1.05, 0);
    renderer.render(scene, camera);
  };
  frame();

  return {
    setAction(next: AltinhaAction) {
      action = next;
      actionTime = 0;
      lastPass = -1;
      if (next === 'idle') { playJogador('Idle'); playParceiro('juggling'); parceiroAlvo = { x: 1.15, z: 0, rotY: Math.PI }; }
      if (next === 'embaixadinha') { playJogador('Kick_Right', false); playParceiro('embaixadinha'); parceiroAlvo = { x: 1.15, z: 0, rotY: Math.PI }; }
      if (next === 'chute') { playJogador('Kick_Right', false); playParceiro('goleiro'); parceiroAlvo = { x: 0.3, z: -3.8, rotY: 0 }; }
      if (next === 'comemorar') { playJogador('Wave'); playParceiro('Wave'); parceiroAlvo = { x: 1.15, z: 0, rotY: 0.4 }; }
      if (next === 'correr') { playJogador('Run'); playParceiro('Run'); parceiroAlvo = { x: 1.5, z: -0.4, rotY: 0 }; }
      if (next === 'drible') { playJogador('Idle'); playParceiro('drible'); parceiroAlvo = { x: 1.15, z: 0, rotY: 0 }; }
      if (next === 'goleiro') { playJogador('Kick_Right', false); playParceiro('goleiro'); parceiroAlvo = { x: 0.3, z: -3.8, rotY: 0 }; }
    },
    setQuality(next: AltinhaQuality) {
      quality = next;
      sun.castShadow = next !== 'basico';
      palmL.visible = next !== 'basico';
      palmR.visible = next === 'ultra';
      cones.visible = next !== 'basico';
      extras.visible = next !== 'basico';
      resize();
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      observer.disconnect();
      renderer.dispose();
    },
  };
}
