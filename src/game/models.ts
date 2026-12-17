import * as THREE from 'three';
import { TextureLibrary } from './textures';
import { ItemId } from './types';

export interface GrannyRig {
  root: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  eyeLight: THREE.PointLight;
}

export interface SurvivorRig {
  root: THREE.Group;
  torso: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  flashlight: THREE.SpotLight;
  nameSprite: THREE.Sprite;
}

export function createGrannyModel(textures: TextureLibrary): GrannyRig {
  const root = new THREE.Group();

  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xa69b8d,
    roughness: 0.78,
    metalness: 0.04,
  });
  const gownMat = new THREE.MeshStandardMaterial({
    map: textures.grannyGown,
    roughness: 0.92,
    metalness: 0.02,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x8d8d89,
    roughness: 0.95,
    metalness: 0.0,
  });
  const darkSocketMat = new THREE.MeshStandardMaterial({
    color: 0x0b0808,
    roughness: 0.95,
  });
  const eyeGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfff0d0,
    emissive: 0xffd27d,
    emissiveIntensity: 2.2,
    roughness: 0.2,
  });
  const batWoodMat = new THREE.MeshStandardMaterial({
    map: textures.darkWood,
    color: 0x8f6944,
    roughness: 0.65,
    metalness: 0.08,
  });
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0x6f7378,
    roughness: 0.35,
    metalness: 0.85,
  });

  const makeLeg = (xOffset: number) => {
    const legGroup = new THREE.Group();
    legGroup.position.set(xOffset, 0.78, 0);
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.05, 0.7, 8), skinMat);
    shin.position.y = -0.35;
    shin.castShadow = true;
    const shoe = new THREE.Mesh(
      new THREE.BoxGeometry(0.13, 0.08, 0.24),
      new THREE.MeshStandardMaterial({ color: 0x1a1412, roughness: 0.9 })
    );
    shoe.position.set(0, -0.74, 0.04);
    legGroup.add(shin, shoe);
    return legGroup;
  };
  const leftLeg = makeLeg(-0.14);
  const rightLeg = makeLeg(0.14);
  root.add(leftLeg, rightLeg);

  const torso = new THREE.Group();
  torso.position.set(0, 0.78, 0);
  torso.rotation.x = 0.18;

  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 0.75, 12), gownMat);
  skirt.position.y = -0.16;
  skirt.castShadow = true;
  torso.add(skirt);

  const upperBody = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.24, 0.62, 10), gownMat);
  upperBody.position.y = 0.44;
  upperBody.castShadow = true;
  torso.add(upperBody);

  const shawl = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.055, 8, 14), gownMat);
  shawl.rotation.x = Math.PI / 2;
  shawl.position.y = 0.72;
  torso.add(shawl);

  const head = new THREE.Group();
  head.position.set(0, 0.82, 0.07);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.175, 14, 12), skinMat);
  cranium.scale.set(0.92, 1.12, 1.0);
  cranium.position.y = 0.12;
  cranium.castShadow = true;
  head.add(cranium);

  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.13, 0.18), skinMat);
  jaw.position.set(0, 0.02, 0.05);
  head.add(jaw);

  [-0.062, 0.062].forEach((ex) => {
    const socket = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), darkSocketMat);
    socket.position.set(ex, 0.14, 0.145);
    socket.scale.z = 0.4;
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 8), eyeGlowMat);
    pupil.position.set(ex, 0.14, 0.162);
    head.add(socket, pupil);
  });

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.09, 6), skinMat);
  nose.rotation.x = Math.PI / 2.2;
  nose.position.set(0, 0.1, 0.19);
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.022, 0.02), darkSocketMat);
  mouth.position.set(0, 0.02, 0.15);
  head.add(nose, mouth);

  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.182, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
    hairMat
  );
  hairCap.position.set(0, 0.14, -0.02);
  hairCap.rotation.x = -0.25;
  const bun = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 10), hairMat);
  bun.position.set(0, 0.19, -0.18);
  head.add(hairCap, bun);
  torso.add(head);

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.24, 0.68, 0.02);
  const lSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.048, 0.34, 8), gownMat);
  lSleeve.position.y = -0.17;
  const lForearm = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.032, 0.32, 8), skinMat);
  lForearm.position.set(0, -0.44, 0.08);
  lForearm.rotation.x = -0.45;
  leftArm.add(lSleeve, lForearm);
  torso.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.24, 0.68, 0.02);
  const rSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.048, 0.34, 8), gownMat);
  rSleeve.position.y = -0.17;
  const rForearm = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.032, 0.32, 8), skinMat);
  rForearm.position.set(0, -0.42, 0.12);
  rForearm.rotation.x = -0.7;

  const batGroup = new THREE.Group();
  batGroup.position.set(0, -0.52, 0.24);
  batGroup.rotation.x = 0.55;
  const batShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.018, 0.88, 10), batWoodMat);
  batShaft.position.y = 0.35;
  batShaft.castShadow = true;
  batGroup.add(batShaft);
  for (let n = 0; n < 4; n++) {
    const nail = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.002, 0.09, 5), metalMat);
    nail.position.set(Math.cos(n * 1.5) * 0.03, 0.62 + (n % 2) * 0.09, Math.sin(n * 1.5) * 0.03);
    nail.rotation.z = Math.PI / 2;
    nail.rotation.y = n * 1.3;
    batGroup.add(nail);
  }

  rightArm.add(rSleeve, rForearm, batGroup);
  torso.add(rightArm);

  const eyeLight = new THREE.PointLight(0xffcb80, 0.45, 3.8, 2);
  eyeLight.position.set(0, 1.58, 0.35);
  root.add(eyeLight);

  root.add(torso);
  return { root, torso, head, leftArm, rightArm, leftLeg, rightLeg, eyeLight };
}

export function createSurvivorModel(displayName: string, isOwner: boolean): SurvivorRig {
  const root = new THREE.Group();
  const jacketColor = isOwner ? 0x8b2424 : 0x2f4354;
  const jacketMat = new THREE.MeshStandardMaterial({
    color: jacketColor,
    roughness: 0.78,
    metalness: 0.08,
  });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1c1d22, roughness: 0.9 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xd1b194, roughness: 0.68 });

  const makeLeg = (x: number) => {
    const g = new THREE.Group();
    g.position.set(x, 0.82, 0);
    const l = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.055, 0.78, 8), pantsMat);
    l.position.y = -0.39;
    g.add(l);
    return g;
  };
  const leftLeg = makeLeg(-0.13);
  const rightLeg = makeLeg(0.13);
  root.add(leftLeg, rightLeg);

  const torso = new THREE.Group();
  torso.position.set(0, 0.82, 0);

  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.62, 0.24), jacketMat);
  chest.position.y = 0.32;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), skinMat);
  head.position.y = 0.8;
  torso.add(chest, head);

  if (isOwner) {
    // Owner Crown Accent Band
    const crown = new THREE.Mesh(
      new THREE.TorusGeometry(0.145, 0.018, 6, 14),
      new THREE.MeshStandardMaterial({ color: 0xeab308, metalness: 0.9, roughness: 0.2 })
    );
    crown.rotation.x = Math.PI / 2;
    crown.position.y = 0.91;
    torso.add(crown);
  }

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.27, 0.56, 0);
  const lArmMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.045, 0.55, 8), jacketMat);
  lArmMesh.position.y = -0.26;
  leftArm.add(lArmMesh);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.27, 0.56, 0);
  const rArmMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.045, 0.55, 8), jacketMat);
  rArmMesh.position.y = -0.26;
  rightArm.add(rArmMesh);
  torso.add(leftArm, rightArm);

  const flashlight = new THREE.SpotLight(0xfff0cc, 1.4, 12, Math.PI / 5, 0.5, 1.8);
  flashlight.position.set(0.27, 1.32, 0.25);
  const target = new THREE.Object3D();
  target.position.set(0.27, 1.15, 4);
  root.add(flashlight, target);
  flashlight.target = target;

  // Name Tag Sprite
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = isOwner ? 'rgba(95, 18, 18, 0.86)' : 'rgba(12, 12, 14, 0.82)';
  ctx.fillRect(10, 12, 236, 40);
  ctx.strokeStyle = isOwner ? '#eab308' : '#57534e';
  ctx.lineWidth = 3;
  ctx.strokeRect(10, 12, 236, 40);
  ctx.fillStyle = isOwner ? '#fef08a' : '#ece5d8';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const label = isOwner ? `★ ${displayName}` : displayName;
  ctx.fillText(label.slice(0, 18), 128, 33);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
  sprite.position.set(0, 2.02, 0);
  sprite.scale.set(1.15, 0.29, 1);
  root.add(sprite);

  root.add(torso);
  return { root, torso, leftArm, rightArm, leftLeg, rightLeg, flashlight, nameSprite: sprite };
}

export function createItemModel(itemId: ItemId, textures: TextureLibrary): THREE.Group {
  const g = new THREE.Group();

  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x8b9098,
    roughness: 0.32,
    metalness: 0.88,
  });
  const rustedIronMat = new THREE.MeshStandardMaterial({
    color: 0x5c4b41,
    roughness: 0.68,
    metalness: 0.65,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.darkWood,
    color: 0x7c5333,
    roughness: 0.72,
    metalness: 0.05,
  });

  if (itemId === 'wrench') {
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.34, 0.016), steelMat);
    shaft.position.y = 0.17;
    const jawTop = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.014, 6, 12, Math.PI * 1.4), steelMat);
    jawTop.position.set(0, 0.35, 0);
    jawTop.rotation.z = 0.7;
    const jawBot = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.012, 6, 12, Math.PI * 1.4), steelMat);
    jawBot.position.set(0, 0.01, 0);
    jawBot.rotation.z = -2.4;
    g.add(shaft, jawTop, jawBot);
  } else if (itemId === 'meat') {
    const fleshMat = new THREE.MeshStandardMaterial({
      color: 0x992626,
      roughness: 0.42,
      metalness: 0.05,
    });
    const fatMat = new THREE.MeshStandardMaterial({ color: 0xe5d3c8, roughness: 0.6 });
    const boneMat = new THREE.MeshStandardMaterial({ color: 0xd6cbb8, roughness: 0.75 });
    const slab = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, 0.16), fleshMat);
    slab.position.y = 0.04;
    const marbling = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.084, 0.035), fatMat);
    marbling.position.set(0, 0.04, 0.02);
    const bone = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.24, 8), boneMat);
    bone.rotation.z = Math.PI / 2;
    bone.position.set(0.08, 0.04, 0);
    g.add(slab, marbling, bone);
  } else if (itemId === 'fuse') {
    const ceramicMat = new THREE.MeshStandardMaterial({ color: 0xd6d3cd, roughness: 0.35 });
    const copperMat = new THREE.MeshStandardMaterial({ color: 0xb87333, metalness: 0.9, roughness: 0.25 });
    const glassGlow = new THREE.MeshStandardMaterial({
      color: 0x60a5fa,
      emissive: 0x2563eb,
      emissiveIntensity: 0.9,
      roughness: 0.2,
    });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.16, 12), ceramicMat);
    body.position.y = 0.08;
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.06, 12), glassGlow);
    core.position.y = 0.08;
    const cap1 = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.03, 12), copperMat);
    cap1.position.y = 0.015;
    const cap2 = cap1.clone();
    cap2.position.y = 0.145;
    g.add(body, core, cap1, cap2);
  } else if (itemId === 'hammer') {
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.021, 0.38, 8), woodMat);
    handle.position.y = 0.19;
    const grip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.023, 0.023, 0.12, 8),
      new THREE.MeshStandardMaterial({ color: 0x1d1a18, roughness: 0.9 })
    );
    grip.position.y = 0.07;
    const headBlock = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.045, 0.045), rustedIronMat);
    headBlock.position.set(0.01, 0.36, 0);
    const strikeFace = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.03, 10), steelMat);
    strikeFace.rotation.z = Math.PI / 2;
    strikeFace.position.set(0.085, 0.36, 0);
    const claw = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.018, 0.036), steelMat);
    claw.position.set(-0.07, 0.35, 0);
    claw.rotation.z = 0.35;
    g.add(handle, grip, headBlock, strikeFace, claw);
  } else if (itemId === 'crowbar') {
    const redIron = new THREE.MeshStandardMaterial({
      color: 0x8f241e,
      roughness: 0.45,
      metalness: 0.6,
    });
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.56, 8), redIron);
    shaft.position.y = 0.28;
    const hook = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.014, 8, 12, Math.PI * 1.15), steelMat);
    hook.position.set(0.05, 0.56, 0);
    hook.rotation.z = -0.2;
    const pryTip = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.07, 0.038), steelMat);
    pryTip.position.set(0, 0.02, 0);
    pryTip.rotation.z = 0.22;
    g.add(shaft, hook, pryTip);
  } else if (itemId === 'wire_cutters') {
    const yellowGrip = new THREE.MeshStandardMaterial({
      color: 0xd19a22,
      roughness: 0.65,
      metalness: 0.05,
    });
    [-1, 1].forEach((side) => {
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.19, 8), yellowGrip);
      handle.position.set(side * 0.032, 0.09, 0);
      handle.rotation.z = side * -0.18;
      const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.08, 0.014), steelMat);
      jaw.position.set(side * 0.01, 0.22, 0);
      jaw.rotation.z = side * 0.25;
      g.add(handle, jaw);
    });
    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.022, 10), steelMat);
    bolt.rotation.x = Math.PI / 2;
    bolt.position.set(0, 0.18, 0);
    g.add(bolt);
  } else if (itemId === 'safe_key' || itemId === 'padlock_key' || itemId === 'master_key') {
    const keyColor =
      itemId === 'master_key'
        ? 0xe8c55a
        : itemId === 'padlock_key'
        ? 0xc49a3a
        : 0x9c8265;
    const keyMat = new THREE.MeshStandardMaterial({
      color: keyColor,
      roughness: 0.25,
      metalness: 0.92,
    });
    const bow = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.01, 8, 16), keyMat);
    bow.position.y = 0.045;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.17, 8), keyMat);
    shaft.position.y = 0.16;
    const tooth1 = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.018, 0.012), keyMat);
    tooth1.position.set(0.02, 0.225, 0);
    const tooth2 = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.016, 0.012), keyMat);
    tooth2.position.set(0.015, 0.195, 0);
    g.add(bow, shaft, tooth1, tooth2);
  } else if (itemId === 'glass_bottle') {
    const pts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.055, 0.0),
      new THREE.Vector2(0.058, 0.16),
      new THREE.Vector2(0.022, 0.23),
      new THREE.Vector2(0.022, 0.31),
      new THREE.Vector2(0.027, 0.32),
      new THREE.Vector2(0.018, 0.32),
    ];
    const bottleGeo = new THREE.LatheGeometry(pts, 14);
    const bottleMat = new THREE.MeshPhysicalMaterial({
      color: 0x3b6e52,
      roughness: 0.12,
      metalness: 0.05,
      transparent: true,
      opacity: 0.82,
      clearcoat: 1.0,
    });
    const body = new THREE.Mesh(bottleGeo, bottleMat);
    const cork = new THREE.Mesh(
      new THREE.CylinderGeometry(0.017, 0.015, 0.035, 10),
      woodMat
    );
    cork.position.y = 0.325;
    g.add(body, cork);
  } else if (itemId === 'engine_part') {
    const block = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.18), rustedIronMat);
    block.position.y = 0.08;
    for (let c = -1; c <= 1; c++) {
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.09, 10), steelMat);
      cyl.position.set(c * 0.07, 0.18, 0);
      g.add(cyl);
    }
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.012, 6, 12), new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.9 }));
    belt.position.set(0.125, 0.08, 0);
    belt.rotation.y = Math.PI / 2;
    g.add(block, belt);
  } else if (itemId === 'car_battery') {
    const caseMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.65 });
    const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.16), caseMat);
    body.position.y = 0.09;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.245, 0.03, 0.165), redMat);
    cap.position.y = 0.18;
    const term1 = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.04, 8), steelMat);
    term1.position.set(-0.07, 0.21, 0);
    const term2 = term1.clone();
    term2.position.set(0.07, 0.21, 0);
    g.add(body, cap, term1, term2);
  } else if (itemId === 'spark_plug') {
    const ceramic = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.018, 0.11, 10),
      new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.3 })
    );
    ceramic.position.y = 0.09;
    const hex = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.04, 6), steelMat);
    hex.position.y = 0.04;
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.04, 8), steelMat);
    tip.position.y = 0.15;
    g.add(ceramic, hex, tip);
  } else if (itemId === 'gas_can') {
    const jerryMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.45, metalness: 0.25 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.3, 0.15), jerryMat);
    body.position.y = 0.15;
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 0.04), jerryMat);
    handle.position.set(-0.02, 0.32, 0);
    const spout = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.022, 0.12, 8),
      new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.4 })
    );
    spout.position.set(0.1, 0.33, 0);
    spout.rotation.z = -0.5;
    g.add(body, handle, spout);
  } else if (itemId === 'car_key' || itemId === 'heli_key') {
    const fobColor = itemId === 'car_key' ? 0xfacc15 : 0xa855f7;
    const fob = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.09, 0.024),
      new THREE.MeshStandardMaterial({ color: fobColor, roughness: 0.35, metalness: 0.3 })
    );
    fob.position.y = 0.05;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.11, 0.008), steelMat);
    blade.position.y = 0.15;
    g.add(fob, blade);
  } else if (itemId === 'bolt_cutters') {
    const redHandle = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.6 });
    [-1, 1].forEach((side) => {
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.34, 8), redHandle);
      arm.position.set(side * 0.04, 0.17, 0);
      arm.rotation.z = side * -0.14;
      const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.1, 0.022), steelMat);
      jaw.position.set(side * 0.018, 0.38, 0);
      jaw.rotation.z = side * 0.25;
      g.add(arm, jaw);
    });
  } else if (itemId === 'door_wheel') {
    const greenIron = new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.45, metalness: 0.72 });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.022, 8, 16), greenIron);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.04;
    for (let s = 0; s < 3; s++) {
      const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.26, 6), greenIron);
      spoke.rotation.z = Math.PI / 2;
      spoke.rotation.y = (s * Math.PI) / 3;
      spoke.position.y = 0.04;
      g.add(spoke);
    }
    g.add(ring);
  } else if (itemId === 'security_keycard') {
    const card = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.08, 0.008),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.3 })
    );
    card.position.y = 0.05;
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.02, 0.01),
      new THREE.MeshStandardMaterial({ color: 0x06b6d4, emissive: 0x0891b2, emissiveIntensity: 0.8 })
    );
    stripe.position.y = 0.07;
    g.add(card, stripe);
  } else if (itemId === 'duct_tape') {
    const roll = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085, 0.085, 0.07, 16),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.38, metalness: 0.2 })
    );
    roll.position.y = 0.04;
    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.045, 0.074, 14),
      new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 })
    );
    core.position.y = 0.04;
    g.add(roll, core);
  } else if (itemId === 'helicopter_rotor') {
    const bladeMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.78 });
    const tipMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.4 });
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.66, 0.018), bladeMat);
    blade.position.y = 0.33;
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.08, 0.02), tipMat);
    tip.position.y = 0.62;
    g.add(blade, tip);
  } else if (itemId === 'heli_manual') {
    const cover = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.04, 0.28),
      new THREE.MeshStandardMaterial({ color: 0xca8a04, roughness: 0.65 })
    );
    cover.position.y = 0.025;
    const pages = new THREE.Mesh(
      new THREE.BoxGeometry(0.2, 0.032, 0.26),
      new THREE.MeshStandardMaterial({ color: 0xfef9c3, roughness: 0.85 })
    );
    pages.position.set(0.008, 0.025, 0);
    g.add(cover, pages);
  }

  g.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) {
      c.castShadow = true;
    }
  });
  return g;
}

export function createBedModel(textures: TextureLibrary): THREE.Group {
  const g = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({
    map: textures.darkWood,
    roughness: 0.78,
    metalness: 0.05,
  });
  const mattressMat = new THREE.MeshStandardMaterial({ color: 0x736b5e, roughness: 0.94 });
  const blanketMat = new THREE.MeshStandardMaterial({ color: 0x452624, roughness: 0.92 });

  const legPositions = [
    [-0.72, -1.05],
    [0.72, -1.05],
    [-0.72, 1.05],
    [0.72, 1.05],
  ];
  legPositions.forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.65, 0.1), frameMat);
    leg.position.set(lx, 0.325, lz);
    leg.castShadow = true;
    leg.receiveShadow = true;
    g.add(leg);
  });

  const headboard = new THREE.Mesh(new THREE.BoxGeometry(1.64, 1.35, 0.1), frameMat);
  headboard.position.set(0, 0.675, -1.1);
  headboard.castShadow = true;
  g.add(headboard);

  const footboard = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.82, 0.09), frameMat);
  footboard.position.set(0, 0.41, 1.1);
  g.add(footboard);

  const base = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.12, 2.2), frameMat);
  base.position.set(0, 0.62, 0);
  base.castShadow = true;
  g.add(base);

  const mattress = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.22, 2.08), mattressMat);
  mattress.position.set(0, 0.78, 0);
  mattress.receiveShadow = true;
  g.add(mattress);

  const blanket = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.24, 1.35), blanketMat);
  blanket.position.set(0, 0.79, 0.35);
  g.add(blanket);

  const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.14, 0.42), mattressMat);
  pillow.position.set(0, 0.94, -0.74);
  g.add(pillow);

  return g;
}

export function createWardrobeModel(textures: TextureLibrary): {
  group: THREE.Group;
  doorPivot: THREE.Group;
} {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.darkWood,
    roughness: 0.74,
    metalness: 0.06,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xa68942,
    roughness: 0.35,
    metalness: 0.85,
  });

  const back = new THREE.Mesh(new THREE.BoxGeometry(1.25, 2.25, 0.08), woodMat);
  back.position.set(0, 1.125, -0.46);
  const left = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.25, 0.96), woodMat);
  left.position.set(-0.585, 1.125, 0);
  const right = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.25, 0.96), woodMat);
  right.position.set(0.585, 1.125, 0);
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.1, 1.04), woodMat);
  top.position.set(0, 2.25, 0);
  const bottom = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.08, 0.96), woodMat);
  bottom.position.set(0, 0.04, 0);

  group.add(back, left, right, top, bottom);

  const doorPivot = new THREE.Group();
  doorPivot.position.set(-0.54, 0.08, 0.48);
  const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(1.08, 2.1, 0.06), woodMat);
  doorPanel.position.set(0.54, 1.05, 0);
  doorPanel.castShadow = true;
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), brassMat);
  knob.position.set(0.98, 1.02, 0.05);
  doorPivot.add(doorPanel, knob);
  group.add(doorPivot);

  group.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) {
      c.castShadow = true;
      c.receiveShadow = true;
    }
  });

  return { group, doorPivot };
}

export function createSafeModel(): {
  group: THREE.Group;
  doorPivot: THREE.Group;
} {
  const group = new THREE.Group();
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x2b2f33,
    roughness: 0.48,
    metalness: 0.82,
  });
  const dialMat = new THREE.MeshStandardMaterial({
    color: 0xc2b280,
    roughness: 0.3,
    metalness: 0.9,
  });

  const back = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.05, 0.08), ironMat);
  back.position.set(0, 0.525, -0.4);
  const left = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.05, 0.8), ironMat);
  left.position.set(-0.435, 0.525, 0);
  const right = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.05, 0.8), ironMat);
  right.position.set(0.435, 0.525, 0);
  const top = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.08, 0.8), ironMat);
  top.position.set(0, 1.01, 0);
  const bottom = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.08, 0.8), ironMat);
  bottom.position.set(0, 0.04, 0);
  group.add(back, left, right, top, bottom);

  const doorPivot = new THREE.Group();
  doorPivot.position.set(-0.4, 0.08, 0.4);
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.89, 0.07), ironMat);
  door.position.set(0.4, 0.445, 0);
  const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.04, 14), dialMat);
  dial.rotation.x = Math.PI / 2;
  dial.position.set(0.45, 0.48, 0.05);
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.035, 0.05), dialMat);
  handle.position.set(0.66, 0.48, 0.05);
  doorPivot.add(door, dial, handle);
  group.add(doorPivot);

  return { group, doorPivot };
}

export function createFuseBoxModel(): {
  group: THREE.Group;
  wireMesh: THREE.Mesh;
  ledMat: THREE.MeshStandardMaterial;
} {
  const group = new THREE.Group();
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0x3b4045,
    roughness: 0.45,
    metalness: 0.8,
  });
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.78, 0.18), metalMat);
  box.position.y = 0.39;
  const trim = new THREE.Mesh(
    new THREE.BoxGeometry(0.54, 0.68, 0.04),
    new THREE.MeshStandardMaterial({ color: 0x222629, roughness: 0.6, metalness: 0.5 })
  );
  trim.position.set(0, 0.39, 0.09);

  const wireMat = new THREE.MeshStandardMaterial({
    color: 0xb91c1c,
    roughness: 0.4,
    metalness: 0.1,
  });
  const wireMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.48, 8), wireMat);
  wireMesh.position.set(-0.1, 0.39, 0.125);

  const ledMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 2.2,
    roughness: 0.2,
  });
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 10), ledMat);
  led.position.set(0.14, 0.58, 0.12);

  group.add(box, trim, wireMesh, led);
  return { group, wireMesh, ledMat };
}

export function createVentHatchModel(): {
  group: THREE.Group;
  coverMesh: THREE.Group;
} {
  const group = new THREE.Group();
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x3c4043,
    roughness: 0.52,
    metalness: 0.84,
  });
  const cavity = new THREE.Mesh(
    new THREE.BoxGeometry(0.7, 0.7, 0.22),
    new THREE.MeshStandardMaterial({ color: 0x0b0c0d, roughness: 0.95 })
  );
  group.add(cavity);

  const coverMesh = new THREE.Group();
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.74, 0.06), ironMat);
  plate.position.z = 0.12;
  coverMesh.add(plate);
  // Slats & corner bolts (needs Wrench!)
  for (let i = -2; i <= 2; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.04, 0.03), ironMat);
    slat.position.set(0, i * 0.11, 0.15);
    coverMesh.add(slat);
  }
  const boltMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, metalness: 0.9, roughness: 0.25 });
  [
    [-0.3, 0.3],
    [0.3, 0.3],
    [-0.3, -0.3],
    [0.3, -0.3],
  ].forEach(([bx, by]) => {
    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.04, 6), boltMat);
    bolt.rotation.x = Math.PI / 2;
    bolt.position.set(bx, by, 0.16);
    coverMesh.add(bolt);
  });
  group.add(coverMesh);
  return { group, coverMesh };
}

export function createBreakerPanelModel(): {
  group: THREE.Group;
  ledMat: THREE.MeshStandardMaterial;
  fuseSlotMesh: THREE.Mesh;
} {
  const group = new THREE.Group();
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0x2d333b,
    roughness: 0.45,
    metalness: 0.82,
  });
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.62, 0.14), metalMat);
  box.position.y = 0.31;
  const fuseSlotMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032, 0.032, 0.16, 10),
    new THREE.MeshStandardMaterial({ color: 0x60a5fa, emissive: 0x2563eb, emissiveIntensity: 0.8 })
  );
  fuseSlotMesh.position.set(0, 0.26, 0.08);
  fuseSlotMesh.visible = false;

  const ledMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity: 2.0,
  });
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 10), ledMat);
  led.position.set(0.11, 0.5, 0.08);
  group.add(box, fuseSlotMesh, led);
  return { group, ledMat, fuseSlotMesh };
}

export function createBearTrapModel(): {
  group: THREE.Group;
  jawLeft: THREE.Mesh;
  jawRight: THREE.Mesh;
} {
  const group = new THREE.Group();
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x3d3835,
    roughness: 0.55,
    metalness: 0.85,
  });
  const basePlate = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.025, 12), ironMat);
  basePlate.position.y = 0.015;
  const trigger = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.09, 0.035, 10),
    new THREE.MeshStandardMaterial({ color: 0x73201b, roughness: 0.6, metalness: 0.5 })
  );
  trigger.position.y = 0.03;

  const jawGeo = new THREE.TorusGeometry(0.22, 0.02, 6, 12, Math.PI);
  const jawLeft = new THREE.Mesh(jawGeo, ironMat);
  jawLeft.rotation.x = Math.PI / 2;
  jawLeft.position.y = 0.04;
  const jawRight = new THREE.Mesh(jawGeo, ironMat);
  jawRight.rotation.x = -Math.PI / 2;
  jawRight.rotation.z = Math.PI;
  jawRight.position.y = 0.04;

  group.add(basePlate, trigger, jawLeft, jawRight);
  return { group, jawLeft, jawRight };
}

export function createDeskWithDrawer(textures: TextureLibrary): {
  group: THREE.Group;
  drawerGroup: THREE.Group;
} {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.darkWood,
    roughness: 0.72,
    metalness: 0.06,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0x9c8243,
    roughness: 0.35,
    metalness: 0.85,
  });

  const top = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 0.8), woodMat);
  top.position.set(0, 0.78, 0);
  top.castShadow = true;
  top.receiveShadow = true;
  group.add(top);

  [
    [-0.66, -0.32],
    [0.66, -0.32],
    [-0.66, 0.32],
    [0.66, 0.32],
  ].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.74, 0.08), woodMat);
    leg.position.set(lx, 0.37, lz);
    leg.castShadow = true;
    group.add(leg);
  });

  const housing = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.24, 0.72), woodMat);
  housing.position.set(0.32, 0.62, 0);
  group.add(housing);

  const drawerGroup = new THREE.Group();
  drawerGroup.position.set(0.32, 0.62, 0.04);
  const drawerFront = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.18, 0.64), woodMat);
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.03, 0.05), brassMat);
  handle.position.set(0, 0, 0.34);
  drawerGroup.add(drawerFront, handle);
  group.add(drawerGroup);

  return { group, drawerGroup };
}

export function createCarModel(textures: TextureLibrary): {
  group: THREE.Group;
  hoodPivot: THREE.Group;
  headlightMat: THREE.MeshStandardMaterial;
  engineSlotMesh: THREE.Mesh;
  batterySlotMesh: THREE.Mesh;
  sparkSlotMesh: THREE.Mesh;
} {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    map: textures.crateWood,
    color: 0x5c362e,
    roughness: 0.62,
    metalness: 0.45,
  });
  const chassisMat = new THREE.MeshStandardMaterial({
    color: 0x1a1a1c,
    roughness: 0.85,
    metalness: 0.3,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xa1a1aa,
    roughness: 0.22,
    metalness: 0.92,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x263545,
    roughness: 0.15,
    metalness: 0.2,
    transparent: true,
    opacity: 0.65,
  });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x111113, roughness: 0.92 });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0x9ca3af,
    emissive: 0x000000,
    emissiveIntensity: 0,
    roughness: 0.2,
  });

  // Lower hull + cabin (car faces -Z toward garage door)
  const hull = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.72, 4.2), bodyMat);
  hull.position.set(0, 0.62, 0);
  hull.castShadow = true;
  hull.receiveShadow = true;
  group.add(hull);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.64, 2.05), bodyMat);
  cabin.position.set(0, 1.28, 0.35);
  cabin.castShadow = true;
  group.add(cabin);

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.52, 0.08), glassMat);
  windshield.position.set(0, 1.24, -0.68);
  windshield.rotation.x = 0.28;
  group.add(windshield);

  // Rear & Front bumpers
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.16, 0.14), chromeMat);
  frontBumper.position.set(0, 0.38, -2.14);
  const rearBumper = frontBumper.clone();
  rearBumper.position.z = 2.14;
  group.add(frontBumper, rearBumper);

  // Headlights
  [-0.68, 0.68].forEach((hx) => {
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 12), headlightMat);
    lamp.rotation.x = Math.PI / 2;
    lamp.position.set(hx, 0.72, -2.1);
    group.add(lamp);
  });

  // 4 Wheels
  [
    [-0.96, -1.3],
    [0.96, -1.3],
    [-0.96, 1.3],
    [0.96, 1.3],
  ].forEach(([wx, wz]) => {
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.24, 16), tireMat);
    tire.rotation.z = Math.PI / 2;
    tire.position.set(wx, 0.36, wz);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.26, 12), chromeMat);
    hub.rotation.z = Math.PI / 2;
    hub.position.set(wx, 0.36, wz);
    group.add(tire, hub);
  });

  // Engine Bay Cavity + Installed Part Visuals
  const bay = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.28, 1.1), chassisMat);
  bay.position.set(0, 0.88, -1.35);
  group.add(bay);

  const engineSlotMesh = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.34, 0.45), chromeMat);
  engineSlotMesh.position.set(0, 0.98, -1.35);
  engineSlotMesh.visible = false;

  const batterySlotMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.26, 0.22),
    new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.4 })
  );
  batterySlotMesh.position.set(-0.5, 0.98, -1.25);
  batterySlotMesh.visible = false;

  const sparkSlotMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.04, 0.22, 8),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.2 })
  );
  sparkSlotMesh.position.set(0.45, 1.02, -1.45);
  sparkSlotMesh.visible = false;
  group.add(engineSlotMesh, batterySlotMesh, sparkSlotMesh);

  // Hinged Hood
  const hoodPivot = new THREE.Group();
  hoodPivot.position.set(0, 0.98, -0.78);
  const hoodLeaf = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.07, 1.25), bodyMat);
  hoodLeaf.position.set(0, 0, -0.62);
  hoodPivot.add(hoodLeaf);
  hoodPivot.rotation.x = 0.65; // Open so player sees missing engine bay!
  group.add(hoodPivot);

  return { group, hoodPivot, headlightMat, engineSlotMesh, batterySlotMesh, sparkSlotMesh };
}

export function createMetalDoorModel(): {
  group: THREE.Group;
  doorPivot: THREE.Group;
  chainGroup: THREE.Group;
  wheelMesh: THREE.Group;
  ledMat: THREE.MeshStandardMaterial;
} {
  const group = new THREE.Group();
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.42,
    metalness: 0.88,
  });
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.55,
    metalness: 0.82,
  });

  // Bunker frame
  const leftPost = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.55, 0.34), frameMat);
  leftPost.position.set(-1.12, 1.275, 0);
  const rightPost = leftPost.clone();
  rightPost.position.x = 1.12;
  const header = new THREE.Mesh(new THREE.BoxGeometry(2.48, 0.24, 0.34), frameMat);
  header.position.set(0, 2.48, 0);
  group.add(leftPost, rightPost, header);

  const doorPivot = new THREE.Group();
  doorPivot.position.set(-1.0, 0, 0);
  const plate = new THREE.Mesh(new THREE.BoxGeometry(2.0, 2.38, 0.16), steelMat);
  plate.position.set(1.0, 1.19, 0);
  doorPivot.add(plate);

  // Hazard warning bar across steel door
  const bar = new THREE.Mesh(
    new THREE.BoxGeometry(1.9, 0.14, 0.19),
    new THREE.MeshStandardMaterial({ color: 0xca8a04, roughness: 0.5 })
  );
  bar.position.set(1.0, 1.38, 0);
  doorPivot.add(bar);

  // Valve Wheel (hidden until installed!)
  const wheelMesh = new THREE.Group();
  wheelMesh.position.set(1.45, 1.15, -0.14);
  const wheelRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.18, 0.028, 8, 16),
    new THREE.MeshStandardMaterial({ color: 0x65a30d, metalness: 0.7, roughness: 0.4 })
  );
  wheelMesh.add(wheelRing);
  wheelMesh.visible = false;
  doorPivot.add(wheelMesh);

  // Heavy Chain Lock (visible until Bolt Cutters cut it!)
  const chainGroup = new THREE.Group();
  const chainBar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032, 0.032, 1.5, 8),
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.9, roughness: 0.3 })
  );
  chainBar.rotation.z = Math.PI / 2;
  chainBar.position.set(1.0, 1.0, -0.14);
  chainGroup.add(chainBar);
  doorPivot.add(chainGroup);

  group.add(doorPivot);

  // Electronic Card Reader + LED
  const scanner = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.34, 0.12), frameMat);
  scanner.position.set(1.16, 1.4, -0.16);
  const ledMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 2.2,
  });
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 10), ledMat);
  led.position.set(1.16, 1.5, -0.22);
  group.add(scanner, led);

  return { group, doorPivot, chainGroup, wheelMesh, ledMat };
}

export function createHelicopterModel(): {
  group: THREE.Group;
  rotorGroup: THREE.Group;
  tapeMesh: THREE.Mesh;
  beaconMat: THREE.MeshStandardMaterial;
} {
  const group = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.46,
    metalness: 0.68,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0xb91c1c,
    roughness: 0.5,
    metalness: 0.35,
  });
  const canopyMat = new THREE.MeshStandardMaterial({
    color: 0x1e3a5f,
    roughness: 0.15,
    metalness: 0.25,
    transparent: true,
    opacity: 0.72,
  });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.88, roughness: 0.3 });

  // Painted Concrete Helipad Slab
  const padSlab = new THREE.Mesh(
    new THREE.CylinderGeometry(3.4, 3.5, 0.08, 24),
    new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.9 })
  );
  padSlab.position.y = 0.04;
  group.add(padSlab);

  const hMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.75 });
  const hLeft = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.02, 1.8), hMat);
  hLeft.position.set(-0.65, 0.09, 0);
  const hRight = hLeft.clone();
  hRight.position.x = 0.65;
  const hBar = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.02, 0.24), hMat);
  hBar.position.set(0, 0.09, 0);
  group.add(hLeft, hRight, hBar);

  // Landing Skids
  [-0.85, 0.85].forEach((sx) => {
    const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 3.2, 10), metalMat);
    skid.rotation.x = Math.PI / 2;
    skid.position.set(sx, 0.16, 0);
    const strut1 = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.55, 8), metalMat);
    strut1.position.set(sx * 0.85, 0.38, -0.7);
    strut1.rotation.z = sx > 0 ? 0.25 : -0.25;
    const strut2 = strut1.clone();
    strut2.position.z = 0.7;
    group.add(skid, strut1, strut2);
  });

  // Main Cabin Fuselage
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.38, 2.75), hullMat);
  cabin.position.set(0, 1.25, 0);
  cabin.castShadow = true;
  group.add(cabin);

  const cockpit = new THREE.Mesh(new THREE.SphereGeometry(0.84, 14, 12), canopyMat);
  cockpit.scale.set(1.0, 0.78, 1.15);
  cockpit.position.set(0, 1.24, -1.22);
  group.add(cockpit);

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.22, 2.65), accentMat);
  stripe.position.set(0, 1.12, 0);
  group.add(stripe);

  // Tail Boom + Fin + Tail Rotor
  const tailBoom = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.28, 3.2, 10), hullMat);
  tailBoom.rotation.x = Math.PI / 2;
  tailBoom.position.set(0, 1.48, 2.75);
  const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.85, 0.45), accentMat);
  tailFin.position.set(0, 1.85, 4.15);
  const tailRotor = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.9, 0.1), metalMat);
  tailRotor.position.set(0.18, 1.75, 4.25);
  group.add(tailBoom, tailFin, tailRotor);

  // Duct Tape Patch on Fuel Line (hidden until Duct Tape applied)
  const tapeMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.14, 0.32),
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.4 })
  );
  tapeMesh.position.set(0.9, 1.05, 0.55);
  tapeMesh.visible = false;
  group.add(tapeMesh);

  // Main Rotor Hub + Detachable Blades (visible when rotor installed)
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.38, 12), metalMat);
  mast.position.set(0, 2.08, 0);
  group.add(mast);

  const rotorGroup = new THREE.Group();
  rotorGroup.position.set(0, 2.28, 0);
  const blade1 = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.04, 0.22), metalMat);
  const blade2 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 5.2), metalMat);
  rotorGroup.add(blade1, blade2);
  rotorGroup.visible = false;
  group.add(rotorGroup);

  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.8,
  });
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 10), beaconMat);
  beacon.position.set(0, 2.34, 4.2);
  group.add(beacon);

  return { group, rotorGroup, tapeMesh, beaconMat };
}

