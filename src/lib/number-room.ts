import {
  deleteField,
  doc,
  getDocFromServer,
  getDoc,
  onSnapshot,
  runTransaction,
  updateDoc,
} from "firebase/firestore";
import { getFirestoreDb, isFirebaseConfigured } from "@/lib/firebase";
import { DEFAULT_NUMBER_ROOM_PROMPTS } from "@/data/words";

export interface RoomPlayer {
  id: string;
  name: string;
  number: number | null;
  joinedAt: number;
}

export interface RoomPrompt {
  topic: string;
  lowLabel: string;
  highLabel: string;
}

export interface RoomState {
  code: string;
  hostId: string;
  revealed: boolean;
  round: number;
  prompt?: RoomPrompt | null;
  players: Record<string, RoomPlayer>;
  updatedAt: number;
}

const LOCAL_PREFIX = "then-game:room:";
const CHANNEL_NAME = "then-game:room-sync";
const MAX_CODE_ATTEMPTS = 8;

function generateRoomCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 5; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

function getDb() {
  const db = getFirestoreDb();
  return db && isFirebaseConfigured ? db : null;
}

/* ------------------------------------------------------------------ */
/* Local Demo Mode helpers                                             */
/* ------------------------------------------------------------------ */

/**
 * Serialises read-modify-write on localStorage across tabs using the
 * Web Locks API, so two tabs drawing at the same time cannot both get
 * the same number or overwrite each other's writes.
 */
async function withLocalLock<T>(
  name: string,
  fn: () => T | Promise<T>
): Promise<T> {
  if (typeof navigator !== "undefined" && navigator.locks?.request) {
    return navigator.locks.request(`${LOCAL_PREFIX}lock:${name}`, () =>
      fn()
    ) as Promise<T>;
  }
  return fn();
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

function broadcast(code: string, room: RoomState | null) {
  try {
    const channel = new BroadcastChannel(CHANNEL_NAME);
    channel.postMessage({ code, room });
    channel.close();
  } catch {
    // BroadcastChannel unsupported
  }
}

function writeLocalRoom(room: RoomState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      `${LOCAL_PREFIX}${room.code}`,
      JSON.stringify(room)
    );
  } catch {
    // Ignore storage errors
  }
  broadcast(room.code, room);
}

function removeLocalRoom(code: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(`${LOCAL_PREFIX}${code}`);
  } catch {
    // Ignore storage errors
  }
  broadcast(code, null);
}

/* ------------------------------------------------------------------ */
/* Shared logic                                                        */
/* ------------------------------------------------------------------ */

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

function pickNextHost(
  players: Record<string, RoomPlayer>
): string | null {
  const sorted = Object.values(players).sort((a, b) => a.joinedAt - b.joinedAt);
  return sorted[0]?.id ?? null;
}

function pickRandomPrompt(): RoomPrompt | null {
  if (DEFAULT_NUMBER_ROOM_PROMPTS.length === 0) return null;
  const item =
    DEFAULT_NUMBER_ROOM_PROMPTS[
      Math.floor(Math.random() * DEFAULT_NUMBER_ROOM_PROMPTS.length)
    ];
  return {
    topic: item.topic,
    lowLabel: item.lowLabel,
    highLabel: item.highLabel,
  };
}

function buildInitialRoom(
  code: string,
  hostId: string,
  hostName: string
): RoomState {
  const now = Date.now();
  return {
    code,
    hostId,
    revealed: false,
    round: 1,
    prompt: pickRandomPrompt(),
    updatedAt: now,
    players: {
      [hostId]: {
        id: hostId,
        name: hostName.trim() || "Host",
        number: null,
        joinedAt: now,
      },
    },
  };
}

/* ------------------------------------------------------------------ */
/* Public API                                                          */
/* ------------------------------------------------------------------ */

export async function createRoom(
  hostId: string,
  hostName: string
): Promise<RoomState> {
  const db = getDb();

  for (let attempt = 0; attempt < MAX_CODE_ATTEMPTS; attempt++) {
    const code = generateRoomCode();
    const room = buildInitialRoom(code, hostId, hostName);

    if (db) {
      const ref = doc(db, "rooms", code);
      // Never overwrite an existing room that happens to share the code
      const created = await runTransaction(db, async (tx) => {
        const snap = await tx.get(ref);
        if (snap.exists()) return false;
        tx.set(ref, room);
        return true;
      });
      if (created) return room;
      continue;
    }

    const created = await withLocalLock(code, () => {
      if (readLocalRoom(code)) return false;
      writeLocalRoom(room);
      return true;
    });
    if (created) return room;
  }

  throw new Error("สร้างรหัสห้องไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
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

  const db = getDb();
  if (db) {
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

  return withLocalLock(code, () => {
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
  });
}

export async function leaveRoom(
  code: string,
  playerId: string
): Promise<void> {
  const db = getDb();
  if (db) {
    const ref = doc(db, "rooms", code);
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return;
      const room = snap.data() as RoomState;
      if (!room.players[playerId]) return;

      const remaining = { ...room.players };
      delete remaining[playerId];

      if (Object.keys(remaining).length === 0) {
        tx.delete(ref);
        return;
      }
      const nextHost =
        room.hostId === playerId ? pickNextHost(remaining) : room.hostId;
      tx.update(ref, {
        [`players.${playerId}`]: deleteField(),
        hostId: nextHost,
        updatedAt: Date.now(),
      });
    });
    return;
  }

  await withLocalLock(code, () => {
    const local = readLocalRoom(code);
    if (!local || !local.players[playerId]) return;
    const remaining = { ...local.players };
    delete remaining[playerId];
    if (Object.keys(remaining).length === 0) {
      removeLocalRoom(code);
      return;
    }
    writeLocalRoom({
      ...local,
      players: remaining,
      hostId:
        local.hostId === playerId
          ? pickNextHost(remaining) ?? local.hostId
          : local.hostId,
      updatedAt: Date.now(),
    });
  });
}

export async function drawUniqueNumber(
  code: string,
  playerId: string
): Promise<number> {
  const db = getDb();
  if (db) {
    const ref = doc(db, "rooms", code);
    return runTransaction(db, async (tx) => {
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
  }

  return withLocalLock(code, () => {
    const local = readLocalRoom(code);
    if (!local) throw new Error("ไม่พบห้องนี้แล้ว");
    const player = local.players[playerId];
    if (!player) throw new Error("คุณยังไม่ได้เข้าร่วมห้องนี้");
    if (typeof player.number === "number") return player.number;

    const picked = pickAvailableNumber(local.players);
    writeLocalRoom({
      ...local,
      updatedAt: Date.now(),
      players: {
        ...local.players,
        [playerId]: { ...player, number: picked },
      },
    });
    return picked;
  });
}

export async function resetRoomNumbers(code: string): Promise<void> {
  const resetPlayers = (players: Record<string, RoomPlayer>) => {
    const out: Record<string, RoomPlayer> = {};
    for (const [pid, p] of Object.entries(players)) {
      out[pid] = { ...p, number: null };
    }
    return out;
  };

  const db = getDb();
  if (db) {
    const ref = doc(db, "rooms", code);
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) throw new Error("ไม่พบห้องนี้แล้ว");
      const room = snap.data() as RoomState;
      tx.update(ref, {
        players: resetPlayers(room.players),
        revealed: false,
        round: (room.round ?? 1) + 1,
        updatedAt: Date.now(),
      });
    });
    return;
  }

  await withLocalLock(code, () => {
    const local = readLocalRoom(code);
    if (!local) throw new Error("ไม่พบห้องนี้แล้ว");
    writeLocalRoom({
      ...local,
      players: resetPlayers(local.players),
      revealed: false,
      round: (local.round ?? 1) + 1,
      updatedAt: Date.now(),
    });
  });
}

export async function setRoomRevealed(
  code: string,
  revealed: boolean
): Promise<void> {
  const db = getDb();
  if (db) {
    await updateDoc(doc(db, "rooms", code), {
      revealed,
      updatedAt: Date.now(),
    });
    return;
  }

  await withLocalLock(code, () => {
    const local = readLocalRoom(code);
    if (!local) throw new Error("ไม่พบห้องนี้แล้ว");
    writeLocalRoom({ ...local, revealed, updatedAt: Date.now() });
  });
}

export async function setRoomPrompt(
  code: string,
  prompt: RoomPrompt | null
): Promise<void> {
  const db = getDb();
  if (db) {
    await updateDoc(doc(db, "rooms", code), {
      prompt,
      updatedAt: Date.now(),
    });
    return;
  }

  await withLocalLock(code, () => {
    const local = readLocalRoom(code);
    if (!local) throw new Error("ไม่พบห้องนี้แล้ว");
    writeLocalRoom({ ...local, prompt, updatedAt: Date.now() });
  });
}

/**
 * Fetches the latest room state directly from the server (bypassing cache),
 * used when a mobile browser wakes up from background / sleep.
 */
export async function fetchRoomLatest(code: string): Promise<RoomState | null> {
  const db = getDb();
  if (db) {
    const ref = doc(db, "rooms", code);
    try {
      const snap = await getDocFromServer(ref);
      return snap.exists() ? (snap.data() as RoomState) : null;
    } catch {
      const snap = await getDoc(ref);
      return snap.exists() ? (snap.data() as RoomState) : null;
    }
  }
  return readLocalRoom(code);
}

export async function kickPlayerFromRoom(
  code: string,
  targetPlayerId: string
): Promise<void> {
  await leaveRoom(code, targetPlayerId);
}

export function subscribeRoom(
  code: string,
  onUpdate: (room: RoomState | null) => void,
  onError?: (error: Error) => void
): () => void {
  const db = getDb();
  if (db) {
    return onSnapshot(
      doc(db, "rooms", code),
      (snap) => {
        onUpdate(snap.exists() ? (snap.data() as RoomState) : null);
      },
      (err) => onError?.(err)
    );
  }

  // Local Demo Mode subscription via BroadcastChannel + storage event
  onUpdate(readLocalRoom(code));

  let channel: BroadcastChannel | null = null;
  try {
    channel = new BroadcastChannel(CHANNEL_NAME);
    channel.onmessage = (event) => {
      if (event.data?.code === code) {
        onUpdate((event.data.room as RoomState | null) ?? null);
      }
    };
  } catch {
    channel = null;
  }

  const handleStorage = (e: StorageEvent) => {
    if (e.key === `${LOCAL_PREFIX}${code}`) {
      try {
        onUpdate(e.newValue ? (JSON.parse(e.newValue) as RoomState) : null);
      } catch {
        onUpdate(null);
      }
    }
  };
  window.addEventListener("storage", handleStorage);

  return () => {
    channel?.close();
    window.removeEventListener("storage", handleStorage);
  };
}
