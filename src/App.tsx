/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { onAuthStateChanged, User } from 'firebase/auth';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GameHud } from './components/GameHud';
import {
  auth,
  createOrJoinRoomDoc,
  listPublicRooms,
  recordMatchResult,
  RoomDoc,
  signInWithGoogle,
  signOutUser,
  syncUserProfile,
  UserProfileData,
} from './firebase';
import { GrannyGameEngine } from './game/gameEngine';
import { Difficulty, HudSnapshot, ItemId } from './game/types';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  escapeRoute: null,
  difficulty: 'normal',
  mode: 'solo',
  roomCode: null,
  playerCount: 1,
  remotePlayers: [],
  isOwner: false,
  godMode: false,
  grannyFrozen: false,
  downed: false,
  day: 1,
  maxDays: 5,
  heldItem: null,
  crouching: false,
  hiding: false,
  hidingLabel: null,
  flashlightOn: true,
  noiseLevel: 0,
  dangerLevel: 0,
  grannyState: 'patrol',
  trappedTimer: 0,
  promptText: null,
  promptCanAct: false,
  statusToast: null,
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
  pointerLocked: false,
  muted: false,
  elapsedSeconds: 0,
  roomName: 'Front Foyer',
};

function HollowManorApp() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GrannyGameEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);

  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfileData | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const [publicRooms, setPublicRooms] = useState<RoomDoc[]>([]);
  const [roomsLoading, setRoomsLoading] = useState(false);
  const [ownerMenuOpen, setOwnerMenuOpen] = useState(false);
  const recordedMatchRef = useRef(false);

  const refreshPublicRooms = useCallback(async () => {
    if (!auth.currentUser) return;
    setRoomsLoading(true);
    try {
      const rooms = await listPublicRooms();
      setPublicRooms(rooms);
    } catch {
      // ignore non-fatal lobby list error
    } finally {
      setRoomsLoading(false);
    }
  }, []);

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const engine = new GrannyGameEngine(mount, (snapshot) => {
      setHud(snapshot);
    });
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Auth listener & Firestore profile sync
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthError(null);
      if (!user) {
        setUserProfile(null);
        setPublicRooms([]);
        engineRef.current?.setOwnerStatus(false);
        setAuthLoading(false);
        return;
      }

      setAuthLoading(true);
      try {
        const profile = await syncUserProfile(user);
        setUserProfile(profile);
        engineRef.current?.setOwnerStatus(profile.role === 'owner');
        await refreshPublicRooms();
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : 'Failed to sync user profile');
      } finally {
        setAuthLoading(false);
      }
    });
    return () => unsub();
  }, [refreshPublicRooms]);

  // Owner menu shortcut ('O' or 'Tab')
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (hud.phase !== 'playing' || !hud.isOwner) return;
      if (e.code === 'KeyO' || e.code === 'Tab') {
        e.preventDefault();
        setOwnerMenuOpen((prev) => {
          const next = !prev;
          if (next && document.pointerLockElement) {
            document.exitPointerLock?.();
          }
          return next;
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hud.phase, hud.isOwner]);

  // Record escape/loss stats once per completed match
  useEffect(() => {
    if (hud.phase === 'day_intro') {
      recordedMatchRef.current = false;
    } else if (
      (hud.phase === 'escaped' || hud.phase === 'gameover') &&
      !recordedMatchRef.current &&
      firebaseUser
    ) {
      recordedMatchRef.current = true;
      void recordMatchResult(firebaseUser.uid, hud.phase === 'escaped').then(async () => {
        try {
          const updated = await syncUserProfile(firebaseUser);
          setUserProfile(updated);
        } catch {
          // non-fatal
        }
      });
    }
  }, [hud.phase, firebaseUser]);

  const handleSignInGoogle = async () => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Google Sign-In cancelled or blocked.');
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    setOwnerMenuOpen(false);
    await signOutUser();
  };

  const handleStartSolo = (diff: Difficulty) => {
    setOwnerMenuOpen(false);
    engineRef.current?.startNewGame(diff, userProfile?.role === 'owner');
  };

  const handleStartMultiplayer = async (
    roomCode: string,
    diff: Difficulty,
    isPublic: boolean
  ) => {
    if (!firebaseUser) {
      setAuthError('Sign in with Google first to join multiplayer.');
      return;
    }
    const cleanCode = roomCode.toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 12) || 'MANOR1';
    setOwnerMenuOpen(false);
    try {
      const idToken = await firebaseUser.getIdToken();
      await createOrJoinRoomDoc(cleanCode, firebaseUser, diff, isPublic);
      engineRef.current?.startMultiplayerGame(
        cleanCode,
        idToken,
        diff,
        userProfile?.role === 'owner'
      );
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Failed to enter multiplayer room.');
    }
  };

  const handleToggleOwnerMenu = (open?: boolean) => {
    setOwnerMenuOpen((prev) => {
      const next = typeof open === 'boolean' ? open : !prev;
      if (next && document.pointerLockElement) {
        document.exitPointerLock?.();
      }
      return next;
    });
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#060608]">
      {/* Isolated WebGL viewport container */}
      <div ref={canvasMountRef} className="absolute inset-0 w-full h-full" />

      {/* Semantic DOM HUD Overlay */}
      <GameHud
        hud={hud}
        userProfile={userProfile}
        authLoading={authLoading}
        authError={authError}
        publicRooms={publicRooms}
        roomsLoading={roomsLoading}
        ownerMenuOpen={ownerMenuOpen}
        onToggleOwnerMenu={handleToggleOwnerMenu}
        onSignInGoogle={handleSignInGoogle}
        onSignOut={handleSignOut}
        onRefreshRooms={refreshPublicRooms}
        onStartSolo={handleStartSolo}
        onStartMultiplayer={handleStartMultiplayer}
        onSelectDifficulty={(d) => engineRef.current?.setDifficulty(d)}
        onPause={() => {
          setOwnerMenuOpen(false);
          engineRef.current?.pauseGame();
        }}
        onResume={() => engineRef.current?.resumeGame()}
        onReturnToTitle={() => {
          setOwnerMenuOpen(false);
          engineRef.current?.returnToTitle();
        }}
        onToggleMute={() => engineRef.current?.toggleMute()}
        onOwnerGiveItem={(itemId: ItemId) => engineRef.current?.ownerGiveItem(itemId)}
        onOwnerTeleport={(x, y, z, label) => engineRef.current?.ownerTeleport(x, y, z, label)}
        onOwnerUnlockAll={() => engineRef.current?.ownerUnlockAll()}
        onOwnerToggleFreezeGranny={() => engineRef.current?.ownerToggleFreezeGranny()}
        onOwnerToggleGodMode={() => engineRef.current?.ownerToggleGodMode()}
        onTouchMove={(x, y) => engineRef.current?.setTouchMove(x, y)}
        onTouchLook={(dx, dy) => engineRef.current?.addTouchLook(dx, dy)}
        onTouchInteract={() => engineRef.current?.triggerInteract()}
        onTouchCrouch={() => engineRef.current?.triggerCrouch()}
        onTouchFlashlight={() => engineRef.current?.triggerFlashlight()}
        onTouchDrop={() => engineRef.current?.triggerDrop()}
        onTouchThrow={() => engineRef.current?.triggerThrow()}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <HollowManorApp />
    </ErrorBoundary>
  );
}
