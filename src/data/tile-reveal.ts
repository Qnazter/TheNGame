export interface TileRevealItem {
  id: string;
  /** Path under /public (e.g. "/tile-reveal/tile-01.jpg") or data/object URL */
  src: string;
  /** Optional hint shown during the round (e.g. "คนใส่เสื้อขาวทางซ้าย") */
  hint?: string;
  /** Optional answer shown when revealing all tiles */
  answer?: string;
}

/**
 * เพิ่มคำใบ้ให้รูปที่ต้องการตรงนี้ โดยดูชื่อไฟล์รูปจากโฟลเดอร์ public/tile-reveal/
 * ตัวอย่าง:
 * "tile-01": "คนใส่แว่นทางขวา",
 * "tile-12": "สมัยเรียนปี 1",
 */
const TILE_HINTS: Record<string, string> = {
  "tile-02": "คนใส่เสื้อผ้าแปลกที่สุด",
  "tile-06": "มีสองคน",
  "tile-14": "มีสองคน",
  "tile-15": "ใคร",
  "tile-16": "สองคนอยู่บน...",
  "tile-17": "มีสองคน",
  "tile-28": "โดเรม่อน",
  "tile-29": "เป็นที่รักของเพื่อน ๆ",
  "tile-33": "มีสองคน",
  "tile-35": "โดนบุลลี่มากที่สุด",
  "tile-43": "POPULAR",
  "tile-49": "มีสองคน",
};

/**
 * เพิ่มคำเฉลย (ถ้าต้องการ)
 * ตัวอย่าง:
 * "tile-01": "พี่บีม",
 */
const TILE_ANSWERS: Record<string, string> = {};

export const DEFAULT_TILE_REVEAL_ITEMS: TileRevealItem[] = Array.from(
  { length: 49 },
  (_, index) => {
    const num = String(index + 1).padStart(2, "0");
    const id = `tile-${num}`;
    return {
      id,
      src: `/tile-reveal/${id}.jpg`,
      hint: TILE_HINTS[id],
      answer: TILE_ANSWERS[id],
    };
  }
);
