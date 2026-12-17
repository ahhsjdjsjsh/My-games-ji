import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { WebSocket, WebSocketServer } from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OWNER_EMAILS = new Set([
  'ayushjai0111@gmail.com',
  'd.rajawatvanita@gmail.com',
]);

// Load public Firebase config to verify client ID tokens via Identity Toolkit
const firebaseConfigPath = path.resolve(__dirname, 'firebase-applet-config.json');
const firebaseConfig = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf-8')) as {
  apiKey: string;
  projectId: string;
};

interface NavNode {
  id: number;
  x: number;
  y: number;
  z: number;
  neighbors: number[];
}

const NAV_NODES: NavNode[] = [
  { id: 0, x: -6.5, y: 3.4, z: -5.0, neighbors: [1] },
  { id: 1, x: -3.0, y: 3.4, z: -5.0, neighbors: [0, 2, 3] },
  { id: 2, x: 0.0, y: 3.4, z: -7.0, neighbors: [1, 4, 5] },
  { id: 3, x: -0.5, y: 3.4, z: 0.0, neighbors: [1, 6, 7] },
  { id: 4, x: 4.0, y: 3.4, z: -7.0, neighbors: [2, 8] },
  { id: 5, x: 2.5, y: 3.4, z: -2.2, neighbors: [2, 11] },
  { id: 6, x: -3.0, y: 3.4, z: 6.0, neighbors: [3, 9] },
  { id: 7, x: 0.0, y: 3.4, z: 7.0, neighbors: [3, 10] },
  { id: 8, x: 7.5, y: 3.4, z: -5.0, neighbors: [4] },
  { id: 9, x: -7.0, y: 3.4, z: 5.5, neighbors: [6] },
  { id: 10, x: 5.0, y: 3.4, z: 6.5, neighbors: [7, 30] },
  { id: 11, x: 2.5, y: 1.7, z: 1.75, neighbors: [5, 12] },
  { id: 12, x: 2.5, y: 0.0, z: 5.8, neighbors: [11, 13, 18] },
  { id: 13, x: 0.0, y: 0.0, z: 5.0, neighbors: [12, 14, 15] },
  { id: 14, x: 0.0, y: 0.0, z: -5.0, neighbors: [13, 16, 17, 19] },
  { id: 15, x: -6.0, y: 0.0, z: 5.0, neighbors: [13, 16] },
  { id: 16, x: -6.0, y: 0.0, z: -5.0, neighbors: [14, 15] },
  { id: 17, x: 6.5, y: 0.0, z: -5.0, neighbors: [14, 18, 20] },
  { id: 18, x: 6.5, y: 0.0, z: 6.8, neighbors: [12, 17, 20] },
  { id: 19, x: 0.0, y: 0.0, z: -8.5, neighbors: [14] },
  { id: 20, x: 10.1, y: 0.0, z: 1.2, neighbors: [17, 18, 21] },
  { id: 21, x: 10.1, y: -1.8, z: 5.0, neighbors: [20, 22] },
  { id: 22, x: 10.1, y: -3.6, z: 8.6, neighbors: [21, 23, 24, 29] },
  { id: 23, x: 5.5, y: -3.6, z: -2.5, neighbors: [22, 25] },
  { id: 24, x: 0.0, y: -3.6, z: 6.5, neighbors: [22, 26, 29] },
  { id: 25, x: -2.5, y: -3.6, z: -2.5, neighbors: [23, 26, 27] },
  { id: 26, x: -2.5, y: -3.6, z: 4.5, neighbors: [24, 25, 27] },
  { id: 27, x: -6.0, y: -3.6, z: 3.0, neighbors: [25, 26, 28] },
  { id: 28, x: -9.0, y: -3.6, z: 5.2, neighbors: [27] },
  { id: 29, x: 3.0, y: -3.6, z: 7.6, neighbors: [22, 24] },
  { id: 30, x: 7.0, y: 3.4, z: 1.5, neighbors: [10, 31] },
  { id: 31, x: 7.0, y: 5.1, z: 5.0, neighbors: [30, 32] },
  { id: 32, x: 7.0, y: 6.8, z: 8.8, neighbors: [31, 33] },
  { id: 33, x: 1.0, y: 6.8, z: 2.0, neighbors: [32, 34] },
  { id: 34, x: -2.5, y: 6.8, z: -5.5, neighbors: [33] },
];

const VALID_ITEM_IDS = new Set([
  'wrench',
  'meat',
  'fuse',
  'hammer',
  'crowbar',
  'wire_cutters',
  'safe_key',
  'padlock_key',
  'master_key',
  'glass_bottle',
  'engine_part',
  'car_battery',
  'spark_plug',
  'gas_can',
  'car_key',
  'bolt_cutters',
  'door_wheel',
  'security_keycard',
  'duct_tape',
  'helicopter_rotor',
  'heli_manual',
  'heli_key',
]);

interface VerifiedUser {
  uid: string;
  email: string;
  displayName: string;
  isOwner: boolean;
}

interface RemotePlayerState {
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
  heldItem: string | null;
  downed: boolean;
  godMode: boolean;
  ws: WebSocket;
}

interface ServerWorldItem {
  id: string;
  itemId: string;
  x: number;
  y: number;
  z: number;
  collected: boolean;
  hiddenInContainer?: string;
}

interface ServerRoom {
  roomCode: string;
  difficulty: 'practice' | 'easy' | 'normal' | 'hard';
  day: number;
  phase: 'playing' | 'escaped' | 'gameover';
  escapeRoute: 'front_door' | 'car' | 'metal_door' | 'helicopter' | null;
  grannyFrozen: boolean;
  players: Map<string, RemotePlayerState>;
  doors: Record<string, boolean>;
  propsUsed: Record<string, boolean>;
  locks: {
    plankRemoved: boolean;
    padlockUnlocked: boolean;
    fuseInserted: boolean;
    wireCut: boolean;
    masterUnlocked: boolean;
  };
  carLocks: {
    enginePartInstalled: boolean;
    batteryInstalled: boolean;
    sparkPlugInstalled: boolean;
    fuelAdded: boolean;
    carKeyUsed: boolean;
  };
  metalDoorLocks: {
    boltCut: boolean;
    wheelInstalled: boolean;
    keycardSwiped: boolean;
  };
  heliLocks: {
    ductTapeApplied: boolean;
    rotorInstalled: boolean;
    fuelFilled: boolean;
    manualRead: boolean;
    heliKeyUsed: boolean;
  };
  items: Record<string, ServerWorldItem>;
  granny: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    state: 'patrol' | 'investigate' | 'chase' | 'search';
    targetNode: number;
    path: number[];
    waitTimer: number;
    searchTimer: number;
    meatBaitTimer: number;
    targetUid: string | null;
  };
}

const rooms = new Map<string, ServerRoom>();

function createInitialItems(): Record<string, ServerWorldItem> {
  const list: ServerWorldItem[] = [
    { id: 'item_hammer', itemId: 'hammer', x: 8.4, y: 0.94, z: -9.1, collected: false },
    { id: 'item_wire_cutters', itemId: 'wire_cutters', x: 9.72, y: 4.02, z: -7.25, collected: false, hiddenInContainer: 'drawer_desk' },
    { id: 'item_safe_key', itemId: 'safe_key', x: -2.2, y: 4.15, z: 2.2, collected: false, hiddenInContainer: 'boarded_cupboard' },
    { id: 'item_crowbar', itemId: 'crowbar', x: -4.5, y: -2.7, z: -5.0, collected: false },
    { id: 'item_wrench', itemId: 'wrench', x: -5.0, y: -2.7, z: -4.7, collected: false },
    { id: 'item_fuse', itemId: 'fuse', x: -5.65, y: -2.55, z: 1.5, collected: false, hiddenInContainer: 'wrench_vent' },
    { id: 'item_meat', itemId: 'meat', x: 9.8, y: 0.94, z: -9.1, collected: false },
    { id: 'item_padlock_key', itemId: 'padlock_key', x: -10.2, y: 0.25, z: -7.6, collected: false, hiddenInContainer: 'nailed_crate' },
    { id: 'item_master_key', itemId: 'master_key', x: 5.0, y: -3.45, z: -5.35, collected: false, hiddenInContainer: 'safe' },
    { id: 'item_bottle_1', itemId: 'glass_bottle', x: -8.1, y: 4.14, z: -9.35, collected: false },
    { id: 'item_bottle_2', itemId: 'glass_bottle', x: 7.1, y: 0.8, z: -2.0, collected: false },
    { id: 'item_bottle_3', itemId: 'glass_bottle', x: 8.5, y: 3.42, z: 5.5, collected: false },
    // Car Escape Materials
    { id: 'item_engine_part', itemId: 'engine_part', x: -11.1, y: -3.55, z: 7.5, collected: false },
    { id: 'item_car_battery', itemId: 'car_battery', x: 10.2, y: 3.45, z: 7.6, collected: false },
    { id: 'item_spark_plug', itemId: 'spark_plug', x: 7.2, y: 0.8, z: -2.35, collected: false },
    { id: 'item_gas_can', itemId: 'gas_can', x: -7.2, y: -3.55, z: 8.2, collected: false },
    { id: 'item_car_key', itemId: 'car_key', x: -10.5, y: 3.45, z: 3.5, collected: false },
    // Metal Door Escape Materials
    { id: 'item_bolt_cutters', itemId: 'bolt_cutters', x: -10.6, y: 0.05, z: 1.8, collected: false },
    { id: 'item_door_wheel', itemId: 'door_wheel', x: 5.2, y: 3.45, z: 7.8, collected: false },
    { id: 'item_security_keycard', itemId: 'security_keycard', x: 9.05, y: 4.22, z: -7.8, collected: false },
    // Helicopter Escape Materials
    { id: 'item_duct_tape', itemId: 'duct_tape', x: 10.8, y: 0.94, z: -9.1, collected: false },
    { id: 'item_heli_rotor', itemId: 'helicopter_rotor', x: -11.1, y: -3.55, z: -2.6, collected: false },
    { id: 'item_heli_manual', itemId: 'heli_manual', x: -5.5, y: 3.42, z: -8.8, collected: false },
    { id: 'item_heli_key', itemId: 'heli_key', x: -4.4, y: 3.45, z: 8.4, collected: false },
  ];
  const map: Record<string, ServerWorldItem> = {};
  for (const item of list) map[item.id] = item;
  return map;
}

function getOrCreateRoom(
  roomCode: string,
  difficulty: 'practice' | 'easy' | 'normal' | 'hard'
): ServerRoom {
  const existing = rooms.get(roomCode);
  if (existing) return existing;

  const room: ServerRoom = {
    roomCode,
    difficulty,
    day: 1,
    phase: 'playing',
    escapeRoute: null,
    grannyFrozen: false,
    players: new Map(),
    doors: {},
    propsUsed: {},
    locks: {
      plankRemoved: false,
      padlockUnlocked: false,
      fuseInserted: false,
      wireCut: false,
      masterUnlocked: false,
    },
    carLocks: {
      enginePartInstalled: false,
      batteryInstalled: false,
      sparkPlugInstalled: false,
      fuelAdded: false,
      carKeyUsed: false,
    },
    metalDoorLocks: {
      boltCut: false,
      wheelInstalled: false,
      keycardSwiped: false,
    },
    heliLocks: {
      ductTapeApplied: false,
      rotorInstalled: false,
      fuelFilled: false,
      manualRead: false,
      heliKeyUsed: false,
    },
    items: createInitialItems(),
    granny: {
      x: 6.5,
      y: 0.0,
      z: -3.5,
      yaw: 0,
      state: 'patrol',
      targetNode: 14,
      path: [],
      waitTimer: 1.0,
      searchTimer: 0,
      meatBaitTimer: 0,
      targetUid: null,
    },
  };
  rooms.set(roomCode, room);
  return room;
}

function findClosestNavNode(x: number, y: number, z: number): number {
  let bestId = 0;
  let bestScore = Infinity;
  for (const n of NAV_NODES) {
    const score = Math.hypot(n.x - x, n.z - z) + Math.abs(n.y - y) * 2.5;
    if (score < bestScore) {
      bestScore = score;
      bestId = n.id;
    }
  }
  return bestId;
}

function computeShortestPath(sx: number, sy: number, sz: number, gx: number, gy: number, gz: number): number[] {
  const startId = findClosestNavNode(sx, sy, sz);
  const goalId = findClosestNavNode(gx, gy, gz);
  if (startId === goalId) return [goalId];
  const queue: number[] = [startId];
  const visited = new Set<number>([startId]);
  const parent = new Map<number, number>();
  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (cur === goalId) break;
    for (const nb of NAV_NODES[cur].neighbors) {
      if (!visited.has(nb)) {
        visited.add(nb);
        parent.set(nb, cur);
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

function serializeRoomState(room: ServerRoom) {
  const players = Array.from(room.players.values()).map((p) => ({
    uid: p.uid,
    displayName: p.displayName,
    isOwner: p.isOwner,
    x: p.x,
    y: p.y,
    z: p.z,
    yaw: p.yaw,
    crouching: p.crouching,
    hiding: p.hiding,
    flashlightOn: p.flashlightOn,
    heldItem: p.heldItem,
    downed: p.downed,
    godMode: p.godMode,
  }));
  return {
    type: 'room:state',
    roomCode: room.roomCode,
    difficulty: room.difficulty,
    day: room.day,
    phase: room.phase,
    escapeRoute: room.escapeRoute,
    grannyFrozen: room.grannyFrozen,
    players,
    doors: room.doors,
    propsUsed: room.propsUsed,
    locks: room.locks,
    carLocks: room.carLocks,
    metalDoorLocks: room.metalDoorLocks,
    heliLocks: room.heliLocks,
    items: Object.values(room.items),
    granny: {
      x: room.granny.x,
      y: room.granny.y,
      z: room.granny.z,
      yaw: room.granny.yaw,
      state: room.granny.state,
    },
  };
}

function broadcast(room: ServerRoom, payload: unknown, excludeUid?: string): void {
  const raw = JSON.stringify(payload);
  for (const p of room.players.values()) {
    if (excludeUid && p.uid === excludeUid) continue;
    if (p.ws.readyState === WebSocket.OPEN) {
      p.ws.send(raw);
    }
  }
}

async function verifyFirebaseIdToken(idToken: string): Promise<VerifiedUser | null> {
  if (!idToken || typeof idToken !== 'string' || idToken.length > 4096) return null;
  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${firebaseConfig.apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!resp.ok) return null;
    const data = (await resp.json()) as {
      users?: Array<{
        localId: string;
        email?: string;
        emailVerified?: boolean;
        displayName?: string;
      }>;
    };
    const u = data.users?.[0];
    if (!u || !u.localId) return null;
    const email = (u.email || '').toLowerCase();
    const emailVerified = Boolean(u.emailVerified);
    return {
      uid: u.localId,
      email,
      displayName: (u.displayName || email.split('@')[0] || 'Survivor').slice(0, 32),
      isOwner: emailVerified && OWNER_EMAILS.has(email),
    };
  } catch {
    return null;
  }
}

// 20Hz Server-Authoritative Multiplayer Tick
setInterval(() => {
  const dt = 0.05;
  for (const room of rooms.values()) {
    if (room.players.size === 0) continue;
    if (room.phase !== 'playing') continue;

    // Server Granny AI
    if (room.difficulty !== 'practice' && !room.grannyFrozen) {
      const g = room.granny;
      const patrolSpeed =
        room.difficulty === 'easy' ? 2.2 : room.difficulty === 'hard' ? 3.25 : 2.75;
      const chaseSpeed =
        room.difficulty === 'easy' ? 3.15 : room.difficulty === 'hard' ? 4.6 : 3.95;

      if (g.meatBaitTimer > 0) {
        g.meatBaitTimer -= dt;
      } else {
        // Find nearest exposed visible player within sight distance
        let closestExposed: RemotePlayerState | null = null;
        let closestDist = Infinity;
        const sightDist = room.difficulty === 'easy' ? 10 : room.difficulty === 'hard' ? 15 : 12.5;
        for (const p of room.players.values()) {
          if (p.hiding || p.downed || p.godMode) continue;
          if (Math.abs(p.y - g.y) > 1.8) continue;
          const d = Math.hypot(p.x - g.x, p.z - g.z);
          if (d < sightDist * (p.crouching ? 0.72 : 1.0) && d < closestDist) {
            closestDist = d;
            closestExposed = p;
          }
        }

        if (closestExposed) {
          g.state = 'chase';
          g.targetUid = closestExposed.uid;
          g.searchTimer = 4.0;
          if (closestDist < 1.18 && Math.abs(closestExposed.y - g.y) < 1.2) {
            closestExposed.downed = true;
            broadcast(room, {
              type: 'player:downed',
              uid: closestExposed.uid,
              displayName: closestExposed.displayName,
            });
            // Check if all players are downed
            const anyAlive = Array.from(room.players.values()).some((pl) => !pl.downed);
            if (!anyAlive) {
              if (room.day >= 5) {
                room.phase = 'gameover';
              } else {
                room.day += 1;
                for (const pl of room.players.values()) {
                  pl.downed = false;
                  pl.x = -9.5;
                  pl.y = 3.4;
                  pl.z = -6.5;
                }
                g.x = 6.5;
                g.y = 0.0;
                g.z = -3.5;
                g.state = 'patrol';
                g.path = [];
                broadcast(room, { type: 'room:new_day', day: room.day });
              }
            }
          }
        } else if (g.state === 'chase') {
          g.searchTimer -= dt;
          if (g.searchTimer <= 0) {
            g.state = 'patrol';
            g.targetUid = null;
          }
        }

        let speed = patrolSpeed;
        let tx: number | null = null;
        let ty = g.y;
        let tz: number | null = null;

        if (g.state === 'chase' && g.targetUid) {
          const targetPlayer = room.players.get(g.targetUid);
          if (targetPlayer && !targetPlayer.downed && !targetPlayer.hiding && !targetPlayer.godMode) {
            speed = chaseSpeed;
            if (Math.abs(targetPlayer.y - g.y) < 0.9) {
              tx = targetPlayer.x;
              ty = targetPlayer.y;
              tz = targetPlayer.z;
            } else {
              if (g.path.length === 0) {
                g.path = computeShortestPath(g.x, g.y, g.z, targetPlayer.x, targetPlayer.y, targetPlayer.z);
              }
            }
          }
        }

        if (tx === null) {
          if (g.path.length > 0) {
            const node = NAV_NODES[g.path[0]];
            tx = node.x;
            ty = node.y;
            tz = node.z;
            if (Math.hypot(g.x - tx, g.z - tz) < 0.85) {
              g.path.shift();
              if (g.path.length === 0 && g.state === 'investigate') {
                g.state = 'patrol';
              }
            }
          } else {
            const node = NAV_NODES[g.targetNode];
            tx = node.x;
            ty = node.y;
            tz = node.z;
            if (Math.hypot(g.x - tx, g.z - tz) < 0.85) {
              g.waitTimer -= dt;
              if (g.waitTimer <= 0) {
                const rand = Math.floor(Math.random() * NAV_NODES.length);
                g.path = computeShortestPath(g.x, g.y, g.z, NAV_NODES[rand].x, NAV_NODES[rand].y, NAV_NODES[rand].z);
                g.targetNode = g.path.shift() ?? rand;
                g.waitTimer = 0.7 + Math.random() * 1.1;
              }
              tx = null;
            }
          }
        }

        if (tx !== null && tz !== null) {
          const dx = tx - g.x;
          const dz = tz - g.z;
          const dist = Math.hypot(dx, dz);
          if (dist > 0.05) {
            g.x += (dx / dist) * speed * dt;
            g.z += (dz / dist) * speed * dt;
            g.y += (ty - g.y) * Math.min(1, dt * 8);
            g.yaw = Math.atan2(dx, dz);
          }
        }
      }
    }

    broadcast(room, serializeRoomState(room));
  }
}, 50);

async function startServer() {
  const app = express();
  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, developer: 'SL Developers', rooms: rooms.size });
  });

  wss.on('connection', (ws) => {
    let currentRoom: ServerRoom | null = null;
    let currentUid: string | null = null;

    ws.on('message', async (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(raw));
      } catch {
        return;
      }

      if (msg.type === 'join') {
        const idToken = String(msg.idToken || '');
        const verified = await verifyFirebaseIdToken(idToken);
        if (!verified) {
          ws.send(JSON.stringify({ type: 'error', message: 'Google Sign-In verification failed.' }));
          ws.close();
          return;
        }
        const roomCode = String(msg.roomCode || 'PUBLIC')
          .toUpperCase()
          .replace(/[^A-Z0-9_-]/g, '')
          .slice(0, 16) || 'PUBLIC';
        const diff = (['practice', 'easy', 'normal', 'hard'].includes(String(msg.difficulty))
          ? msg.difficulty
          : 'normal') as ServerRoom['difficulty'];

        currentRoom = getOrCreateRoom(roomCode, diff);
        currentUid = verified.uid;

        const player: RemotePlayerState = {
          uid: verified.uid,
          displayName: verified.displayName,
          isOwner: verified.isOwner,
          x: -9.5,
          y: 3.4,
          z: -6.5,
          yaw: -Math.PI / 2,
          crouching: false,
          hiding: false,
          flashlightOn: true,
          heldItem: null,
          downed: false,
          godMode: false,
          ws,
        };
        currentRoom.players.set(verified.uid, player);
        ws.send(
          JSON.stringify({
            type: 'joined',
            uid: verified.uid,
            isOwner: verified.isOwner,
            state: serializeRoomState(currentRoom),
          })
        );
        return;
      }

      if (!currentRoom || !currentUid) return;
      const player = currentRoom.players.get(currentUid);
      if (!player) return;

      if (msg.type === 'player:move') {
        player.x = Number(msg.x ?? player.x);
        player.y = Number(msg.y ?? player.y);
        player.z = Number(msg.z ?? player.z);
        player.yaw = Number(msg.yaw ?? player.yaw);
        player.crouching = Boolean(msg.crouching);
        player.hiding = Boolean(msg.hiding);
        player.flashlightOn = Boolean(msg.flashlightOn);
        player.heldItem = msg.heldItem ? String(msg.heldItem) : null;
      } else if (msg.type === 'world:door') {
        const doorId = String(msg.doorId || '');
        currentRoom.doors[doorId] = Boolean(msg.isOpen);
        broadcast(currentRoom, { type: 'world:door', doorId, isOpen: Boolean(msg.isOpen) }, currentUid);
      } else if (msg.type === 'world:pickup') {
        const worldItemId = String(msg.worldItemId || '');
        const it = currentRoom.items[worldItemId];
        if (it && !it.collected) {
          it.collected = true;
          player.heldItem = it.itemId;
          broadcast(currentRoom, { type: 'world:pickup', worldItemId, uid: currentUid });
        }
      } else if (msg.type === 'world:drop') {
        const id = `drop_${Date.now()}_${Math.floor(Math.random() * 999)}`;
        const itemId = String(msg.itemId || '');
        currentRoom.items[id] = {
          id,
          itemId,
          x: Number(msg.x || player.x),
          y: Number(msg.y || player.y),
          z: Number(msg.z || player.z),
          collected: false,
        };
        player.heldItem = null;
        broadcast(currentRoom, { type: 'world:spawn_item', item: currentRoom.items[id] });
      } else if (msg.type === 'world:prop') {
        const propId = String(msg.propId || '');
        currentRoom.propsUsed[propId] = true;
        // Reveal items hidden inside this container
        for (const it of Object.values(currentRoom.items)) {
          if (it.hiddenInContainer === propId) {
            it.hiddenInContainer = undefined;
          }
        }
        broadcast(currentRoom, { type: 'world:prop', propId, uid: currentUid }, currentUid);
      } else if (msg.type === 'world:locks') {
        if (msg.locks) {
          Object.assign(currentRoom.locks, msg.locks as Partial<ServerRoom['locks']>);
        }
        if (msg.carLocks) {
          Object.assign(currentRoom.carLocks, msg.carLocks as Partial<ServerRoom['carLocks']>);
        }
        if (msg.metalDoorLocks) {
          Object.assign(
            currentRoom.metalDoorLocks,
            msg.metalDoorLocks as Partial<ServerRoom['metalDoorLocks']>
          );
        }
        if (msg.heliLocks) {
          Object.assign(currentRoom.heliLocks, msg.heliLocks as Partial<ServerRoom['heliLocks']>);
        }
        const escapedRoute =
          msg.escapeRoute === 'front_door' ||
          msg.escapeRoute === 'car' ||
          msg.escapeRoute === 'metal_door' ||
          msg.escapeRoute === 'helicopter'
            ? msg.escapeRoute
            : null;
        if (escapedRoute) {
          currentRoom.phase = 'escaped';
          currentRoom.escapeRoute = escapedRoute;
        }
        broadcast(currentRoom, {
          type: 'world:locks',
          locks: currentRoom.locks,
          carLocks: currentRoom.carLocks,
          metalDoorLocks: currentRoom.metalDoorLocks,
          heliLocks: currentRoom.heliLocks,
          escapeRoute: currentRoom.escapeRoute,
          phase: currentRoom.phase,
        });
      } else if (msg.type === 'world:noise') {
        const nx = Number(msg.x || 0);
        const ny = Number(msg.y || 0);
        const nz = Number(msg.z || 0);
        const isMeat = Boolean(msg.isMeat);
        if (isMeat) {
          currentRoom.granny.meatBaitTimer = 8.5;
        }
        currentRoom.granny.state = 'investigate';
        currentRoom.granny.path = computeShortestPath(
          currentRoom.granny.x,
          currentRoom.granny.y,
          currentRoom.granny.z,
          nx,
          ny,
          nz
        );
      } else if (msg.type === 'player:revive') {
        const targetUid = String(msg.targetUid || '');
        const target = currentRoom.players.get(targetUid);
        if (target && target.downed) {
          target.downed = false;
          broadcast(currentRoom, { type: 'player:revived', uid: targetUid });
        }
      } else if (String(msg.type).startsWith('owner:')) {
        // Strict server-side Owner verification!
        if (!player.isOwner) return;

        if (msg.type === 'owner:give_item') {
          const requested = String(msg.itemId || 'wrench');
          const itemId = VALID_ITEM_IDS.has(requested) ? requested : 'wrench';
          player.heldItem = itemId;
          ws.send(JSON.stringify({ type: 'owner:granted_item', itemId }));
        } else if (msg.type === 'owner:teleport') {
          const tx = Number(msg.x || 0);
          const ty = Number(msg.y || 0);
          const tz = Number(msg.z || 0);
          player.x = tx;
          player.y = ty;
          player.z = tz;
          ws.send(JSON.stringify({ type: 'owner:teleported', x: tx, y: ty, z: tz }));
        } else if (msg.type === 'owner:unlock_all') {
          currentRoom.locks = {
            plankRemoved: true,
            padlockUnlocked: true,
            fuseInserted: true,
            wireCut: true,
            masterUnlocked: true,
          };
          currentRoom.carLocks = {
            enginePartInstalled: true,
            batteryInstalled: true,
            sparkPlugInstalled: true,
            fuelAdded: true,
            carKeyUsed: true,
          };
          currentRoom.metalDoorLocks = {
            boltCut: true,
            wheelInstalled: true,
            keycardSwiped: true,
          };
          currentRoom.heliLocks = {
            ductTapeApplied: true,
            rotorInstalled: true,
            fuelFilled: true,
            manualRead: true,
            heliKeyUsed: true,
          };
          broadcast(currentRoom, {
            type: 'world:locks',
            locks: currentRoom.locks,
            carLocks: currentRoom.carLocks,
            metalDoorLocks: currentRoom.metalDoorLocks,
            heliLocks: currentRoom.heliLocks,
            escapeRoute: currentRoom.escapeRoute,
            phase: currentRoom.phase,
          });
        } else if (msg.type === 'owner:toggle_freeze_granny') {
          currentRoom.grannyFrozen = !currentRoom.grannyFrozen;
          broadcast(currentRoom, {
            type: 'owner:granny_frozen',
            frozen: currentRoom.grannyFrozen,
          });
        } else if (msg.type === 'owner:toggle_god') {
          player.godMode = !player.godMode;
          ws.send(JSON.stringify({ type: 'owner:god_state', godMode: player.godMode }));
        }
      }
    });

    ws.on('close', () => {
      if (currentRoom && currentUid) {
        currentRoom.players.delete(currentUid);
        if (currentRoom.players.size === 0) {
          rooms.delete(currentRoom.roomCode);
        }
      }
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(3000, '0.0.0.0', () => {
    console.log('Hollow Manor (SL Developers) server listening on http://0.0.0.0:3000');
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
