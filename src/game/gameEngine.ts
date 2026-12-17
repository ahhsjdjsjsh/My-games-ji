import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { HorrorAudioEngine } from './audio';
import {
  buildHouseWorld,
  DoorEntity,
  HidingSpot,
  HouseWorld,
  InteractiveProp,
  WorldItem,
} from './houseBuilder';
import {
  createGrannyModel,
  createItemModel,
  createSurvivorModel,
  GrannyRig,
  SurvivorRig,
} from './models';
import { createTextureLibrary, TextureLibrary } from './textures';
import {
  BoxCollider,
  CarEscapeLocks,
  Difficulty,
  EscapeRoute,
  FrontDoorLocks,
  GamePhase,
  GrannyAIState,
  HeliEscapeLocks,
  HudSnapshot,
  ITEM_METADATA,
  ItemId,
  MetalDoorEscapeLocks,
  RemotePlayerHud,
} from './types';

const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();
const _centerNdc = new THREE.Vector2(0, 0);

interface Particle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

interface ThrownProjectile {
  itemId: 'glass_bottle' | 'meat';
  mesh: THREE.Group;
  vel: THREE.Vector3;
}

interface RemoteAvatarEntry {
  uid: string;
  displayName: string;
  isOwner: boolean;
  downed: boolean;
  rig: SurvivorRig;
  targetPos: THREE.Vector3;
  targetYaw: number;
  crouching: boolean;
}

export class GrannyGameEngine {
  private container: HTMLElement;
  private onHudUpdate: (hud: HudSnapshot) => void;

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private isSoftwareGl = false;

  private textures!: TextureLibrary;
  private world!: HouseWorld;
  private granny!: GrannyRig;
  public audio = new HorrorAudioEngine();

  private flashlight!: THREE.SpotLight;
  private flashlightTarget!: THREE.Object3D;
  private viewModelGroup!: THREE.Group;
  private currentViewModelItem: ItemId | null = null;
  private dustPoints!: THREE.Points;

  private particles: Particle[] = [];
  private thrownProjectiles: ThrownProjectile[] = [];

  // Mode & Network State
  private mode: 'solo' | 'multiplayer' = 'solo';
  private ws: WebSocket | null = null;
  private localUid: string | null = null;
  private roomCode: string | null = null;
  private remoteAvatars = new Map<string, RemoteAvatarEntry>();
  private netSyncTimer = 0;

  // Owner & Auth State
  private isOwner = false;
  private godMode = false;
  private grannyFrozen = false;

  // Game State
  private phase: GamePhase = 'title';
  private escapeRoute: EscapeRoute | null = null;
  private difficulty: Difficulty = 'normal';
  private day = 1;
  private maxDays = 5;
  private elapsedSeconds = 0;
  private phaseTimer = 0;

  // Player State
  private playerPos = new THREE.Vector3(-9.5, 3.4, -6.5);
  private playerYaw = -Math.PI / 2;
  private playerPitch = 0;
  private currentFloorY = 3.4;
  private crouching = false;
  private downed = false;
  private eyeHeight = 1.62;
  private hidingSpot: HidingSpot | null = null;
  private flashlightOn = true;
  private heldItem: ItemId | null = null;
  private trappedTimer = 0;
  private footstepTimer = 0;
  private bobPhase = 0;
  private cameraShake = 0;
  private hitstopTimer = 0;

  // Touch input state
  private touchMoveX = 0;
  private touchMoveY = 0;

  // Noise & Locks
  private noiseLevel = 0;
  private locks: FrontDoorLocks = {
    plankRemoved: false,
    padlockUnlocked: false,
    fuseInserted: false,
    wireCut: false,
    masterUnlocked: false,
  };
  private carLocks: CarEscapeLocks = {
    enginePartInstalled: false,
    batteryInstalled: false,
    sparkPlugInstalled: false,
    fuelAdded: false,
    carKeyUsed: false,
  };
  private metalDoorLocks: MetalDoorEscapeLocks = {
    boltCut: false,
    wheelInstalled: false,
    keycardSwiped: false,
  };
  private heliLocks: HeliEscapeLocks = {
    ductTapeApplied: false,
    rotorInstalled: false,
    fuelFilled: false,
    manualRead: false,
    heliKeyUsed: false,
  };

  // Granny AI State
  private grannyPos = new THREE.Vector3(0.0, 0.0, 4.0);
  private grannyTargetPos = new THREE.Vector3(0.0, 0.0, 4.0);
  private grannyYaw = 0;
  private grannyTargetYaw = 0;
  private grannyState: GrannyAIState = 'patrol';
  private grannyPath: number[] = [];
  private grannyTargetNode = 13;
  private grannyWaitTimer = 0;
  private grannySearchTimer = 0;
  private grannyMeatTimer = 0;
  private grannyInvestigatePos = new THREE.Vector3();
  private grannyStepTimer = 0;
  private grannyWalkPhase = 0;
  private grannyLastSeenPlayerPos = new THREE.Vector3();
  private sawPlayerEnterHide = false;
  private alertCooldown = 0;

  // Input State
  private keys: Record<string, boolean> = {};
  private pointerLocked = false;
  private isDraggingLook = false;
  private lastPointerX = 0;
  private lastPointerY = 0;

  // HUD Sync
  private statusToast: string | null = null;
  private statusToastTimer = 0;
  private promptText: string | null = null;
  private promptCanAct = false;
  private hoveredTarget: THREE.Object3D | null = null;
  private nearbyDownedUid: string | null = null;
  private hudSyncTimer = 0;
  private titleTime = 0;

  // Loop Handles
  private frameId = 0;
  private lastTime = performance.now();
  private disposed = false;

  constructor(container: HTMLElement, onHudUpdate: (hud: HudSnapshot) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.initThree();
    this.bindEvents();
    this.emitHud();
    this.startLoop();
  }

  private detectSoftwareWebGL(): boolean {
    try {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      return true;
    }
  }

  private initThree(): void {
    this.isSoftwareGl = this.detectSoftwareWebGL();
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2)
    );
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x06070a);
    this.scene.fog = new THREE.FogExp2(0x06070a, 0.065);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.22;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(74, width / height, 0.08, 55);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);

    this.flashlight = new THREE.SpotLight(0xfff1d6, 3.8, 20, Math.PI / 5.2, 0.55, 1.6);
    this.flashlight.position.set(0.12, -0.08, -0.1);
    this.flashlightTarget = new THREE.Object3D();
    this.flashlightTarget.position.set(0, -0.05, -5);
    this.camera.add(this.flashlight);
    this.camera.add(this.flashlightTarget);
    this.flashlight.target = this.flashlightTarget;

    this.viewModelGroup = new THREE.Group();
    this.viewModelGroup.position.set(0.28, -0.24, -0.44);
    this.camera.add(this.viewModelGroup);

    this.textures = createTextureLibrary(this.renderer.capabilities.getMaxAnisotropy());
    this.world = buildHouseWorld(this.textures, this.isSoftwareGl);
    this.scene.add(this.world.group);

    this.granny = createGrannyModel(this.textures);
    this.granny.root.position.copy(this.grannyPos);
    this.scene.add(this.granny.root);

    this.initDustMotes();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  private initDustMotes(): void {
    const count = 220;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 22;
      pos[i * 3 + 1] = -3.4 + Math.random() * 9.5;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 18;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xc2b9a5,
      size: 0.035,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
    });
    this.dustPoints = new THREE.Points(geo, mat);
    this.scene.add(this.dustPoints);
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);

    const dom = this.renderer.domElement;
    dom.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('mouseup', this.onMouseUp);
    dom.addEventListener('webglcontextlost', (e) => e.preventDefault());
  }

  private onResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private onWindowBlur = (): void => {
    this.keys = {};
    this.isDraggingLook = false;
    this.touchMoveX = 0;
    this.touchMoveY = 0;
  };

  private onPointerLockChange = (): void => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    this.emitHud();
  };

  private onMouseDown = (e: MouseEvent): void => {
    this.audio.unlock();
    if (this.phase !== 'playing') return;
    if (!this.pointerLocked) {
      this.isDraggingLook = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      try {
        this.renderer.domElement.requestPointerLock?.();
      } catch {
        // Fallback drag look remains active
      }
    } else if (e.button === 0) {
      this.handleInteract();
    }
  };

  private onMouseMove = (e: MouseEvent): void => {
    if (this.phase !== 'playing') return;
    const sens = 0.0023;
    if (this.pointerLocked) {
      this.playerYaw -= e.movementX * sens;
      this.playerPitch = THREE.MathUtils.clamp(
        this.playerPitch - e.movementY * sens,
        -Math.PI * 0.44,
        Math.PI * 0.44
      );
    } else if (this.isDraggingLook) {
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.playerYaw -= dx * sens * 1.4;
      this.playerPitch = THREE.MathUtils.clamp(
        this.playerPitch - dy * sens * 1.4,
        -Math.PI * 0.44,
        Math.PI * 0.44
      );
    }
  };

  private onMouseUp = (): void => {
    this.isDraggingLook = false;
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    this.audio.unlock();
    if (e.repeat) return;
    this.keys[e.code] = true;

    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (this.phase === 'playing') this.pauseGame();
      else if (this.phase === 'paused') this.resumeGame();
      return;
    }

    if (e.code === 'KeyM') {
      this.toggleMute();
      return;
    }

    if (this.phase !== 'playing') return;

    if (e.code === 'KeyC' || e.code === 'ControlLeft') {
      this.triggerCrouch();
    } else if (e.code === 'KeyF') {
      this.triggerFlashlight();
    } else if (e.code === 'KeyE') {
      this.triggerInteract();
    } else if (e.code === 'KeyG') {
      this.triggerDrop();
    } else if (e.code === 'KeyQ') {
      this.triggerThrow();
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys[e.code] = false;
  };

  // =========================================================================
  // TOUCH / MOBILE LANDSCAPE API
  // =========================================================================
  public setTouchMove(x: number, y: number): void {
    this.touchMoveX = THREE.MathUtils.clamp(x, -1, 1);
    this.touchMoveY = THREE.MathUtils.clamp(y, -1, 1);
  }

  public addTouchLook(dx: number, dy: number): void {
    if (this.phase !== 'playing') return;
    const sens = 0.0042;
    this.playerYaw -= dx * sens;
    this.playerPitch = THREE.MathUtils.clamp(
      this.playerPitch - dy * sens,
      -Math.PI * 0.44,
      Math.PI * 0.44
    );
  }

  public triggerInteract(): void {
    this.audio.unlock();
    if (this.phase === 'playing') this.handleInteract();
  }

  public triggerCrouch(): void {
    if (this.phase !== 'playing' || this.hidingSpot || this.downed) return;
    this.crouching = !this.crouching;
    this.emitHud();
  }

  public triggerFlashlight(): void {
    if (this.phase !== 'playing') return;
    this.flashlightOn = !this.flashlightOn;
    this.flashlight.visible = this.flashlightOn;
    this.audio.playFlashlightClick();
    this.emitHud();
  }

  public triggerDrop(): void {
    if (this.phase === 'playing') this.dropHeldItem(false);
  }

  public triggerThrow(): void {
    if (this.phase === 'playing') this.dropHeldItem(true);
  }

  // =========================================================================
  // AUTH, DIFFICULTY & GAME FLOW
  // =========================================================================
  public setOwnerStatus(isOwner: boolean): void {
    this.isOwner = isOwner;
    if (!isOwner) {
      this.godMode = false;
    }
    this.emitHud();
  }

  public setDifficulty(diff: Difficulty): void {
    this.difficulty = diff;
    this.emitHud();
  }

  public toggleMute(): void {
    this.audio.unlock();
    this.audio.setMuted(!this.audio.isMuted());
    this.emitHud();
  }

  private clearNetwork(): void {
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
    for (const entry of this.remoteAvatars.values()) {
      this.scene.remove(entry.rig.root);
    }
    this.remoteAvatars.clear();
  }

  private rebuildCleanWorld(): void {
    this.scene.remove(this.world.group);
    this.world = buildHouseWorld(this.textures, this.isSoftwareGl);
    this.scene.add(this.world.group);
    this.escapeRoute = null;
    this.locks = {
      plankRemoved: false,
      padlockUnlocked: false,
      fuseInserted: false,
      wireCut: false,
      masterUnlocked: false,
    };
    this.carLocks = {
      enginePartInstalled: false,
      batteryInstalled: false,
      sparkPlugInstalled: false,
      fuelAdded: false,
      carKeyUsed: false,
    };
    this.metalDoorLocks = {
      boltCut: false,
      wheelInstalled: false,
      keycardSwiped: false,
    };
    this.heliLocks = {
      ductTapeApplied: false,
      rotorInstalled: false,
      fuelFilled: false,
      manualRead: false,
      heliKeyUsed: false,
    };
    this.heldItem = null;
    this.downed = false;
    this.grannyFrozen = false;
    this.updateViewModel(null);
  }

  public startNewGame(diff: Difficulty = this.difficulty, isOwner = this.isOwner): void {
    this.audio.unlock();
    this.clearNetwork();
    this.mode = 'solo';
    this.roomCode = null;
    this.isOwner = isOwner;
    this.difficulty = diff;
    this.day = 1;
    this.elapsedSeconds = 0;

    this.rebuildCleanWorld();
    this.resetForDay(1);
    try {
      this.renderer.domElement.requestPointerLock?.();
    } catch {
      // safe fallback
    }
  }

  public startMultiplayerGame(
    roomCode: string,
    idToken: string,
    diff: Difficulty,
    isOwner: boolean
  ): void {
    this.audio.unlock();
    this.clearNetwork();
    this.mode = 'multiplayer';
    this.roomCode = roomCode.toUpperCase();
    this.isOwner = isOwner;
    this.difficulty = diff;
    this.day = 1;
    this.elapsedSeconds = 0;

    this.rebuildCleanWorld();
    this.resetForDay(1);

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws`;
    const ws = new WebSocket(wsUrl);
    this.ws = ws;

    ws.onopen = () => {
      ws.send(
        JSON.stringify({
          type: 'join',
          roomCode: this.roomCode,
          idToken,
          difficulty: diff,
        })
      );
    };

    ws.onmessage = (ev) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(ev.data));
      } catch {
        return;
      }
      this.handleServerMessage(msg);
    };

    ws.onclose = () => {
      if (this.mode === 'multiplayer' && this.phase === 'playing') {
        this.showToast('Disconnected from multiplayer room.', 3.0);
      }
    };
  }

  private handleServerMessage(msg: Record<string, unknown>): void {
    if (msg.type === 'joined') {
      this.localUid = String(msg.uid || '');
      this.isOwner = Boolean(msg.isOwner);
      if (msg.state) {
        this.applyRoomState(msg.state as Record<string, unknown>);
      }
      this.showToast(`Joined Room ${this.roomCode}!`, 2.6);
      this.emitHud();
    } else if (msg.type === 'room:state') {
      this.applyRoomState(msg);
    } else if (msg.type === 'world:door') {
      const door = this.world.doors.find((d) => d.id === msg.doorId);
      if (door && door.isOpen !== Boolean(msg.isOpen)) {
        this.toggleDoor(door, false, true);
      }
    } else if (msg.type === 'world:prop') {
      const prop = this.world.props.find((p) => p.id === msg.propId);
      if (prop && !prop.used) {
        this.applyRemotePropUsed(prop);
      }
    } else if (msg.type === 'world:pickup') {
      const it = this.world.items.find((i) => i.id === msg.worldItemId);
      if (it) {
        it.collected = true;
        it.mesh.visible = false;
      }
    } else if (msg.type === 'world:spawn_item') {
      const itemData = msg.item as {
        id: string;
        itemId: ItemId;
        x: number;
        y: number;
        z: number;
      };
      if (!this.world.items.some((i) => i.id === itemData.id)) {
        this.spawnLocalWorldItem(itemData.id, itemData.itemId, itemData.x, itemData.y, itemData.z);
      }
    } else if (msg.type === 'world:locks') {
      this.applySyncedLocks(
        msg.locks as FrontDoorLocks,
        msg.carLocks as CarEscapeLocks | undefined,
        msg.metalDoorLocks as MetalDoorEscapeLocks | undefined,
        msg.heliLocks as HeliEscapeLocks | undefined
      );
      const route = msg.escapeRoute as EscapeRoute | null | undefined;
      if (msg.phase === 'escaped' && this.phase !== 'escaped') {
        const propId =
          route === 'car'
            ? 'escape_car'
            : route === 'metal_door'
            ? 'escape_metal_door'
            : route === 'helicopter'
            ? 'escape_helicopter'
            : 'front_door';
        const targetProp = this.world.props.find((p) => p.id === propId);
        if (targetProp) this.triggerEscape(targetProp, true, route || 'front_door');
      }
    } else if (msg.type === 'player:downed') {
      if (msg.uid === this.localUid) {
        this.downed = true;
        this.audio.playJumpScare();
        this.showToast('Granny knocked you down! A teammate can revive you!', 4.0);
      } else {
        this.showToast(`${msg.displayName} was caught! Go revive them!`, 3.5);
      }
    } else if (msg.type === 'player:revived') {
      if (msg.uid === this.localUid) {
        this.downed = false;
        this.showToast('You were revived by a teammate!', 2.6);
      }
    } else if (msg.type === 'room:new_day') {
      this.resetForDay(Number(msg.day || this.day + 1));
    } else if (msg.type === 'owner:granted_item') {
      const itemId = msg.itemId as ItemId;
      this.heldItem = itemId;
      this.updateViewModel(itemId);
      this.audio.playPickup();
      this.showToast(`Owner Spawn: Received ${ITEM_METADATA[itemId].name}`, 2.4);
      this.emitHud();
    } else if (msg.type === 'owner:teleported') {
      this.hidingSpot = null;
      this.playerPos.set(Number(msg.x), Number(msg.y), Number(msg.z));
      this.currentFloorY = Number(msg.y);
      this.showToast('Teleported!', 1.8);
      this.emitHud();
    } else if (msg.type === 'owner:granny_frozen') {
      this.grannyFrozen = Boolean(msg.frozen);
      this.showToast(this.grannyFrozen ? 'Owner froze Granny.' : 'Granny unfrozen.', 2.2);
      this.emitHud();
    } else if (msg.type === 'owner:god_state') {
      this.godMode = Boolean(msg.godMode);
      this.showToast(this.godMode ? 'Owner Ghost Mode ON' : 'Owner Ghost Mode OFF', 2.0);
      this.emitHud();
    }
  }

  private applyRoomState(state: Record<string, unknown>): void {
    this.grannyFrozen = Boolean(state.grannyFrozen);
    if (state.locks) {
      this.applySyncedLocks(
        state.locks as FrontDoorLocks,
        state.carLocks as CarEscapeLocks | undefined,
        state.metalDoorLocks as MetalDoorEscapeLocks | undefined,
        state.heliLocks as HeliEscapeLocks | undefined
      );
    }

    // Sync Granny
    const g = state.granny as {
      x: number;
      y: number;
      z: number;
      yaw: number;
      state: GrannyAIState;
    } | undefined;
    if (g) {
      this.grannyTargetPos.set(g.x, g.y, g.z);
      this.grannyTargetYaw = g.yaw;
      this.grannyState = g.state;
    }

    // Sync Remote Players
    const players = (state.players as Array<{
      uid: string;
      displayName: string;
      isOwner: boolean;
      x: number;
      y: number;
      z: number;
      yaw: number;
      crouching: boolean;
      hiding: boolean;
      flashlightOn: boolean;
      downed: boolean;
    }>) || [];

    const activeUids = new Set<string>();
    for (const p of players) {
      if (p.uid === this.localUid) continue;
      activeUids.add(p.uid);

      let entry = this.remoteAvatars.get(p.uid);
      if (!entry) {
        const rig = createSurvivorModel(p.displayName, p.isOwner);
        rig.root.position.set(p.x, p.y, p.z);
        this.scene.add(rig.root);
        entry = {
          uid: p.uid,
          displayName: p.displayName,
          isOwner: p.isOwner,
          downed: p.downed,
          rig,
          targetPos: new THREE.Vector3(p.x, p.y, p.z),
          targetYaw: p.yaw,
          crouching: p.crouching,
        };
        this.remoteAvatars.set(p.uid, entry);
      }
      entry.targetPos.set(p.x, p.y, p.z);
      entry.targetYaw = p.yaw;
      entry.crouching = p.crouching;
      entry.downed = p.downed;
      entry.rig.root.visible = !p.hiding;
      entry.rig.flashlight.visible = p.flashlightOn && !p.downed;
      entry.rig.torso.rotation.x = p.downed ? Math.PI / 2.2 : p.crouching ? 0.35 : 0;
    }

    for (const [uid, entry] of this.remoteAvatars.entries()) {
      if (!activeUids.has(uid)) {
        this.scene.remove(entry.rig.root);
        this.remoteAvatars.delete(uid);
      }
    }
  }

  private applySyncedLocks(
    locks: FrontDoorLocks,
    carLocks?: CarEscapeLocks,
    metalDoorLocks?: MetalDoorEscapeLocks,
    heliLocks?: HeliEscapeLocks
  ): void {
    this.locks = { ...locks };
    if (carLocks) this.carLocks = { ...carLocks };
    if (metalDoorLocks) this.metalDoorLocks = { ...metalDoorLocks };
    if (heliLocks) this.heliLocks = { ...heliLocks };

    const frontProp = this.world.props.find((p) => p.id === 'front_door');
    if (frontProp) {
      if (this.locks.plankRemoved && frontProp.extra?.plankMesh) {
        frontProp.extra.plankMesh.visible = false;
      }
      if (this.locks.padlockUnlocked && frontProp.extra?.padlockGroup) {
        frontProp.extra.padlockGroup.visible = false;
      }
      if (this.locks.wireCut && frontProp.extra?.doorWireLedMat) {
        frontProp.extra.doorWireLedMat.color.setHex(0x22c55e);
        frontProp.extra.doorWireLedMat.emissive.setHex(0x22c55e);
      }
    }
    const breakerProp = this.world.props.find((p) => p.id === 'foyer_breaker');
    if (this.locks.fuseInserted && breakerProp) {
      breakerProp.used = true;
      if (breakerProp.extra?.fuseSlotMesh) breakerProp.extra.fuseSlotMesh.visible = true;
      if (breakerProp.extra?.breakerLedMat) {
        breakerProp.extra.breakerLedMat.color.setHex(0x22c55e);
        breakerProp.extra.breakerLedMat.emissive.setHex(0x22c55e);
      }
    }

    const carProp = this.world.props.find((p) => p.id === 'escape_car');
    if (carProp?.extra) {
      if (carProp.extra.engineSlotMesh) carProp.extra.engineSlotMesh.visible = this.carLocks.enginePartInstalled;
      if (carProp.extra.batterySlotMesh) carProp.extra.batterySlotMesh.visible = this.carLocks.batteryInstalled;
      if (carProp.extra.sparkSlotMesh) carProp.extra.sparkSlotMesh.visible = this.carLocks.sparkPlugInstalled;
      const carReady =
        this.carLocks.enginePartInstalled &&
        this.carLocks.batteryInstalled &&
        this.carLocks.sparkPlugInstalled &&
        this.carLocks.fuelAdded;
      if (carProp.extra.hoodPivot) carProp.extra.hoodPivot.rotation.x = carReady ? 0 : 0.65;
      if (carProp.extra.headlightMat && (carReady || this.carLocks.carKeyUsed)) {
        carProp.extra.headlightMat.color.setHex(0xfef08a);
        carProp.extra.headlightMat.emissive.setHex(0xfef08a);
        carProp.extra.headlightMat.emissiveIntensity = 1.6;
      }
    }

    const metalProp = this.world.props.find((p) => p.id === 'escape_metal_door');
    if (metalProp?.extra) {
      if (metalProp.extra.chainGroup) metalProp.extra.chainGroup.visible = !this.metalDoorLocks.boltCut;
      if (metalProp.extra.wheelMesh) metalProp.extra.wheelMesh.visible = this.metalDoorLocks.wheelInstalled;
      if (metalProp.extra.metalLedMat && this.metalDoorLocks.keycardSwiped) {
        metalProp.extra.metalLedMat.color.setHex(0x22c55e);
        metalProp.extra.metalLedMat.emissive.setHex(0x22c55e);
      }
    }

    const heliProp = this.world.props.find((p) => p.id === 'escape_helicopter');
    if (heliProp?.extra) {
      if (heliProp.extra.tapeMesh) heliProp.extra.tapeMesh.visible = this.heliLocks.ductTapeApplied;
      if (heliProp.extra.rotorGroup) heliProp.extra.rotorGroup.visible = this.heliLocks.rotorInstalled;
      if (heliProp.extra.beaconMat && this.heliLocks.rotorInstalled && this.heliLocks.fuelFilled) {
        heliProp.extra.beaconMat.color.setHex(0x22c55e);
        heliProp.extra.beaconMat.emissive.setHex(0x22c55e);
      }
    }
  }

  private applyRemotePropUsed(prop: InteractiveProp): void {
    prop.used = true;
    this.revealHiddenItems(prop.id);
    if ((prop.kind === 'drawer_desk' || prop.kind === 'drawer_nightstand') && prop.extra?.drawerGroup) {
      prop.extra.drawerGroup.position.z += 0.36;
    } else if (prop.kind === 'boarded_cupboard' || prop.kind === 'nailed_crate') {
      prop.extra?.boards?.forEach((b) => (b.visible = false));
    } else if (prop.kind === 'safe' && prop.extra?.doorPivot) {
      prop.extra.doorPivot.rotation.y = -Math.PI * 0.58;
    } else if (prop.kind === 'wrench_vent' && prop.extra?.coverMesh) {
      prop.extra.coverMesh.visible = false;
    } else if (prop.kind === 'fuse_box') {
      if (prop.extra?.wireMesh) prop.extra.wireMesh.visible = false;
      if (prop.extra?.wireLedMat) {
        prop.extra.wireLedMat.color.setHex(0x22c55e);
        prop.extra.wireLedMat.emissive.setHex(0x22c55e);
      }
    }
  }

  // =========================================================================
  // OWNER MENU ACTIONS (Verified by Email + Server Token)
  // =========================================================================
  public ownerGiveItem(itemId: ItemId): void {
    if (!this.isOwner) return;
    if (this.mode === 'multiplayer' && this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'owner:give_item', itemId }));
      return;
    }
    this.heldItem = itemId;
    this.updateViewModel(itemId);
    this.audio.playPickup();
    this.showToast(`Owner Menu: Took ${ITEM_METADATA[itemId].name}`, 2.4);
    this.emitHud();
  }

  public ownerTeleport(x: number, y: number, z: number, label: string): void {
    if (!this.isOwner) return;
    if (this.mode === 'multiplayer' && this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'owner:teleport', x, y, z }));
    }
    this.hidingSpot = null;
    this.downed = false;
    this.playerPos.set(x, y, z);
    this.currentFloorY = y;
    this.showToast(`Owner Teleport: ${label}`, 2.2);
    this.emitHud();
  }

  public ownerUnlockAll(): void {
    if (!this.isOwner) return;
    const allDoor: FrontDoorLocks = {
      plankRemoved: true,
      padlockUnlocked: true,
      fuseInserted: true,
      wireCut: true,
      masterUnlocked: true,
    };
    const allCar: CarEscapeLocks = {
      enginePartInstalled: true,
      batteryInstalled: true,
      sparkPlugInstalled: true,
      fuelAdded: true,
      carKeyUsed: true,
    };
    const allMetal: MetalDoorEscapeLocks = {
      boltCut: true,
      wheelInstalled: true,
      keycardSwiped: true,
    };
    const allHeli: HeliEscapeLocks = {
      ductTapeApplied: true,
      rotorInstalled: true,
      fuelFilled: true,
      manualRead: true,
      heliKeyUsed: true,
    };
    this.applySyncedLocks(allDoor, allCar, allMetal, allHeli);
    if (this.mode === 'multiplayer' && this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'owner:unlock_all' }));
    }
    this.audio.playPadlockClick();
    this.showToast('Owner: All 4 Escapes (Door, Car, Metal Door & Helicopter) Unlocked!', 3.0);
    this.emitHud();
  }

  public ownerToggleFreezeGranny(): void {
    if (!this.isOwner) return;
    if (this.mode === 'multiplayer' && this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'owner:toggle_freeze_granny' }));
      return;
    }
    this.grannyFrozen = !this.grannyFrozen;
    this.showToast(this.grannyFrozen ? 'Owner: Granny Frozen' : 'Owner: Granny Unfrozen', 2.2);
    this.emitHud();
  }

  public ownerToggleGodMode(): void {
    if (!this.isOwner) return;
    if (this.mode === 'multiplayer' && this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'owner:toggle_god' }));
      return;
    }
    this.godMode = !this.godMode;
    this.showToast(this.godMode ? 'Owner Ghost Mode ON (Invisible)' : 'Owner Ghost Mode OFF', 2.2);
    this.emitHud();
  }

  private resetForDay(dayNum: number): void {
    this.day = dayNum;
    this.phase = 'day_intro';
    this.phaseTimer = 2.2;

    this.playerPos.set(-9.5, 3.4, -6.5);
    this.currentFloorY = 3.4;
    this.playerYaw = -Math.PI / 2;
    this.playerPitch = 0;
    this.crouching = false;
    this.downed = false;
    this.hidingSpot = null;
    this.trappedTimer = 0;
    this.flashlightOn = true;
    this.flashlight.visible = true;
    this.noiseLevel = 0;

    this.grannyPos.set(6.5, 0.0, -3.5);
    this.grannyTargetPos.copy(this.grannyPos);
    this.grannyYaw = 0;
    this.grannyState = 'patrol';
    this.grannyTargetNode = 14;
    this.grannyPath = [];
    this.grannyWaitTimer = 1.0;
    this.granny.root.visible = this.difficulty !== 'practice';
    this.granny.root.position.copy(this.grannyPos);

    this.showToast(
      this.difficulty === 'practice'
        ? 'Practice Mode — Explore the manor & solve all 5 seals!'
        : `Day ${this.day} — Escape Hollow Manor through the Front Door.`,
      3.2
    );
    this.emitHud();
  }

  public pauseGame(): void {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      if (document.pointerLockElement) document.exitPointerLock?.();
      this.emitHud();
    }
  }

  public resumeGame(): void {
    if (this.phase === 'paused') {
      this.phase = 'playing';
      try {
        this.renderer.domElement.requestPointerLock?.();
      } catch {
        // safe
      }
      this.emitHud();
    }
  }

  public returnToTitle(): void {
    this.clearNetwork();
    if (document.pointerLockElement) document.exitPointerLock?.();
    this.phase = 'title';
    this.granny.root.visible = true;
    this.emitHud();
  }

  // =========================================================================
  // INTERACTIONS, STEALTH & PUZZLES
  // =========================================================================
  private showToast(msg: string, duration = 2.6): void {
    this.statusToast = msg;
    this.statusToastTimer = duration;
  }

  private emitNoise(pos: THREE.Vector3, radius: number, visualStrength: number, isMeat = false): void {
    this.noiseLevel = Math.min(1, Math.max(this.noiseLevel, visualStrength));

    if (this.mode === 'multiplayer' && this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(
        JSON.stringify({
          type: 'world:noise',
          x: pos.x,
          y: pos.y,
          z: pos.z,
          isMeat,
        })
      );
      return;
    }

    if (this.difficulty === 'practice' || this.grannyFrozen) return;
    const hearMult =
      this.difficulty === 'easy' ? 0.72 : this.difficulty === 'hard' ? 1.3 : 1.0;
    const dist = this.grannyPos.distanceTo(pos);

    if (isMeat) {
      this.grannyMeatTimer = 8.5;
      this.grannyState = 'investigate';
      this.grannyInvestigatePos.copy(pos);
      this.grannyPath = this.computeShortestPath(this.grannyPos, pos);
      this.audio.playGrannyWhisper();
      return;
    }

    if (dist <= radius * hearMult && this.grannyState !== 'chase') {
      this.grannyState = 'investigate';
      this.grannyInvestigatePos.copy(pos);
      this.grannyPath = this.computeShortestPath(this.grannyPos, pos);
      this.audio.playGrannyWhisper();
    }
  }

  private updateViewModel(itemId: ItemId | null): void {
    if (this.currentViewModelItem === itemId) return;
    this.currentViewModelItem = itemId;
    while (this.viewModelGroup.children.length > 0) {
      this.viewModelGroup.remove(this.viewModelGroup.children[0]);
    }
    if (itemId) {
      const m = createItemModel(itemId, this.textures);
      m.scale.setScalar(0.72);
      m.rotation.set(-0.35, -0.4, 0.15);
      this.viewModelGroup.add(m);
    }
  }

  private spawnLocalWorldItem(id: string, itemId: ItemId, x: number, y: number, z: number): void {
    const mesh = createItemModel(itemId, this.textures);
    mesh.position.set(x, y, z);
    mesh.rotation.x = itemId === 'glass_bottle' || itemId === 'meat' ? 0 : Math.PI / 2;
    const hit = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 8, 8),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hit.position.y = 0.14;
    hit.userData = { interactType: 'item', worldItemId: id };
    mesh.add(hit);
    this.world.group.add(mesh);
    this.world.interactables.push(hit);
    this.world.items.push({
      id,
      itemId,
      mesh,
      position: new THREE.Vector3(x, y, z),
      collected: false,
    });
  }

  private dropHeldItem(throwForward: boolean): void {
    if (!this.heldItem || this.hidingSpot || this.downed) return;
    const item = this.heldItem;
    this.heldItem = null;
    this.updateViewModel(null);

    if ((item === 'glass_bottle' || item === 'meat') && throwForward) {
      const mesh = createItemModel(item, this.textures);
      mesh.position.copy(this.camera.position);
      this.camera.getWorldDirection(_forward);
      mesh.position.addScaledVector(_forward, 0.55);
      this.scene.add(mesh);
      this.thrownProjectiles.push({
        itemId: item,
        mesh,
        vel: _forward.clone().multiplyScalar(9.5).add(new THREE.Vector3(0, 2.2, 0)),
      });
      this.audio.playDrop();
      this.emitHud();
      return;
    }

    this.camera.getWorldDirection(_forward);
    _forward.y = 0;
    _forward.normalize();
    const dropPos = this.playerPos.clone().addScaledVector(_forward, 0.65);
    dropPos.y = this.currentFloorY + 0.06;

    if (this.mode === 'multiplayer' && this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(
        JSON.stringify({
          type: 'world:drop',
          itemId: item,
          x: dropPos.x,
          y: dropPos.y,
          z: dropPos.z,
        })
      );
    } else {
      this.spawnLocalWorldItem(
        `dropped_${Date.now()}_${Math.random()}`,
        item,
        dropPos.x,
        dropPos.y,
        dropPos.z
      );
    }

    this.audio.playDrop();
    this.emitNoise(dropPos, 11, 0.55, item === 'meat');
    this.emitHud();
  }

  private handleInteract(): void {
    if (this.downed) return;
    if (this.hidingSpot) {
      this.exitHidingSpot();
      return;
    }

    // Revive nearby downed teammate in multiplayer
    if (this.nearbyDownedUid && this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'player:revive', targetUid: this.nearbyDownedUid }));
      this.audio.playPickup();
      this.showToast('Reviving teammate!', 2.0);
      return;
    }

    if (!this.hoveredTarget) return;
    const ud = this.hoveredTarget.userData;

    if (ud.interactType === 'door') {
      const door = this.world.doors.find((d) => d.id === ud.doorId);
      if (door) this.toggleDoor(door, true, false);
    } else if (ud.interactType === 'hide') {
      const spot = this.world.hidingSpots.find((s) => s.id === ud.hideId);
      if (spot) this.enterHidingSpot(spot);
    } else if (ud.interactType === 'item') {
      const item = this.world.items.find((i) => i.id === ud.worldItemId && !i.collected);
      if (item) this.pickupWorldItem(item);
    } else if (ud.interactType === 'prop') {
      const prop = this.world.props.find((p) => p.id === ud.propId);
      if (prop) this.interactWithProp(prop);
    }
    this.emitHud();
  }

  private toggleDoor(door: DoorEntity, byPlayer: boolean, fromNetwork: boolean): void {
    door.isOpen = !door.isOpen;
    door.targetAngle = door.isOpen ? -Math.PI * 0.48 : 0;
    const col = this.world.colliders[door.colliderIndex];
    if (door.isOpen) {
      col.minY = -999;
      col.maxY = -998;
    } else {
      Object.assign(col, door.closedCollider);
    }
    if (byPlayer && !fromNetwork && this.mode === 'multiplayer' && this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'world:door', doorId: door.id, isOpen: door.isOpen }));
    }
    if (byPlayer) {
      this.audio.playDoorCreak(door.isOpen);
      this.emitNoise(
        new THREE.Vector3(door.closedCollider.minX, door.closedCollider.minY, door.closedCollider.minZ),
        9,
        0.35
      );
    }
  }

  private enterHidingSpot(spot: HidingSpot): void {
    const grannyCanSeeNow =
      this.difficulty !== 'practice' &&
      !this.godMode &&
      this.grannyPos.distanceTo(this.playerPos) < 12 &&
      this.hasLineOfSight(this.grannyPos, this.playerPos);

    this.sawPlayerEnterHide = grannyCanSeeNow && this.grannyState === 'chase';
    this.hidingSpot = spot;
    this.playerPos.copy(spot.hidePos);
    this.playerYaw = spot.hideYaw;
    this.playerPitch = 0;
    this.crouching = spot.type === 'bed';
    if (spot.doorPivot) spot.doorPivot.rotation.y = 0.08;
    this.audio.playDoorCreak(false);
    this.showToast(`Hiding inside ${spot.label}. Press [E] to leave.`, 2.2);
  }

  private exitHidingSpot(): void {
    if (!this.hidingSpot) return;
    const spot = this.hidingSpot;
    if (spot.doorPivot) spot.doorPivot.rotation.y = 0.75;
    this.playerPos.copy(spot.exitPos);
    this.crouching = false;
    this.hidingSpot = null;
    this.sawPlayerEnterHide = false;
    this.audio.playDoorCreak(true);
  }

  private pickupWorldItem(item: WorldItem): void {
    if (this.heldItem) {
      const prev = this.heldItem;
      this.heldItem = item.itemId;
      item.collected = true;
      item.mesh.visible = false;
      if (this.mode === 'multiplayer' && this.ws?.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify({ type: 'world:pickup', worldItemId: item.id }));
        this.ws.send(
          JSON.stringify({
            type: 'world:drop',
            itemId: prev,
            x: item.position.x,
            y: item.position.y,
            z: item.position.z,
          })
        );
      } else {
        this.spawnLocalWorldItem(
          `swapped_${Date.now()}`,
          prev,
          item.position.x,
          item.position.y,
          item.position.z
        );
      }
    } else {
      this.heldItem = item.itemId;
      item.collected = true;
      item.mesh.visible = false;
      if (this.mode === 'multiplayer' && this.ws?.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify({ type: 'world:pickup', worldItemId: item.id }));
      }
    }

    this.updateViewModel(this.heldItem);
    this.audio.playPickup();
    const meta = ITEM_METADATA[this.heldItem];
    this.showToast(`Picked up ${meta.name} — ${meta.hint}`, 3.0);
  }

  private syncPropUsed(propId: string): void {
    if (this.mode === 'multiplayer' && this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'world:prop', propId }));
    }
  }

  private syncLocksToServer(escapeRoute?: EscapeRoute): void {
    if (this.mode === 'multiplayer' && this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(
        JSON.stringify({
          type: 'world:locks',
          locks: this.locks,
          carLocks: this.carLocks,
          metalDoorLocks: this.metalDoorLocks,
          heliLocks: this.heliLocks,
          escapeRoute: escapeRoute || null,
        })
      );
    }
  }

  private interactWithProp(prop: InteractiveProp): void {
    if (prop.kind === 'drawer_desk' || prop.kind === 'drawer_nightstand') {
      if (prop.used) return;
      prop.used = true;
      if (prop.extra?.drawerGroup) prop.extra.drawerGroup.position.z += 0.36;
      this.revealHiddenItems(prop.id);
      this.syncPropUsed(prop.id);
      this.audio.playDoorCreak(true);
      this.emitNoise(prop.worldPos, 8, 0.28);
      this.showToast(
        prop.kind === 'drawer_desk'
          ? 'Found Wire Cutters inside the desk drawer!'
          : 'The nightstand drawer is empty.',
        2.6
      );
    } else if (prop.kind === 'boarded_cupboard') {
      if (prop.used) return;
      if (this.heldItem !== 'hammer') {
        this.showToast('Nailed shut with heavy planks. Needs a Hammer.', 2.4);
        return;
      }
      prop.used = true;
      prop.extra?.boards?.forEach((b) => (b.visible = false));
      this.revealHiddenItems(prop.id);
      this.syncPropUsed(prop.id);
      this.audio.playWoodBreak();
      this.spawnBurst(prop.worldPos, 0x6b4728, 12);
      this.cameraShake = 0.08;
      this.emitNoise(prop.worldPos, 19, 0.9);
      this.showToast('Pried off the boards! A Safe Key glints inside.', 2.8);
    } else if (prop.kind === 'nailed_crate') {
      if (prop.used) return;
      if (this.heldItem !== 'crowbar') {
        this.showToast('Sealed wooden crate. Needs an Iron Crowbar.', 2.4);
        return;
      }
      prop.used = true;
      prop.extra?.boards?.forEach((b) => (b.visible = false));
      this.revealHiddenItems(prop.id);
      this.syncPropUsed(prop.id);
      this.audio.playWoodBreak();
      this.spawnBurst(prop.worldPos, 0x7a542f, 14);
      this.cameraShake = 0.08;
      this.emitNoise(prop.worldPos, 19, 0.9);
      this.showToast('Crate pried open! Found the Brass Padlock Key.', 2.8);
    } else if (prop.kind === 'wrench_vent') {
      if (prop.used) return;
      if (this.heldItem !== 'wrench') {
        this.showToast('Bolted iron vent hatch. Needs a Heavy Wrench.', 2.5);
        return;
      }
      prop.used = true;
      if (prop.extra?.coverMesh) prop.extra.coverMesh.visible = false;
      this.revealHiddenItems(prop.id);
      this.syncPropUsed(prop.id);
      this.audio.playPadlockClick();
      this.emitNoise(prop.worldPos, 13, 0.52);
      this.showToast('Unbolted the Iron Vent! A Power Fuse is inside.', 2.8);
    } else if (prop.kind === 'foyer_breaker') {
      if (prop.used) return;
      if (this.heldItem !== 'fuse') {
        this.showToast('Breaker panel missing a Power Fuse.', 2.4);
        return;
      }
      prop.used = true;
      this.locks.fuseInserted = true;
      this.consumeHeldItem();
      if (prop.extra?.fuseSlotMesh) prop.extra.fuseSlotMesh.visible = true;
      if (prop.extra?.breakerLedMat) {
        prop.extra.breakerLedMat.color.setHex(0x22c55e);
        prop.extra.breakerLedMat.emissive.setHex(0x22c55e);
      }
      this.syncPropUsed(prop.id);
      this.syncLocksToServer();
      this.audio.playWireSnipZap();
      this.showToast('Power Fuse inserted! Door Breaker Seal cleared.', 2.8);
    } else if (prop.kind === 'safe') {
      if (prop.used) return;
      if (this.heldItem !== 'safe_key') {
        this.showToast('Locked heavy iron safe. Needs the Safe Key.', 2.4);
        return;
      }
      prop.used = true;
      this.consumeHeldItem();
      if (prop.extra?.doorPivot) prop.extra.doorPivot.rotation.y = -Math.PI * 0.58;
      this.revealHiddenItems(prop.id);
      this.syncPropUsed(prop.id);
      this.audio.playSafeOpen();
      this.emitNoise(prop.worldPos, 13, 0.55);
      this.showToast('Safe unlocked! The Master Key is inside!', 3.0);
    } else if (prop.kind === 'fuse_box') {
      if (prop.used) return;
      if (this.heldItem !== 'wire_cutters') {
        this.showToast('Live high-voltage cable powers the Front Door. Needs Wire Cutters.', 2.6);
        return;
      }
      prop.used = true;
      this.locks.wireCut = true;
      if (prop.extra?.wireMesh) prop.extra.wireMesh.visible = false;
      if (prop.extra?.wireLedMat) {
        prop.extra.wireLedMat.color.setHex(0x22c55e);
        prop.extra.wireLedMat.emissive.setHex(0x22c55e);
      }
      const frontProp = this.world.props.find((p) => p.id === 'front_door');
      if (frontProp?.extra?.doorWireLedMat) {
        frontProp.extra.doorWireLedMat.color.setHex(0x22c55e);
        frontProp.extra.doorWireLedMat.emissive.setHex(0x22c55e);
      }
      this.syncPropUsed(prop.id);
      this.syncLocksToServer();
      this.audio.playWireSnipZap();
      this.spawnBurst(prop.worldPos, 0xfacc15, 16);
      this.emitNoise(prop.worldPos, 14, 0.65);
      this.showToast('Power cable cut! Front Door electric lock disabled.', 3.0);
    } else if (prop.kind === 'radio') {
      prop.used = true;
      this.audio.playGrannyWhisper();
      this.emitNoise(prop.worldPos, 24, 1.0);
      this.showToast('Radio blares static! Granny heard the noise.', 2.5);
    } else if (prop.kind === 'front_door') {
      this.interactWithFrontDoor(prop);
    } else if (prop.kind === 'escape_car') {
      this.interactWithCar(prop);
    } else if (prop.kind === 'escape_metal_door') {
      this.interactWithMetalDoor(prop);
    } else if (prop.kind === 'escape_helicopter') {
      this.interactWithHelicopter(prop);
    }
  }

  private interactWithFrontDoor(prop: InteractiveProp): void {
    if (!this.locks.plankRemoved && this.heldItem === 'hammer') {
      this.locks.plankRemoved = true;
      if (prop.extra?.plankMesh) prop.extra.plankMesh.visible = false;
      this.syncLocksToServer();
      this.audio.playWoodBreak();
      this.spawnBurst(prop.worldPos, 0x7c5432, 12);
      this.cameraShake = 0.08;
      this.emitNoise(prop.worldPos, 20, 0.92);
      this.showToast('Wooden barricade removed!', 2.6);
      return;
    }

    if (!this.locks.padlockUnlocked && this.heldItem === 'padlock_key') {
      this.locks.padlockUnlocked = true;
      this.consumeHeldItem();
      if (prop.extra?.padlockGroup) prop.extra.padlockGroup.visible = false;
      this.syncLocksToServer();
      this.audio.playPadlockClick();
      this.emitNoise(prop.worldPos, 10, 0.4);
      this.showToast('Brass padlock unlocked!', 2.5);
      return;
    }

    const otherFourClear =
      this.locks.plankRemoved &&
      this.locks.padlockUnlocked &&
      this.locks.fuseInserted &&
      this.locks.wireCut;

    if (!this.locks.masterUnlocked && this.heldItem === 'master_key') {
      this.locks.masterUnlocked = true;
      this.consumeHeldItem();
      this.syncLocksToServer();
      if (!otherFourClear) {
        this.audio.playPadlockClick();
        this.showToast('Master deadbolt unlocked! Clear remaining seals to escape.', 2.8);
        return;
      }
      this.triggerEscape(prop, false, 'front_door');
      return;
    }

    if (otherFourClear && this.locks.masterUnlocked) {
      this.triggerEscape(prop, false, 'front_door');
      return;
    }

    const missing: string[] = [];
    if (!this.locks.plankRemoved) missing.push('Wooden Plank (Hammer)');
    if (!this.locks.padlockUnlocked) missing.push('Padlock (Padlock Key)');
    if (!this.locks.fuseInserted) missing.push('Breaker Fuse (Fuse from Basement Vent)');
    if (!this.locks.wireCut) missing.push('Electric Cable (Cut in Basement Fuse Box)');
    if (!this.locks.masterUnlocked) missing.push('Master Lock (Master Key)');
    this.showToast(`Door Locked — Next: ${missing[0]}`, 2.8);
    this.audio.playPadlockClick();
  }

  private interactWithCar(prop: InteractiveProp): void {
    if (!this.carLocks.enginePartInstalled && this.heldItem === 'engine_part') {
      this.carLocks.enginePartInstalled = true;
      this.consumeHeldItem();
      this.applySyncedLocks(this.locks, this.carLocks);
      this.syncLocksToServer();
      this.audio.playPadlockClick();
      this.emitNoise(prop.worldPos, 12, 0.45);
      this.showToast('Engine Part installed in Sedan!', 2.5);
      return;
    }
    if (!this.carLocks.batteryInstalled && this.heldItem === 'car_battery') {
      this.carLocks.batteryInstalled = true;
      this.consumeHeldItem();
      this.applySyncedLocks(this.locks, this.carLocks);
      this.syncLocksToServer();
      this.audio.playWireSnipZap();
      this.showToast('Car Battery connected!', 2.5);
      return;
    }
    if (!this.carLocks.sparkPlugInstalled && this.heldItem === 'spark_plug') {
      this.carLocks.sparkPlugInstalled = true;
      this.consumeHeldItem();
      this.applySyncedLocks(this.locks, this.carLocks);
      this.syncLocksToServer();
      this.audio.playPadlockClick();
      this.showToast('Spark Plug fitted into engine!', 2.5);
      return;
    }
    if (!this.carLocks.fuelAdded && this.heldItem === 'gas_can') {
      this.carLocks.fuelAdded = true;
      this.consumeHeldItem();
      this.applySyncedLocks(this.locks, this.carLocks);
      this.syncLocksToServer();
      this.audio.playPickup();
      this.showToast('Sedan refueled with Gasoline!', 2.5);
      return;
    }
    const carReady =
      this.carLocks.enginePartInstalled &&
      this.carLocks.batteryInstalled &&
      this.carLocks.sparkPlugInstalled &&
      this.carLocks.fuelAdded;

    if (!this.carLocks.carKeyUsed && this.heldItem === 'car_key') {
      this.carLocks.carKeyUsed = true;
      this.consumeHeldItem();
      this.applySyncedLocks(this.locks, this.carLocks);
      if (!carReady) {
        this.syncLocksToServer();
        this.audio.playPadlockClick();
        this.showToast('Car Key in ignition! Finish installing engine, battery, spark plug & gas.', 3.0);
        return;
      }
      this.triggerEscape(prop, false, 'car');
      return;
    }
    if (carReady && this.carLocks.carKeyUsed) {
      this.triggerEscape(prop, false, 'car');
      return;
    }
    const missing: string[] = [];
    if (!this.carLocks.enginePartInstalled) missing.push('Engine Part');
    if (!this.carLocks.batteryInstalled) missing.push('Car Battery');
    if (!this.carLocks.sparkPlugInstalled) missing.push('Spark Plug');
    if (!this.carLocks.fuelAdded) missing.push('Gasoline Can');
    if (!this.carLocks.carKeyUsed) missing.push('Car Key');
    this.showToast(`Car Needs: ${missing.join(', ')}`, 3.0);
  }

  private interactWithMetalDoor(prop: InteractiveProp): void {
    if (!this.metalDoorLocks.boltCut && this.heldItem === 'bolt_cutters') {
      this.metalDoorLocks.boltCut = true;
      this.applySyncedLocks(this.locks, undefined, this.metalDoorLocks);
      this.syncLocksToServer();
      this.audio.playPadlockClick();
      this.emitNoise(prop.worldPos, 14, 0.6);
      this.showToast('Heavy steel chains cut!', 2.5);
      return;
    }
    if (!this.metalDoorLocks.wheelInstalled && this.heldItem === 'door_wheel') {
      this.metalDoorLocks.wheelInstalled = true;
      this.consumeHeldItem();
      this.applySyncedLocks(this.locks, undefined, this.metalDoorLocks);
      this.syncLocksToServer();
      this.audio.playDoorCreak(true);
      this.showToast('Valve Wheel attached and cranked!', 2.5);
      return;
    }
    if (!this.metalDoorLocks.keycardSwiped && this.heldItem === 'security_keycard') {
      this.metalDoorLocks.keycardSwiped = true;
      this.consumeHeldItem();
      this.applySyncedLocks(this.locks, undefined, this.metalDoorLocks);
      if (this.metalDoorLocks.boltCut && this.metalDoorLocks.wheelInstalled) {
        this.triggerEscape(prop, false, 'metal_door');
      } else {
        this.syncLocksToServer();
        this.audio.playWireSnipZap();
        this.showToast('Keycard accepted! Cut chain & attach Valve Wheel to open.', 2.8);
      }
      return;
    }
    if (
      this.metalDoorLocks.boltCut &&
      this.metalDoorLocks.wheelInstalled &&
      this.metalDoorLocks.keycardSwiped
    ) {
      this.triggerEscape(prop, false, 'metal_door');
      return;
    }
    const missing: string[] = [];
    if (!this.metalDoorLocks.boltCut) missing.push('Bolt Cutters');
    if (!this.metalDoorLocks.wheelInstalled) missing.push('Valve Wheel');
    if (!this.metalDoorLocks.keycardSwiped) missing.push('Security Keycard');
    this.showToast(`Metal Door Needs: ${missing.join(', ')}`, 3.0);
    this.audio.playPadlockClick();
  }

  private interactWithHelicopter(prop: InteractiveProp): void {
    if (!this.heliLocks.ductTapeApplied && this.heldItem === 'duct_tape') {
      this.heliLocks.ductTapeApplied = true;
      this.consumeHeldItem();
      this.applySyncedLocks(this.locks, undefined, undefined, this.heliLocks);
      this.syncLocksToServer();
      this.audio.playPickup();
      this.showToast('Fuel leak patched with Duct Tape!', 2.5);
      return;
    }
    if (!this.heliLocks.rotorInstalled && this.heldItem === 'helicopter_rotor') {
      this.heliLocks.rotorInstalled = true;
      this.consumeHeldItem();
      this.applySyncedLocks(this.locks, undefined, undefined, this.heliLocks);
      this.syncLocksToServer();
      this.audio.playPadlockClick();
      this.emitNoise(prop.worldPos, 14, 0.55);
      this.showToast('Main Rotor Blade bolted onto Helicopter!', 2.5);
      return;
    }
    if (!this.heliLocks.fuelFilled && this.heldItem === 'gas_can') {
      this.heliLocks.fuelFilled = true;
      this.consumeHeldItem();
      this.applySyncedLocks(this.locks, undefined, undefined, this.heliLocks);
      this.syncLocksToServer();
      this.audio.playPickup();
      this.showToast('Helicopter tank refueled!', 2.5);
      return;
    }
    if (!this.heliLocks.manualRead && this.heldItem === 'heli_manual') {
      this.heliLocks.manualRead = true;
      this.consumeHeldItem();
      this.applySyncedLocks(this.locks, undefined, undefined, this.heliLocks);
      this.syncLocksToServer();
      this.audio.playWireSnipZap();
      this.showToast('Cockpit flight checklist calibrated!', 2.5);
      return;
    }
    const heliReady =
      this.heliLocks.ductTapeApplied &&
      this.heliLocks.rotorInstalled &&
      this.heliLocks.fuelFilled &&
      this.heliLocks.manualRead;

    if (!this.heliLocks.heliKeyUsed && this.heldItem === 'heli_key') {
      this.heliLocks.heliKeyUsed = true;
      this.consumeHeldItem();
      this.applySyncedLocks(this.locks, undefined, undefined, this.heliLocks);
      if (!heliReady) {
        this.syncLocksToServer();
        this.audio.playPadlockClick();
        this.showToast('Helicopter Key inserted! Complete repairs & refueling first.', 2.8);
        return;
      }
      this.triggerEscape(prop, false, 'helicopter');
      return;
    }
    if (heliReady && this.heliLocks.heliKeyUsed) {
      this.triggerEscape(prop, false, 'helicopter');
      return;
    }
    const missing: string[] = [];
    if (!this.heliLocks.ductTapeApplied) missing.push('Duct Tape');
    if (!this.heliLocks.rotorInstalled) missing.push('Rotor Blade');
    if (!this.heliLocks.fuelFilled) missing.push('Gasoline Can');
    if (!this.heliLocks.manualRead) missing.push('Flight Manual');
    if (!this.heliLocks.heliKeyUsed) missing.push('Helicopter Key');
    this.showToast(`Helicopter Needs: ${missing.join(', ')}`, 3.0);
  }

  private triggerEscape(
    prop: InteractiveProp,
    fromNetwork: boolean,
    route: EscapeRoute = 'front_door'
  ): void {
    this.escapeRoute = route;
    if (route === 'front_door' && prop.extra?.frontDoorPivot) {
      prop.extra.frontDoorPivot.rotation.y = -Math.PI * 0.55;
    } else if (route === 'metal_door' && prop.extra?.metalDoorPivot) {
      prop.extra.metalDoorPivot.rotation.y = -Math.PI * 0.58;
    }
    if (!fromNetwork) this.syncLocksToServer(route);
    this.audio.playDoorCreak(true);
    this.audio.playEscapeChime();
    this.phase = 'escaped';
    if (document.pointerLockElement) document.exitPointerLock?.();
    this.emitHud();
  }

  private consumeHeldItem(): void {
    this.heldItem = null;
    this.updateViewModel(null);
  }

  private revealHiddenItems(containerId: string): void {
    this.world.items.forEach((it) => {
      if (it.hiddenInContainer === containerId) {
        it.hiddenInContainer = undefined;
        it.mesh.visible = true;
      }
    });
  }

  private spawnBurst(origin: THREE.Vector3, colorHex: number, count: number): void {
    const geo = new THREE.BoxGeometry(0.05, 0.05, 0.05);
    const mat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.8 });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.position.copy(origin);
      this.scene.add(m);
      this.particles.push({
        mesh: m,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 4,
          1.2 + Math.random() * 2.8,
          (Math.random() - 0.5) * 4
        ),
        life: 0,
        maxLife: 0.45 + Math.random() * 0.35,
      });
    }
  }

  // =========================================================================
  // COLLISION, STAIRS & NAVIGATION
  // =========================================================================
  private getFloorElevationAt(x: number, z: number, currentY: number): number {
    for (const st of this.world.stairs) {
      if (x >= st.minX && x <= st.maxX && z >= st.minZ && z <= st.maxZ) {
        const t = THREE.MathUtils.clamp((z - st.zStart) / (st.zEnd - st.zStart), 0, 1);
        const stairY = THREE.MathUtils.lerp(st.yStart, st.yEnd, t);
        if (Math.abs(stairY - currentY) < 1.35) return stairY;
      }
    }
    if (currentY > 5.2) return 6.8;
    if (currentY > 1.9) return 3.4;
    if (currentY < -1.8) return -3.6;
    return 0.0;
  }

  private resolveHorizontalCollisions(pos: THREE.Vector3, radius: number, height: number): void {
    const feetMin = pos.y + 0.35;
    const headMax = pos.y + height - 0.1;

    for (let i = 0; i < this.world.colliders.length; i++) {
      const c: BoxCollider = this.world.colliders[i];
      if (c.maxY <= feetMin || c.minY >= headMax) continue;

      const closestX = THREE.MathUtils.clamp(pos.x, c.minX, c.maxX);
      const closestZ = THREE.MathUtils.clamp(pos.z, c.minZ, c.maxZ);
      const dx = pos.x - closestX;
      const dz = pos.z - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < radius * radius) {
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          const push = radius - dist;
          pos.x += (dx / dist) * push;
          pos.z += (dz / dist) * push;
        } else {
          const penLeft = Math.abs(pos.x - c.minX);
          const penRight = Math.abs(c.maxX - pos.x);
          const penTop = Math.abs(pos.z - c.minZ);
          const penBottom = Math.abs(c.maxZ - pos.z);
          const m = Math.min(penLeft, penRight, penTop, penBottom);
          if (m === penLeft) pos.x = c.minX - radius;
          else if (m === penRight) pos.x = c.maxX + radius;
          else if (m === penTop) pos.z = c.minZ - radius;
          else pos.z = c.maxZ + radius;
        }
      }
    }
  }

  private hasLineOfSight(fromPos: THREE.Vector3, toPos: THREE.Vector3): boolean {
    if (Math.abs(fromPos.y - toPos.y) > 2.4) return false;
    _v1.set(fromPos.x, fromPos.y + 1.45, fromPos.z);
    _v2.set(toPos.x, toPos.y + (this.crouching ? 0.85 : 1.45), toPos.z);
    _v3.subVectors(_v2, _v1);
    const dist = _v3.length();
    if (dist < 0.2) return true;
    _v3.divideScalar(dist);

    const ray = new THREE.Ray(_v1, _v3);
    const box = new THREE.Box3();
    const hitPt = new THREE.Vector3();
    for (const c of this.world.colliders) {
      if (c.maxY < Math.min(_v1.y, _v2.y) - 0.5 || c.minY > Math.max(_v1.y, _v2.y) + 0.5) continue;
      box.min.set(c.minX, c.minY, c.minZ);
      box.max.set(c.maxX, c.maxY, c.maxZ);
      if (ray.intersectBox(box, hitPt)) {
        if (_v1.distanceTo(hitPt) < dist - 0.25) return false;
      }
    }
    return true;
  }

  private findClosestNavNode(pos: THREE.Vector3): number {
    let bestId = 0;
    let bestScore = Infinity;
    for (const n of this.world.navNodes) {
      const dy = Math.abs(n.pos.y - pos.y) * 2.5;
      const d = Math.hypot(n.pos.x - pos.x, n.pos.z - pos.z) + dy;
      if (d < bestScore) {
        bestScore = d;
        bestId = n.id;
      }
    }
    return bestId;
  }

  private computeShortestPath(startPos: THREE.Vector3, targetPos: THREE.Vector3): number[] {
    const startId = this.findClosestNavNode(startPos);
    const goalId = this.findClosestNavNode(targetPos);
    if (startId === goalId) return [goalId];

    const queue: number[] = [startId];
    const visited = new Set<number>([startId]);
    const parent = new Map<number, number>();

    while (queue.length > 0) {
      const curr = queue.shift()!;
      if (curr === goalId) break;
      const node = this.world.navNodes[curr];
      for (const nb of node.neighbors) {
        if (!visited.has(nb)) {
          visited.add(nb);
          parent.set(nb, curr);
          queue.push(nb);
        }
      }
    }

    const path: number[] = [];
    let cur: number | undefined = goalId;
    while (cur !== undefined && cur !== startId) {
      path.unshift(cur);
      cur = parent.get(cur);
    }
    return path.length > 0 ? path : [goalId];
  }

  // =========================================================================
  // MAIN SIMULATION LOOP
  // =========================================================================
  private startLoop(): void {
    const tick = () => {
      if (this.disposed) return;
      const now = performance.now();
      const rawDt = (now - this.lastTime) / 1000;
      this.lastTime = now;
      const dt = Math.min(rawDt, 0.05);

      this.update(dt, now * 0.001);
      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) this.afterDraw(tick);
      else this.frameId = requestAnimationFrame(tick);
    };

    if (this.isSoftwareGl) this.afterDraw(tick);
    else this.frameId = requestAnimationFrame(tick);
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private update(dt: number, elapsed: number): void {
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      return;
    }

    for (const fl of this.world.flickerLights) {
      const wave =
        Math.sin(elapsed * 7.3 + fl.seed) * 0.08 +
        Math.sin(elapsed * 19.7 + fl.seed * 2) * 0.05;
      fl.light.intensity = fl.baseIntensity + wave;
    }

    for (const door of this.world.doors) {
      door.currentAngle = THREE.MathUtils.damp(door.currentAngle, door.targetAngle, 9, dt);
      door.pivot.rotation.y = door.currentAngle;
    }

    const heliProp = this.world.props.find((p) => p.id === 'escape_helicopter');
    if (heliProp?.extra?.rotorGroup && heliProp.extra.rotorGroup.visible) {
      const spinSpeed =
        this.heliLocks.heliKeyUsed || this.escapeRoute === 'helicopter' ? 14.0 : 1.4;
      heliProp.extra.rotorGroup.rotation.y += dt * spinSpeed;
    }

    if (this.dustPoints) this.dustPoints.rotation.y = elapsed * 0.015;

    if (this.statusToastTimer > 0) {
      this.statusToastTimer -= dt;
      if (this.statusToastTimer <= 0) this.statusToast = null;
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
      } else {
        p.vel.y -= 9.8 * dt;
        p.mesh.position.addScaledVector(p.vel, dt);
        p.mesh.rotation.x += dt * 6;
      }
    }

    // Thrown Bottles & Meat Bait
    for (let i = this.thrownProjectiles.length - 1; i >= 0; i--) {
      const b = this.thrownProjectiles[i];
      b.vel.y -= 14 * dt;
      b.mesh.position.addScaledVector(b.vel, dt);
      b.mesh.rotation.x += dt * 7;
      const floorY = this.getFloorElevationAt(b.mesh.position.x, b.mesh.position.z, b.mesh.position.y);
      if (b.mesh.position.y <= floorY + 0.12) {
        if (b.itemId === 'glass_bottle') {
          this.audio.playGlassShatter();
          this.spawnBurst(b.mesh.position, 0x5aa37e, 16);
          this.emitNoise(b.mesh.position.clone(), 26, 1.0, false);
        } else {
          // Meat lands as persistent bait!
          this.audio.playDrop();
          const dropPos = b.mesh.position.clone();
          dropPos.y = floorY + 0.06;
          this.spawnLocalWorldItem(`meat_bait_${Date.now()}`, 'meat', dropPos.x, dropPos.y, dropPos.z);
          this.emitNoise(dropPos, 28, 0.9, true);
          this.showToast('Raw Meat landed! Granny is lured by the scent!', 2.6);
        }
        this.scene.remove(b.mesh);
        this.thrownProjectiles.splice(i, 1);
      }
    }

    // Title Screen Atmospheric Camera Pan
    if (this.phase === 'title') {
      this.titleTime += dt;
      this.flashlight.visible = false;
      this.viewModelGroup.visible = false;
      const camX = Math.sin(this.titleTime * 0.22) * 1.8;
      const camZ = -3.8 + Math.cos(this.titleTime * 0.16) * 1.4;
      this.camera.position.set(camX, 1.75 + Math.sin(this.titleTime * 0.35) * 0.1, camZ);
      this.camera.lookAt(0, 1.35, -10.0);

      this.granny.root.visible = true;
      const gx = Math.sin(this.titleTime * 0.45) * 2.2;
      this.granny.root.position.set(gx, 0.0, -7.2);
      this.granny.root.rotation.y = Math.cos(this.titleTime * 0.45) > 0 ? Math.PI / 2 : -Math.PI / 2;
      this.animateGrannyWalk(dt, 2.0, false);
      return;
    }

    if (this.phase === 'day_intro') {
      this.phaseTimer -= dt;
      this.updateCameraTransform(dt);
      if (this.phaseTimer <= 0) {
        this.phase = 'playing';
        this.emitHud();
      }
      return;
    }

    if (this.phase === 'caught') {
      this.phaseTimer -= dt;
      const lookTarget = this.grannyPos.clone().add(new THREE.Vector3(0, 1.56, 0));
      this.camera.position.copy(this.playerPos).add(new THREE.Vector3(0, 1.45, 0));
      this.camera.position.x += (Math.random() - 0.5) * 0.12;
      this.camera.position.y += (Math.random() - 0.5) * 0.12;
      this.camera.lookAt(lookTarget);

      if (this.phaseTimer <= 0) {
        if (this.day >= this.maxDays) {
          this.phase = 'gameover';
          if (document.pointerLockElement) document.exitPointerLock?.();
          this.emitHud();
        } else {
          this.resetForDay(this.day + 1);
        }
      }
      return;
    }

    if (this.phase !== 'playing') return;

    this.elapsedSeconds += dt;
    this.noiseLevel = Math.max(0, this.noiseLevel - dt * 0.45);
    if (this.alertCooldown > 0) this.alertCooldown -= dt;

    this.updatePlayer(dt);
    this.updateBearTraps(dt);

    if (this.mode === 'multiplayer') {
      this.updateRemoteAvatars(dt);
      this.updateSyncedGranny(dt);
      this.netSyncTimer += dt;
      if (this.netSyncTimer >= 0.05 && this.ws?.readyState === WebSocket.OPEN) {
        this.netSyncTimer = 0;
        this.ws.send(
          JSON.stringify({
            type: 'player:move',
            x: this.playerPos.x,
            y: this.playerPos.y,
            z: this.playerPos.z,
            yaw: this.playerYaw,
            crouching: this.crouching,
            hiding: Boolean(this.hidingSpot),
            flashlightOn: this.flashlightOn,
            heldItem: this.heldItem,
          })
        );
      }
    } else {
      this.updateGrannyAI(dt);
    }

    this.updateInteractionRaycast();
    this.updateCameraTransform(dt);

    const danger = this.computeDangerLevel();
    this.audio.updateHeartbeat(dt, danger);

    this.hudSyncTimer += dt;
    if (this.hudSyncTimer >= 0.08) {
      this.hudSyncTimer = 0;
      this.emitHud();
    }
  }

  private updateRemoteAvatars(dt: number): void {
    for (const entry of this.remoteAvatars.values()) {
      entry.rig.root.position.x = THREE.MathUtils.damp(entry.rig.root.position.x, entry.targetPos.x, 12, dt);
      entry.rig.root.position.y = THREE.MathUtils.damp(entry.rig.root.position.y, entry.targetPos.y, 12, dt);
      entry.rig.root.position.z = THREE.MathUtils.damp(entry.rig.root.position.z, entry.targetPos.z, 12, dt);
      entry.rig.root.rotation.y = entry.targetYaw + Math.PI;
    }
  }

  private updateSyncedGranny(dt: number): void {
    this.granny.root.visible = this.difficulty !== 'practice';
    if (!this.granny.root.visible) return;
    const prevX = this.grannyPos.x;
    const prevZ = this.grannyPos.z;
    this.grannyPos.x = THREE.MathUtils.damp(this.grannyPos.x, this.grannyTargetPos.x, 10, dt);
    this.grannyPos.y = THREE.MathUtils.damp(this.grannyPos.y, this.grannyTargetPos.y, 10, dt);
    this.grannyPos.z = THREE.MathUtils.damp(this.grannyPos.z, this.grannyTargetPos.z, 10, dt);

    let diff = this.grannyTargetYaw - this.grannyYaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.grannyYaw += diff * Math.min(1, dt * 10);

    const moved = Math.hypot(this.grannyPos.x - prevX, this.grannyPos.z - prevZ) / Math.max(0.001, dt);
    if (moved > 0.2 && !this.grannyFrozen) {
      this.animateGrannyWalk(dt, moved, this.grannyState === 'chase');
      const dist = this.grannyPos.distanceTo(this.playerPos);
      this.grannyStepTimer -= dt;
      if (this.grannyStepTimer <= 0) {
        this.grannyStepTimer = this.grannyState === 'chase' ? 0.34 : 0.52;
        _v1.subVectors(this.grannyPos, this.playerPos);
        _right.set(Math.cos(this.playerYaw), 0, -Math.sin(this.playerYaw));
        const pan = _v1.normalize().dot(_right);
        this.audio.playGrannyStep(dist, pan);
      }
    }
    this.granny.root.position.copy(this.grannyPos);
    this.granny.root.rotation.y = this.grannyYaw;
    this.granny.eyeLight.intensity = this.grannyState === 'chase' ? 1.1 : 0.45;
  }

  private updatePlayer(dt: number): void {
    const turnSpeed = 2.0;
    if (this.keys['ArrowLeft']) this.playerYaw += turnSpeed * dt;
    if (this.keys['ArrowRight']) this.playerYaw -= turnSpeed * dt;
    if (this.keys['ArrowUp'])
      this.playerPitch = Math.min(Math.PI * 0.44, this.playerPitch + turnSpeed * 0.8 * dt);
    if (this.keys['ArrowDown'])
      this.playerPitch = Math.max(-Math.PI * 0.44, this.playerPitch - turnSpeed * 0.8 * dt);

    const targetEye = this.downed
      ? 0.35
      : this.hidingSpot
      ? this.hidingSpot.type === 'bed'
        ? 0.42
        : 1.48
      : this.crouching
      ? 0.92
      : 1.62;
    this.eyeHeight = THREE.MathUtils.damp(this.eyeHeight, targetEye, 10, dt);

    if (this.hidingSpot || this.downed) {
      this.bobPhase = 0;
      return;
    }

    if (this.trappedTimer > 0) {
      this.trappedTimer -= dt;
      return;
    }

    const moveFwd =
      (this.keys['KeyW'] ? 1 : 0) - (this.keys['KeyS'] ? 1 : 0) + this.touchMoveY;
    const moveStrafe =
      (this.keys['KeyD'] ? 1 : 0) - (this.keys['KeyA'] ? 1 : 0) + this.touchMoveX;

    if (Math.abs(moveFwd) > 0.05 || Math.abs(moveStrafe) > 0.05) {
      const sprinting = Boolean(this.keys['ShiftLeft'] || this.keys['ShiftRight']) && !this.crouching;
      const speed = this.crouching ? 2.15 : sprinting ? 4.85 : 3.35;

      _forward.set(-Math.sin(this.playerYaw), 0, -Math.cos(this.playerYaw));
      _right.set(Math.cos(this.playerYaw), 0, -Math.sin(this.playerYaw));

      _v1.set(0, 0, 0);
      _v1.addScaledVector(_forward, moveFwd);
      _v1.addScaledVector(_right, moveStrafe);
      if (_v1.lengthSq() > 1) _v1.normalize();

      this.playerPos.x += _v1.x * speed * dt;
      this.playerPos.z += _v1.z * speed * dt;

      this.currentFloorY = this.getFloorElevationAt(
        this.playerPos.x,
        this.playerPos.z,
        this.currentFloorY
      );
      this.playerPos.y = THREE.MathUtils.damp(this.playerPos.y, this.currentFloorY, 14, dt);

      this.resolveHorizontalCollisions(
        this.playerPos,
        0.36,
        this.crouching ? 1.15 : 1.75
      );

      this.bobPhase += dt * (sprinting ? 12 : this.crouching ? 6 : 9);
      this.footstepTimer -= dt;
      if (this.footstepTimer <= 0) {
        this.footstepTimer = sprinting ? 0.32 : this.crouching ? 0.56 : 0.44;
        const onCreaky = this.world.creakyZones.some(
          (cz) =>
            Math.abs(this.playerPos.y - cz.floorY) < 0.4 &&
            this.playerPos.x >= cz.minX &&
            this.playerPos.x <= cz.maxX &&
            this.playerPos.z >= cz.minZ &&
            this.playerPos.z <= cz.maxZ
        );
        this.audio.playFootstep(this.crouching, onCreaky);

        if (onCreaky && !this.crouching) {
          this.emitNoise(this.playerPos, 16, 0.72);
        } else if (sprinting) {
          this.emitNoise(this.playerPos, 12, 0.48);
        }
      }
    } else {
      this.currentFloorY = this.getFloorElevationAt(
        this.playerPos.x,
        this.playerPos.z,
        this.currentFloorY
      );
      this.playerPos.y = THREE.MathUtils.damp(this.playerPos.y, this.currentFloorY, 14, dt);
    }
  }

  private updateBearTraps(dt: number): void {
    for (const trap of this.world.bearTraps) {
      if (trap.triggered) {
        trap.resetTimer -= dt;
        if (trap.resetTimer <= 0) {
          trap.triggered = false;
          trap.jawLeft.rotation.x = Math.PI / 2;
          trap.jawRight.rotation.x = -Math.PI / 2;
        }
        continue;
      }

      if (this.hidingSpot || this.godMode) continue;
      const dist = Math.hypot(this.playerPos.x - trap.pos.x, this.playerPos.z - trap.pos.z);
      if (dist < 0.42 && Math.abs(this.playerPos.y - trap.pos.y) < 0.4) {
        trap.triggered = true;
        trap.resetTimer = 14;
        trap.jawLeft.rotation.x = 0.25;
        trap.jawRight.rotation.x = -0.25;
        this.trappedTimer = 2.4;
        this.cameraShake = 0.14;
        this.hitstopTimer = 0.05;
        this.audio.playBearTrapSnap();
        this.emitNoise(trap.pos, 26, 1.0);
        this.showToast('BEAR TRAP! Granny heard the snap!', 2.6);
      }
    }
  }

  private updateGrannyAI(dt: number): void {
    if (this.difficulty === 'practice') {
      this.granny.root.visible = false;
      return;
    }
    this.granny.root.visible = true;
    if (this.grannyFrozen) return;

    if (this.grannyMeatTimer > 0) {
      this.grannyMeatTimer -= dt;
      // Walk to meat then stay chewing/investigating
      if (this.grannyPos.distanceTo(this.grannyInvestigatePos) > 1.1) {
        this.stepGrannyAlongPath(dt, 2.8);
      }
      return;
    }

    const patrolSpeed =
      this.difficulty === 'easy' ? 2.2 : this.difficulty === 'hard' ? 3.3 : 2.75;
    const chaseSpeed =
      this.difficulty === 'easy' ? 3.2 : this.difficulty === 'hard' ? 4.8 : 4.05;
    const sightRange =
      this.difficulty === 'easy' ? 11 : this.difficulty === 'hard' ? 17 : 14;

    const distToPlayer = this.grannyPos.distanceTo(this.playerPos);
    const canSeePlayer =
      !this.godMode &&
      (!this.hidingSpot || this.sawPlayerEnterHide) &&
      distToPlayer <= sightRange * (this.crouching ? 0.72 : 1.0) * (this.flashlightOn ? 1.0 : 0.78) &&
      this.hasLineOfSight(this.grannyPos, this.playerPos);

    if (canSeePlayer) {
      if (this.grannyState !== 'chase' && this.alertCooldown <= 0) {
        this.audio.playAlertSting();
        this.alertCooldown = 4.0;
        this.showToast('Granny spotted you! RUN or HIDE!', 2.2);
      }
      this.grannyState = 'chase';
      this.grannyLastSeenPlayerPos.copy(this.playerPos);
      this.grannySearchTimer = 4.5;
    }

    if (canSeePlayer && distToPlayer < 1.25 && Math.abs(this.grannyPos.y - this.playerPos.y) < 1.3) {
      this.triggerCapture();
      return;
    }

    let speed = patrolSpeed;
    let targetPoint: THREE.Vector3 | null = null;

    if (this.grannyState === 'chase') {
      speed = chaseSpeed;
      if (canSeePlayer && Math.abs(this.grannyPos.y - this.playerPos.y) < 0.9) {
        targetPoint = this.playerPos;
      } else {
        if (this.grannyPath.length === 0) {
          this.grannyPath = this.computeShortestPath(
            this.grannyPos,
            this.grannyLastSeenPlayerPos
          );
        }
        const nextNode = this.world.navNodes[this.grannyPath[0]];
        if (nextNode) {
          targetPoint = nextNode.pos;
          if (this.grannyPos.distanceTo(nextNode.pos) < 0.85) this.grannyPath.shift();
        }
        this.grannySearchTimer -= dt;
        if (this.grannySearchTimer <= 0 && !canSeePlayer) {
          this.grannyState = 'search';
          this.grannyWaitTimer = 2.4;
        }
      }
    } else if (this.grannyState === 'investigate') {
      speed = patrolSpeed * 1.18;
      if (this.grannyPath.length > 0) {
        const nextNode = this.world.navNodes[this.grannyPath[0]];
        if (nextNode) {
          targetPoint = nextNode.pos;
          if (this.grannyPos.distanceTo(nextNode.pos) < 0.85) this.grannyPath.shift();
        }
      } else {
        targetPoint = this.grannyInvestigatePos;
        if (this.grannyPos.distanceTo(this.grannyInvestigatePos) < 1.0) {
          this.grannyState = 'search';
          this.grannyWaitTimer = 2.8;
        }
      }
    } else if (this.grannyState === 'search') {
      this.grannyWaitTimer -= dt;
      this.grannyYaw += Math.sin(this.elapsedSeconds * 2.2) * dt * 1.6;
      if (this.grannyWaitTimer <= 0) {
        this.grannyState = 'patrol';
        this.pickNextPatrolNode();
      }
    } else {
      const node = this.world.navNodes[this.grannyTargetNode];
      if (node) {
        targetPoint = node.pos;
        if (this.grannyPos.distanceTo(node.pos) < 0.85) {
          if (this.grannyPath.length > 0) {
            this.grannyTargetNode = this.grannyPath.shift()!;
          } else {
            this.grannyWaitTimer -= dt;
            if (this.grannyWaitTimer <= 0) {
              this.pickNextPatrolNode();
              this.grannyWaitTimer = 0.6 + Math.random() * 1.4;
            }
            targetPoint = null;
          }
        }
      }
    }

    if (targetPoint) {
      this.moveGrannyToward(targetPoint, speed, dt, distToPlayer);
    } else {
      this.granny.rightArm.rotation.x = THREE.MathUtils.damp(
        this.granny.rightArm.rotation.x,
        -0.15,
        6,
        dt
      );
    }

    this.granny.root.position.copy(this.grannyPos);
    this.granny.root.rotation.y = this.grannyYaw;
    this.granny.eyeLight.intensity = this.grannyState === 'chase' ? 1.1 : 0.45;
  }

  private stepGrannyAlongPath(dt: number, speed: number): void {
    let targetPoint: THREE.Vector3 | null = null;
    if (this.grannyPath.length > 0) {
      const nextNode = this.world.navNodes[this.grannyPath[0]];
      if (nextNode) {
        targetPoint = nextNode.pos;
        if (this.grannyPos.distanceTo(nextNode.pos) < 0.85) this.grannyPath.shift();
      }
    } else {
      targetPoint = this.grannyInvestigatePos;
    }
    if (targetPoint) {
      this.moveGrannyToward(targetPoint, speed, dt, this.grannyPos.distanceTo(this.playerPos));
      this.granny.root.position.copy(this.grannyPos);
      this.granny.root.rotation.y = this.grannyYaw;
    }
  }

  private moveGrannyToward(
    targetPoint: THREE.Vector3,
    speed: number,
    dt: number,
    distToPlayer: number
  ): void {
    const dx = targetPoint.x - this.grannyPos.x;
    const dz = targetPoint.z - this.grannyPos.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 0.05) {
      this.grannyPos.x += (dx / dist) * speed * dt;
      this.grannyPos.z += (dz / dist) * speed * dt;
      this.grannyPos.y = THREE.MathUtils.damp(this.grannyPos.y, targetPoint.y, 8, dt);

      const desiredYaw = Math.atan2(dx, dz);
      let diff = desiredYaw - this.grannyYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.grannyYaw += diff * Math.min(1, dt * 8);

      for (const door of this.world.doors) {
        if (!door.isOpen && Math.abs(door.closedCollider.minY - this.grannyPos.y) < 1.2) {
          const dcx = (door.closedCollider.minX + door.closedCollider.maxX) / 2;
          const dcz = (door.closedCollider.minZ + door.closedCollider.maxZ) / 2;
          if (Math.hypot(this.grannyPos.x - dcx, this.grannyPos.z - dcz) < 1.15) {
            this.toggleDoor(door, false, false);
            this.audio.playDoorCreak(true);
          }
        }
      }

      this.grannyStepTimer -= dt;
      if (this.grannyStepTimer <= 0) {
        this.grannyStepTimer = this.grannyState === 'chase' ? 0.34 : 0.52;
        _v1.subVectors(this.grannyPos, this.playerPos);
        _right.set(Math.cos(this.playerYaw), 0, -Math.sin(this.playerYaw));
        const pan = _v1.normalize().dot(_right);
        this.audio.playGrannyStep(distToPlayer, pan);
      }

      this.animateGrannyWalk(dt, speed, this.grannyState === 'chase');
    }
  }

  private pickNextPatrolNode(): void {
    const randomNode = Math.floor(Math.random() * this.world.navNodes.length);
    this.grannyPath = this.computeShortestPath(
      this.grannyPos,
      this.world.navNodes[randomNode].pos
    );
    if (this.grannyPath.length > 0) {
      this.grannyTargetNode = this.grannyPath.shift()!;
    }
  }

  private animateGrannyWalk(dt: number, speed: number, chasing: boolean): void {
    this.grannyWalkPhase += dt * speed * 2.6;
    const swing = Math.sin(this.grannyWalkPhase) * 0.48;
    this.granny.leftLeg.rotation.x = swing;
    this.granny.rightLeg.rotation.x = -swing;
    this.granny.leftArm.rotation.x = -swing * 0.6;
    this.granny.rightArm.rotation.x = chasing
      ? -1.25 + Math.sin(this.grannyWalkPhase * 1.4) * 0.25
      : -0.25 + swing * 0.4;
    this.granny.torso.rotation.z = Math.sin(this.grannyWalkPhase) * 0.05;
    this.granny.head.rotation.z = Math.sin(this.grannyWalkPhase * 0.5) * 0.09;
  }

  private triggerCapture(): void {
    this.phase = 'caught';
    this.phaseTimer = 1.85;
    this.hitstopTimer = 0.06;
    this.audio.playJumpScare();
    this.granny.rightArm.rotation.x = -1.6;
    _v1.subVectors(this.playerPos, this.grannyPos);
    _v1.y = 0;
    if (_v1.lengthSq() > 0.01) {
      _v1.normalize();
      this.grannyPos.copy(this.playerPos).addScaledVector(_v1, -0.95);
      this.granny.root.position.copy(this.grannyPos);
      this.granny.root.lookAt(this.playerPos.x, this.grannyPos.y, this.playerPos.z);
    }
    this.emitHud();
  }

  private updateInteractionRaycast(): void {
    this.nearbyDownedUid = null;
    if (this.downed) {
      this.hoveredTarget = null;
      this.promptText = 'DOWNED — Waiting for a teammate to revive you...';
      this.promptCanAct = false;
      return;
    }

    if (this.hidingSpot) {
      this.hoveredTarget = null;
      this.promptText = `[E] Exit ${this.hidingSpot.label}`;
      this.promptCanAct = true;
      return;
    }

    // Check nearby downed teammates first
    for (const entry of this.remoteAvatars.values()) {
      if (entry.downed && entry.targetPos.distanceTo(this.playerPos) < 2.2) {
        this.nearbyDownedUid = entry.uid;
        this.promptText = `[E] Revive ${entry.displayName}`;
        this.promptCanAct = true;
        return;
      }
    }

    _raycaster.setFromCamera(_centerNdc, this.camera);
    _raycaster.far = 2.65;
    const hits = _raycaster.intersectObjects(this.world.interactables, false);

    this.hoveredTarget = null;
    this.promptText = null;
    this.promptCanAct = false;

    if (hits.length === 0) return;

    let validTarget: THREE.Object3D | null = null;
    for (const h of hits) {
      const obj = h.object;
      const u = obj.userData;
      if (u.interactType === 'item') {
        const it = this.world.items.find((i) => i.id === u.worldItemId);
        if (!it || it.collected || it.hiddenInContainer) continue;
      }
      let blocked = false;
      const box = new THREE.Box3();
      const pt = new THREE.Vector3();
      for (const c of this.world.colliders) {
        if (c.id && u.doorId === c.id) continue;
        if (c.id && u.propId === c.id) continue;
        if (c.maxY < this.camera.position.y - 1.5 || c.minY > this.camera.position.y + 1.0) continue;
        box.min.set(c.minX, c.minY, c.minZ);
        box.max.set(c.maxX, c.maxY, c.maxZ);
        if (_raycaster.ray.intersectBox(box, pt)) {
          if (this.camera.position.distanceTo(pt) < h.distance - 0.18) {
            blocked = true;
            break;
          }
        }
      }
      if (!blocked) {
        validTarget = obj;
        break;
      }
    }

    if (!validTarget) return;
    const target = validTarget;
    const ud = target.userData;
    this.hoveredTarget = target;

    if (ud.interactType === 'door') {
      const door = this.world.doors.find((d) => d.id === ud.doorId);
      if (door) {
        this.promptText = `[E] ${door.isOpen ? 'Close' : 'Open'} ${door.label}`;
        this.promptCanAct = true;
      }
    } else if (ud.interactType === 'hide') {
      const spot = this.world.hidingSpots.find((s) => s.id === ud.hideId);
      if (spot) {
        this.promptText = `[E] Hide in ${spot.label}`;
        this.promptCanAct = true;
      }
    } else if (ud.interactType === 'item') {
      const item = this.world.items.find((i) => i.id === ud.worldItemId && !i.collected);
      if (item) {
        this.promptText = `[E] Pick up ${ITEM_METADATA[item.itemId].name}`;
        this.promptCanAct = true;
      }
    } else if (ud.interactType === 'prop') {
      const prop = this.world.props.find((p) => p.id === ud.propId);
      if (!prop) return;
      if (prop.kind === 'drawer_desk' || prop.kind === 'drawer_nightstand') {
        if (!prop.used) {
          this.promptText = '[E] Open Drawer';
          this.promptCanAct = true;
        }
      } else if (prop.kind === 'boarded_cupboard') {
        if (!prop.used) {
          this.promptCanAct = this.heldItem === 'hammer';
          this.promptText = this.promptCanAct
            ? '[E] Pry Boards (Hammer)'
            : 'Boarded Cupboard — Needs Hammer';
        }
      } else if (prop.kind === 'nailed_crate') {
        if (!prop.used) {
          this.promptCanAct = this.heldItem === 'crowbar';
          this.promptText = this.promptCanAct
            ? '[E] Pry Crate Open (Crowbar)'
            : 'Nailed Crate — Needs Crowbar';
        }
      } else if (prop.kind === 'wrench_vent') {
        if (!prop.used) {
          this.promptCanAct = this.heldItem === 'wrench';
          this.promptText = this.promptCanAct
            ? '[E] Unbolt Iron Vent (Heavy Wrench)'
            : 'Bolted Iron Vent — Needs Heavy Wrench';
        }
      } else if (prop.kind === 'foyer_breaker') {
        if (!prop.used) {
          this.promptCanAct = this.heldItem === 'fuse';
          this.promptText = this.promptCanAct
            ? '[E] Insert Power Fuse'
            : 'Power Breaker — Needs Power Fuse';
        }
      } else if (prop.kind === 'safe') {
        if (!prop.used) {
          this.promptCanAct = this.heldItem === 'safe_key';
          this.promptText = this.promptCanAct
            ? '[E] Unlock Iron Safe (Safe Key)'
            : 'Locked Iron Safe — Needs Safe Key';
        }
      } else if (prop.kind === 'fuse_box') {
        if (!prop.used) {
          this.promptCanAct = this.heldItem === 'wire_cutters';
          this.promptText = this.promptCanAct
            ? '[E] Cut Live Wire (Wire Cutters)'
            : 'Fuse Box — Needs Wire Cutters';
        }
      } else if (prop.kind === 'radio') {
        this.promptText = '[E] Turn On Radio (Lure Granny)';
        this.promptCanAct = true;
      } else if (prop.kind === 'front_door') {
        this.promptCanAct = true;
        if (!this.locks.plankRemoved && this.heldItem === 'hammer') {
          this.promptText = '[E] Remove Door Plank (Hammer)';
        } else if (!this.locks.padlockUnlocked && this.heldItem === 'padlock_key') {
          this.promptText = '[E] Unlock Padlock (Padlock Key)';
        } else if (!this.locks.masterUnlocked && this.heldItem === 'master_key') {
          this.promptText = '[E] Unlock Master Lock (Master Key)';
        } else if (
          this.locks.plankRemoved &&
          this.locks.padlockUnlocked &&
          this.locks.fuseInserted &&
          this.locks.wireCut &&
          this.locks.masterUnlocked
        ) {
          this.promptText = '[E] OPEN FRONT DOOR & ESCAPE!';
        } else {
          this.promptText = '[E] Inspect Front Door Seals';
        }
      } else if (prop.kind === 'escape_car') {
        this.promptCanAct = true;
        if (!this.carLocks.enginePartInstalled && this.heldItem === 'engine_part') {
          this.promptText = '[E] Install Engine Part into Car';
        } else if (!this.carLocks.batteryInstalled && this.heldItem === 'car_battery') {
          this.promptText = '[E] Connect Car Battery';
        } else if (!this.carLocks.sparkPlugInstalled && this.heldItem === 'spark_plug') {
          this.promptText = '[E] Install Spark Plug';
        } else if (!this.carLocks.fuelAdded && this.heldItem === 'gas_can') {
          this.promptText = '[E] Refuel Car (Gasoline Can)';
        } else if (
          this.carLocks.enginePartInstalled &&
          this.carLocks.batteryInstalled &&
          this.carLocks.sparkPlugInstalled &&
          this.carLocks.fuelAdded &&
          (this.carLocks.carKeyUsed || this.heldItem === 'car_key')
        ) {
          this.promptText = '[E] DRIVE CAR & ESCAPE!';
        } else if (!this.carLocks.carKeyUsed && this.heldItem === 'car_key') {
          this.promptText = '[E] Insert Car Key';
        } else {
          this.promptText = '[E] Inspect Escape Car (Needs Parts & Fuel)';
        }
      } else if (prop.kind === 'escape_metal_door') {
        this.promptCanAct = true;
        if (!this.metalDoorLocks.boltCut && this.heldItem === 'bolt_cutters') {
          this.promptText = '[E] Cut Steel Chains (Bolt Cutters)';
        } else if (!this.metalDoorLocks.wheelInstalled && this.heldItem === 'door_wheel') {
          this.promptText = '[E] Attach Valve Wheel';
        } else if (!this.metalDoorLocks.keycardSwiped && this.heldItem === 'security_keycard') {
          this.promptText = '[E] Swipe Security Keycard';
        } else if (
          this.metalDoorLocks.boltCut &&
          this.metalDoorLocks.wheelInstalled &&
          this.metalDoorLocks.keycardSwiped
        ) {
          this.promptText = '[E] OPEN METAL DOOR & ESCAPE!';
        } else {
          this.promptText = '[E] Inspect Bunker Metal Door';
        }
      } else if (prop.kind === 'escape_helicopter') {
        this.promptCanAct = true;
        if (!this.heliLocks.ductTapeApplied && this.heldItem === 'duct_tape') {
          this.promptText = '[E] Patch Helicopter (Duct Tape)';
        } else if (!this.heliLocks.rotorInstalled && this.heldItem === 'helicopter_rotor') {
          this.promptText = '[E] Install Main Rotor Blade';
        } else if (!this.heliLocks.fuelFilled && this.heldItem === 'gas_can') {
          this.promptText = '[E] Refuel Helicopter (Gasoline Can)';
        } else if (!this.heliLocks.manualRead && this.heldItem === 'heli_manual') {
          this.promptText = '[E] Calibrate Cockpit (Flight Manual)';
        } else if (
          this.heliLocks.ductTapeApplied &&
          this.heliLocks.rotorInstalled &&
          this.heliLocks.fuelFilled &&
          this.heliLocks.manualRead &&
          (this.heliLocks.heliKeyUsed || this.heldItem === 'heli_key')
        ) {
          this.promptText = '[E] FLY HELICOPTER & ESCAPE!';
        } else if (!this.heliLocks.heliKeyUsed && this.heldItem === 'heli_key') {
          this.promptText = '[E] Insert Helicopter Key';
        } else {
          this.promptText = '[E] Inspect Rooftop Helicopter';
        }
      }
    }
  }

  private updateCameraTransform(dt: number): void {
    this.viewModelGroup.visible = !this.hidingSpot && !this.downed && this.phase === 'playing';
    this.flashlight.visible = this.flashlightOn;

    let shakeX = 0;
    let shakeY = 0;
    if (this.cameraShake > 0) {
      this.cameraShake = Math.max(0, this.cameraShake - dt * 0.45);
      shakeX = (Math.random() - 0.5) * this.cameraShake;
      shakeY = (Math.random() - 0.5) * this.cameraShake;
    }

    const bobY = this.hidingSpot || this.downed ? 0 : Math.sin(this.bobPhase) * 0.032;
    const bobX = this.hidingSpot || this.downed ? 0 : Math.cos(this.bobPhase * 0.5) * 0.018;

    this.camera.position.set(
      this.playerPos.x + bobX + shakeX,
      this.playerPos.y + this.eyeHeight + bobY + shakeY,
      this.playerPos.z
    );
    this.camera.rotation.y = this.playerYaw;
    this.camera.rotation.x = this.playerPitch;

    this.viewModelGroup.position.x = 0.28 + bobX * 0.45;
    this.viewModelGroup.position.y = -0.24 + bobY * 0.55;
  }

  private computeDangerLevel(): number {
    if (this.difficulty === 'practice' || this.godMode || this.grannyFrozen) return 0;
    const d = this.grannyPos.distanceTo(this.playerPos);
    let danger = Math.max(0, 1 - d / 16);
    if (this.grannyState === 'chase') danger = Math.max(danger, 0.85);
    else if (this.grannyState === 'investigate') danger = Math.max(danger, 0.4);
    return Math.min(1, danger);
  }

  private getCurrentRoomName(): string {
    const floor =
      this.playerPos.y > 5.2
        ? 3
        : this.playerPos.y > 1.9
        ? 2
        : this.playerPos.y < -1.8
        ? 0
        : 1;
    for (const r of this.world.roomZones) {
      if (
        r.floor === floor &&
        this.playerPos.x >= r.minX &&
        this.playerPos.x <= r.maxX &&
        this.playerPos.z >= r.minZ &&
        this.playerPos.z <= r.maxZ
      ) {
        return r.name;
      }
    }
    return floor === 3
      ? 'Rooftop Helipad'
      : floor === 2
      ? 'Upstairs'
      : floor === 0
      ? 'Basement'
      : 'Ground Floor';
  }

  private emitHud(): void {
    const remotePlayers: RemotePlayerHud[] = Array.from(this.remoteAvatars.values()).map((r) => ({
      uid: r.uid,
      displayName: r.displayName,
      isOwner: r.isOwner,
      downed: r.downed,
      x: r.targetPos.x,
      y: r.targetPos.y,
      z: r.targetPos.z,
    }));

    this.onHudUpdate({
      phase: this.phase,
      escapeRoute: this.escapeRoute,
      difficulty: this.difficulty,
      mode: this.mode,
      roomCode: this.roomCode,
      playerCount: 1 + remotePlayers.length,
      remotePlayers,
      isOwner: this.isOwner,
      godMode: this.godMode,
      grannyFrozen: this.grannyFrozen,
      downed: this.downed,
      day: this.day,
      maxDays: this.maxDays,
      heldItem: this.heldItem,
      crouching: this.crouching,
      hiding: Boolean(this.hidingSpot),
      hidingLabel: this.hidingSpot?.label ?? null,
      flashlightOn: this.flashlightOn,
      noiseLevel: this.noiseLevel,
      dangerLevel: this.computeDangerLevel(),
      grannyState: this.grannyState,
      trappedTimer: this.trappedTimer,
      promptText: this.promptText,
      promptCanAct: this.promptCanAct,
      statusToast: this.statusToast,
      locks: { ...this.locks },
      carLocks: { ...this.carLocks },
      metalDoorLocks: { ...this.metalDoorLocks },
      heliLocks: { ...this.heliLocks },
      pointerLocked: this.pointerLocked,
      muted: this.audio.isMuted(),
      elapsedSeconds: Math.floor(this.elapsedSeconds),
      roomName: this.getCurrentRoomName(),
    });
  }

  public dispose(): void {
    this.disposed = true;
    this.clearNetwork();
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('mouseup', this.onMouseUp);

    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }

    this.audio.dispose();
    this.textures.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
