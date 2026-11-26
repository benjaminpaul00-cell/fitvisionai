import type { Language, Nutrients } from './model';
import { validateWeeklyPlan, type WeeklyPlan, type WeeklyPlanRequest } from './weekly-meal-plan';
import type { CoachFact } from './coach-context';

export type Product = { id: string; name: string; per100: Nutrients; source: 'off' | 'fdc' };

export function rememberCatalogFood(products: Product[], product: Product) {
  return [product, ...products.filter(entry => entry.id !== product.id || entry.source !== product.source)].slice(0, 40);
}

export function findRememberedFoods(products: Product[], query: string, barcode: boolean) {
  const normalize = (text: string) => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').trim();
  const words = normalize(query).split(/\s+/);
  return products.filter(entry => barcode ? entry.source === 'off' && entry.id === query.trim() :
    words.every(word => normalize(entry.name).includes(word)));
}
export type Estimate = { name: string; grams: number };
const fields = 'code,product_name,product_name_en,product_name_fr,product_name_es,nutriments';
const origin = 'https://world.openfoodfacts.org';
const requests = new Map<string, { expires: number; result: Promise<Product[]> }>();
const foodCacheDuration = 15 * 60_000;

function product(raw: unknown, locale: Language): Product | undefined {
  if (!raw || typeof raw !== 'object') return;
  const data = raw as Record<string, unknown>;
  const name = data[`product_name_${locale.split('-')[0]}`] || data.product_name;
  const n = data.nutriments as Record<string, unknown> | undefined;
  if (!n || typeof name !== 'string' || typeof data.code !== 'string') return;
  function read(key: string) {
    const amount = n?.[key];
    return typeof amount === 'number' && Number.isFinite(amount) && amount >= 0 ? amount : undefined;
  }
  const calories = read('energy-kcal_100g');
  const protein = read('proteins_100g');
  const carbs = read('carbohydrates_100g');
  const fat = read('fat_100g');
  if (calories === undefined || protein === undefined || carbs === undefined || fat === undefined) return;
  const sodium = read('sodium_100g');
  return { id: data.code, name, source: 'off', per100: {
    calories, protein, carbs, fat, fiber: read('fiber_100g'), sugar: read('sugars_100g'),
    sodium: sodium === undefined ? undefined : sodium * 1000,
  } };
}

export function searchFoods(query: string, locale: Language, barcode = false) {
  const clean = query.trim().slice(0, 120);
  const language = locale.split('-')[0];
  if (barcode ? !/^\d{6,14}$/.test(clean) : clean.length < 2) return Promise.resolve([]);
  const params = new URLSearchParams({ fields, langs: language, page_size: '24', q: clean });
  const url = barcode ? `${origin}/api/v2/product/${clean}.json?fields=${fields}` : `https://search.openfoodfacts.org/search?${params}`;
  const key = `${locale}:${url}`;
  const cached = requests.get(key);
  if (cached && cached.expires > Date.now()) return cached.result;
  requests.delete(key);
  if (requests.size >= 40) requests.delete(requests.keys().next().value ?? '');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8_000);
  async function readPage(address: string) {
    const response = await fetch(address, {
      headers: { 'User-Agent': 'FitVisionAI/1.0 (mobile nutrition diary)' },
      signal: controller.signal,
    });
    if (response.status === 404) return [];
    if (!response.ok) throw new Error('food provider');
    const data = await response.json();
    const items: unknown[] = barcode ? [data.product] : Array.isArray(data.hits) ? data.hits : [];
    return items.map(item => product(item, locale)).filter((item): item is Product => Boolean(item)).slice(0, 14);
  }
  const request = readPage(url).then(results => !barcode && !results.length ? readPage(`${url}&page=2`) : results).catch(error => {
    if (requests.get(key)?.result === request) requests.delete(key);
    throw error;
  }).finally(() => clearTimeout(timer));
  requests.set(key, { expires: Date.now() + foodCacheDuration, result: request });
  return request;
}

export function portion(nutrients: Nutrients, grams: number, reference = 100): Nutrients {
  const scale = (value?: number) => value === undefined ? undefined : Math.round(value * grams / reference * 100) / 100;
  return { calories: scale(nutrients.calories)!, protein: scale(nutrients.protein)!, carbs: scale(nutrients.carbs)!,
    fat: scale(nutrients.fat)!, fiber: scale(nutrients.fiber), sugar: scale(nutrients.sugar), sodium: scale(nutrients.sodium) };
}

const aiUrl = process.env.EXPO_PUBLIC_FITVISION_AI_URL;
const localDev = typeof __DEV__ !== 'undefined' && __DEV__ && /^http:\/\/(127\.0\.0\.1|localhost):\d+\/?$/.test(aiUrl ?? '');
export const aiEnabled = Boolean(aiUrl?.startsWith('https://') || localDev);

export class WeeklyPlanHttpError extends Error {
  readonly status: number;
  readonly sessionRejected: boolean;

  constructor(message: string, status: number, sessionRejected: boolean) {
    super(message);
    this.status = status;
    this.sessionRejected = sessionRejected;
  }
}

export async function requestWeeklyPlan(request: WeeklyPlanRequest, token: string): Promise<WeeklyPlan> {
  if (!aiEnabled || !token) throw new Error('weeklyPlanUnavailable');
  const controller = new AbortController();
  // Leave time for Firebase verification and the proxy after the Worker deadline.
  const timer = setTimeout(() => controller.abort(), 24_000);
  try {
    const response = await fetch(`${aiUrl?.replace(/\/$/, '')}/meal-plan`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(request), signal: controller.signal,
    });
    if (!response.ok) {
      const failure = await response.json().catch(() => undefined);
      const upstreamStatus = failure?.upstreamStatus;
      const status = Number.isInteger(upstreamStatus) && upstreamStatus >= 400 && upstreamStatus <= 599 ? upstreamStatus : response.status;
      const message = failure?.error === 'upstream_local_timeout' ? 'weeklyPlanServerTimeout'
        : failure?.error === 'in_progress' ? 'weeklyPlanAlreadyRunning'
        : response.status === 401 || response.status === 503 ? 'weeklyPlanUnavailable'
        : response.status === 429 ? 'weeklyPlanRate' : 'weeklyPlanFailed';
      throw new WeeklyPlanHttpError(message, status, response.status === 401);
    }
    return validateWeeklyPlan(await response.json(), request);
  } catch (error) {
    if (controller.signal.aborted) throw new Error('weeklyPlanTimeout');
    if (error instanceof TypeError) throw new Error('weeklyPlanNetwork');
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

async function askAI(path: string, token: string, data: object, signal?: AbortSignal, timeoutMs = 28_000) {
  if (!aiEnabled || !token) throw new Error('AI unavailable');
  const controller = signal ? undefined : new AbortController();
  const timer = controller && setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(`${aiUrl?.replace(/\/$/, '')}/${path}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(data), signal: signal ?? controller?.signal,
    });
    if (!response.ok) throw new Error('AI provider');
    return await response.json();
  } finally { if (timer !== undefined) clearTimeout(timer); }
}

export async function estimateFoods(input: { text?: string; image?: string }, locale: Language, token: string) {
  if (input.image && input.image.length > 8_000_000) throw new Error('image size');
  const response = await askAI('food', token, { ...input, locale, ...(input.image ? { consent: true } : {}) });
  const estimates: Estimate[] = Array.isArray(response.items) ? response.items : [];
  return estimates.slice(0, 8).filter(item => item && typeof item.name === 'string' && item.name.trim().length > 0 &&
    item.name.length <= 120 && Number.isFinite(item.grams) && item.grams > 0 && item.grams <= 3000);
}

export type CoachTopic = 'mealHabits' | 'trainingHabits' | 'hydrationHabits' | 'restHabits' | 'medicalBoundary' | 'coachScope';
export type CoachResult = { topic: CoachTopic; source: 'local-rules' | 'server-classifier' | 'conversation'; fact?: CoachFact; answer?: string };

export async function converse(locale: Language, token: string, messages: { role: 'user' | 'assistant'; content: string }[], context: Record<string, string>): Promise<CoachResult> {
  const result = await askAI('conversation', token, { locale, messages, context, consent: true }, undefined, 12_000);
  if (typeof result.reply !== 'string' || !result.reply.trim()) throw new Error('conversation response');
  return { topic: 'coachScope', source: 'conversation', answer: result.reply.slice(0, 2200) };
}

export function classifyCoachLocally(text: string): CoachTopic {
  const normalized = text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase();
  if (/\b(chest pain|chest hurts|dizz\w*|faint|shortness of breath|difficulty breathing|injur\w*|pain|pregnan\w*|medication|medicine|diabetes|blood pressure|heart condition|douleur|poitrine|etourdi|vertige|evanoui|essouffl\w*|bless\w*|enceinte|grossesse|medicament|diabete|presion arterial|dolor|pecho|mareo|desmayo|falta de aire|lesion|embarazo|medicamento|diabetes|presion alta)\b/.test(normalized)) return 'medicalBoundary';
  if (/\b(water|hydrat|drink|eau|boire|hidrat|agua|tomar)\b/.test(normalized)) return 'hydrationHabits';
  if (/\b(sleep|rest|recovery|recover|repos|sommeil|recuper\w*|descanso|sueno|dormir)\b/.test(normalized)) return 'restHabits';
  if (/\b(workout|exercise|training|train|strength|gym|entren|ejercicio|rutina|entrenamiento|exercice|entrainement|muscul)\b/.test(normalized)) return 'trainingHabits';
  if (/\b(meal|food|recipe|nutrition|protein|diet|repas|recette|aliment|nutrition|proteine|comida|receta|alimentacion|proteina)\b/.test(normalized)) return 'mealHabits';
  return 'coachScope';
}

export async function coachReply(text: string, locale: Language, token: string): Promise<CoachResult> {
  const local = classifyCoachLocally(text);
  if (local === 'medicalBoundary' || !aiEnabled || !token) return { topic: local, source: 'local-rules' };
  try {
    const response = await askAI('coach', token, { text, locale });
    const topics: CoachTopic[] = ['mealHabits', 'trainingHabits', 'hydrationHabits', 'restHabits', 'medicalBoundary', 'coachScope'];
    return { topic: topics.includes(response.topic) ? response.topic : 'coachScope', source: 'server-classifier' };
  } catch {
    return { topic: local, source: 'local-rules' };
  }
}

export async function searchCatalog(query: string, locale: Language, token: string, barcode = false): Promise<Product[]> {
  if (query.trim().length < 2 || query.trim().length > 120) return [];
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8_000);
  const response = await askAI('catalog', token, { query: query.trim(), locale, barcode }, controller.signal).finally(() => clearTimeout(timer));
  if (!Array.isArray(response.products)) return [];
  return response.products.slice(0, 18).filter((item: Product) => (item?.source === 'fdc' || item?.source === 'off') && typeof item.id === 'string' &&
    typeof item.name === 'string' && item.per100 && ['calories', 'protein', 'carbs', 'fat'].every(key => {
      const amount = item.per100[key as keyof Nutrients];
      return typeof amount === 'number' && Number.isFinite(amount) && amount >= 0;
    })).map((item: Product) => ({ ...item, per100: {
      ...item.per100, fiber: item.per100.fiber ?? undefined, sugar: item.per100.sugar ?? undefined, sodium: item.per100.sodium ?? undefined,
    } }));
}
