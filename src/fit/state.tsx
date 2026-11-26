import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { clearSession, deleteAccount, restore, type Session } from './auth';
import i18n from './i18n';
import { eraseJournal, loadJournal, saveJournal } from './journal-storage';
import { emptyJournal, languages, type Journal, type Language } from './model';
import { deletePhotoFolder } from './media';
import { notifyAchievement, supportsReminders, syncReminders } from './reminders';
import { challengeProgress } from './achievements';

const languageKey = 'fitvision.language';
const welcomeKey = 'fitvision.welcome';

type State = {
  ready: boolean;
  error: string;
  language: Language | null;
  welcomed: boolean;
  session: Session | null;
  journal: Journal;
  setLanguage: (language: Language) => Promise<void>;
  confirmWelcome: () => Promise<void>;
  connect: (session: Session) => Promise<void>;
  update: (change: (previous: Journal) => Journal) => void;
  updateAndSave: (change: (previous: Journal) => Journal) => Promise<boolean>;
  retrySave: () => void;
  signOut: (remove?: boolean) => Promise<boolean>;
};

const Context = createContext<State | null>(null);

export function FitProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [language, setLocale] = useState<Language | null>(null);
  const [welcomed, setWelcomed] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const activeSession = useRef<Session | null>(null);
  const [journal, setJournal] = useState(emptyJournal);
  const current = useRef(emptyJournal);
  const persisted = useRef(emptyJournal);
  const pending = useRef(Promise.resolve());
  const closing = useRef(false);

  const connect = async (account: Session) => {
    const data = await loadJournal(account.id, account.preview);
    current.current = data;
    persisted.current = data;
    activeSession.current = account;
    setJournal(data);
    setSession(account);
  };

  useEffect(() => {
    async function load() {
      try {
        const saved = await AsyncStorage.multiGet([languageKey, welcomeKey]);
        const locale = saved[0][1] as Language;
        if (languages.includes(locale)) {
          await i18n.changeLanguage(locale);
          setLocale(locale);
        }
        setWelcomed(saved[1][1] === '1');
        const account = await restore();
        if (account) await connect(account);
      } catch {
        setError('error');
      } finally {
        setReady(true);
      }
    }
    void load();
  }, []);

  async function setLanguage(locale: Language) {
    await AsyncStorage.setItem(languageKey, locale);
    await i18n.changeLanguage(locale);
    setLocale(locale);
  }

  const reminderPrefs = journal.reminderPrefs;
  const reminderProfile = journal.profile;
  const reminderFrequency = journal.reminderFrequency;
  useEffect(() => {
    if (!supportsReminders || !session || !language || !reminderPrefs) return;
    void syncReminders(reminderPrefs, language, reminderProfile, false, reminderFrequency).catch(() => {});
  }, [session, language, reminderPrefs, reminderProfile, reminderFrequency]);

  async function confirmWelcome() {
    await AsyncStorage.setItem(welcomeKey, '1');
    setWelcomed(true);
  }

  function queueSave(account: Session, data: Journal) {
    pending.current = pending.current.then(async () => {
      if (current.current !== data || persisted.current === data) return;
      try {
        const previous = persisted.current;
        await saveJournal(account.id, data, account.preview);
        persisted.current = data;
        setError('');
        if (!closing.current && supportsReminders && data.reminderPrefs?.achievement &&
          data.consistencyChallenge === previous.consistencyChallenge &&
          challengeProgress(data)?.completed && !challengeProgress(previous)?.completed) {
          void notifyAchievement(language ?? 'en').catch(() => {});
        }
      } catch {
        setError('storageError');
      }
    });
  }

  function update(change: (previous: Journal) => Journal) {
    if (!session || activeSession.current !== session || closing.current) return;
    const data = change(current.current);
    current.current = data;
    setJournal(data);
    queueSave(session, data);
  }

  async function updateAndSave(change: (previous: Journal) => Journal) {
    const previous = current.current;
    update(change);
    const updated = current.current;
    if (updated === previous) return false;
    await pending.current;
    return !closing.current && current.current === updated && persisted.current === updated;
  }

  function retrySave() {
    if (session && !closing.current) queueSave(session, current.current);
  }

  async function signOut(remove = false) {
    if (!session || closing.current) return false;
    closing.current = true;
    try {
      if (!remove) queueSave(session, current.current);
      await pending.current;
      if (!remove && persisted.current !== current.current) return false;
      if (remove) {
        const deleted = await deleteAccount(session, async () => {
          await deletePhotoFolder(session.id);
          await eraseJournal(session.id, session.preview);
          persisted.current = emptyJournal;
          current.current = emptyJournal;
        });
        if (!deleted) return false;
      }
      await clearSession();
      activeSession.current = null;
      if (supportsReminders) await syncReminders({}, language ?? 'en', {}, false).catch(() => {});
      current.current = emptyJournal;
      persisted.current = emptyJournal;
      setJournal(emptyJournal);
      setSession(null);
      return true;
    } finally {
      closing.current = false;
    }
  }

  return <Context.Provider value={{ ready, error, language, welcomed, session, journal, setLanguage, confirmWelcome, connect, update, updateAndSave, retrySave, signOut }}>{children}</Context.Provider>;
}

export function useFit() {
  const state = useContext(Context);
  if (!state) throw new Error('FitProvider missing');
  return state;
}
