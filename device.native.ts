import { uid } from "./uuid";
import * as SQLite from "expo-sqlite";
import * as SecureStore from "expo-secure-store";
import { File, Paths } from "expo-file-system";
import { shareAsync } from "expo-sharing";
const db = SQLite.openDatabaseSync("shop-stock.db");
db.execSync(
  "CREATE TABLE IF NOT EXISTS entries(k TEXT PRIMARY KEY,v TEXT NOT NULL)",
);
export const get = (k: string) =>
  db.getFirstSync<{ v: string }>("SELECT v FROM entries WHERE k=?", k)?.v ??
  null;
export function put(k: string, v: string) {
  db.runSync("INSERT OR REPLACE INTO entries VALUES(?,?)", k, v);
}
// SecureStore backends can reject values over 2 KiB. Split only between
// Unicode code points, including when the owner's metadata contains Telugu.
function splitSession(value: string) {
  const parts: string[] = [];
  let chunk = "",
    size = 0;
  for (const char of value) {
    const code = char.codePointAt(0)!;
    const bytes = code < 128 ? 1 : code < 2048 ? 2 : code < 65536 ? 3 : 4;
    if (size + bytes > 1800) {
      parts.push(chunk);
      chunk = "";
      size = 0;
    }
    chunk += char;
    size += bytes;
  }
  parts.push(chunk);
  return parts;
}

function chunkKeys(key: string, marker: string | null) {
  const match = marker?.match(/^ss1:([a-f0-9-]+):(\d+)$/i);
  if (!match) return [];
  return Array.from(
    { length: Number(match[2]) },
    (_, i) => key + "." + match[1] + "." + i,
  );
}

async function discard(keys: string[]) {
  await Promise.allSettled(keys.map((k) => SecureStore.deleteItemAsync(k)));
}

export const secure = {
  async getItem(key: string) {
    const marker = await SecureStore.getItemAsync(key);
    const keys = chunkKeys(key, marker);
    if (!keys.length) return marker;
    const chunks = await Promise.all(
      keys.map((k) => SecureStore.getItemAsync(k)),
    );
    return chunks.includes(null) ? null : chunks.join("");
  },
  async setItem(key: string, value: string) {
    const oldKeys = chunkKeys(key, await SecureStore.getItemAsync(key));
    const chunks = splitSession(value);
    const marker =
      chunks.length === 1 ? value : "ss1:" + uid() + ":" + chunks.length;
    const keys = chunkKeys(key, marker);
    try {
      // Commit the new generation only when each piece has been stored.
      for (const [i, k] of keys.entries())
        await SecureStore.setItemAsync(k, chunks[i]);
      await SecureStore.setItemAsync(key, marker);
    } catch (error) {
      await discard(keys);
      throw error;
    }
    await discard(oldKeys);
  },
  async removeItem(key: string) {
    const keys = chunkKeys(key, await SecureStore.getItemAsync(key));
    await SecureStore.deleteItemAsync(key);
    await discard(keys);
  },
};
export async function csv(data: string) {
  const file = new File(Paths.cache, "ShopStock.csv");
  file.write(data);
  await shareAsync(file.uri, { mimeType: "text/csv" });
}
