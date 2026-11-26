import AsyncStorage from '@react-native-async-storage/async-storage';
import { AESEncryptionKey, AESSealedData, aesDecryptAsync, aesEncryptAsync } from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { emptyJournal, removeLegacyShoppingData, type Journal } from './model';

const prefix = 'aes1:';
const journalKey = (id: string) => `fitvision.journal.${id}`;
const encryptionKey = (id: string) => `fitvision.key.${id}`;

export async function loadJournal(id: string, preview?: boolean) {
  const raw = await AsyncStorage.getItem(journalKey(id));
  if (!raw) return emptyJournal;
  if (!raw.startsWith(prefix)) {
    const journal = { ...emptyJournal, ...JSON.parse(raw) } as Journal;
    const cleaned = removeLegacyShoppingData(journal);
    if (!preview || cleaned !== journal) await saveJournal(id, cleaned, preview);
    return cleaned;
  }
  const secret = await SecureStore.getItemAsync(encryptionKey(id));
  if (!secret) throw new Error('journal key');
  const key = await AESEncryptionKey.import(secret, 'hex');
  const bytes = await aesDecryptAsync(AESSealedData.fromCombined(raw.slice(prefix.length)), key);
  const journal = { ...emptyJournal, ...JSON.parse(new TextDecoder().decode(bytes)) } as Journal;
  const cleaned = removeLegacyShoppingData(journal);
  if (cleaned !== journal) await saveJournal(id, cleaned, false);
  return cleaned;
}

export async function saveJournal(id: string, journal: Journal, preview?: boolean) {
  const data = JSON.stringify(removeLegacyShoppingData(journal));
  if (preview) return AsyncStorage.setItem(journalKey(id), data);
  const secret = await SecureStore.getItemAsync(encryptionKey(id));
  const key = secret ? await AESEncryptionKey.import(secret, 'hex') : await AESEncryptionKey.generate();
  if (!secret) await SecureStore.setItemAsync(encryptionKey(id), await key.encoded('hex'));
  const encrypted = await aesEncryptAsync(new TextEncoder().encode(data), key);
  await AsyncStorage.setItem(journalKey(id), `${prefix}${await encrypted.combined('base64')}`);
}

export async function eraseJournal(id: string, preview?: boolean) {
  await AsyncStorage.removeItem(journalKey(id));
  if (!preview) await SecureStore.deleteItemAsync(encryptionKey(id));
}
