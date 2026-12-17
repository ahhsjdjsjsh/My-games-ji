export type GamePhase =
  | 'title'
  | 'day_intro'
  | 'playing'
  | 'paused'
  | 'caught'
  | 'escaped'
  | 'gameover';

export type Difficulty = 'practice' | 'easy' | 'normal' | 'hard';

export type EscapeRoute = 'front_door' | 'car' | 'metal_door' | 'helicopter';

export type ItemId =
  | 'wrench'
  | 'meat'
  | 'fuse'
  | 'hammer'
  | 'crowbar'
  | 'wire_cutters'
  | 'safe_key'
  | 'padlock_key'
  | 'master_key'
  | 'glass_bottle'
  // Car Escape Materials
  | 'engine_part'
  | 'car_battery'
  | 'spark_plug'
  | 'gas_can'
  | 'car_key'
  // Metal Door Escape Materials
  | 'bolt_cutters'
  | 'door_wheel'
  | 'security_keycard'
  // Helicopter Escape Materials
  | 'duct_tape'
  | 'helicopter_rotor'
  | 'heli_manual'
  | 'heli_key';

export type GrannyAIState = 'patrol' | 'investigate' | 'chase' | 'search';

export interface ItemMetadata {
  id: ItemId;
  name: string;
  hint: string;
  accentColor: string;
  category: 'front_door' | 'car' | 'metal_door' | 'helicopter';
}

export const ITEM_METADATA: Record<ItemId, ItemMetadata> = {
  wrench: {
    id: 'wrench',
    name: 'Heavy Wrench',
    hint: 'Unbolts the rusted Iron Vent Hatch in the Basement.',
    accentColor: '#94a3b8',
    category: 'front_door',
  },
  meat: {
    id: 'meat',
    name: 'Raw Meat',
    hint: 'Throw [Q] or drop [G] to bait & distract Granny for 8s.',
    accentColor: '#dc6b6b',
    category: 'front_door',
  },
  fuse: {
    id: 'fuse',
    name: 'Power Fuse',
    hint: 'Insert into the Foyer Breaker Box beside the Front Door.',
    accentColor: '#60a5fa',
    category: 'front_door',
  },
  hammer: {
    id: 'hammer',
    name: 'Rusty Hammer',
    hint: 'Pries wooden planks off the Front Door and Boarded Cupboard.',
    accentColor: '#c98a5b',
    category: 'front_door',
  },
  crowbar: {
    id: 'crowbar',
    name: 'Iron Crowbar',
    hint: 'Breaks open the nailed wooden crate in the Living Room.',
    accentColor: '#b94a3e',
    category: 'front_door',
  },
  wire_cutters: {
    id: 'wire_cutters',
    name: 'Wire Cutters',
    hint: 'Cuts the live power cable in the Basement Fuse Box.',
    accentColor: '#d4a338',
    category: 'front_door',
  },
  safe_key: {
    id: 'safe_key',
    name: 'Safe Key',
    hint: 'Unlocks the heavy iron safe in the Basement.',
    accentColor: '#b89f6d',
    category: 'front_door',
  },
  padlock_key: {
    id: 'padlock_key',
    name: 'Padlock Key',
    hint: 'Unlocks the brass padlock on the Front Door.',
    accentColor: '#d9b44a',
    category: 'front_door',
  },
  master_key: {
    id: 'master_key',
    name: 'Master Key',
    hint: 'Unlocks the final deadbolt on the Front Door.',
    accentColor: '#e6c86e',
    category: 'front_door',
  },
  glass_bottle: {
    id: 'glass_bottle',
    name: 'Glass Bottle',
    hint: 'Throw [Q] to shatter and lure Granny away.',
    accentColor: '#6fa88d',
    category: 'front_door',
  },
  // Car Escape
  engine_part: {
    id: 'engine_part',
    name: 'Engine Part',
    hint: 'Install inside the Sedan hood in the Basement Garage.',
    accentColor: '#fb923c',
    category: 'car',
  },
  car_battery: {
    id: 'car_battery',
    name: 'Car Battery',
    hint: 'Powers the Sedan starter in the Basement Garage.',
    accentColor: '#38bdf8',
    category: 'car',
  },
  spark_plug: {
    id: 'spark_plug',
    name: 'Spark Plug',
    hint: 'Fit into the Sedan engine block in the Basement Garage.',
    accentColor: '#e2e8f0',
    category: 'car',
  },
  gas_can: {
    id: 'gas_can',
    name: 'Gasoline Can',
    hint: 'Refuels either the Garage Car or the Rooftop Helicopter.',
    accentColor: '#ef4444',
    category: 'car',
  },
  car_key: {
    id: 'car_key',
    name: 'Car Key',
    hint: 'Ignites the repaired Sedan to smash through the Garage.',
    accentColor: '#facc15',
    category: 'car',
  },
  // Metal Door Escape
  bolt_cutters: {
    id: 'bolt_cutters',
    name: 'Bolt Cutters',
    hint: 'Snips the hardened chains locking the Basement Metal Door.',
    accentColor: '#f87171',
    category: 'metal_door',
  },
  door_wheel: {
    id: 'door_wheel',
    name: 'Valve Wheel',
    hint: 'Cranks open the pressure lock on the Basement Metal Door.',
    accentColor: '#a3e635',
    category: 'metal_door',
  },
  security_keycard: {
    id: 'security_keycard',
    name: 'Security Keycard',
    hint: 'Overrides the magnetic scanner on the Metal Bunker Door.',
    accentColor: '#22d3ee',
    category: 'metal_door',
  },
  // Helicopter Escape
  duct_tape: {
    id: 'duct_tape',
    name: 'Duct Tape',
    hint: 'Seals the cracked fuel line on the Rooftop Helicopter.',
    accentColor: '#cbd5e1',
    category: 'helicopter',
  },
  helicopter_rotor: {
    id: 'helicopter_rotor',
    name: 'Rotor Blade',
    hint: 'Bolts onto the main mast of the Rooftop Helicopter.',
    accentColor: '#818cf8',
    category: 'helicopter',
  },
  heli_manual: {
    id: 'heli_manual',
    name: 'Flight Manual',
    hint: 'Unlocks cockpit startup sequence on the Rooftop Helicopter.',
    accentColor: '#fde047',
    category: 'helicopter',
  },
  heli_key: {
    id: 'heli_key',
    name: 'Helicopter Key',
    hint: 'Starts the repaired Helicopter and flies away from the roof!',
    accentColor: '#c084fc',
    category: 'helicopter',
  },
};

export interface FrontDoorLocks {
  plankRemoved: boolean;
  padlockUnlocked: boolean;
  fuseInserted: boolean;
  wireCut: boolean;
  masterUnlocked: boolean;
}

export interface CarEscapeLocks {
  enginePartInstalled: boolean;
  batteryInstalled: boolean;
  sparkPlugInstalled: boolean;
  fuelAdded: boolean;
  carKeyUsed: boolean;
}

export interface MetalDoorEscapeLocks {
  boltCut: boolean;
  wheelInstalled: boolean;
  keycardSwiped: boolean;
}

export interface HeliEscapeLocks {
  ductTapeApplied: boolean;
  rotorInstalled: boolean;
  fuelFilled: boolean;
  manualRead: boolean;
  heliKeyUsed: boolean;
}

export interface AllEscapeLocks {
  frontDoor: FrontDoorLocks;
  car: CarEscapeLocks;
  metalDoor: MetalDoorEscapeLocks;
  helicopter: HeliEscapeLocks;
}

export interface TeleportTarget {
  id: string;
  label: string;
  floor: string;
  x: number;
  y: number;
  z: number;
}

export const TELEPORT_LOCATIONS: TeleportTarget[] = [
  { id: 'foyer', label: 'Front Door Foyer', floor: 'Floor 1', x: 0.0, y: 0.0, z: -7.5 },
  { id: 'kitchen', label: 'Kitchen Counter', floor: 'Floor 1', x: 7.2, y: 0.0, z: -6.8 },
  { id: 'living', label: 'Living Room', floor: 'Floor 1', x: -7.2, y: 0.0, z: -3.5 },
  { id: 'bedroom', label: 'Start Bedroom', floor: 'Floor 2', x: -8.5, y: 3.4, z: -6.0 },
  { id: 'study', label: 'Upstairs Study', floor: 'Floor 2', x: 7.5, y: 3.4, z: -5.5 },
  { id: 'attic', label: 'Attic & Roof Stairs', floor: 'Floor 2', x: 5.2, y: 3.4, z: 3.2 },
  { id: 'helipad', label: 'Rooftop Helipad', floor: 'Roof', x: -2.0, y: 6.8, z: -1.5 },
  { id: 'garage', label: 'Car Garage Bay', floor: 'Basement', x: -8.6, y: -3.6, z: 3.2 },
  { id: 'metal_door', label: 'Bunker Metal Door', floor: 'Basement', x: 3.0, y: -3.6, z: 7.4 },
  { id: 'basement_vent', label: 'Basement Workbench', floor: 'Basement', x: -3.2, y: -3.6, z: 0.5 },
  { id: 'basement_safe', label: 'Basement Safe', floor: 'Basement', x: 3.2, y: -3.6, z: -3.2 },
];

export interface RemotePlayerHud {
  uid: string;
  displayName: string;
  isOwner: boolean;
  downed: boolean;
  x: number;
  y: number;
  z: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  escapeRoute: EscapeRoute | null;
  difficulty: Difficulty;
  mode: 'solo' | 'multiplayer';
  roomCode: string | null;
  playerCount: number;
  remotePlayers: RemotePlayerHud[];
  isOwner: boolean;
  godMode: boolean;
  grannyFrozen: boolean;
  downed: boolean;
  day: number;
  maxDays: number;
  heldItem: ItemId | null;
  crouching: boolean;
  hiding: boolean;
  hidingLabel: string | null;
  flashlightOn: boolean;
  noiseLevel: number;
  dangerLevel: number;
  grannyState: GrannyAIState;
  trappedTimer: number;
  promptText: string | null;
  promptCanAct: boolean;
  statusToast: string | null;
  locks: FrontDoorLocks;
  carLocks: CarEscapeLocks;
  metalDoorLocks: MetalDoorEscapeLocks;
  heliLocks: HeliEscapeLocks;
  pointerLocked: boolean;
  muted: boolean;
  elapsedSeconds: number;
  roomName: string;
}

export interface BoxCollider {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  id?: string;
}

export interface StairVolume {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  zStart: number;
  yStart: number;
  zEnd: number;
  yEnd: number;
}
