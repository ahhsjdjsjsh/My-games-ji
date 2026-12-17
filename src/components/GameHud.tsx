import React, { useEffect, useRef, useState } from 'react';
import {
  Car,
  Check,
  Crown,
  DoorClosed,
  EyeOff,
  Flashlight,
  Gamepad2,
  Ghost,
  KeyRound,
  Lock,
  LogIn,
  LogOut,
  MapPin,
  Pause,
  Plane,
  RefreshCw,
  RotateCcw,
  RotateCw,
  ShieldAlert,
  Snowflake,
  Unlock,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { RoomDoc, UserProfileData } from '../firebase';
import {
  Difficulty,
  HudSnapshot,
  ITEM_METADATA,
  ItemId,
  TELEPORT_LOCATIONS,
} from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  userProfile: UserProfileData | null;
  authLoading: boolean;
  authError: string | null;
  publicRooms: RoomDoc[];
  roomsLoading: boolean;
  ownerMenuOpen: boolean;
  onToggleOwnerMenu: (open?: boolean) => void;
  onSignInGoogle: () => void;
  onSignOut: () => void;
  onRefreshRooms: () => void;
  onStartSolo: (diff: Difficulty) => void;
  onStartMultiplayer: (roomCode: string, diff: Difficulty, isPublic: boolean) => void;
  onSelectDifficulty: (diff: Difficulty) => void;
  onPause: () => void;
  onResume: () => void;
  onReturnToTitle: () => void;
  onToggleMute: () => void;
  onOwnerGiveItem: (itemId: ItemId) => void;
  onOwnerTeleport: (x: number, y: number, z: number, label: string) => void;
  onOwnerUnlockAll: () => void;
  onOwnerToggleFreezeGranny: () => void;
  onOwnerToggleGodMode: () => void;
  onTouchMove: (x: number, y: number) => void;
  onTouchLook: (dx: number, dy: number) => void;
  onTouchInteract: () => void;
  onTouchCrouch: () => void;
  onTouchFlashlight: () => void;
  onTouchDrop: () => void;
  onTouchThrow: () => void;
}

const DIFFICULTIES: { id: Difficulty; label: string; desc: string }[] = [
  { id: 'practice', label: 'Practice', desc: 'Explore freely. Granny is away.' },
  { id: 'easy', label: 'Easy', desc: 'Slower patrol, forgiving hearing.' },
  { id: 'normal', label: 'Normal', desc: 'Classic stealth & relentless pursuit.' },
  { id: 'hard', label: 'Hard', desc: 'Sharp ears, traps & lethal chase.' },
];

const OWNER_ITEM_GROUPS: {
  title: string;
  items: ItemId[];
}[] = [
  {
    title: 'Tools & Front Door',
    items: [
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
    ],
  },
  {
    title: 'Car Escape Materials',
    items: ['engine_part', 'car_battery', 'spark_plug', 'gas_can', 'car_key'],
  },
  {
    title: 'Metal Door Materials',
    items: ['bolt_cutters', 'door_wheel', 'security_keycard'],
  },
  {
    title: 'Helicopter Materials',
    items: ['duct_tape', 'helicopter_rotor', 'heli_manual', 'heli_key', 'gas_can'],
  },
];

function formatTime(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  userProfile,
  authLoading,
  authError,
  publicRooms,
  roomsLoading,
  ownerMenuOpen,
  onToggleOwnerMenu,
  onSignInGoogle,
  onSignOut,
  onRefreshRooms,
  onStartSolo,
  onStartMultiplayer,
  onSelectDifficulty,
  onPause,
  onResume,
  onReturnToTitle,
  onToggleMute,
  onOwnerGiveItem,
  onOwnerTeleport,
  onOwnerUnlockAll,
  onOwnerToggleFreezeGranny,
  onOwnerToggleGodMode,
  onTouchMove,
  onTouchLook,
  onTouchInteract,
  onTouchCrouch,
  onTouchFlashlight,
  onTouchDrop,
  onTouchThrow,
}) => {
  const [roomInput, setRoomInput] = useState('MANOR1');
  const [touchMode, setTouchMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia?.('(pointer: coarse)').matches || 'ontouchstart' in window;
  });
  const [isPortraitMobile, setIsPortraitMobile] = useState(false);

  // Virtual joystick visual knob state
  const [joyKnob, setJoyKnob] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const joyPointerId = useRef<number | null>(null);
  const joyCenter = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const lookPointerId = useRef<number | null>(null);
  const lastLookPos = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const onTouchMoveRef = useRef(onTouchMove);
  const onTouchLookRef = useRef(onTouchLook);
  onTouchMoveRef.current = onTouchMove;
  onTouchLookRef.current = onTouchLook;

  useEffect(() => {
    const checkOrientation = () => {
      setIsPortraitMobile(window.innerWidth < window.innerHeight && window.innerWidth < 768);
    };
    checkOrientation();
    window.addEventListener('resize', checkOrientation);
    return () => window.removeEventListener('resize', checkOrientation);
  }, []);

  useEffect(() => {
    if (!touchMode || hud.phase !== 'playing' || ownerMenuOpen) {
      joyPointerId.current = null;
      lookPointerId.current = null;
      setJoyKnob({ x: 0, y: 0 });
      onTouchMoveRef.current(0, 0);
      return;
    }

    const handlePointerMove = (e: PointerEvent) => {
      if (joyPointerId.current === e.pointerId) {
        const maxR = 42;
        let dx = e.clientX - joyCenter.current.x;
        let dy = e.clientY - joyCenter.current.y;
        const dist = Math.hypot(dx, dy);
        if (dist > maxR) {
          dx = (dx / dist) * maxR;
          dy = (dy / dist) * maxR;
        }
        setJoyKnob({ x: dx, y: dy });
        onTouchMoveRef.current(dx / maxR, -dy / maxR);
      }
      if (lookPointerId.current === e.pointerId) {
        const dx = e.clientX - lastLookPos.current.x;
        const dy = e.clientY - lastLookPos.current.y;
        lastLookPos.current = { x: e.clientX, y: e.clientY };
        onTouchLookRef.current(dx, dy);
      }
    };

    const handlePointerEnd = (e: PointerEvent) => {
      if (joyPointerId.current === e.pointerId) {
        joyPointerId.current = null;
        setJoyKnob({ x: 0, y: 0 });
        onTouchMoveRef.current(0, 0);
      }
      if (lookPointerId.current === e.pointerId) {
        lookPointerId.current = null;
      }
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerEnd);
    window.addEventListener('pointercancel', handlePointerEnd);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerEnd);
      window.removeEventListener('pointercancel', handlePointerEnd);
    };
  }, [touchMode, hud.phase, ownerMenuOpen]);

  const lockItems = [
    { label: 'Plank', done: hud.locks.plankRemoved },
    { label: 'Padlock', done: hud.locks.padlockUnlocked },
    { label: 'Fuse', done: hud.locks.fuseInserted },
    { label: 'Wire', done: hud.locks.wireCut },
    { label: 'Master', done: hud.locks.masterUnlocked },
  ];
  const unlockedCount = lockItems.filter((l) => l.done).length;
  const carCount = [
    hud.carLocks.enginePartInstalled,
    hud.carLocks.batteryInstalled,
    hud.carLocks.sparkPlugInstalled,
    hud.carLocks.fuelAdded,
    hud.carLocks.carKeyUsed,
  ].filter(Boolean).length;
  const metalCount = [
    hud.metalDoorLocks.boltCut,
    hud.metalDoorLocks.wheelInstalled,
    hud.metalDoorLocks.keycardSwiped,
  ].filter(Boolean).length;
  const heliCount = [
    hud.heliLocks.ductTapeApplied,
    hud.heliLocks.rotorInstalled,
    hud.heliLocks.fuelFilled,
    hud.heliLocks.manualRead,
    hud.heliLocks.heliKeyUsed,
  ].filter(Boolean).length;
  const heldMeta = hud.heldItem ? ITEM_METADATA[hud.heldItem] : null;
  const downedTeammates = hud.remotePlayers.filter((p) => p.downed);

  const handleHostRandom = (isPublic: boolean) => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
    setRoomInput(code);
    onStartMultiplayer(code, hud.difficulty, isPublic);
  };

  // Portrait Orientation Warning on mobile devices
  const portraitPrompt = isPortraitMobile ? (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#060608]/96 p-6 text-center">
      <RotateCw className="w-10 h-10 text-[#d4a36a] mb-3 animate-spin" style={{ animationDuration: '4s' }} />
      <div className="font-display text-xl font-bold text-[#efe7da] mb-1">
        Rotate to Landscape
      </div>
      <p className="text-xs text-[#a89f91] max-w-xs">
        Hollow Manor is designed for landscape orientation on Android & mobile devices.
      </p>
    </div>
  ) : null;

  // =========================================================================
  // 1. TITLE SCREEN (Landscape 2-Column Layout: Hero Lockup + Google/Multiplayer)
  // =========================================================================
  if (hud.phase === 'title') {
    return (
      <>
        {portraitPrompt}
        <div className="fixed inset-0 z-20 flex flex-col justify-between p-4 sm:p-6 md:p-9 overflow-y-auto bg-gradient-to-r from-[#050507]/94 via-[#050507]/72 to-[#050507]/86">
          {/* Top Bar: Branding + Auth/Audio */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 text-[11px] tracking-wider text-[#b5a998] font-mono-num">
              <span className="font-semibold text-[#d4a36a]">SL DEVELOPERS</span>
              <span className="text-[#594b3e]">·</span>
              <span>5 DAYS TO ESCAPE · LANDSCAPE HORROR</span>
            </div>

            <div className="flex items-center gap-2">
              {userProfile ? (
                <div className="flex items-center gap-2 px-2.5 py-1.5 bg-[#12100e]/92 border border-[#3a2f26] rounded-md text-xs">
                  {userProfile.photoURL ? (
                    <img
                      src={userProfile.photoURL}
                      alt={userProfile.displayName}
                      className="w-5 h-5 rounded-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="w-5 h-5 rounded-full bg-[#7f1d1d] flex items-center justify-center text-[10px] font-bold text-white">
                      {userProfile.displayName.charAt(0).toUpperCase()}
                    </div>
                  )}
                  <span className="text-[#ebe4d7] font-medium max-w-[130px] truncate">
                    {userProfile.displayName}
                  </span>
                  {userProfile.role === 'owner' && (
                    <span className="flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-bold bg-[#b4812e]/25 text-[#f0c76e] border border-[#b4812e]/60 rounded">
                      <Crown className="w-3 h-3" />
                      OWNER
                    </span>
                  )}
                  <button
                    onClick={onSignOut}
                    className="ml-1 text-[#9c9283] hover:text-white cursor-pointer"
                    title="Sign Out"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <button
                  onClick={onSignInGoogle}
                  disabled={authLoading}
                  className="flex items-center gap-2 px-3 py-1.5 text-xs font-semibold text-[#11100e] bg-[#ece5d8] hover:bg-white rounded-md transition-colors cursor-pointer disabled:opacity-60"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>{authLoading ? 'Signing in...' : 'Sign in with Google'}</span>
                </button>
              )}

              <button
                onClick={onToggleMute}
                className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#d6cfc2] bg-[#12100e]/92 border border-[#332b23] rounded-md hover:bg-[#1c1814] transition-colors cursor-pointer"
                aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
              >
                {hud.muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                <span className="hidden sm:inline">{hud.muted ? 'Muted' : 'Audio On'}</span>
              </button>
            </div>
          </div>

          {/* Center Landscape Grid */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 md:gap-8 items-center my-auto py-3">
            {/* Left Column: Title Lockup & Solo Play */}
            <div className="md:col-span-7 max-w-xl">
              <svg
                viewBox="0 0 540 120"
                className="w-full max-w-[440px] h-auto mb-2"
                aria-label="Hollow Manor by SL Developers"
              >
                <line x1="2" y1="14" x2="128" y2="14" stroke="#992424" strokeWidth="2" />
                <text
                  x="2"
                  y="66"
                  fill="#efe8dc"
                  fontFamily="Cinzel, Georgia, serif"
                  fontSize="52"
                  fontWeight="800"
                  letterSpacing="5"
                >
                  HOLLOW MANOR
                </text>
                <text
                  x="4"
                  y="98"
                  fill="#c2955d"
                  fontFamily="Cinzel, Georgia, serif"
                  fontSize="16"
                  fontWeight="600"
                  letterSpacing="6"
                >
                  CRAFTED BY SL DEVELOPERS
                </text>
                <path
                  d="M475 18 L460 88 M491 16 L476 90 M507 22 L494 86"
                  stroke="#8b1e1e"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  opacity="0.75"
                />
              </svg>

              <p className="text-xs sm:text-sm text-[#c4bcad] leading-relaxed mb-4 max-w-lg">
                Four ways to escape Hollow Manor: unlock the 5 Front Door seals, rebuild the Garage
                Car, breach the Basement Metal Door, or repair the Rooftop Helicopter.
              </p>

              {/* Difficulty Selector */}
              <div className="mb-4">
                <div className="text-[11px] text-[#948a7c] mb-1.5">Select Difficulty</div>
                <div className="grid grid-cols-4 gap-1.5 max-w-md bg-[#0e0c0b]/92 p-1 rounded-lg border border-[#2c241d]">
                  {DIFFICULTIES.map((d) => {
                    const active = hud.difficulty === d.id;
                    return (
                      <button
                        key={d.id}
                        onClick={() => onSelectDifficulty(d.id)}
                        className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? 'bg-[#7f1d1d] text-[#f5efe6]'
                            : 'text-[#a89f91] hover:text-[#ece5d8] hover:bg-[#1a1613]'
                        }`}
                      >
                        {d.label}
                      </button>
                    );
                  })}
                </div>
                <div className="text-[11px] text-[#9c9283] mt-1.5">
                  {DIFFICULTIES.find((d) => d.id === hud.difficulty)?.desc}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  onClick={() => onStartSolo(hud.difficulty)}
                  className="px-6 py-2.5 text-sm font-semibold tracking-wider text-[#f7f2ea] bg-[#8b1e1e] hover:bg-[#a12525] border border-[#b8443e] rounded-md transition-colors cursor-pointer"
                >
                  Play Solo
                </button>
                {userProfile?.role === 'owner' && (
                  <div className="flex items-center gap-1.5 px-3 py-2 text-xs text-[#f0c76e] bg-[#2a1f10]/90 border border-[#7c5823] rounded-md">
                    <Crown className="w-3.5 h-3.5" />
                    <span>Owner Powers Enabled In-Game [O]</span>
                  </div>
                )}
              </div>
            </div>

            {/* Right Column: Google Account & Multiplayer Lobby */}
            <div className="md:col-span-5 bg-[#0e0c0a]/92 border border-[#322921] rounded-lg p-4">
              <div className="flex items-center justify-between mb-3 pb-2 border-b border-[#251e18]">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#efe7da]">
                  <Users className="w-4 h-4 text-[#c2955d]" />
                  <span>Multiplayer Co-Op Escape</span>
                </div>
                {userProfile && (
                  <button
                    onClick={onRefreshRooms}
                    className="p-1 text-[#9c9283] hover:text-[#efe7da] cursor-pointer"
                    title="Refresh public rooms"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${roomsLoading ? 'animate-spin' : ''}`} />
                  </button>
                )}
              </div>

              {authError && (
                <div className="mb-3 px-2.5 py-2 text-[11px] text-[#f3b6ae] bg-[#4a1515]/85 border border-[#8f2929] rounded">
                  {authError}
                </div>
              )}

              {!userProfile ? (
                <div className="py-3 text-center">
                  <p className="text-xs text-[#b0a697] mb-3 leading-relaxed">
                    Sign in with Google to host or join live multiplayer rooms, revive teammates,
                    and save escape records.
                  </p>
                  <button
                    onClick={onSignInGoogle}
                    disabled={authLoading}
                    className="w-full flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold text-[#11100e] bg-[#ece5d8] hover:bg-white rounded-md transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <LogIn className="w-4 h-4" />
                    <span>{authLoading ? 'Connecting Google...' : 'Sign in with Google'}</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {/* Player Stats Strip */}
                  <div className="flex items-center justify-between text-[11px] text-[#a89f91] bg-[#161310] border border-[#29211b] rounded px-3 py-1.5 font-mono-num">
                    <span>PLAYED: {userProfile.gamesPlayed}</span>
                    <span>ESCAPES: {userProfile.escapes}</span>
                    <span>ROLE: {userProfile.role.toUpperCase()}</span>
                  </div>

                  {/* Join by Code */}
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={roomInput}
                      onChange={(e) =>
                        setRoomInput(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 12))
                      }
                      placeholder="ROOM CODE"
                      className="flex-1 px-2.5 py-1.5 text-xs font-mono-num bg-[#15120f] border border-[#362c24] rounded text-[#efe7da] focus:outline-none focus:border-[#b58d5a]"
                    />
                    <button
                      onClick={() => onStartMultiplayer(roomInput || 'MANOR1', hud.difficulty, true)}
                      className="px-3 py-1.5 text-xs font-semibold bg-[#7f1d1d] hover:bg-[#992424] text-[#f5efe6] rounded cursor-pointer"
                    >
                      Join
                    </button>
                  </div>

                  {/* Quick Host Buttons */}
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => handleHostRandom(true)}
                      className="py-1.5 px-2.5 text-xs font-medium bg-[#1d1814] hover:bg-[#29221c] border border-[#3d3228] text-[#e6ded1] rounded cursor-pointer"
                    >
                      Host Public Room
                    </button>
                    <button
                      onClick={() => handleHostRandom(false)}
                      className="py-1.5 px-2.5 text-xs font-medium bg-[#171411] hover:bg-[#241e19] border border-[#332921] text-[#bfb6a8] rounded cursor-pointer"
                    >
                      Host Private Room
                    </button>
                  </div>

                  {/* Public Rooms List */}
                  <div>
                    <div className="text-[11px] text-[#8f8476] mb-1">Active Public Rooms</div>
                    <div className="max-h-24 overflow-y-auto space-y-1 pr-1">
                      {publicRooms.length === 0 ? (
                        <div className="text-[11px] text-[#6d6459] py-2 text-center border border-dashed border-[#29211b] rounded">
                          No public rooms open yet. Host one above!
                        </div>
                      ) : (
                        publicRooms.map((rm) => (
                          <button
                            key={rm.roomCode}
                            onClick={() => onStartMultiplayer(rm.roomCode, rm.difficulty, true)}
                            className="w-full flex items-center justify-between px-2.5 py-1.5 text-xs bg-[#15120f] hover:bg-[#1f1a15] border border-[#2c241d] rounded text-left cursor-pointer"
                          >
                            <span className="font-mono-num font-semibold text-[#e6c86e]">
                              {rm.roomCode}
                            </span>
                            <span className="text-[#bfb6a8] truncate mx-2">{rm.hostName}</span>
                            <span className="text-[10px] text-[#8f8476] font-mono-num">
                              {rm.difficulty} · {rm.playerCount}P
                            </span>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Bottom Controls Hint */}
          <div className="text-[11px] text-[#8f8577] font-mono-num">
            PC: WASD Move · Mouse Look · Shift Sprint · C Crouch · E Interact / Revive · G Drop · Q Throw · F Light · O Owner Menu | Mobile: Touch Joysticks
          </div>
        </div>
      </>
    );
  }

  // =========================================================================
  // 2. DAY INTRO CARD
  // =========================================================================
  if (hud.phase === 'day_intro') {
    return (
      <>
        {portraitPrompt}
        <div className="fixed inset-0 z-30 flex flex-col items-center justify-center bg-[#040406] text-center p-6">
          <div className="text-xs tracking-[0.25em] text-[#9c8468] mb-2 font-mono-num">
            HOLLOW MANOR · SL DEVELOPERS
          </div>
          <div className="font-display text-5xl md:text-7xl font-bold tracking-[0.22em] text-[#e8dfd1] mb-3">
            DAY {hud.day}
          </div>
          <div className="text-sm text-[#9c8e7d] tracking-wider">
            {hud.day === hud.maxDays
              ? 'Your final chance to escape.'
              : 'Stay quiet. She hears everything.'}
          </div>
        </div>
      </>
    );
  }

  // =========================================================================
  // 3. CAUGHT / JUMP SCARE FLASH
  // =========================================================================
  if (hud.phase === 'caught') {
    return (
      <div
        className="fixed inset-0 z-30 pointer-events-none flex items-end justify-center pb-12"
        style={{
          background:
            'radial-gradient(circle at center, rgba(120,10,10,0.18) 25%, rgba(95,6,6,0.88) 100%)',
        }}
      >
        <div className="font-display text-3xl md:text-5xl font-bold tracking-[0.18em] text-[#f3d4d0]">
          SHE FOUND YOU
        </div>
      </div>
    );
  }

  // =========================================================================
  // 4. ACTIVE GAMEPLAY HUD (Landscape-First, >= 85% Unobstructed Viewport)
  // =========================================================================
  return (
    <>
      {portraitPrompt}

      {/* Danger / Blood Vignette */}
      <div
        className="fixed inset-0 z-10 pointer-events-none transition-opacity duration-200"
        style={{
          opacity: hud.dangerLevel * 0.85,
          background:
            'radial-gradient(circle at center, transparent 48%, rgba(125, 14, 14, 0.72) 100%)',
        }}
      />

      {/* Hiding Vignette */}
      {hud.hiding && (
        <div
          className="fixed inset-0 z-10 pointer-events-none"
          style={{
            background: hud.crouching
              ? 'linear-gradient(to bottom, rgba(5,4,4,0.85) 0%, transparent 24%, transparent 78%, rgba(5,4,4,0.88) 100%)'
              : 'repeating-linear-gradient(90deg, rgba(10,7,5,0.82) 0px, rgba(10,7,5,0.82) 22px, transparent 22px, transparent 68px)',
          }}
        />
      )}

      {/* Touch Look Surface (Right half drag look when Touch Controls active & playing) */}
      {touchMode && hud.phase === 'playing' && !ownerMenuOpen && (
        <div
          className="fixed inset-y-0 right-0 left-1/3 z-15 touch-none"
          onPointerDown={(e) => {
            lookPointerId.current = e.pointerId;
            lastLookPos.current = { x: e.clientX, y: e.clientY };
            try {
              e.currentTarget.setPointerCapture?.(e.pointerId);
            } catch {
              // Fallback handled by window pointer listeners
            }
          }}
        />
      )}

      {/* Main HUD Overlay */}
      <div className="fixed inset-0 z-20 pointer-events-none p-3 sm:p-4 md:p-5 flex flex-col justify-between">
        {/* TOP BAR */}
        <div className="flex items-start justify-between gap-3">
          <div className="bg-[#0d0b0a]/90 border border-[#302720] rounded-md px-3 py-2">
            <div className="flex flex-wrap items-center gap-2 text-[11px] sm:text-xs text-[#dfd7ca] font-mono-num">
              <span className="font-bold text-[#d4a36a]">
                DAY {hud.day}/{hud.maxDays}
              </span>
              <span className="text-[#594b3e]">·</span>
              <span>{hud.roomName}</span>
              <span className="text-[#594b3e]">·</span>
              <span className="text-[#9e9485]">{formatTime(hud.elapsedSeconds)}</span>
              {hud.mode === 'multiplayer' && (
                <>
                  <span className="text-[#594b3e]">·</span>
                  <span className="text-[#7ab88b]">
                    ROOM {hud.roomCode} ({hud.playerCount}P)
                  </span>
                </>
              )}
              {hud.godMode && (
                <span className="px-1.5 py-0.5 text-[10px] bg-[#6d28d9]/30 border border-[#8b5cf6] text-[#ddd6fe] rounded">
                  GHOST
                </span>
              )}
              {hud.grannyFrozen && (
                <span className="px-1.5 py-0.5 text-[10px] bg-[#0369a1]/35 border border-[#38bdf8] text-[#bae6fd] rounded">
                  GRANNY FROZEN
                </span>
              )}
            </div>

            {/* 4 Escape Routes Compact Progress */}
            <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 mt-1.5 pt-1.5 border-t border-[#261f19]">
              <span className="text-[10px] sm:text-[11px] text-[#8f8476] font-mono-num">
                DOOR ({unlockedCount}/5)
              </span>
              {lockItems.map((l) => (
                <div
                  key={l.label}
                  className={`flex items-center gap-1 text-[10px] sm:text-[11px] ${
                    l.done ? 'text-[#7ab88b] line-through' : 'text-[#c9c0b2]'
                  }`}
                >
                  {l.done ? (
                    <Check className="w-3 h-3 text-[#7ab88b]" />
                  ) : (
                    <Lock className="w-3 h-3 text-[#9c6244]" />
                  )}
                  <span>{l.label}</span>
                </div>
              ))}
              <span className="text-[#4a3e33]">|</span>
              <span className="flex items-center gap-1 text-[10px] font-mono-num text-[#fb923c]">
                <Car className="w-3 h-3" /> {carCount}/5
              </span>
              <span className="flex items-center gap-1 text-[10px] font-mono-num text-[#22d3ee]">
                <DoorClosed className="w-3 h-3" /> {metalCount}/3
              </span>
              <span className="flex items-center gap-1 text-[10px] font-mono-num text-[#c084fc]">
                <Plane className="w-3 h-3" /> {heliCount}/5
              </span>
            </div>

            {downedTeammates.length > 0 && (
              <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-[#fca5a5]">
                <ShieldAlert className="w-3.5 h-3.5" />
                <span>
                  Downed: {downedTeammates.map((t) => t.displayName).join(', ')} (Press [E] close
                  by to revive)
                </span>
              </div>
            )}
          </div>

          {/* Right Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2 pointer-events-auto">
            {hud.isOwner && (
              <button
                onClick={() => onToggleOwnerMenu()}
                className="flex items-center gap-1.5 px-2.5 py-2 bg-[#2b1f0d]/92 border border-[#b4812e] rounded-md text-xs font-semibold text-[#f3cf7a] hover:bg-[#3a2a12] transition-colors cursor-pointer"
                title="Owner Menu (O)"
              >
                <Crown className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Owner Menu</span>
              </button>
            )}

            <button
              onClick={() => setTouchMode((v) => !v)}
              className={`p-2 border rounded-md transition-colors cursor-pointer ${
                touchMode
                  ? 'bg-[#2a221b] border-[#8c6b3f] text-[#f5ebd9]'
                  : 'bg-[#0d0b0a]/90 border-[#302720] text-[#cfc7b8] hover:text-white'
              }`}
              title="Toggle Touch Controls"
            >
              <Gamepad2 className="w-4 h-4" />
            </button>

            <button
              onClick={onToggleMute}
              className="p-2 bg-[#0d0b0a]/90 border border-[#302720] rounded-md text-[#cfc7b8] hover:text-white hover:bg-[#191512] transition-colors cursor-pointer"
              title="Toggle Mute (M)"
            >
              {hud.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            <button
              onClick={onPause}
              className="flex items-center gap-1.5 px-2.5 py-2 bg-[#0d0b0a]/90 border border-[#302720] rounded-md text-xs font-medium text-[#cfc7b8] hover:text-white hover:bg-[#191512] transition-colors cursor-pointer"
              title="Pause (Esc)"
            >
              <Pause className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Pause</span>
            </button>
          </div>
        </div>

        {/* CENTER RETICLE + PROMPT + TOAST */}
        <div className="flex flex-col items-center justify-center my-auto">
          {hud.statusToast && (
            <div className="mb-6 px-3.5 py-1.5 bg-[#14100d]/92 border border-[#4a392b] rounded-md text-xs sm:text-sm text-[#ede5d8] text-center max-w-md">
              {hud.statusToast}
            </div>
          )}

          {!hud.hiding && !hud.downed && (
            <div
              className={`w-1.5 h-1.5 rounded-full transition-transform ${
                hud.promptCanAct ? 'bg-[#e6c86e] scale-150' : 'bg-[#ece5d8]/75'
              }`}
            />
          )}

          {hud.promptText && (
            <div
              className={`mt-3 px-3 py-1 rounded-md text-xs font-medium border ${
                hud.promptCanAct
                  ? 'bg-[#17130f]/92 border-[#8c6b3f] text-[#f5ebd9]'
                  : 'bg-[#120e0c]/90 border-[#5c2c26] text-[#d99b93]'
              }`}
            >
              {hud.promptText}
            </div>
          )}

          {hud.trappedTimer > 0 && (
            <div className="mt-3 px-3.5 py-1.5 bg-[#5c1212]/92 border border-[#a83232] rounded-md text-xs font-semibold text-[#fde8e8]">
              PINNED IN BEAR TRAP ({hud.trappedTimer.toFixed(1)}s)
            </div>
          )}

          {hud.downed && (
            <div className="mt-3 px-4 py-2 bg-[#5c1212]/94 border border-[#d64545] rounded-md text-xs font-semibold text-[#fde8e8]">
              DOWNED — Crawling slowly. A teammate can press [E] near you to revive!
            </div>
          )}
        </div>

        {/* BOTTOM BAR: Stealth Meter (Left) & Held Item (Right) */}
        <div
          className={`flex items-end justify-between gap-3 ${
            touchMode ? 'mb-28 sm:mb-32' : ''
          }`}
        >
          <div className="bg-[#0d0b0a]/90 border border-[#302720] rounded-md px-3 py-2 min-w-[180px] sm:min-w-[220px]">
            <div className="flex items-center justify-between text-[11px] sm:text-xs text-[#d6cec0] mb-1">
              <span className="flex items-center gap-1.5 font-medium">
                {hud.hiding ? (
                  <>
                    <EyeOff className="w-3.5 h-3.5 text-[#7ab88b]" />
                    <span>Hidden</span>
                  </>
                ) : hud.crouching ? (
                  <span>Crouching</span>
                ) : (
                  <span>Standing</span>
                )}
              </span>
              <span
                className={`flex items-center gap-1 text-[11px] ${
                  hud.flashlightOn ? 'text-[#e8c674]' : 'text-[#73695d]'
                }`}
              >
                <Flashlight className="w-3.5 h-3.5" />
                <span>{hud.flashlightOn ? 'On' : 'Off'}</span>
              </span>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[10px] text-[#8f8476] font-mono-num">NOISE</span>
              <div className="flex-1 h-1.5 bg-[#1e1915] rounded-full overflow-hidden">
                <div
                  className="h-full transition-all duration-100"
                  style={{
                    width: `${Math.round(hud.noiseLevel * 100)}%`,
                    backgroundColor:
                      hud.noiseLevel > 0.65
                        ? '#b91c1c'
                        : hud.noiseLevel > 0.3
                        ? '#d97706'
                        : '#6b7280',
                  }}
                />
              </div>
            </div>
            {!touchMode && !hud.pointerLocked && hud.phase === 'playing' && (
              <div className="text-[10px] text-[#8f8476] mt-1">
                Click view to lock mouse, or drag / arrows to look
              </div>
            )}
          </div>

          <div className="bg-[#0d0b0a]/90 border border-[#302720] rounded-md px-3 py-2 min-w-[180px] sm:min-w-[220px] max-w-xs text-right">
            <div className="text-[10px] text-[#8f8476] font-mono-num mb-0.5">HELD ITEM</div>
            {heldMeta ? (
              <>
                <div className="text-xs sm:text-sm font-semibold" style={{ color: heldMeta.accentColor }}>
                  {heldMeta.name}
                </div>
                <div className="text-[10px] sm:text-[11px] text-[#a89f91] mt-0.5">{heldMeta.hint}</div>
                <div className="text-[10px] text-[#786e60] mt-0.5 font-mono-num">
                  [G] Drop{hud.heldItem === 'glass_bottle' || hud.heldItem === 'meat' ? ' · [Q] Throw' : ''}
                </div>
              </>
            ) : (
              <div className="text-xs text-[#6e6458]">Empty Hands (1-item limit)</div>
            )}
          </div>
        </div>
      </div>

      {/* =================================================================== */}
      {/* LANDSCAPE MOBILE TOUCH CONTROLS (Virtual Joystick + Action Buttons) */}
      {/* =================================================================== */}
      {touchMode && hud.phase === 'playing' && !ownerMenuOpen && (
        <div className="fixed inset-x-0 bottom-0 z-25 pointer-events-none flex items-end justify-between p-4 sm:p-5">
          {/* Left Analog Movement Stick */}
          <div
            className="pointer-events-auto relative w-28 h-28 rounded-full bg-[#120f0c]/75 border-2 border-[#4d3f32] flex items-center justify-center touch-none"
            onPointerDown={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              joyCenter.current = {
                x: rect.left + rect.width / 2,
                y: rect.top + rect.height / 2,
              };
              joyPointerId.current = e.pointerId;
              try {
                e.currentTarget.setPointerCapture?.(e.pointerId);
              } catch {
                // Fallback handled by window pointer listeners
              }
            }}
          >
            <div
              className="w-11 h-11 rounded-full bg-[#c2955d]/85 border border-[#f3dfc1]"
              style={{ transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)` }}
            />
          </div>

          {/* Right Tactile Action Buttons */}
          <div className="pointer-events-auto flex items-end gap-2.5">
            <div className="flex flex-col gap-2 items-end">
              <div className="flex gap-2">
                <button
                  onClick={onTouchFlashlight}
                  className="px-3 py-2 rounded-full text-xs font-semibold bg-[#17130f]/88 border border-[#44372b] text-[#e8c674] active:scale-95"
                >
                  Light
                </button>
                <button
                  onClick={onTouchCrouch}
                  className={`px-3 py-2 rounded-full text-xs font-semibold border active:scale-95 ${
                    hud.crouching
                      ? 'bg-[#7f1d1d]/90 border-[#b8443e] text-white'
                      : 'bg-[#17130f]/88 border-[#44372b] text-[#d6cec0]'
                  }`}
                >
                  Crouch
                </button>
              </div>
              {hud.heldItem && (
                <div className="flex gap-2">
                  <button
                    onClick={onTouchDrop}
                    className="px-3 py-2 rounded-full text-xs font-semibold bg-[#17130f]/88 border border-[#44372b] text-[#cfc7b8] active:scale-95"
                  >
                    Drop
                  </button>
                  {(hud.heldItem === 'glass_bottle' || hud.heldItem === 'meat') && (
                    <button
                      onClick={onTouchThrow}
                      className="px-3 py-2 rounded-full text-xs font-semibold bg-[#7c2d12]/90 border border-[#ea580c] text-[#ffedd5] active:scale-95"
                    >
                      Throw
                    </button>
                  )}
                </div>
              )}
            </div>

            <button
              onClick={onTouchInteract}
              className={`w-16 h-16 rounded-full font-bold text-xs border-2 active:scale-95 flex items-center justify-center ${
                hud.promptCanAct
                  ? 'bg-[#a16207]/95 border-[#facc15] text-white'
                  : 'bg-[#1c1612]/90 border-[#5e4c3b] text-[#ebe3d5]'
              }`}
            >
              USE
            </button>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* 5. OWNER MENU DRAWER (Rendered ONLY for Verified Owner Emails)      */}
      {/* =================================================================== */}
      {hud.isOwner && ownerMenuOpen && hud.phase === 'playing' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#040406]/82 p-4">
          <div className="w-full max-w-3xl max-h-[88vh] overflow-y-auto bg-[#110e0c] border border-[#b4812e] rounded-lg p-5">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-[#2e241b]">
              <div className="flex items-center gap-2">
                <Crown className="w-5 h-5 text-[#f0c76e]" />
                <div>
                  <div className="font-display text-lg font-bold text-[#f6e8c8]">
                    Owner Control Menu
                  </div>
                  <div className="text-[11px] text-[#9c8c76]">
                    SL Developers · Verified Owner Powers
                  </div>
                </div>
              </div>
              <button
                onClick={() => onToggleOwnerMenu(false)}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#1d1814] hover:bg-[#2a221c] border border-[#45372a] text-[#e6ded1] rounded cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>Close [O]</span>
              </button>
            </div>

            {/* Section 1: Owner Powers */}
            <div className="mb-5">
              <div className="text-xs font-semibold text-[#c2955d] mb-2 uppercase tracking-wider">
                World & Survival Powers
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <button
                  onClick={onOwnerToggleGodMode}
                  className={`flex items-center justify-center gap-2 py-2 px-3 rounded text-xs font-semibold border cursor-pointer ${
                    hud.godMode
                      ? 'bg-[#4c1d95]/60 border-[#a78bfa] text-[#ede9fe]'
                      : 'bg-[#181411] hover:bg-[#221c18] border-[#362c24] text-[#d6cec0]'
                  }`}
                >
                  <Ghost className="w-4 h-4" />
                  <span>{hud.godMode ? 'Ghost Mode: ON' : 'Ghost Mode: OFF'}</span>
                </button>

                <button
                  onClick={onOwnerToggleFreezeGranny}
                  className={`flex items-center justify-center gap-2 py-2 px-3 rounded text-xs font-semibold border cursor-pointer ${
                    hud.grannyFrozen
                      ? 'bg-[#075985]/60 border-[#38bdf8] text-[#e0f2fe]'
                      : 'bg-[#181411] hover:bg-[#221c18] border-[#362c24] text-[#d6cec0]'
                  }`}
                >
                  <Snowflake className="w-4 h-4" />
                  <span>{hud.grannyFrozen ? 'Granny: FROZEN' : 'Freeze Granny'}</span>
                </button>

                <button
                  onClick={onOwnerUnlockAll}
                  className="flex items-center justify-center gap-2 py-2 px-3 rounded text-xs font-semibold bg-[#14532d]/60 hover:bg-[#166534]/75 border border-[#4ade80] text-[#dcfce7] cursor-pointer"
                >
                  <Unlock className="w-4 h-4" />
                  <span>Unlock All 4 Escapes</span>
                </button>
              </div>
            </div>

            {/* Section 2: Take Any Escape Material / Item */}
            <div className="mb-5 space-y-3">
              <div className="text-xs font-semibold text-[#c2955d] uppercase tracking-wider flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5" />
                <span>Take Any Escape Material or Tool</span>
              </div>
              {OWNER_ITEM_GROUPS.map((group) => (
                <div key={group.title}>
                  <div className="text-[11px] text-[#9c8c76] mb-1.5">{group.title}</div>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    {group.items.map((id) => {
                      const meta = ITEM_METADATA[id];
                      const active = hud.heldItem === id;
                      return (
                        <button
                          key={`${group.title}-${id}`}
                          onClick={() => onOwnerGiveItem(id)}
                          className={`px-2.5 py-2 rounded text-left border transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#2e2418] border-[#e6c86e]'
                              : 'bg-[#171310] hover:bg-[#221c17] border-[#332920]'
                          }`}
                        >
                          <div
                            className="text-xs font-semibold truncate"
                            style={{ color: meta.accentColor }}
                          >
                            {meta.name}
                          </div>
                          <div className="text-[10px] text-[#8f8476] truncate">
                            {active ? 'Equipped' : 'Tap to take'}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            {/* Section 3: Teleport Locations */}
            <div>
              <div className="text-xs font-semibold text-[#c2955d] mb-2 uppercase tracking-wider flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5" />
                <span>Teleport to Room or Player</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {TELEPORT_LOCATIONS.map((loc) => (
                  <button
                    key={loc.id}
                    onClick={() => {
                      onOwnerTeleport(loc.x, loc.y, loc.z, loc.label);
                      onToggleOwnerMenu(false);
                    }}
                    className="px-2.5 py-2 rounded text-left bg-[#171310] hover:bg-[#241d17] border border-[#332920] cursor-pointer"
                  >
                    <div className="text-xs font-medium text-[#ede5d8] truncate">{loc.label}</div>
                    <div className="text-[10px] text-[#8f8476]">{loc.floor}</div>
                  </button>
                ))}
                {hud.remotePlayers.map((rp) => (
                  <button
                    key={rp.uid}
                    onClick={() => {
                      onOwnerTeleport(rp.x, rp.y, rp.z, rp.displayName);
                      onToggleOwnerMenu(false);
                    }}
                    className="px-2.5 py-2 rounded text-left bg-[#16221b] hover:bg-[#1e3025] border border-[#385e47] cursor-pointer"
                  >
                    <div className="text-xs font-medium text-[#bbf7d0] truncate">
                      To: {rp.displayName}
                    </div>
                    <div className="text-[10px] text-[#7ab88b]">Teammate</div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* 6. PAUSE / VICTORY / GAME OVER MODALS                               */}
      {/* =================================================================== */}
      {(hud.phase === 'paused' || hud.phase === 'escaped' || hud.phase === 'gameover') && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#040406]/84 p-4 sm:p-6">
          <div className="w-full max-w-md bg-[#110e0c] border border-[#3b2f26] rounded-lg p-6 text-center">
            <div className="font-display text-2xl sm:text-3xl font-bold tracking-wider text-[#efe7da] mb-2">
              {hud.phase === 'paused'
                ? 'Game Paused'
                : hud.phase === 'escaped'
                ? hud.escapeRoute === 'car'
                  ? 'Car Escape!'
                  : hud.escapeRoute === 'metal_door'
                  ? 'Bunker Escape!'
                  : hud.escapeRoute === 'helicopter'
                  ? 'Helicopter Escape!'
                  : 'You Escaped!'
                : 'Game Over'}
            </div>

            <p className="text-xs sm:text-sm text-[#afa596] mb-5">
              {hud.phase === 'paused'
                ? 'Catch your breath. Granny is still patrolling the manor.'
                : hud.phase === 'escaped'
                ? hud.escapeRoute === 'car'
                  ? `You rebuilt the garage sedan and smashed out of Hollow Manor on Day ${hud.day} in ${formatTime(hud.elapsedSeconds)}.`
                  : hud.escapeRoute === 'metal_door'
                  ? `You breached the basement steel bunker door and vanished into the night on Day ${hud.day} in ${formatTime(hud.elapsedSeconds)}.`
                  : hud.escapeRoute === 'helicopter'
                  ? `You repaired the rooftop helicopter and flew clear of Hollow Manor on Day ${hud.day} in ${formatTime(hud.elapsedSeconds)}.`
                  : `You unlocked all 5 seals and fled Hollow Manor on Day ${hud.day} in ${formatTime(hud.elapsedSeconds)}.`
                : 'Five days passed, and you never made it out of the manor.'}
            </p>

            <div className="grid grid-cols-2 gap-3 mb-5 text-left bg-[#0a0807] border border-[#29211b] rounded-md p-3 text-xs font-mono-num">
              <div>
                <div className="text-[#807668]">DAY</div>
                <div className="text-[#e6ded1] text-sm font-semibold">
                  {hud.day} / {hud.maxDays}
                </div>
              </div>
              <div>
                <div className="text-[#807668]">ESCAPE ROUTE</div>
                <div className="text-[#e6ded1] text-sm font-semibold">
                  {hud.escapeRoute === 'car'
                    ? 'Garage Car'
                    : hud.escapeRoute === 'metal_door'
                    ? 'Metal Door'
                    : hud.escapeRoute === 'helicopter'
                    ? 'Helicopter'
                    : `Door (${unlockedCount}/5)`}
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              {hud.phase === 'paused' && (
                <button
                  onClick={onResume}
                  className="w-full py-2.5 px-4 text-sm font-semibold text-[#f5efe6] bg-[#8b1e1e] hover:bg-[#a12525] rounded-md transition-colors cursor-pointer"
                >
                  Resume Escape
                </button>
              )}
              <button
                onClick={() =>
                  hud.mode === 'multiplayer' && hud.roomCode
                    ? onStartMultiplayer(hud.roomCode, hud.difficulty, true)
                    : onStartSolo(hud.difficulty)
                }
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-medium text-[#e6ded1] bg-[#1d1814] hover:bg-[#28211b] border border-[#3d3228] rounded-md transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Restart ({hud.difficulty})</span>
              </button>
              <button
                onClick={onReturnToTitle}
                className="w-full py-2 px-4 text-xs text-[#9c9283] hover:text-[#ece5d8] transition-colors cursor-pointer"
              >
                Return to Title Screen
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
