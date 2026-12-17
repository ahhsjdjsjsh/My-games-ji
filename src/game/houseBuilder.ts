import * as THREE from 'three';
import {
  createBearTrapModel,
  createBedModel,
  createBreakerPanelModel,
  createCarModel,
  createDeskWithDrawer,
  createFuseBoxModel,
  createHelicopterModel,
  createItemModel,
  createMetalDoorModel,
  createSafeModel,
  createVentHatchModel,
  createWardrobeModel,
} from './models';
import { TextureLibrary } from './textures';
import { BoxCollider, ItemId, StairVolume } from './types';

export interface NavNode {
  id: number;
  pos: THREE.Vector3;
  floor: number;
  neighbors: number[];
  room: string;
}

export interface DoorEntity {
  id: string;
  label: string;
  pivot: THREE.Group;
  colliderIndex: number;
  isOpen: boolean;
  targetAngle: number;
  currentAngle: number;
  closedCollider: BoxCollider;
  floor: number;
  interactMesh: THREE.Mesh;
}

export interface HidingSpot {
  id: string;
  label: string;
  type: 'bed' | 'wardrobe';
  hidePos: THREE.Vector3;
  hideYaw: number;
  exitPos: THREE.Vector3;
  doorPivot?: THREE.Group;
  interactMesh: THREE.Mesh;
}

export interface WorldItem {
  id: string;
  itemId: ItemId;
  mesh: THREE.Group;
  position: THREE.Vector3;
  collected: boolean;
  hiddenInContainer?: string;
}

export interface InteractiveProp {
  id: string;
  kind:
    | 'drawer_desk'
    | 'drawer_nightstand'
    | 'boarded_cupboard'
    | 'nailed_crate'
    | 'safe'
    | 'fuse_box'
    | 'wrench_vent'
    | 'foyer_breaker'
    | 'radio'
    | 'front_door'
    | 'escape_car'
    | 'escape_metal_door'
    | 'escape_helicopter';
  mesh: THREE.Object3D;
  interactMesh: THREE.Mesh;
  worldPos: THREE.Vector3;
  used: boolean;
  extra?: {
    drawerGroup?: THREE.Group;
    doorPivot?: THREE.Group;
    boards?: THREE.Mesh[];
    plankMesh?: THREE.Mesh;
    padlockGroup?: THREE.Group;
    wireLedMat?: THREE.MeshStandardMaterial;
    doorWireLedMat?: THREE.MeshStandardMaterial;
    wireMesh?: THREE.Mesh;
    frontDoorPivot?: THREE.Group;
    coverMesh?: THREE.Group;
    breakerLedMat?: THREE.MeshStandardMaterial;
    fuseSlotMesh?: THREE.Mesh;
    // Car Escape extras
    hoodPivot?: THREE.Group;
    headlightMat?: THREE.MeshStandardMaterial;
    engineSlotMesh?: THREE.Mesh;
    batterySlotMesh?: THREE.Mesh;
    sparkSlotMesh?: THREE.Mesh;
    // Metal Door Escape extras
    metalDoorPivot?: THREE.Group;
    chainGroup?: THREE.Group;
    wheelMesh?: THREE.Group;
    metalLedMat?: THREE.MeshStandardMaterial;
    // Helicopter Escape extras
    rotorGroup?: THREE.Group;
    tapeMesh?: THREE.Mesh;
    beaconMat?: THREE.MeshStandardMaterial;
  };
}

export interface BearTrapEntity {
  id: string;
  group: THREE.Group;
  jawLeft: THREE.Mesh;
  jawRight: THREE.Mesh;
  pos: THREE.Vector3;
  triggered: boolean;
  resetTimer: number;
}

export interface CreakyZone {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  floorY: number;
}

export interface RoomZone {
  name: string;
  floor: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface HouseWorld {
  group: THREE.Group;
  colliders: BoxCollider[];
  stairs: StairVolume[];
  doors: DoorEntity[];
  hidingSpots: HidingSpot[];
  items: WorldItem[];
  props: InteractiveProp[];
  bearTraps: BearTrapEntity[];
  creakyZones: CreakyZone[];
  roomZones: RoomZone[];
  navNodes: NavNode[];
  flickerLights: { light: THREE.PointLight; baseIntensity: number; seed: number }[];
  interactables: THREE.Object3D[];
}

export function buildHouseWorld(
  textures: TextureLibrary,
  isSoftwareGl: boolean
): HouseWorld {
  const group = new THREE.Group();
  const colliders: BoxCollider[] = [];
  const stairs: StairVolume[] = [];
  const doors: DoorEntity[] = [];
  const hidingSpots: HidingSpot[] = [];
  const items: WorldItem[] = [];
  const props: InteractiveProp[] = [];
  const bearTraps: BearTrapEntity[] = [];
  const creakyZones: CreakyZone[] = [];
  const flickerLights: { light: THREE.PointLight; baseIntensity: number; seed: number }[] = [];
  const interactables: THREE.Object3D[] = [];

  const floorWoodMat = new THREE.MeshStandardMaterial({
    map: textures.woodFloor,
    roughness: 0.84,
    metalness: 0.04,
  });
  const wallPaperMat = new THREE.MeshStandardMaterial({
    map: textures.wallpaper,
    roughness: 0.9,
    metalness: 0.02,
  });
  const darkWoodMat = new THREE.MeshStandardMaterial({
    map: textures.darkWood,
    roughness: 0.72,
    metalness: 0.06,
  });
  const ceilingMat = new THREE.MeshStandardMaterial({
    map: textures.ceilingPlaster,
    roughness: 0.95,
  });
  const basementWallMat = new THREE.MeshStandardMaterial({
    map: textures.basementWall,
    roughness: 0.92,
    metalness: 0.04,
  });
  const basementFloorMat = new THREE.MeshStandardMaterial({
    map: textures.basementFloor,
    roughness: 0.9,
    metalness: 0.05,
  });
  const crateMat = new THREE.MeshStandardMaterial({
    map: textures.crateWood,
    roughness: 0.82,
    metalness: 0.04,
  });
  const frontDoorMat = new THREE.MeshStandardMaterial({
    map: textures.frontDoor,
    roughness: 0.76,
    metalness: 0.08,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc29b38,
    roughness: 0.3,
    metalness: 0.88,
  });

  const addBox = (
    minX: number,
    maxX: number,
    minY: number,
    maxY: number,
    minZ: number,
    maxZ: number,
    mat: THREE.Material,
    collide = true,
    receiveShadow = true,
    castShadow = false
  ): THREE.Mesh => {
    const sx = maxX - minX;
    const sy = maxY - minY;
    const sz = maxZ - minZ;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat);
    mesh.position.set((minX + maxX) / 2, (minY + maxY) / 2, (minZ + maxZ) / 2);
    mesh.receiveShadow = receiveShadow;
    mesh.castShadow = castShadow && !isSoftwareGl;
    group.add(mesh);
    if (collide) {
      colliders.push({ minX, maxX, minY, maxY, minZ, maxZ });
    }
    return mesh;
  };

  // =========================================================================
  // 1. FLOOR SLABS & CEILINGS
  // =========================================================================
  // Basement + Garage Slab
  addBox(-12, 12, -3.8, -3.6, -6, 10, basementFloorMat, true, true, false);

  addBox(-12, 8.6, -0.2, 0.0, -10, 10, floorWoodMat, true, true, false);
  addBox(8.6, 12, -0.2, 0.0, -10, 1.5, floorWoodMat, true, true, false);
  addBox(8.6, 12, -0.2, 0.0, 8.8, 10, floorWoodMat, true, true, false);
  addBox(11.6, 12, -0.2, 0.0, 1.5, 8.8, floorWoodMat, true, true, false);

  addBox(-12, 1.0, 3.2, 3.4, -10, 10, floorWoodMat, true, true, false);
  addBox(4.0, 12, 3.2, 3.4, -10, 10, floorWoodMat, true, true, false);
  addBox(1.0, 4.0, 3.2, 3.4, -10, -2.0, floorWoodMat, true, true, false);
  addBox(1.0, 4.0, 3.2, 3.4, 5.5, 10, floorWoodMat, true, true, false);

  // Floor 2 Ceiling / Floor 3 Rooftop Helipad Slab (open at x:5.8..8.2, z:1.6..8.4 for roof stairs)
  addBox(-12, 5.8, 6.6, 6.85, -10, 10, ceilingMat, true, true, false);
  addBox(8.2, 12, 6.6, 6.85, -10, 10, ceilingMat, true, true, false);
  addBox(5.8, 8.2, 6.6, 6.85, -10, 1.6, ceilingMat, true, true, false);
  addBox(5.8, 8.2, 6.6, 6.85, 8.4, 10, ceilingMat, true, true, false);

  // =========================================================================
  // 1B. EXTERIOR FRONT PORCH, DRIVEWAY & DEAD FOREST (visible when escaping!)
  // =========================================================================
  const groundExtMat = new THREE.MeshStandardMaterial({ color: 0x131712, roughness: 0.96 });
  const extGround = new THREE.Mesh(new THREE.PlaneGeometry(90, 60), groundExtMat);
  extGround.rotation.x = -Math.PI / 2;
  extGround.position.set(0, -0.18, -32);
  group.add(extGround);

  // Front Wooden Porch
  addBox(-3.5, 3.5, -0.18, -0.02, -13.0, -10.0, darkWoodMat, false);
  // Porch Columns
  addBox(-2.8, -2.55, 0, 3.2, -12.8, -12.55, darkWoodMat, false);
  addBox(2.55, 2.8, 0, 3.2, -12.8, -12.55, darkWoodMat, false);
  addBox(-3.6, 3.6, 3.1, 3.35, -13.1, -10.0, darkWoodMat, false);
  // Moonlit gravel path & twisted trees outside
  const pathMat = new THREE.MeshStandardMaterial({ color: 0x262624, roughness: 0.94 });
  const gravelPath = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 26), pathMat);
  gravelPath.rotation.x = -Math.PI / 2;
  gravelPath.position.set(0, -0.16, -26);
  group.add(gravelPath);

  for (let t = 0; t < 10; t++) {
    const tx = (t % 2 === 0 ? -1 : 1) * (4.5 + (t * 2.1) % 10);
    const tz = -15 - t * 2.8;
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.28, 4.8, 7),
      darkWoodMat
    );
    trunk.position.set(tx, 2.2, tz);
    trunk.rotation.z = (t % 2 === 0 ? 1 : -1) * 0.08;
    group.add(trunk);
  }

  // =========================================================================
  // 2. STAIRCASES
  // =========================================================================
  const buildStairs = (
    minX: number,
    maxX: number,
    zStart: number,
    yStart: number,
    zEnd: number,
    yEnd: number,
    steps: number,
    mat: THREE.Material
  ) => {
    const width = maxX - minX;
    const cx = (minX + maxX) / 2;
    const dz = (zEnd - zStart) / steps;
    const dy = (yEnd - yStart) / steps;
    for (let i = 0; i < steps; i++) {
      const stepY = yStart + (i + 0.5) * dy;
      const stepZ = zStart + (i + 0.5) * dz;
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(width, Math.abs(dy) + 0.14, Math.abs(dz) + 0.04),
        mat
      );
      mesh.position.set(cx, stepY - 0.04, stepZ);
      mesh.receiveShadow = true;
      group.add(mesh);
    }
    stairs.push({
      minX,
      maxX,
      minZ: Math.min(zStart, zEnd),
      maxZ: Math.max(zStart, zEnd),
      zStart,
      yStart,
      zEnd,
      yEnd,
    });
  };

  buildStairs(1.1, 3.9, 5.5, 0.0, -2.0, 3.4, 16, darkWoodMat);
  addBox(0.95, 1.1, 3.4, 4.35, -2.0, 5.5, darkWoodMat, true);
  addBox(1.0, 4.0, 3.4, 4.35, 5.4, 5.55, darkWoodMat, true);
  addBox(1.0, 4.0, 0.0, 2.5, -2.0, 2.6, wallPaperMat, true);

  buildStairs(8.8, 11.4, 1.5, 0.0, 8.5, -3.6, 16, basementWallMat);
  addBox(8.6, 8.78, 0.0, 1.05, 1.5, 8.85, darkWoodMat, true);
  addBox(8.6, 11.6, 0.0, 1.05, 8.7, 8.88, darkWoodMat, true);

  // Floor 2 Attic -> Floor 3 Rooftop Helipad Stairs
  buildStairs(5.9, 8.1, 1.6, 3.4, 8.4, 6.8, 16, darkWoodMat);
  addBox(5.75, 5.9, 6.8, 7.85, 1.6, 8.4, darkWoodMat, true);
  addBox(8.1, 8.25, 6.8, 7.85, 1.6, 8.4, darkWoodMat, true);
  addBox(5.75, 8.25, 6.8, 7.85, 1.5, 1.65, darkWoodMat, true);

  // =========================================================================
  // 3. WALLS & DOORWAYS
  // =========================================================================
  const T = 0.24;
  const addWallSegment = (
    x1: number,
    x2: number,
    z1: number,
    z2: number,
    y1: number,
    y2: number,
    mat: THREE.Material
  ) => addBox(x1, x2, y1, y2, z1, z2, mat, true, true, false);

  // Floor 2
  addWallSegment(-12, 12, -10 - T / 2, -10 + T / 2, 3.4, 6.6, wallPaperMat);
  addWallSegment(-12, 12, 10 - T / 2, 10 + T / 2, 3.4, 6.6, wallPaperMat);
  addWallSegment(-12 - T / 2, -12 + T / 2, -10, 10, 3.4, 6.6, wallPaperMat);
  addWallSegment(12 - T / 2, 12 + T / 2, -10, 10, 3.4, 6.6, wallPaperMat);

  addWallSegment(-12, -3, -1 - T / 2, -1 + T / 2, 3.4, 6.6, wallPaperMat);
  addWallSegment(-3 - T / 2, -3 + T / 2, -10, -5.9, 3.4, 6.6, wallPaperMat);
  addWallSegment(-3 - T / 2, -3 + T / 2, -5.9, -4.1, 5.65, 6.6, wallPaperMat);
  addWallSegment(-3 - T / 2, -3 + T / 2, -4.1, 5.1, 3.4, 6.6, wallPaperMat);
  addWallSegment(-3 - T / 2, -3 + T / 2, 5.1, 6.9, 5.65, 6.6, wallPaperMat);
  addWallSegment(-3 - T / 2, -3 + T / 2, 6.9, 10, 3.4, 6.6, wallPaperMat);

  addWallSegment(4, 12, 1 - T / 2, 1 + T / 2, 3.4, 6.6, wallPaperMat);
  addWallSegment(4 - T / 2, 4 + T / 2, -10, -7.9, 3.4, 6.6, wallPaperMat);
  addWallSegment(4 - T / 2, 4 + T / 2, -7.9, -6.1, 5.65, 6.6, wallPaperMat);
  addWallSegment(4 - T / 2, 4 + T / 2, -6.1, 6.1, 3.4, 6.6, wallPaperMat);
  addWallSegment(4 - T / 2, 4 + T / 2, 6.1, 7.9, 5.65, 6.6, wallPaperMat);
  addWallSegment(4 - T / 2, 4 + T / 2, 7.9, 10, 3.4, 6.6, wallPaperMat);

  // Floor 1
  addWallSegment(-12, -1.1, -10 - T / 2, -10 + T / 2, 0.0, 3.2, wallPaperMat);
  addWallSegment(-1.1, 1.1, -10 - T / 2, -10 + T / 2, 2.45, 3.2, wallPaperMat);
  addWallSegment(1.1, 12, -10 - T / 2, -10 + T / 2, 0.0, 3.2, wallPaperMat);
  addWallSegment(-12, 12, 10 - T / 2, 10 + T / 2, 0.0, 3.2, wallPaperMat);
  addWallSegment(-12 - T / 2, -12 + T / 2, -10, 10, 0.0, 3.2, wallPaperMat);
  addWallSegment(12 - T / 2, 12 + T / 2, -10, 10, 0.0, 3.2, wallPaperMat);

  addWallSegment(-3 - T / 2, -3 + T / 2, -10, -5.9, 0.0, 3.2, wallPaperMat);
  addWallSegment(-3 - T / 2, -3 + T / 2, -5.9, -4.1, 2.25, 3.2, wallPaperMat);
  addWallSegment(-3 - T / 2, -3 + T / 2, -4.1, 4.1, 0.0, 3.2, wallPaperMat);
  addWallSegment(-3 - T / 2, -3 + T / 2, 4.1, 5.9, 2.25, 3.2, wallPaperMat);
  addWallSegment(-3 - T / 2, -3 + T / 2, 5.9, 10, 0.0, 3.2, wallPaperMat);

  addWallSegment(4 - T / 2, 4 + T / 2, -10, -5.9, 0.0, 3.2, wallPaperMat);
  addWallSegment(4 - T / 2, 4 + T / 2, -5.9, -4.1, 2.25, 3.2, wallPaperMat);
  addWallSegment(4 - T / 2, 4 + T / 2, -4.1, 6.1, 0.0, 3.2, wallPaperMat);
  addWallSegment(4 - T / 2, 4 + T / 2, 6.1, 7.9, 2.25, 3.2, wallPaperMat);
  addWallSegment(4 - T / 2, 4 + T / 2, 7.9, 10, 0.0, 3.2, wallPaperMat);

  addWallSegment(8.6, 9.2, 1.5 - T / 2, 1.5 + T / 2, 0.0, 3.2, wallPaperMat);
  addWallSegment(9.2, 11.0, 1.5 - T / 2, 1.5 + T / 2, 2.25, 3.2, wallPaperMat);
  addWallSegment(11.0, 12.0, 1.5 - T / 2, 1.5 + T / 2, 0.0, 3.2, wallPaperMat);

  // Basement + Car Garage Walls
  addWallSegment(-12, 12, -6 - T / 2, -6 + T / 2, -3.6, -0.2, basementWallMat);
  addWallSegment(-12, 12, 10 - T / 2, 10 + T / 2, -3.6, -0.2, basementWallMat);
  addWallSegment(-12 - T / 2, -12 + T / 2, -6, 10, -3.6, -0.2, basementWallMat);
  addWallSegment(12 - T / 2, 12 + T / 2, -6, 10, -3.6, -0.2, basementWallMat);
  // Divider between Basement Cellar & Car Garage with open archway at z=1.5..4.5
  addWallSegment(-6 - T / 2, -6 + T / 2, -6, 1.5, -3.6, -0.2, basementWallMat);
  addWallSegment(-6 - T / 2, -6 + T / 2, 1.5, 4.5, -1.1, -0.2, basementWallMat);
  addWallSegment(-6 - T / 2, -6 + T / 2, 4.5, 10, -3.6, -0.2, basementWallMat);
  addWallSegment(1.0, 3.0, 0.5, 2.5, -3.6, -0.2, basementWallMat);

  // Rooftop Perimeter Parapet Walls
  addWallSegment(-12, 12, -10 - T / 2, -10 + T / 2, 6.8, 7.9, basementWallMat);
  addWallSegment(-12, 12, 10 - T / 2, 10 + T / 2, 6.8, 7.9, basementWallMat);
  addWallSegment(-12 - T / 2, -12 + T / 2, -10, 10, 6.8, 7.9, basementWallMat);
  addWallSegment(12 - T / 2, 12 + T / 2, -10, 10, 6.8, 7.9, basementWallMat);

  // =========================================================================
  // 4. INTERACTIVE HINGED DOORS
  // =========================================================================
  const createHingedDoor = (
    id: string,
    label: string,
    hingeX: number,
    hingeY: number,
    hingeZ: number,
    axis: 'x' | 'z',
    width: number,
    height: number,
    floor: number
  ) => {
    const pivot = new THREE.Group();
    pivot.position.set(hingeX, hingeY, hingeZ);

    const leaf = new THREE.Mesh(
      axis === 'z'
        ? new THREE.BoxGeometry(0.08, height, width)
        : new THREE.BoxGeometry(width, height, 0.08),
      darkWoodMat
    );
    leaf.position.set(axis === 'x' ? width / 2 : 0, height / 2, axis === 'z' ? width / 2 : 0);
    leaf.castShadow = !isSoftwareGl;
    leaf.receiveShadow = true;
    leaf.userData = { interactType: 'door', doorId: id };

    const handle = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), brassMat);
    if (axis === 'z') {
      handle.position.set(0.06, 1.0, width - 0.16);
      const handle2 = handle.clone();
      handle2.position.set(-0.06, 1.0, width - 0.16);
      pivot.add(handle2);
    } else {
      handle.position.set(width - 0.16, 1.0, 0.06);
      const handle2 = handle.clone();
      handle2.position.set(width - 0.16, 1.0, -0.06);
      pivot.add(handle2);
    }
    pivot.add(leaf, handle);
    group.add(pivot);
    interactables.push(leaf);

    const closedCollider: BoxCollider =
      axis === 'z'
        ? {
            minX: hingeX - 0.12,
            maxX: hingeX + 0.12,
            minY: hingeY,
            maxY: hingeY + height,
            minZ: hingeZ,
            maxZ: hingeZ + width,
            id,
          }
        : {
            minX: hingeX,
            maxX: hingeX + width,
            minY: hingeY,
            maxY: hingeY + height,
            minZ: hingeZ - 0.12,
            maxZ: hingeZ + 0.12,
            id,
          };

    const colliderIndex = colliders.length;
    colliders.push({ ...closedCollider });

    doors.push({
      id,
      label,
      pivot,
      colliderIndex,
      isOpen: false,
      targetAngle: 0,
      currentAngle: 0,
      closedCollider,
      floor,
      interactMesh: leaf,
    });
  };

  createHingedDoor('door_bedroom', 'Bedroom Door', -3, 3.4, -5.9, 'z', 1.8, 2.25, 2);
  createHingedDoor('door_nursery', 'Nursery Door', -3, 3.4, 5.1, 'z', 1.8, 2.25, 2);
  createHingedDoor('door_study', 'Study Door', 4, 3.4, -7.9, 'z', 1.8, 2.25, 2);
  createHingedDoor('door_attic', 'Attic Door', 4, 3.4, 6.1, 'z', 1.8, 2.25, 2);
  createHingedDoor('door_living', 'Living Room Door', -3, 0.0, -5.9, 'z', 1.8, 2.25, 1);
  createHingedDoor('door_kitchen', 'Kitchen Door', 4, 0.0, -5.9, 'z', 1.8, 2.25, 1);
  createHingedDoor('door_basement', 'Basement Door', 9.2, 0.0, 1.5, 'x', 1.8, 2.25, 1);

  // =========================================================================
  // 5. FRONT EXIT DOOR + 5 SEALS + BREAKER PANEL
  // =========================================================================
  const frontDoorPivot = new THREE.Group();
  frontDoorPivot.position.set(-1.1, 0, -10.0);

  const frontDoorLeaf = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.45, 0.14), frontDoorMat);
  frontDoorLeaf.position.set(1.1, 1.225, 0);
  frontDoorLeaf.userData = { interactType: 'prop', propId: 'front_door' };
  frontDoorPivot.add(frontDoorLeaf);
  interactables.push(frontDoorLeaf);

  const plankMesh = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.18, 0.08), crateMat);
  plankMesh.position.set(1.1, 1.45, 0.12);
  plankMesh.rotation.z = -0.04;
  plankMesh.userData = { interactType: 'prop', propId: 'front_door' };
  frontDoorPivot.add(plankMesh);
  interactables.push(plankMesh);

  const padlockGroup = new THREE.Group();
  padlockGroup.position.set(1.85, 1.05, 0.14);
  const lockBody = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.08), brassMat);
  const shackle = new THREE.Mesh(
    new THREE.TorusGeometry(0.06, 0.018, 8, 12, Math.PI),
    new THREE.MeshStandardMaterial({ color: 0x8e9299, metalness: 0.9, roughness: 0.3 })
  );
  shackle.position.y = 0.13;
  padlockGroup.add(lockBody, shackle);
  frontDoorPivot.add(padlockGroup);

  const doorMagBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.34, 0.12),
    new THREE.MeshStandardMaterial({ color: 0x26292e, metalness: 0.75, roughness: 0.4 })
  );
  doorMagBox.position.set(1.38, 1.65, -9.85);
  group.add(doorMagBox);
  const doorWireLedMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 2.5,
  });
  const doorLed = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 10), doorWireLedMat);
  doorLed.position.set(1.38, 1.72, -9.78);
  group.add(doorLed);

  const keyholePlate = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.26, 0.04), brassMat);
  keyholePlate.position.set(1.92, 0.85, 0.09);
  frontDoorPivot.add(keyholePlate);

  group.add(frontDoorPivot);
  colliders.push({
    minX: -1.1,
    maxX: 1.1,
    minY: 0,
    maxY: 2.45,
    minZ: -10.15,
    maxZ: -9.85,
    id: 'front_door',
  });

  props.push({
    id: 'front_door',
    kind: 'front_door',
    mesh: frontDoorPivot,
    interactMesh: frontDoorLeaf,
    worldPos: new THREE.Vector3(0, 1.2, -9.85),
    used: false,
    extra: { frontDoorPivot, plankMesh, padlockGroup, doorWireLedMat },
  });

  // Foyer Power Breaker Panel (beside Front Door, needs Power Fuse!)
  const { group: breakerGroup, ledMat: breakerLedMat, fuseSlotMesh } = createBreakerPanelModel();
  breakerGroup.position.set(-1.52, 1.35, -9.84);
  group.add(breakerGroup);
  const breakerHit = new THREE.Mesh(
    new THREE.BoxGeometry(0.55, 0.72, 0.28),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  breakerHit.position.set(-1.52, 1.66, -9.8);
  breakerHit.userData = { interactType: 'prop', propId: 'foyer_breaker' };
  group.add(breakerHit);
  interactables.push(breakerHit);
  props.push({
    id: 'foyer_breaker',
    kind: 'foyer_breaker',
    mesh: breakerGroup,
    interactMesh: breakerHit,
    worldPos: new THREE.Vector3(-1.52, 1.66, -9.8),
    used: false,
    extra: { breakerLedMat, fuseSlotMesh },
  });

  // =========================================================================
  // 6. FURNITURE, HIDING SPOTS & PUZZLE PROPS
  // =========================================================================
  const placeHidingBed = (id: string, label: string, x: number, y: number, z: number, rotY: number) => {
    const bed = createBedModel(textures);
    bed.position.set(x, y, z);
    bed.rotation.y = rotY;
    group.add(bed);

    const box = new THREE.Box3().setFromObject(bed);
    colliders.push({
      minX: box.min.x,
      maxX: box.max.x,
      minY: box.min.y,
      maxY: box.max.y,
      minZ: box.min.z,
      maxZ: box.max.z,
    });

    const hitMesh = new THREE.Mesh(
      new THREE.BoxGeometry(1.7, 1.1, 2.3),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitMesh.position.set(x, y + 0.55, z);
    hitMesh.rotation.y = rotY;
    hitMesh.userData = { interactType: 'hide', hideId: id };
    group.add(hitMesh);
    interactables.push(hitMesh);

    const exitOffset = new THREE.Vector3(1.35, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY);
    hidingSpots.push({
      id,
      label,
      type: 'bed',
      hidePos: new THREE.Vector3(x, y, z),
      hideYaw: rotY + Math.PI / 2,
      exitPos: new THREE.Vector3(x, y, z).add(exitOffset),
      interactMesh: hitMesh,
    });
  };

  const placeWardrobe = (id: string, label: string, x: number, y: number, z: number, rotY: number) => {
    const { group: ward, doorPivot } = createWardrobeModel(textures);
    ward.position.set(x, y, z);
    ward.rotation.y = rotY;
    group.add(ward);

    const box = new THREE.Box3().setFromObject(ward);
    colliders.push({
      minX: box.min.x,
      maxX: box.max.x,
      minY: box.min.y,
      maxY: box.max.y,
      minZ: box.min.z,
      maxZ: box.max.z,
    });

    const hitMesh = new THREE.Mesh(
      new THREE.BoxGeometry(1.35, 2.3, 1.1),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitMesh.position.set(x, y + 1.15, z);
    hitMesh.rotation.y = rotY;
    hitMesh.userData = { interactType: 'hide', hideId: id };
    group.add(hitMesh);
    interactables.push(hitMesh);

    const forward = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY);
    hidingSpots.push({
      id,
      label,
      type: 'wardrobe',
      hidePos: new THREE.Vector3(x, y, z).addScaledVector(forward, 0.06),
      hideYaw: rotY,
      exitPos: new THREE.Vector3(x, y, z).addScaledVector(forward, 1.15),
      doorPivot,
      interactMesh: hitMesh,
    });
  };

  placeHidingBed('hide_bed_start', 'Bedroom Bed', -10.3, 3.4, -7.8, 0);
  placeWardrobe('hide_wardrobe_start', 'Bedroom Wardrobe', -11.3, 3.4, -3.2, Math.PI / 2);
  placeHidingBed('hide_bed_nursery', 'Nursery Bed', -10.3, 3.4, 7.6, 0);
  placeWardrobe('hide_wardrobe_study', 'Study Wardrobe', 11.3, 3.4, -2.5, -Math.PI / 2);
  placeWardrobe('hide_wardrobe_living', 'Living Room Wardrobe', -4.2, 0.0, 9.2, Math.PI);
  placeWardrobe('hide_wardrobe_kitchen', 'Kitchen Pantry Closet', 4.75, 0.0, 8.6, Math.PI / 2);
  placeWardrobe('hide_wardrobe_basement', 'Basement Storage Closet', -5.2, -3.6, 7.4, Math.PI / 2);

  // Nightstand in Bedroom
  const nightStand = new THREE.Group();
  nightStand.position.set(-8.1, 3.4, -9.35);
  const nsBody = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.72, 0.58), darkWoodMat);
  nsBody.position.y = 0.36;
  const nsDrawer = new THREE.Group();
  nsDrawer.position.set(0, 0.52, 0.05);
  const nsDrawerFace = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.2, 0.52), darkWoodMat);
  const nsKnob = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 8), brassMat);
  nsKnob.position.set(0, 0, 0.28);
  nsDrawer.add(nsDrawerFace, nsKnob);
  nightStand.add(nsBody, nsDrawer);
  group.add(nightStand);
  colliders.push({ minX: -8.5, maxX: -7.7, minY: 3.4, maxY: 4.15, minZ: -9.65, maxZ: -9.05 });
  nsDrawerFace.userData = { interactType: 'prop', propId: 'drawer_nightstand' };
  interactables.push(nsDrawerFace);
  props.push({
    id: 'drawer_nightstand',
    kind: 'drawer_nightstand',
    mesh: nightStand,
    interactMesh: nsDrawerFace,
    worldPos: new THREE.Vector3(-8.1, 3.9, -9.2),
    used: false,
    extra: { drawerGroup: nsDrawer },
  });

  // Upstairs Hallway: Boarded Cupboard
  const cupboardPos = new THREE.Vector3(-2.35, 3.4, 2.2);
  const cupboard = new THREE.Group();
  cupboard.position.copy(cupboardPos);
  cupboard.rotation.y = Math.PI / 2;
  const cbBack = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.9, 0.55), darkWoodMat);
  cbBack.position.set(0, 0.95, -0.15);
  cupboard.add(cbBack);
  const cbBoards: THREE.Mesh[] = [];
  [-0.18, 0.16].forEach((ang, idx) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.16, 0.06), crateMat);
    b.position.set(0, 0.8 + idx * 0.42, 0.17);
    b.rotation.z = ang;
    b.userData = { interactType: 'prop', propId: 'boarded_cupboard' };
    cupboard.add(b);
    cbBoards.push(b);
    interactables.push(b);
  });
  cbBack.userData = { interactType: 'prop', propId: 'boarded_cupboard' };
  interactables.push(cbBack);
  group.add(cupboard);
  colliders.push({ minX: -2.85, maxX: -1.9, minY: 3.4, maxY: 5.3, minZ: 1.6, maxZ: 2.8 });
  props.push({
    id: 'boarded_cupboard',
    kind: 'boarded_cupboard',
    mesh: cupboard,
    interactMesh: cbBack,
    worldPos: cupboardPos.clone().add(new THREE.Vector3(0.4, 1.0, 0)),
    used: false,
    extra: { boards: cbBoards },
  });

  // Upstairs Study Desk
  const { group: deskGroup, drawerGroup: deskDrawer } = createDeskWithDrawer(textures);
  deskGroup.position.set(9.4, 3.4, -7.8);
  group.add(deskGroup);
  colliders.push({ minX: 8.6, maxX: 10.2, minY: 3.4, maxY: 4.25, minZ: -8.25, maxZ: -7.35 });
  const deskHit = new THREE.Mesh(
    new THREE.BoxGeometry(0.75, 0.4, 0.75),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  deskHit.position.set(9.72, 4.02, -7.6);
  deskHit.userData = { interactType: 'prop', propId: 'drawer_desk' };
  group.add(deskHit);
  interactables.push(deskHit);
  props.push({
    id: 'drawer_desk',
    kind: 'drawer_desk',
    mesh: deskGroup,
    interactMesh: deskHit,
    worldPos: new THREE.Vector3(9.72, 4.02, -7.6),
    used: false,
    extra: { drawerGroup: deskDrawer },
  });

  // Kitchen Counter (Hammer + Meat!) & Dining Table
  addBox(6.8, 11.4, 0.0, 0.92, -9.8, -8.5, darkWoodMat, true, true, true);
  addBox(6.2, 8.2, 0.0, 0.78, -2.8, -1.2, darkWoodMat, true, true, true);

  // Living Room: Nailed Crate & Stone Fireplace
  const cratePos = new THREE.Vector3(-10.2, 0.0, -7.6);
  const crateGroup = new THREE.Group();
  crateGroup.position.copy(cratePos);
  const crateBox = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.0, 1.1), crateMat);
  crateBox.position.y = 0.5;
  crateBox.castShadow = !isSoftwareGl;
  crateBox.receiveShadow = true;
  crateBox.userData = { interactType: 'prop', propId: 'nailed_crate' };
  const crateLid = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.12, 1.16), crateMat);
  crateLid.position.y = 1.02;
  crateLid.userData = { interactType: 'prop', propId: 'nailed_crate' };
  crateGroup.add(crateBox, crateLid);
  group.add(crateGroup);
  interactables.push(crateBox, crateLid);
  colliders.push({ minX: -10.8, maxX: -9.6, minY: 0, maxY: 1.1, minZ: -8.2, maxZ: -7.0 });
  props.push({
    id: 'nailed_crate',
    kind: 'nailed_crate',
    mesh: crateGroup,
    interactMesh: crateBox,
    worldPos: cratePos.clone().add(new THREE.Vector3(0, 0.7, 0)),
    used: false,
    extra: { boards: [crateLid] },
  });

  // Living Room Stone Fireplace & Hearth
  addBox(-11.85, -11.05, 0, 2.2, -1.6, 1.6, basementWallMat, true);
  const emberMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.45, 0.12, 0.9),
    new THREE.MeshStandardMaterial({ color: 0x991b1b, emissive: 0xea580c, emissiveIntensity: 1.4 })
  );
  emberMesh.position.set(-11.1, 0.14, 0);
  group.add(emberMesh);

  addBox(-8.6, -7.4, 0, 0.72, 4.8, 5.8, darkWoodMat, true);
  const radioGroup = new THREE.Group();
  radioGroup.position.set(-8.0, 0.72, 5.3);
  const radioBox = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.28, 0.24), darkWoodMat);
  radioBox.position.y = 0.14;
  radioBox.userData = { interactType: 'prop', propId: 'radio' };
  const radioDial = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.08, 0.02),
    new THREE.MeshStandardMaterial({ color: 0xd9a84e, emissive: 0x3a2606, emissiveIntensity: 0.8 })
  );
  radioDial.position.set(0, 0.15, -0.12);
  radioGroup.add(radioBox, radioDial);
  group.add(radioGroup);
  interactables.push(radioBox);
  props.push({
    id: 'radio',
    kind: 'radio',
    mesh: radioGroup,
    interactMesh: radioBox,
    worldPos: new THREE.Vector3(-8.0, 0.9, 5.3),
    used: false,
  });

  // Basement: Workbench (Crowbar + Wrench)
  addBox(-5.6, -3.4, -3.6, -2.72, -5.7, -4.5, darkWoodMat, true);

  // Basement: Bolted Iron Vent Hatch (Wrench unbolts -> reveals Power Fuse!)
  const { group: ventGroup, coverMesh } = createVentHatchModel();
  ventGroup.position.set(-5.84, -2.55, 1.5);
  ventGroup.rotation.y = Math.PI / 2;
  group.add(ventGroup);
  const ventHit = new THREE.Mesh(
    new THREE.BoxGeometry(0.38, 0.85, 0.85),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  ventHit.position.set(-5.7, -2.55, 1.5);
  ventHit.userData = { interactType: 'prop', propId: 'wrench_vent' };
  group.add(ventHit);
  interactables.push(ventHit);
  props.push({
    id: 'wrench_vent',
    kind: 'wrench_vent',
    mesh: ventGroup,
    interactMesh: ventHit,
    worldPos: new THREE.Vector3(-5.7, -2.55, 1.5),
    used: false,
    extra: { coverMesh },
  });

  // Basement: Fuse Box
  const { group: fuseGroup, wireMesh, ledMat: fuseLedMat } = createFuseBoxModel();
  fuseGroup.position.set(1.2, -2.55, -5.85);
  group.add(fuseGroup);
  const fuseHit = new THREE.Mesh(
    new THREE.BoxGeometry(0.75, 0.9, 0.4),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  fuseHit.position.set(1.2, -2.15, -5.75);
  fuseHit.userData = { interactType: 'prop', propId: 'fuse_box' };
  group.add(fuseHit);
  interactables.push(fuseHit);
  props.push({
    id: 'fuse_box',
    kind: 'fuse_box',
    mesh: fuseGroup,
    interactMesh: fuseHit,
    worldPos: new THREE.Vector3(1.2, -2.15, -5.75),
    used: false,
    extra: { wireMesh, wireLedMat: fuseLedMat },
  });

  // Basement: Iron Safe
  const { group: safeGroup, doorPivot: safeDoorPivot } = createSafeModel();
  safeGroup.position.set(5.0, -3.6, -5.35);
  group.add(safeGroup);
  colliders.push({ minX: 4.5, maxX: 5.5, minY: -3.6, maxY: -2.5, minZ: -5.8, maxZ: -4.9 });
  const safeHit = new THREE.Mesh(
    new THREE.BoxGeometry(1.05, 1.15, 0.95),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  safeHit.position.set(5.0, -3.05, -5.35);
  safeHit.userData = { interactType: 'prop', propId: 'safe' };
  group.add(safeHit);
  interactables.push(safeHit);
  props.push({
    id: 'safe',
    kind: 'safe',
    mesh: safeGroup,
    interactMesh: safeHit,
    worldPos: new THREE.Vector3(5.0, -3.05, -5.35),
    used: false,
    extra: { doorPivot: safeDoorPivot },
  });

  // =========================================================================
  // 6B. NEW ESCAPE ROUTES: CAR GARAGE, METAL BUNKER DOOR & HELICOPTER PAD
  // =========================================================================
  // 1) Car Escape in Basement West Garage (-9.0, -3.6, 0.2)
  const garageShutter = new THREE.Mesh(
    new THREE.BoxGeometry(4.4, 2.8, 0.14),
    new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.6, metalness: 0.75 })
  );
  garageShutter.position.set(-9.0, -2.2, -5.85);
  group.add(garageShutter);

  const carModels = createCarModel(textures);
  carModels.group.position.set(-9.0, -3.6, 0.2);
  group.add(carModels.group);
  colliders.push({
    minX: -10.1,
    maxX: -7.9,
    minY: -3.6,
    maxY: -1.8,
    minZ: -2.0,
    maxZ: 2.4,
    id: 'escape_car',
  });
  const carHit = new THREE.Mesh(
    new THREE.BoxGeometry(2.4, 1.75, 4.5),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  carHit.position.set(-9.0, -2.75, 0.2);
  carHit.userData = { interactType: 'prop', propId: 'escape_car' };
  group.add(carHit);
  interactables.push(carHit);
  props.push({
    id: 'escape_car',
    kind: 'escape_car',
    mesh: carModels.group,
    interactMesh: carHit,
    worldPos: new THREE.Vector3(-9.0, -2.6, 0.2),
    used: false,
    extra: {
      hoodPivot: carModels.hoodPivot,
      headlightMat: carModels.headlightMat,
      engineSlotMesh: carModels.engineSlotMesh,
      batterySlotMesh: carModels.batterySlotMesh,
      sparkSlotMesh: carModels.sparkSlotMesh,
    },
  });

  // 2) Metal Bunker Door Escape at Basement South Wall (3.0, -3.6, 9.72)
  const metalModels = createMetalDoorModel();
  metalModels.group.position.set(3.0, -3.6, 9.72);
  group.add(metalModels.group);
  const metalHit = new THREE.Mesh(
    new THREE.BoxGeometry(2.4, 2.5, 0.7),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  metalHit.position.set(3.0, -2.35, 9.48);
  metalHit.userData = { interactType: 'prop', propId: 'escape_metal_door' };
  group.add(metalHit);
  interactables.push(metalHit);
  props.push({
    id: 'escape_metal_door',
    kind: 'escape_metal_door',
    mesh: metalModels.group,
    interactMesh: metalHit,
    worldPos: new THREE.Vector3(3.0, -2.35, 9.48),
    used: false,
    extra: {
      metalDoorPivot: metalModels.doorPivot,
      chainGroup: metalModels.chainGroup,
      wheelMesh: metalModels.wheelMesh,
      metalLedMat: metalModels.ledMat,
    },
  });

  // 3) Rooftop Helicopter Escape (-3.2, 6.8, -1.5)
  const heliModels = createHelicopterModel();
  heliModels.group.position.set(-3.2, 6.8, -1.5);
  heliModels.group.rotation.y = Math.PI / 6;
  group.add(heliModels.group);
  colliders.push({
    minX: -4.9,
    maxX: -1.5,
    minY: 6.8,
    maxY: 9.0,
    minZ: -3.5,
    maxZ: 1.5,
    id: 'escape_helicopter',
  });
  const heliHit = new THREE.Mesh(
    new THREE.BoxGeometry(3.8, 2.2, 4.6),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  heliHit.position.set(-3.2, 7.9, -1.5);
  heliHit.userData = { interactType: 'prop', propId: 'escape_helicopter' };
  group.add(heliHit);
  interactables.push(heliHit);
  props.push({
    id: 'escape_helicopter',
    kind: 'escape_helicopter',
    mesh: heliModels.group,
    interactMesh: heliHit,
    worldPos: new THREE.Vector3(-3.2, 7.9, -1.5),
    used: false,
    extra: {
      rotorGroup: heliModels.rotorGroup,
      tapeMesh: heliModels.tapeMesh,
      beaconMat: heliModels.beaconMat,
    },
  });

  // =========================================================================
  // 7. DECORATIVE HORROR PROPS
  // =========================================================================
  const rugMat = new THREE.MeshStandardMaterial({
    map: textures.rug,
    roughness: 0.95,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const addRug = (x: number, y: number, z: number, w: number, d: number) => {
    const r = new THREE.Mesh(new THREE.PlaneGeometry(w, d), rugMat);
    r.rotation.x = -Math.PI / 2;
    r.position.set(x, y + 0.02, z);
    r.receiveShadow = true;
    group.add(r);
  };
  addRug(-7.5, 0, 0, 4.4, 6.2);
  addRug(-0.5, 0, -5.5, 2.8, 5.0);
  addRug(-7.5, 3.4, -5.5, 3.2, 3.6);

  const clockGroup = new THREE.Group();
  clockGroup.position.set(-2.3, 3.4, -9.2);
  const clockBody = new THREE.Mesh(new THREE.BoxGeometry(0.75, 2.35, 0.48), darkWoodMat);
  clockBody.position.y = 1.175;
  const clockFace = new THREE.Mesh(
    new THREE.CircleGeometry(0.22, 16),
    new THREE.MeshStandardMaterial({ color: 0xc8bfa6, roughness: 0.5 })
  );
  clockFace.position.set(0, 1.85, 0.25);
  clockGroup.add(clockBody, clockFace);
  group.add(clockGroup);
  colliders.push({ minX: -2.7, maxX: -1.9, minY: 3.4, maxY: 5.8, minZ: -9.5, maxZ: -8.9 });

  const paintingMat = new THREE.MeshStandardMaterial({
    map: textures.paintingPortrait,
    roughness: 0.7,
  });
  const addPortrait = (x: number, y: number, z: number, rotY: number) => {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.25, 0.05), paintingMat);
    p.position.set(x, y, z);
    p.rotation.y = rotY;
    group.add(p);
  };
  addPortrait(-2.85, 1.85, -1.5, Math.PI / 2);
  addPortrait(3.85, 5.15, -4.0, -Math.PI / 2);
  addPortrait(-7.5, 5.15, -9.85, 0);

  // =========================================================================
  // 8. COLLECTIBLE ITEMS (Including Wrench, Meat, Fuse!)
  // =========================================================================
  const spawnItem = (
    id: string,
    itemId: ItemId,
    x: number,
    y: number,
    z: number,
    hiddenInContainer?: string
  ) => {
    const mesh = createItemModel(itemId, textures);
    mesh.position.set(x, y, z);
    mesh.rotation.x = itemId === 'glass_bottle' || itemId === 'meat' ? 0 : Math.PI / 2;
    mesh.rotation.z = 0.4;
    if (hiddenInContainer) {
      mesh.visible = false;
    }
    const hit = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 8, 8),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hit.position.y = 0.14;
    hit.userData = { interactType: 'item', worldItemId: id };
    mesh.add(hit);
    group.add(mesh);
    interactables.push(hit);

    items.push({
      id,
      itemId,
      mesh,
      position: new THREE.Vector3(x, y, z),
      collected: false,
      hiddenInContainer,
    });
  };

  spawnItem('item_hammer', 'hammer', 8.4, 0.94, -9.1);
  spawnItem('item_meat', 'meat', 9.8, 0.94, -9.1);
  spawnItem('item_wire_cutters', 'wire_cutters', 9.72, 4.02, -7.25, 'drawer_desk');
  spawnItem('item_safe_key', 'safe_key', -2.2, 4.15, 2.2, 'boarded_cupboard');
  spawnItem('item_crowbar', 'crowbar', -4.5, -2.7, -5.0);
  spawnItem('item_wrench', 'wrench', -5.0, -2.7, -4.7);
  spawnItem('item_fuse', 'fuse', -5.65, -2.55, 1.5, 'wrench_vent');
  spawnItem('item_padlock_key', 'padlock_key', -10.2, 0.25, -7.6, 'nailed_crate');
  spawnItem('item_master_key', 'master_key', 5.0, -3.45, -5.35, 'safe');
  spawnItem('item_bottle_1', 'glass_bottle', -8.1, 4.14, -9.35);
  spawnItem('item_bottle_2', 'glass_bottle', 7.1, 0.8, -2.0);
  spawnItem('item_bottle_3', 'glass_bottle', 8.5, 3.42, 5.5);

  // Car Escape Materials
  spawnItem('item_engine_part', 'engine_part', -11.1, -3.55, 7.5);
  spawnItem('item_car_battery', 'car_battery', 10.2, 3.45, 7.6);
  spawnItem('item_spark_plug', 'spark_plug', 7.2, 0.8, -2.35);
  spawnItem('item_gas_can', 'gas_can', -7.2, -3.55, 8.2);
  spawnItem('item_car_key', 'car_key', -10.5, 3.45, 3.5);

  // Metal Door Escape Materials
  spawnItem('item_bolt_cutters', 'bolt_cutters', -10.6, 0.05, 1.8);
  spawnItem('item_door_wheel', 'door_wheel', 5.2, 3.45, 7.8);
  spawnItem('item_security_keycard', 'security_keycard', 9.05, 4.22, -7.8);

  // Helicopter Escape Materials
  spawnItem('item_duct_tape', 'duct_tape', 10.8, 0.94, -9.1);
  spawnItem('item_heli_rotor', 'helicopter_rotor', -11.1, -3.55, -2.6);
  spawnItem('item_heli_manual', 'heli_manual', -5.5, 3.42, -8.8);
  spawnItem('item_heli_key', 'heli_key', -4.4, 3.45, 8.4);

  // =========================================================================
  // 9. BEAR TRAPS & CREAKY FLOORBOARDS
  // =========================================================================
  const trapPositions: [number, number, number][] = [
    [-0.5, 0.0, -1.5],
    [-6.2, 0.0, -3.5],
    [0.2, 3.4, 0.5],
  ];
  trapPositions.forEach(([tx, ty, tz], idx) => {
    const { group: tg, jawLeft, jawRight } = createBearTrapModel();
    tg.position.set(tx, ty, tz);
    group.add(tg);
    bearTraps.push({
      id: `trap_${idx}`,
      group: tg,
      jawLeft,
      jawRight,
      pos: new THREE.Vector3(tx, ty, tz),
      triggered: false,
      resetTimer: 0,
    });
  });

  creakyZones.push(
    { minX: -5.4, maxX: -3.2, minZ: -6.2, maxZ: -3.8, floorY: 3.4 },
    { minX: -1.8, maxX: 0.6, minZ: -7.5, maxZ: -4.8, floorY: 0.0 },
    { minX: 5.0, maxX: 7.5, minZ: -6.5, maxZ: -4.0, floorY: 0.0 }
  );

  // =========================================================================
  // 10. LIGHTING RIG
  // =========================================================================
  const hemi = new THREE.HemisphereLight(0x3a4866, 0x17120e, 0.55);
  group.add(hemi);

  const moonDir = new THREE.DirectionalLight(0x6e85b8, 0.45);
  moonDir.position.set(-14, 18, -18);
  group.add(moonDir);

  const addHouseLamp = (x: number, y: number, z: number, color: number, intensity: number, dist: number) => {
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.08, 8, 8),
      new THREE.MeshBasicMaterial({ color })
    );
    bulb.position.set(x, y, z);
    group.add(bulb);

    const light = new THREE.PointLight(color, intensity, dist, 1.8);
    light.position.set(x, y - 0.1, z);
    group.add(light);
    flickerLights.push({ light, baseIntensity: intensity, seed: Math.random() * 100 });
  };

  addHouseLamp(-7.5, 6.45, -5.5, 0xffb973, 1.6, 13);
  addHouseLamp(0.0, 6.45, -5.0, 0xffc78a, 1.7, 14);
  addHouseLamp(8.0, 6.45, -4.5, 0xffb46b, 1.5, 12);
  addHouseLamp(-7.5, 6.45, 5.0, 0xb8c8e8, 1.2, 11);
  addHouseLamp(0.0, 3.05, -7.2, 0xffc67d, 2.1, 14);
  addHouseLamp(-7.5, 3.05, -2.0, 0xffaa63, 1.7, 14);
  addHouseLamp(7.5, 3.05, -5.5, 0xdce6c5, 1.8, 14);
  addHouseLamp(2.0, -0.38, -2.5, 0xd98a5b, 1.6, 14);
  addHouseLamp(-9.0, -0.45, 1.8, 0xfde68a, 1.6, 14); // Car Garage lamp
  addHouseLamp(3.0, -0.45, 8.0, 0x94a3b8, 1.3, 12); // Metal Door lamp
  addHouseLamp(-3.2, 8.4, -1.5, 0x93c5fd, 1.8, 18); // Rooftop Helipad floodlight
  addHouseLamp(7.0, 8.2, 8.6, 0xfbbf24, 1.2, 12); // Roof stairs beacon
  addHouseLamp(0.0, 2.8, -11.5, 0x8ea8db, 1.1, 15); // Moonlit porch lantern

  const navNodes: NavNode[] = [
    { id: 0, pos: new THREE.Vector3(-6.5, 3.4, -5.0), floor: 2, neighbors: [1], room: 'Bedroom' },
    { id: 1, pos: new THREE.Vector3(-3.0, 3.4, -5.0), floor: 2, neighbors: [0, 2, 3], room: 'Upstairs Hall' },
    { id: 2, pos: new THREE.Vector3(0.0, 3.4, -7.0), floor: 2, neighbors: [1, 4, 5], room: 'Upstairs Hall' },
    { id: 3, pos: new THREE.Vector3(-0.5, 3.4, 0.0), floor: 2, neighbors: [1, 6, 7], room: 'Upstairs Hall' },
    { id: 4, pos: new THREE.Vector3(4.0, 3.4, -7.0), floor: 2, neighbors: [2, 8], room: 'Study Door' },
    { id: 5, pos: new THREE.Vector3(2.5, 3.4, -2.2), floor: 2, neighbors: [2, 11], room: 'Top of Stairs' },
    { id: 6, pos: new THREE.Vector3(-3.0, 3.4, 6.0), floor: 2, neighbors: [3, 9], room: 'Nursery Door' },
    { id: 7, pos: new THREE.Vector3(0.0, 3.4, 7.0), floor: 2, neighbors: [3, 10], room: 'Upstairs South' },
    { id: 8, pos: new THREE.Vector3(7.5, 3.4, -5.0), floor: 2, neighbors: [4], room: 'Study' },
    { id: 9, pos: new THREE.Vector3(-7.0, 3.4, 5.5), floor: 2, neighbors: [6], room: 'Nursery' },
    { id: 10, pos: new THREE.Vector3(5.0, 3.4, 6.5), floor: 2, neighbors: [7, 30], room: 'Attic Parlor' },
    { id: 11, pos: new THREE.Vector3(2.5, 1.7, 1.75), floor: 1, neighbors: [5, 12], room: 'Staircase' },
    { id: 12, pos: new THREE.Vector3(2.5, 0.0, 5.8), floor: 1, neighbors: [11, 13, 18], room: 'Foyer South' },
    { id: 13, pos: new THREE.Vector3(0.0, 0.0, 5.0), floor: 1, neighbors: [12, 14, 15], room: 'Foyer South' },
    { id: 14, pos: new THREE.Vector3(0.0, 0.0, -5.0), floor: 1, neighbors: [13, 16, 17, 19], room: 'Foyer North' },
    { id: 15, pos: new THREE.Vector3(-6.0, 0.0, 5.0), floor: 1, neighbors: [13, 16], room: 'Living Room South' },
    { id: 16, pos: new THREE.Vector3(-6.0, 0.0, -5.0), floor: 1, neighbors: [14, 15], room: 'Living Room North' },
    { id: 17, pos: new THREE.Vector3(6.5, 0.0, -5.0), floor: 1, neighbors: [14, 18, 20], room: 'Kitchen North' },
    { id: 18, pos: new THREE.Vector3(6.5, 0.0, 6.8), floor: 1, neighbors: [12, 17, 20], room: 'Kitchen South' },
    { id: 19, pos: new THREE.Vector3(0.0, 0.0, -8.5), floor: 1, neighbors: [14], room: 'Front Door' },
    { id: 20, pos: new THREE.Vector3(10.1, 0.0, 1.2), floor: 1, neighbors: [17, 18, 21], room: 'Basement Stairs Top' },
    { id: 21, pos: new THREE.Vector3(10.1, -1.8, 5.0), floor: 0, neighbors: [20, 22], room: 'Basement Stairs' },
    { id: 22, pos: new THREE.Vector3(10.1, -3.6, 8.6), floor: 0, neighbors: [21, 23, 24, 29], room: 'Basement Entry' },
    { id: 23, pos: new THREE.Vector3(5.5, -3.6, -2.5), floor: 0, neighbors: [22, 25], room: 'Basement Safe' },
    { id: 24, pos: new THREE.Vector3(0.0, -3.6, 6.5), floor: 0, neighbors: [22, 26, 29], room: 'Basement South' },
    { id: 25, pos: new THREE.Vector3(-2.5, -3.6, -2.5), floor: 0, neighbors: [23, 26, 27], room: 'Basement Workbench' },
    { id: 26, pos: new THREE.Vector3(-2.5, -3.6, 4.5), floor: 0, neighbors: [24, 25, 27], room: 'Basement West' },
    { id: 27, pos: new THREE.Vector3(-6.0, -3.6, 3.0), floor: 0, neighbors: [25, 26, 28], room: 'Garage Arch' },
    { id: 28, pos: new THREE.Vector3(-9.0, -3.6, 5.2), floor: 0, neighbors: [27], room: 'Car Garage' },
    { id: 29, pos: new THREE.Vector3(3.0, -3.6, 7.6), floor: 0, neighbors: [22, 24], room: 'Metal Door' },
    { id: 30, pos: new THREE.Vector3(7.0, 3.4, 1.5), floor: 2, neighbors: [10, 31], room: 'Roof Stairs Base' },
    { id: 31, pos: new THREE.Vector3(7.0, 5.1, 5.0), floor: 2, neighbors: [30, 32], room: 'Roof Stairs' },
    { id: 32, pos: new THREE.Vector3(7.0, 6.8, 8.8), floor: 3, neighbors: [31, 33], room: 'Roof Landing' },
    { id: 33, pos: new THREE.Vector3(1.0, 6.8, 2.0), floor: 3, neighbors: [32, 34], room: 'Rooftop Helipad' },
    { id: 34, pos: new THREE.Vector3(-2.5, 6.8, -5.5), floor: 3, neighbors: [33], room: 'Rooftop North' },
  ];

  const roomZones: RoomZone[] = [
    { name: 'Rooftop Helipad', floor: 3, minX: -12, maxX: 12, minZ: -10, maxZ: 10 },
    { name: 'Bedroom', floor: 2, minX: -12, maxX: -3, minZ: -10, maxZ: -1 },
    { name: 'Old Nursery', floor: 2, minX: -12, maxX: -3, minZ: -1, maxZ: 10 },
    { name: 'Upstairs Study', floor: 2, minX: 4, maxX: 12, minZ: -10, maxZ: 1 },
    { name: 'Attic Parlor', floor: 2, minX: 4, maxX: 12, minZ: 1, maxZ: 10 },
    { name: 'Upstairs Hallway', floor: 2, minX: -3, maxX: 4, minZ: -10, maxZ: 10 },
    { name: 'Living Room', floor: 1, minX: -12, maxX: -3, minZ: -10, maxZ: 10 },
    { name: 'Kitchen', floor: 1, minX: 4, maxX: 12, minZ: -10, maxZ: 10 },
    { name: 'Front Foyer', floor: 1, minX: -3, maxX: 4, minZ: -10, maxZ: 10 },
    { name: 'Car Garage', floor: 0, minX: -12, maxX: -6, minZ: -6, maxZ: 10 },
    { name: 'Basement Cellar', floor: 0, minX: -6, maxX: 12, minZ: -6, maxZ: 10 },
  ];

  return {
    group,
    colliders,
    stairs,
    doors,
    hidingSpots,
    items,
    props,
    bearTraps,
    creakyZones,
    roomZones,
    navNodes,
    flickerLights,
    interactables,
  };
}
