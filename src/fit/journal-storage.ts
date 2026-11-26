import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SQLite from 'expo-sqlite';
import { AESEncryptionKey, AESSealedData, aesDecryptAsync, aesEncryptAsync } from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { emptyJournal, removeLegacyShoppingData, type Journal } from './model';

const prefix = 'aes1:';
const legacyKey = (id: string) => `fitvision.journal.${id}`;
const encryptionKey = (id: string) => `fitvision.key.${id}`;
let database: Promise<SQLite.SQLiteDatabase> | undefined;

function openDatabase() {
  return database ??= SQLite.openDatabaseAsync('fitvision.db').then(async db => {
    const version = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
    if ((version?.user_version ?? 0) < 1) {
      await db.execAsync(`
        PRAGMA journal_mode = WAL;
        CREATE TABLE IF NOT EXISTS journal (
          user_id TEXT PRIMARY KEY NOT NULL,
          payload TEXT NOT NULL,
          updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        PRAGMA user_version = 1;
      `);
    }
    return db;
  }).catch(error => { database = undefined; throw error; });
}

async function decode(id: string, raw: string) {
  if (!raw.startsWith(prefix)) {
    const journal = { ...emptyJournal, ...JSON.parse(raw) } as Journal;
    return journal;
  }
  const secret = await SecureStore.getItemAsync(encryptionKey(id));
  if (!secret) throw new Error('journal key');
  const key = await AESEncryptionKey.import(secret, 'hex');
  const bytes = await aesDecryptAsync(AESSealedData.fromCombined(raw.slice(prefix.length)), key);
  return { ...emptyJournal, ...JSON.parse(new TextDecoder().decode(bytes)) } as Journal;
}

export async function loadJournal(id: string, preview = false): Promise<Journal> {
  const db = await openDatabase();
  const saved = await db.getFirstAsync<{ payload: string }>('SELECT payload FROM journal WHERE user_id = ?', id);
  if (saved) {
    const journal = await decode(id, saved.payload);
    const cleaned = removeLegacyShoppingData(journal);
    if (cleaned !== journal) await saveJournal(id, cleaned, preview);
    return cleaned;
  }

  const legacy = await AsyncStorage.getItem(legacyKey(id));
  if (!legacy) return emptyJournal;
  const journal = removeLegacyShoppingData(await decode(id, legacy));
  await saveJournal(id, journal, preview);
  await AsyncStorage.removeItem(legacyKey(id));
  return journal;
}

export async function saveJournal(id: string, journal: Journal, preview = false) {
  const db = await openDatabase();
  const data = JSON.stringify(removeLegacyShoppingData(journal));
  let payload: string;
  if (preview) payload = data;
  else {
    const secret = await SecureStore.getItemAsync(encryptionKey(id));
    const key = secret ? await AESEncryptionKey.import(secret, 'hex') : await AESEncryptionKey.generate();
    if (!secret) await SecureStore.setItemAsync(encryptionKey(id), await key.encoded('hex'));
    const encrypted = await aesEncryptAsync(new TextEncoder().encode(data), key);
    payload = `${prefix}${await encrypted.combined('base64')}`;
  }
  await db.runAsync(
    'INSERT INTO journal (user_id, payload, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP) ON CONFLICT(user_id) DO UPDATE SET payload = excluded.payload, updated_at = CURRENT_TIMESTAMP',
    id,
    payload,
  );
  await AsyncStorage.removeItem(legacyKey(id));
}

export async function eraseJournal(id: string, preview = false) {
  const db = await openDatabase();
  await db.runAsync('DELETE FROM journal WHERE user_id = ?', id);
  await AsyncStorage.removeItem(legacyKey(id));
  if (!preview) await SecureStore.deleteItemAsync(encryptionKey(id));
}
