import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  increment,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import { Difficulty } from './game/types';

export const OWNER_EMAILS = [
  'ayushjai0111@gmail.com',
  'd.rajawatvanita@gmail.com',
] as const;

export function isOwnerEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return OWNER_EMAILS.includes(email.trim().toLowerCase() as (typeof OWNER_EMAILS)[number]);
}

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes('the client is offline')
    ) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export interface UserProfileData {
  uid: string;
  displayName: string;
  photoURL?: string;
  role: 'player' | 'owner';
  gamesPlayed: number;
  escapes: number;
}

export interface RoomDoc {
  roomCode: string;
  hostUid: string;
  hostName: string;
  difficulty: Difficulty;
  status: 'open' | 'playing' | 'finished';
  isPublic: boolean;
  playerCount: number;
}

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

export async function syncUserProfile(user: User): Promise<UserProfileData> {
  const uid = user.uid;
  const userRef = doc(db, 'users', uid);
  const privateRef = doc(db, 'users', uid, 'private', 'info');
  const displayName = (user.displayName || user.email?.split('@')[0] || 'Survivor').slice(0, 64);
  const email = (user.email || '').slice(0, 128);
  const role: 'player' | 'owner' =
    user.emailVerified && isOwnerEmail(user.email) ? 'owner' : 'player';

  let existingProfile: UserProfileData | null = null;
  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      const data = snap.data();
      existingProfile = {
        uid,
        displayName: String(data.displayName || displayName),
        photoURL: data.photoURL ? String(data.photoURL) : undefined,
        role: data.role === 'owner' || role === 'owner' ? 'owner' : 'player',
        gamesPlayed: Number(data.gamesPlayed || 0),
        escapes: Number(data.escapes || 0),
      };
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `users/${uid}`);
  }

  try {
    if (!existingProfile) {
      const payload: Record<string, unknown> = {
        uid,
        displayName,
        role,
        gamesPlayed: 0,
        escapes: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (user.photoURL) payload.photoURL = user.photoURL.slice(0, 512);
      await setDoc(userRef, payload);
      existingProfile = {
        uid,
        displayName,
        photoURL: user.photoURL || undefined,
        role,
        gamesPlayed: 0,
        escapes: 0,
      };
    } else {
      const updatePayload: Record<string, unknown> = {
        displayName,
        updatedAt: serverTimestamp(),
      };
      if (user.photoURL) updatePayload.photoURL = user.photoURL.slice(0, 512);
      if (role === 'owner' && existingProfile.role !== 'owner') {
        updatePayload.role = 'owner';
        existingProfile.role = 'owner';
      }
      await updateDoc(userRef, updatePayload);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
  }

  if (email) {
    try {
      await setDoc(privateRef, {
        uid,
        email,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${uid}/private/info`);
    }
  }

  return existingProfile;
}

export async function createOrJoinRoomDoc(
  roomCode: string,
  user: User,
  difficulty: Difficulty,
  isPublic = true
): Promise<void> {
  const cleanCode = roomCode.toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 16);
  const roomRef = doc(db, 'rooms', cleanCode);
  const hostName = (user.displayName || user.email?.split('@')[0] || 'Survivor').slice(0, 64);

  try {
    const snap = await getDoc(roomRef);
    if (!snap.exists()) {
      await setDoc(roomRef, {
        roomCode: cleanCode,
        hostUid: user.uid,
        hostName,
        difficulty,
        status: 'open',
        isPublic,
        playerCount: 1,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const data = snap.data();
      if (data.status !== 'finished') {
        await updateDoc(roomRef, {
          playerCount: Math.min(8, Number(data.playerCount || 1) + 1),
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `rooms/${cleanCode}`);
  }
}

export async function listPublicRooms(): Promise<RoomDoc[]> {
  try {
    const q = query(
      collection(db, 'rooms'),
      where('isPublic', '==', true),
      limit(20)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as RoomDoc)
      .filter((r) => r.status !== 'finished');
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'rooms');
  }
}

export async function recordMatchResult(uid: string, escaped: boolean): Promise<void> {
  try {
    const userRef = doc(db, 'users', uid);
    await updateDoc(userRef, {
      gamesPlayed: increment(1),
      escapes: increment(escaped ? 1 : 0),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }
}
