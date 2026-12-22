import {
  DEFAULT_GUESS_WORD_CATEGORIES,
  DEFAULT_MEDIUM_WORDS,
  DEFAULT_UNDERCOVER_PAIRS,
  type GuessWordCategory,
  type UndercoverPair,
} from "@/data/words";

export interface FriendGroupTemplate {
  id: string;
  name: string;
  members: string[];
}

const KEYS = {
  GUESS_CATEGORIES: "then-game:guess-categories:v1",
  UNDERCOVER_PAIRS: "then-game:undercover-pairs:v1",
  MEDIUM_WORDS: "then-game:medium-words:v1",
  SAVED_FRIENDS: "then-game:saved-friends:v1",
  FRIEND_TEMPLATES: "then-game:friend-templates:v1",
  LAST_PLAYERS: "then-game:last-players:v1",
};

function safeRead<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite<T>(key: string, value: T): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadGuessCategories(): GuessWordCategory[] {
  const saved = safeRead<GuessWordCategory[] | null>(
    KEYS.GUESS_CATEGORIES,
    null
  );
  if (!saved) return DEFAULT_GUESS_WORD_CATEGORIES;

  // Merge any newly added default categories without overwriting user edits
  const savedIds = new Set(saved.map((c) => c.id));
  const missingDefaults = DEFAULT_GUESS_WORD_CATEGORIES.filter(
    (c) => !savedIds.has(c.id)
  );
  return missingDefaults.length > 0 ? [...saved, ...missingDefaults] : saved;
}

export function saveGuessCategories(categories: GuessWordCategory[]): void {
  safeWrite(KEYS.GUESS_CATEGORIES, categories);
}

export function resetGuessCategories(): GuessWordCategory[] {
  if (typeof window !== "undefined") {
    window.localStorage.removeItem(KEYS.GUESS_CATEGORIES);
  }
  return DEFAULT_GUESS_WORD_CATEGORIES;
}

export function loadUndercoverPairs(): UndercoverPair[] {
  const saved = safeRead<UndercoverPair[] | null>(KEYS.UNDERCOVER_PAIRS, null);
  if (!saved) return DEFAULT_UNDERCOVER_PAIRS;

  const savedIds = new Set(saved.map((p) => p.id));
  const missingDefaults = DEFAULT_UNDERCOVER_PAIRS.filter(
    (p) => !savedIds.has(p.id)
  );
  return missingDefaults.length > 0 ? [...saved, ...missingDefaults] : saved;
}

export function saveUndercoverPairs(pairs: UndercoverPair[]): void {
  safeWrite(KEYS.UNDERCOVER_PAIRS, pairs);
}

export function loadMediumWords(): string[] {
  return safeRead<string[]>(KEYS.MEDIUM_WORDS, DEFAULT_MEDIUM_WORDS);
}

export function saveMediumWords(words: string[]): void {
  safeWrite(KEYS.MEDIUM_WORDS, words);
}

export function loadSavedFriends(): string[] {
  return safeRead<string[]>(KEYS.SAVED_FRIENDS, []);
}

export function saveSavedFriends(friends: string[]): void {
  safeWrite(KEYS.SAVED_FRIENDS, friends);
}

export function loadFriendTemplates(): FriendGroupTemplate[] {
  return safeRead<FriendGroupTemplate[]>(KEYS.FRIEND_TEMPLATES, []);
}

export function saveFriendTemplates(templates: FriendGroupTemplate[]): void {
  safeWrite(KEYS.FRIEND_TEMPLATES, templates);
}

export function loadLastPlayers(): string[] {
  return safeRead<string[]>(KEYS.LAST_PLAYERS, [
    "ผู้เล่น 1",
    "ผู้เล่น 2",
    "ผู้เล่น 3",
    "ผู้เล่น 4",
  ]);
}

export function saveLastPlayers(players: string[]): void {
  safeWrite(KEYS.LAST_PLAYERS, players);
}
