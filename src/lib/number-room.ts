import {
  doc,
  getDoc,
  onSnapshot,
  runTransaction,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import { getFirestoreDb, isFirebaseConfigured } from "@/lib/firebase";

export interface RoomPlayer {
  id: string;
  name: string;
  number: number | null;
  joinedAt: number;
}

export interface RoomState {
  code: string;
  hostId: string;
  revealed: boolean;
  round: number;
  players: Record<string, RoomPlayer>;
  updatedAt: number;
}

const LOCAL_PREFIX = "then-game:room:";
const CHANNEL_NAME = "then-game:room-sync";

function generateRoomCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 5; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

function readLocalRoom(code: string): RoomState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(`${LOCAL_PREFIX}${code}`);
    return raw ? (JSON.parse(raw) as RoomState) : null;
  } catch {
    return null;
  }
}

function writeLocalRoom(room: RoomState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      `${LOCAL_PREFIX}${room.code}`,
      JSON.stringify(room)
    );
    const channel = new BroadcastChannel(CHANNEL_NAME);
    channel.postMessage({ code: room.code, room });
    channel.close();
  } catch {
    // Ignore storage errors
  }
}

function pickAvailableNumber(players: Record<string, RoomPlayer>): number {
  const used = new Set<number>();
  for (const p of Object.values(players)) {
    if (typeof p.number === "number") {
      used.add(p.number);
    }
  }
  const available: number[] = [];
  for (let n = 1; n <= 100; n++) {
    if (!used.has(n)) available.push(n);
  }
  if (available.length === 0) {
    throw new Error("เลข 1–100 ถูกสุ่มจนเต็มห้องแล้ว กรุณารีเซ็ตเลขทั้งห้อง");
  }
  return available[Math.floor(Math.random() * available.length)];
}

export async function createRoom(
  hostId: string,
  hostName: string
): Promise<RoomState> {
  const code = generateRoomCode();
  const initialRoom: RoomState = {
    code,
    hostId,
    revealed: false,
    round: 1,
    updatedAt: Date.now(),
    players: {
      [hostId]: {
        id: hostId,
        name: hostName.trim() || "Host",
        number: null,
        joinedAt: Date.now(),
      },
    },
  };

  const db = getFirestoreDb();
  if (db && isFirebaseConfigured) {
    await setDoc(doc(db, "rooms", code), initialRoom);
    return initialRoom;
  }

  writeLocalRoom(initialRoom);
  return initialRoom;
}

export async function joinRoom(
  rawCode: string,
  playerId: string,
  playerName: string
): Promise<RoomState> {
  const code = rawCode.trim().toUpperCase();
  if (!code) throw new Error("กรุณากรอกรหัสห้อง");

  const cleanName = playerName.trim();
  if (!cleanName) throw new Error("กรุณากรอกชื่อของคุณ");

  const db = getFirestoreDb();
  if (db && isFirebaseConfigured) {
    const ref = doc(db, "rooms", code);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      throw new Error(`ไม่พบห้องรหัส "${code}"`);
    }
    const existing = snap.data() as RoomState;
    const prevPlayer = existing.players[playerId];
    const nextPlayer: RoomPlayer = {
      id: playerId,
      name: cleanName,
      number: prevPlayer?.number ?? null,
      joinedAt: prevPlayer?.joinedAt ?? Date.now(),
    };
    await updateDoc(ref, {
      [`players.${playerId}`]: nextPlayer,
      updatedAt: Date.now(),
    });
    return {
      ...existing,
      players: { ...existing.players, [playerId]: nextPlayer },
    };
  }

  const local = readLocalRoom(code);
  if (!local) {
    throw new Error(
      `ไม่พบห้องรหัส "${code}" (โหมด Demo ซิงก์เฉพาะเบราว์เซอร์เดียวกัน)`
    );
  }
  const prevPlayer = local.players[playerId];
  const updated: RoomState = {
    ...local,
    updatedAt: Date.now(),
    players: {
      ...local.players,
      [playerId]: {
        id: playerId,
        name: cleanName,
        number: prevPlayer?.number ?? null,
        joinedAt: prevPlayer?.joinedAt ?? Date.now(),
      },
    },
  };
  writeLocalRoom(updated);
  return updated;
}

export async function drawUniqueNumber(
  code: string,
  playerId: string
): Promise<number> {
  const db = getFirestoreDb();
  if (db && isFirebaseConfigured) {
    const ref = doc(db, "rooms", code);
    const assigned = await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) {
        throw new Error("ไม่พบห้องนี้แล้ว");
      }
      const room = snap.data() as RoomState;
      const player = room.players[playerId];
      if (!player) {
        throw new Error("คุณยังไม่ได้เข้าร่วมห้องนี้");
      }
      if (typeof player.number === "number") {
        return player.number;
      }
      const picked = pickAvailableNumber(room.players);
      tx.update(ref, {
        [`players.${playerId}.number`]: picked,
        updatedAt: Date.now(),
      });
      return picked;
    });
    return assigned;
  }

  const local = readLocalRoom(code);
  if (!local) throw new Error("ไม่พบห้องนี้แล้ว");
  const player = local.players[playerId];
  if (!player) throw new Error("คุณยังไม่ได้เข้าร่วมห้องนี้");
  if (typeof player.number === "number") return player.number;

  const picked = pickAvailableNumber(local.players);
  const updated: RoomState = {
    ...local,
    updatedAt: Date.now(),
    players: {
      ...local.players,
      [playerId]: { ...player, number: picked },
    },
  };
  writeLocalRoom(updated);
  return picked;
}

export async function resetRoomNumbers(code: string): Promise<void> {
  const db = getFirestoreDb();
  if (db && isFirebaseConfigured) {
    const ref = doc(db, "rooms", code);
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return;
      const room = snap.data() as RoomState;
      const resetPlayers: Record<string, RoomPlayer> = {};
      for (const [pid, p] of Object.entries(room.players)) {
        resetPlayers[pid] = { ...p, number: null };
      }
      tx.update(ref, {
        players: resetPlayers,
        revealed: false,
        round: (room.round ?? 1) + 1,
        updatedAt: Date.now(),
      });
    });
    return;
  }

  const local = readLocalRoom(code);
  if (!local) return;
  const resetPlayers: Record<string, RoomPlayer> = {};
  for (const [pid, p] of Object.entries(local.players)) {
    resetPlayers[pid] = { ...p, number: null };
  }
  writeLocalRoom({
    ...local,
    players: resetPlayers,
    revealed: false,
    round: (local.round ?? 1) + 1,
    updatedAt: Date.now(),
  });
}

export async function setRoomRevealed(
  code: string,
  revealed: boolean
): Promise<void> {
  const db = getFirestoreDb();
  if (db && isFirebaseConfigured) {
    await updateDoc(doc(db, "rooms", code), {
      revealed,
      updatedAt: Date.now(),
    });
    return;
  }

  const local = readLocalRoom(code);
  if (!local) return;
  writeLocalRoom({ ...local, revealed, updatedAt: Date.now() });
}

export function subscribeRoom(
  code: string,
  onUpdate: (room: RoomState | null) => void
): () => void {
  const db = getFirestoreDb();
  if (db && isFirebaseConfigured) {
    return onSnapshot(doc(db, "rooms", code), (snap) => {
      onUpdate(snap.exists() ? (snap.data() as RoomState) : null);
    });
  }

  // Local Demo Mode subscription via BroadcastChannel + storage event
  onUpdate(readLocalRoom(code));

  const channel = new BroadcastChannel(CHANNEL_NAME);
  channel.onmessage = (event) => {
    if (event.data?.code === code) {
      onUpdate(event.data.room as RoomState);
    }
  };

  const handleStorage = (e: StorageEvent) => {
    if (e.key === `${LOCAL_PREFIX}${code}`) {
      onUpdate(e.newValue ? (JSON.parse(e.newValue) as RoomState) : null);
    }
  };
  window.addEventListener("storage", handleStorage);

  return () => {
    channel.close();
    window.removeEventListener("storage", handleStorage);
  };
}
