// Etapa C — cena 3D leve da Altinha (lazy: three + assets só nesta rota).
// Jogador CC0 (Quaternius) + mocap real Mixamo (embaixadinha) em manequim,
// bola/gol/palmeira/cone CC0. Identidade Brasil/favela, sem escudo oficial.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { ETAPA_C_B64 } from './etapaCAssets';

export type AltinhaAction = 'idle' | 'embaixadinha' | 'chute' | 'comemorar' | 'correr';
export type AltinhaQuality = 'basico' | 'alto' | 'ultra';

function buffer(key: string): ArrayBuffer {
  const bin = atob(ETAPA_C_B64[key]);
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

  // Parceiro de altinha: mocap Mixamo real (stall soccerball) em manequim
  const mocapGltf = await gltf.parseAsync(buffer('embaixadinha'), '');
  const fbx = mocapGltf.scene;
  const mocapWrap = new THREE.Group();
  mocapWrap.position.set(1.15, 0, 0);
  mocapWrap.rotation.y = Math.PI;
  mocapWrap.add(fbx);
  scene.add(mocapWrap);
  const mocapMixer = new THREE.AnimationMixer(fbx);
  const mocapClip = mocapGltf.animations[0];
  const mocapAction = mocapClip ? mocapMixer.clipAction(mocapClip) : null;
  mocapAction?.play();

  const bones = new Map<string, THREE.Object3D>();
  fbx.traverse((o) => {
    const short = o.name.replace(/^mixamorig:?/, '');
    if (!bones.has(short)) bones.set(short, o);
  });
  const skin = new THREE.MeshStandardMaterial({ color: 0x8d5524 });
  const shirt = new THREE.MeshStandardMaterial({ color: 0x009739 });
  const shorts = new THREE.MeshStandardMaterial({ color: 0xffdf00 });
  const segments: { mesh: THREE.Mesh; a: THREE.Object3D; b: THREE.Object3D }[] = [];
  const pair = (a: string, b: string, radius: number, mat: THREE.Material) => {
    const oa = bones.get(a); const ob = bones.get(b);
    if (!oa || !ob) return;
    const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(radius, 1, 3, 8), mat);
    mesh.castShadow = true;
    scene.add(mesh);
    segments.push({ mesh, a: oa, b: ob });
  };
  pair('Hips', 'Spine', 0.16, shorts);
  pair('Spine', 'Spine1', 0.17, shirt);
  pair('Spine1', 'Spine2', 0.18, shirt);
  pair('Spine2', 'Neck', 0.15, shirt);
  for (const side of ['Left', 'Right']) {
    pair(`${side}Arm`, `${side}ForeArm`, 0.07, shirt);
    pair(`${side}ForeArm`, `${side}Hand`, 0.055, skin);
    pair('Hips', `${side}UpLeg`, 0.1, shorts);
    pair(`${side}UpLeg`, `${side}Leg`, 0.09, skin);
    pair(`${side}Leg`, `${side}Foot`, 0.07, skin);
  }
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 12), skin);
  head.castShadow = true;
  scene.add(head);
  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.145, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x1a1a1a }),
  );
  scene.add(hair);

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
  const va = new THREE.Vector3();
  const vb = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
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
    if (action === 'embaixadinha' || action === 'idle') mocapMixer.update(dt);
    fbx.visible = action === 'embaixadinha' || action === 'idle';
    segments.forEach((s) => { s.mesh.visible = fbx.visible; });
    head.visible = fbx.visible;
    hair.visible = fbx.visible;
    jogador.position.x += ((fbx.visible ? -1.15 : 0) - jogador.position.x) * Math.min(1, dt * 3);

    // Manequim segue os ossos do mocap
    if (fbx.visible) {
      mocapWrap.updateMatrixWorld(true);
      for (const s of segments) {
        s.a.getWorldPosition(va);
        s.b.getWorldPosition(vb);
        const len = Math.max(va.distanceTo(vb), 0.01);
        s.mesh.position.copy(va).add(vb).multiplyScalar(0.5);
        s.mesh.scale.set(1, len / 1, 1);
        s.mesh.quaternion.setFromUnitVectors(up, vb.sub(va).normalize());
      }
      const headBone = bones.get('Head');
      if (headBone) {
        headBone.getWorldPosition(va);
        head.position.copy(va).y += 0.12;
        hair.position.copy(head.position).y += 0.015;
      }
    }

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
      if (next === 'idle') playJogador('Idle');
      if (next === 'chute') playJogador('Kick_Right', false);
      if (next === 'comemorar') playJogador('Wave');
      if (next === 'correr') playJogador('Run');
      if (next === 'embaixadinha') playJogador('Kick_Right', false);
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
