import { CameraView, useCameraPermissions } from 'expo-camera';
import { useIsFocused, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, Linking, Platform, View } from 'react-native';
import { AdBanner } from './ads';
import { artwork } from './artwork';
import { restore } from './auth';
import { searchGenericFoods } from './generic-foods';
import { pickPhoto } from './media';
import { addSavedMealToPlan } from './meal-planning';
import { WeeklyMealPlanPanel } from './weekly-meal-plan-panel';
import { dayKey, daysEnding, energy, foodNutrients, meals, numeric, totals, uid, type Food, type Meal, type Nutrients } from './model';
import { aiEnabled, estimateFoods, findRememberedFoods, portion, rememberCatalogFood, searchCatalog, searchFoods, type Product } from './providers';
import { useFit } from './state';
import { Button, Card, Chart, Field, Hero, Icon, IconButton, Screen, Segments, Selection, Txt, color, spacing, styles, typography } from './ui';

const tabs = ['diary', 'mealPlan', 'recipes'] as const;
const mainNutrients = ['calories', 'protein', 'carbs', 'fat'] as const;
const keys = [...mainNutrients, 'fiber', 'sugar', 'sodium'] as const;
type Draft = { name: string; grams: string; nutrients: Partial<Record<keyof Nutrients, string>>; source: string; reference?: { grams: number; values: Draft['nutrients'] } };
const blank: Draft = { name: '', grams: '', nutrients: {}, source: 'manual' };
const nutrientFields = (values: Nutrients): Draft['nutrients'] =>
  Object.fromEntries(keys.map(key => [key, values[key] === undefined ? '' : String(values[key])]));
function fromFood(food: Food): Draft {
  const nutrients = nutrientFields(food);
  return { name: food.name, grams: String(food.grams), source: food.source,
    nutrients, reference: { grams: food.grams, values: nutrients } };
}
const fromProduct = (product: Product, grams: number): Draft => ({
  ...fromFood({ ...portion(product.per100, grams), id: '', name: product.name, grams, meal: 'breakfast', day: '', source: product.source }),
  reference: { grams: 100, values: nutrientFields(product.per100) },
});

function resizeDraft(draft: Draft, grams: string): Draft {
  const next = numeric(grams);
  const reference = draft.reference;
  if (!reference || !(reference.grams > 0) || !(next > 0)) return { ...draft, grams, reference };
  const nutrients = Object.fromEntries(keys.map(key => {
    const text = reference.values[key];
    const amount = text ? numeric(text) : NaN;
    return [key, Number.isFinite(amount) ? String(Math.round(amount * next / reference.grams * 100) / 100) : text];
  }));
  return { ...draft, grams, nutrients, reference };
}

export function Nutrition() {
  const params = useLocalSearchParams<{ mode?: string; day?: string }>();
  const routeMode = Array.isArray(params.mode) ? params.mode[0] : params.mode;
  const routeDay = Array.isArray(params.day) ? params.day[0] : params.day;
  return <NutritionJournal key={`${routeMode ?? ''}:${routeDay ?? ''}`} routeMode={routeMode} requestedDay={routeDay} />;
}

function NutritionJournal({ routeMode, requestedDay }: { routeMode?: string; requestedDay?: string }) {
  const { t, i18n } = useTranslation();
  const focused = useIsFocused();
  const { journal, session, update, language } = useFit();
  const canUseAI = aiEnabled && Boolean(session && !session.preview);
  const [tab, setTab] = useState<(typeof tabs)[number]>(tabs.includes(routeMode as (typeof tabs)[number]) ? routeMode as (typeof tabs)[number] : 'diary');
  const [meal, setMeal] = useState<Meal>('breakfast');
  const [drafts, setDrafts] = useState<Draft[]>(routeMode === 'custom' ? [blank] : []);
  const [editing, setEditing] = useState<Food>();
  const [photo, setPhoto] = useState<Awaited<ReturnType<typeof pickPhoto>>>();
  const [query, setQuery] = useState('');
  const [description, setDescription] = useState('');
  const [mode, setMode] = useState<'scan' | 'barcode' | 'search' | 'describe' | 'custom' | 'favorites' | 'recent' | undefined>(
    routeMode === 'scan' || routeMode === 'custom' || routeMode === 'search' ? routeMode : undefined,
  );
  const [matches, setMatches] = useState<Product[]>([]);
  const [estimateNames, setEstimateNames] = useState<string[]>([]);
  const [matchingDraft, setMatchingDraft] = useState<number>();
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const searchSequence = useRef(0);
  const [range, setRange] = useState<'weekly' | 'monthly'>('weekly');
  const [planFavoriteId, setPlanFavoriteId] = useState<string>();
  const [permission, requestPermission] = useCameraPermissions();
  const [scanner, setScanner] = useState(false);
  const scanLock = useRef(false);
  const [dateOverride, setDateOverride] = useState<string>();
  const routeDay = requestedDay && /^\d{4}-\d{2}-\d{2}$/.test(requestedDay) && Number.isFinite(Date.parse(requestedDay)) ? requestedDay : dayKey();
  const day = dateOverride ?? routeDay;
  const locale = language ?? 'en';
  const format = new Intl.NumberFormat(i18n.resolvedLanguage, { maximumFractionDigits: 1 });
  const entries = (tab === 'mealPlan' ? journal.planned : journal.foods).filter(food => food.day === day);
  const summary = totals(journal.foods.filter(food => food.day === day));
  const targets = journal.targets ?? energy(journal.profile);
  const planFavorite = journal.favoriteMeals.find(saved => saved.id === planFavoriteId);
  const review = keys.slice(0, 4).map(key => {
    const amounts = drafts.map(draft => draft.nutrients[key]?.trim());
    return amounts.length && amounts.every(amount => amount && Number.isFinite(numeric(amount)))
      ? amounts.reduce((total, amount) => total + numeric(amount ?? ''), 0) : undefined;
  });
  const mealGroups = new Map<string, Food[]>();
  for (const food of journal.foods) {
    const key = `${food.day}:${food.meal}`;
    const group = mealGroups.get(key);
    if (group) group.push(food);
    else mealGroups.set(key, [food]);
  }
  const priorMeals = Array.from(mealGroups.entries()).reverse().slice(0, 8)
    .map(([id, entries]) => ({ id, meal: entries[0].meal, entries }));
  const nutritionDays = daysEnding(new Date(`${day}T12:00:00`), range === 'weekly' ? 7 : 30);

  function chooseMode(next: typeof mode) {
    searchSequence.current++;
    setBusy(false);
    setMode(next); setQuery(''); setDescription(''); setMatches([]); setStatus(''); setScanner(false); setMatchingDraft(undefined);
    if (next === 'custom') { setEditing(undefined); setDrafts([blank]); }
  }

  async function find(text: string, barcode = false) {
    if (barcode ? !/^\d{6,14}$/.test(text.trim()) : text.trim().length < 2) {
      setStatus('foodSearchInvalid');
      return;
    }
    const search = ++searchSequence.current;
    const generic = [...findRememberedFoods(journal.recentCatalogFoods ?? [], text, barcode), ...(barcode ? [] : searchGenericFoods(text, locale))];
    setBusy(true); setStatus(''); setMatches(generic);
    try {
      const sources = [searchFoods(text, locale, barcode).then(products => {
        if (search === searchSequence.current && products.length) setMatches([...generic, ...products]);
        return products;
      })];
      if (aiEnabled && session && !session.preview) sources.push((async () => {
        const credentials = await restore();
        return credentials?.id === session.id && credentials.token ? searchCatalog(text, locale, credentials.token, barcode) : [];
      })());
      const searches = await Promise.allSettled(sources);
      if (search !== searchSequence.current) return;
      const found = [...generic, ...searches.flatMap(result => result.status === 'fulfilled' ? result.value : [])];
      setMatches([...new Map(found.reverse().map(product => [`${product.source}:${product.id}`, product])).values()].reverse());
      if (!found.length) setStatus(searches[0].status === 'rejected' ? 'foodSearchUnavailable' : 'noResults');
    } finally { if (search === searchSequence.current) setBusy(false); }
  }

  async function selectPhoto(camera: boolean) {
    setStatus('');
    try {
      const image = await pickPhoto(camera, canUseAI);
      if (image) { setPhoto(image); setDrafts([]); setEstimateNames([]); setEditing(undefined); }
    } catch (error) { setStatus((error as Error).message === 'permission' ? 'permission' : 'error'); }
  }

  async function analyze(image: boolean) {
    if (!aiEnabled || !session || session.preview) { setStatus('aiUnavailable'); return; }
    if (image ? !photo?.base64 : !description.trim()) { setStatus('invalid'); return; }
    setBusy(true); setStatus(''); setDrafts([]); setEstimateNames([]); setEditing(undefined);
    try {
      const active = await restore();
      if (!active?.token || active.id !== session.id) throw new Error('session');
      const estimates = await estimateFoods(image ? { image: photo?.base64 ?? '' } : { text: description.trim() }, locale, active.token);
      setEstimateNames(estimates.map(estimate => estimate.name));
      setDrafts(estimates.map(estimate => ({ ...blank, name: estimate.name, grams: String(Math.round(estimate.grams)), source: 'estimate' })));
      if (!estimates.length) setStatus('noResults');
    } catch { setStatus('aiUnavailable'); }
    finally { setBusy(false); }
  }

  async function openScanner() {
    try {
      if (!(permission?.granted || (await requestPermission()).granted)) { setStatus('permission'); return; }
      scanLock.current = false;
      setScanner(true);
    } catch { setStatus('error'); }
  }

  function changeDraft(index: number, draft: Draft) {
    setDrafts(previous => previous.map((item, position) => position === index ? draft : item));
  }

  function save(plan: boolean) {
    if (!drafts.length) return;
    const data: Food[] = [];
    for (const [index, draft] of drafts.entries()) {
      const grams = numeric(draft.grams);
      const numbers = foodNutrients(draft.nutrients);
      if (!draft.name.trim() || !(grams > 0 && grams <= 5000) || !numbers) {
        setStatus('foodEntryInvalid'); return;
      }
      data.push({ ...numbers, id: index === 0 && editing ? editing.id : uid(), name: draft.name.trim(), grams, meal, day,
        source: draft.source === 'estimate' ? 'manual' : draft.source });
    }
    const list = plan ? 'planned' : 'foods';
    update(previous => ({ ...previous, [list]: [...previous[list].filter(food => food.id !== editing?.id), ...data] }));
    setDrafts([]); setEditing(undefined); setPhoto(undefined); setStatus(plan ? 'addedToPlan' : 'foodLogged'); setEstimateNames([]); setMode(undefined);
  }

  function reuseMeal(items: Food[], kind: Meal) {
    setEditing(undefined);
    setMeal(kind);
    setDrafts(items.map(fromFood));
    setStatus('');
  }

  function logPlannedMeal(kind: Meal) {
    update(previous => {
      const mealEntries = previous.planned.filter(food => food.day === day && food.meal === kind);
      if (!mealEntries.length) return previous;
      const existing = new Set(previous.foods.map(food => food.id));
      return {
        ...previous,
        foods: [...previous.foods, ...mealEntries.filter(food => !existing.has(food.id))],
        planned: previous.planned.filter(food => food.day !== day || food.meal !== kind),
      };
    });
    chooseMode(undefined);
    setTab('diary');
    setStatus('plannedMealLogged');
  }

  const actions = [
    ['search', 'searchFood'], ['barcode', 'barcode'], ['describe', 'describe'], ['custom', 'foodManual'], ['favorites', 'favorites'], ['recent', 'recent'],
  ] as const;
  return <Screen tab wide={tab === 'recipes'}>
    <View style={styles.spread}><Txt variant="heading">{t('nutrition')}</Txt><Icon name="nutrition-outline" tint={color.green} /></View>
    <Segments options={tabs} selected={tab} onChange={next => { if (next !== tab) { setTab(next); setEditing(undefined); setDrafts([]); chooseMode(undefined); } }} />
    <WeeklyMealPlanPanel active={tab === 'mealPlan' || tab === 'recipes'} />
    {tab === 'diary' && <Card>
      <Txt variant="section">{t('nutritionSummary')}</Txt>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
        {mainNutrients.map(key => <View key={key} style={styles.grow}><Txt variant="small">{t(key)}</Txt>
          <Txt>{format.format(summary[key])}{targets ? ` / ${format.format(targets[key])}` : ''} {key === 'calories' ? 'kcal' : 'g'}</Txt>
          {targets && <Txt variant="small">{t('nutrientRemaining', { amount: format.format(Math.max(0, targets[key] - summary[key])) })}</Txt>}
        </View>)}
      </View>
      {!mode && !drafts.length && <Button label={t('foodManual')} icon="add" onPress={() => chooseMode('custom')} />}
    </Card>}
    {tab !== 'recipes' && <>
      {tab === 'mealPlan' && !!journal.favoriteMeals.length && <Card>
        <Txt variant="section">{t('planFromFavorites')}</Txt>
        <Txt variant="small">{t('planFromFavoritesHint')}</Txt>
        {journal.favoriteMeals.map(saved => <Selection key={saved.id}
          title={saved.entries.map(food => food.name).join(', ')} description={t(saved.meal)}
          selected={saved.id === planFavoriteId} onPress={() => setPlanFavoriteId(saved.id)} />)}
        {planFavorite && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
          {([1, 7] as const).map(duration => <Button key={duration} tone="secondary" label={t(duration === 1 ? 'planSelectedDay' : 'planNextWeek')}
            onPress={() => {
              update(previous => ({ ...previous, planned: addSavedMealToPlan(previous.planned, planFavorite, day, duration) }));
              setPlanFavoriteId(undefined);
            }} />)}
        </View>}
      </Card>}
      {tab === 'diary' && !mode && !drafts.length && <Hero image={artwork.food} height={185}>
        <Icon name="nutrition-outline" size={33} tint={color.green} /><Txt variant="section">{t('logMeal')}</Txt>
        <View style={styles.row}>
          <Button style={styles.grow} label={t('searchFood')} icon="search" onPress={() => chooseMode('search')} />
          <Button style={styles.grow} label={t('barcode')} icon="barcode-outline" tone="secondary" disabled={busy} onPress={() => {
            chooseMode('barcode');
            if (Platform.OS !== 'web') void openScanner();
          }} />
        </View>
        {canUseAI && <Button label={t('scanFood')} icon="camera-outline" tone="secondary" onPress={() => chooseMode('scan')} />}
      </Hero>}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>
        {actions.filter(([key]) => tab !== 'diary' || (key !== 'barcode' && ((key !== 'custom' && key !== 'search') || !!mode || drafts.length > 0))).map(([key, label]) =>
          <Button key={key} tone="secondary" disabled={busy} label={t(label)} onPress={() => chooseMode(key)} />)}
      </View>
      {mode === 'scan' && <Card>
        <Txt variant="section">{t('analysis')}</Txt>
        <View style={styles.row}>
          {Platform.OS !== 'web' && <Button style={styles.grow} tone="secondary" label={t('camera')} icon="camera-outline" disabled={busy} onPress={() => void selectPhoto(true)} />}
          <Button style={styles.grow} tone="secondary" label={t('library')} icon="images-outline" disabled={busy} onPress={() => void selectPhoto(false)} />
        </View>
        {photo && <Image source={{ uri: photo.uri }} style={{ height: 210, borderRadius: 12 }} resizeMode="contain" />}
        {photo && canUseAI && <><Txt variant="small">{t('scanPrivacy')}</Txt>
          <Button label={t('confirmScan')} onPress={() => void analyze(true)} busy={busy} /></>}
        {!canUseAI && <Txt variant="small">{t('aiUnavailable')}</Txt>}
      </Card>}
      {mode === 'describe' && <Card><Field label={t('describe')} value={description} onChange={setDescription} multiline />
        <Button label={t('confirmText')} busy={busy} onPress={() => void analyze(false)} />
        <Txt variant="small">{t('coachPrivacy')}</Txt>
      </Card>}
      {(mode === 'search' || mode === 'barcode') && <Card>
        <Field label={t(mode === 'barcode' ? 'barcodeEntry' : 'searchFood')} value={query} onChange={setQuery} numeric={false} />
        <Button label={t('search')} icon="search" busy={busy} onPress={() => void find(query, mode === 'barcode')} />
        {mode === 'barcode' && Platform.OS !== 'web' && <Button label={t('camera')} tone="secondary" disabled={busy} onPress={() => void openScanner()} />}
        {scanner && focused && <><Txt variant="small">{t('barcodeHint')}</Txt>
          <CameraView style={{ height: 210 }} barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e', 'code128'] }}
            onBarcodeScanned={({ data }) => {
              if (scanLock.current) return;
              scanLock.current = true; setScanner(false); setQuery(data); void find(data, true);
            }} />
          <Button label={t('cancel')} tone="secondary" onPress={() => setScanner(false)} /></>}
      </Card>}
      {matches.length > 0 && <Card>
        {matches.some(item => item.source === 'off') && <Button label="Open Food Facts" tone="secondary" onPress={() => void Linking.openURL('https://world.openfoodfacts.org').catch(() => setStatus('error'))} />}
        {matches.some(item => item.source === 'fdc') && <Button label="USDA FoodData Central" tone="secondary" onPress={() => void Linking.openURL('https://fdc.nal.usda.gov/').catch(() => setStatus('error'))} />}
        {matches.map((product, index) => <View key={`${product.id}-${index}`} style={styles.spread}>
          <View style={styles.grow}><Txt>{product.name}</Txt><Txt variant="small">{format.format(product.per100.calories)} kcal / 100 g · {product.source === 'off' ? 'Open Food Facts' : 'USDA'}</Txt></View>
          <IconButton name="add" label={t('selectFood', { name: product.name })} onPress={() => {
            update(previous => ({ ...previous, recentCatalogFoods: rememberCatalogFood(previous.recentCatalogFoods ?? [], product) }));
            if (matchingDraft !== undefined && drafts[matchingDraft]) {
              changeDraft(matchingDraft, fromProduct(product, numeric(drafts[matchingDraft].grams) || 100));
            } else {
              setDrafts(previous => [...previous, fromProduct(product, 100)]);
            }
            chooseMode(undefined);
          }} />
        </View>)}
      </Card>}
      {(mode === 'favorites' || mode === 'recent') && <Card><Txt variant="section">{t(mode)}</Txt>
        {!(mode === 'favorites' ? journal.favorites.length + journal.favoriteMeals.length : journal.foods.length) && <Txt variant="small">{t(mode === 'favorites' ? 'emptyFavorites' : 'noEntries')}</Txt>}
        {(mode === 'favorites' ? journal.favoriteMeals : priorMeals).map(saved => <View key={saved.id} style={styles.spread}>
          <View style={styles.grow}><Txt>{t(saved.meal)}</Txt><Txt variant="small">{saved.entries.map(food => food.name).join(' · ')}</Txt></View>
          <IconButton name="add" label={t('reuse')} onPress={() => reuseMeal(saved.entries, saved.meal)} />
          {mode === 'favorites' && <IconButton name="trash-outline" label={t('remove')} onPress={() => update(previous => ({
            ...previous, favoriteMeals: previous.favoriteMeals.filter(item => item.id !== saved.id),
          }))} />}
        </View>)}
        {(mode === 'favorites' ? journal.favorites : journal.foods.slice(-8).reverse()).map(food => <View key={food.id} style={styles.spread}>
          <Txt style={styles.grow}>{food.name}</Txt><IconButton name="add" label={t('reuse')} onPress={() => setDrafts(previous => [...previous, fromFood(food)])} />
          {mode === 'favorites' && <IconButton name="trash-outline" label={t('remove')} onPress={() => update(previous => ({
            ...previous, favorites: previous.favorites.filter(item => item.id !== food.id),
          }))} />}
        </View>)}
      </Card>}
      {Boolean(status) && status !== 'foodEntryInvalid' && <View accessibilityLiveRegion="polite"><Txt style={{ color: ['plannedMealLogged', 'foodLogged', 'addedToPlan'].includes(status) ? color.green : color.warning }}>{t(status)}</Txt></View>}
      {drafts.length > 0 && <Card>
        <Txt variant="section">{t(editing ? 'edit' : photo || estimateNames.length ? 'analysis' : 'logMeal')}</Txt>
        {estimateNames.length > 0 && <Txt variant="small" style={{ color: color.warning }}>{t('estimates')}</Txt>}
        {review.some(amount => amount !== undefined) && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
          {keys.slice(0, 4).map((key, index) => <View key={key} style={{ flexGrow: 1, padding: spacing.xs, backgroundColor: color.surface, borderRadius: 8 }}>
            <Txt variant="small">{t(key)}</Txt>
            <Txt style={[typography.number, { color: index === 0 ? color.green : color.text }]}>{review[index] === undefined ? '—' : `${format.format(review[index])} ${index === 0 ? 'kcal' : 'g'}`}</Txt>
          </View>)}
        </View>}
        <Segments options={meals} selected={meal} onChange={setMeal} />
        {drafts.map((draft, index) => <View key={index} style={[styles.card, { backgroundColor: color.surface }]}>
          <View style={styles.spread}><Txt variant="small" style={styles.grow}>{t(draft.source === 'manual' ? 'foodManualHint' : 'nutrientsHint')}</Txt>
            <IconButton name="close" label={t('remove')} onPress={() => {
              setMatchingDraft(undefined);
              setDrafts(previous => previous.filter((_, position) => index !== position));
            }} /></View>
          {draft.source === 'off' || draft.source === 'fdc' ? <Txt variant="section">{draft.name}</Txt>
            : <Field label={t('foodName')} value={draft.name} onChange={name => changeDraft(index, { ...draft, name })} />}
          <Field label={t('portion')} value={draft.grams} numeric onChange={grams => changeDraft(index, resizeDraft(draft, grams))} />
          {draft.source === 'estimate' && <Button label={t('searchFood')} tone="secondary" onPress={() => {
            setMatchingDraft(index); setMode('search'); setQuery(draft.name); void find(draft.name);
          }} />}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {keys.map(key => {
              const unit = key === 'calories' ? 'kcal' : key === 'sodium' ? 'mg' : 'g';
              const amount = draft.nutrients[key];
              if (draft.source === 'off' || draft.source === 'fdc') {
                if (amount === undefined || amount === '' || !(numeric(draft.grams) > 0)) return null;
                return <Txt key={key} variant="small" style={{ width: '47%' }}>{t(key)} · {format.format(numeric(amount))} {unit}</Txt>;
              }
              return <View key={key} style={{ width: '47%' }}><Field label={`${t(key)} (${unit})`} value={amount ?? ''} numeric
                onChange={text => changeDraft(index, { ...draft, reference: undefined, source: 'manual', nutrients: { ...draft.nutrients, [key]: text } })} /></View>;
            })}
          </View>
        </View>)}
        {status === 'foodEntryInvalid' && <View accessibilityLiveRegion="polite"><Txt style={{ color: color.warning }}>{t(status)}</Txt></View>}
        <Button label={t(editing ? 'save' : tab === 'mealPlan' ? 'addPlan' : 'logMeal')} onPress={() => save(tab === 'mealPlan')} />
        {!editing && tab === 'diary' && <Button label={t('addPlan')} tone="secondary" onPress={() => save(true)} />}
      </Card>}
      <View style={styles.spread}>
        <IconButton name="chevron-back" label={t('previousDay')} onPress={() => shiftDay(-1)} />
        <Txt variant="section">{new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(new Date(`${day}T12:00:00`))}</Txt>
        <IconButton name="chevron-forward" label={t('nextDay')} onPress={() => shiftDay(1)} />
      </View>
      {!entries.length && <Card><Txt variant="small">{t(tab === 'mealPlan' ? 'emptyPlan' : 'emptyDiary')}</Txt></Card>}
      {meals.map(kind => <Card key={kind}>
        <View style={styles.spread}><View style={styles.row}><Icon name="restaurant-outline" tint={color.green} size={18} /><Txt variant="section">{t(kind)}</Txt></View>
          <Txt variant="small">{format.format(totals(entries.filter(food => food.meal === kind)).calories)} kcal</Txt></View>
        {tab === 'mealPlan' && entries.some(food => food.meal === kind) &&
          <Button label={t('logPlannedMeal')} icon="checkmark-outline" disabled={busy || drafts.length > 0} onPress={() => logPlannedMeal(kind)} />}
        {entries.some(food => food.meal === kind) && <Button label={t('favoriteMeal')} icon="heart-outline" tone="secondary" onPress={() => {
          const id = `${tab}:${day}:${kind}`;
          const saved = { id, meal: kind, entries: entries.filter(food => food.meal === kind) };
          update(previous => ({ ...previous, favoriteMeals: [...previous.favoriteMeals.filter(item => item.id !== id), saved] }));
        }} />}
        {entries.filter(food => food.meal === kind).map(food => <View key={food.id} style={styles.spread}>
          <View style={styles.grow}><Txt>{food.name}</Txt><Txt variant="small">{format.format(food.grams)} g · {format.format(food.calories)} kcal</Txt></View>
          <IconButton name="heart-outline" label={t('addFavorite')} onPress={() => update(previous => ({
            ...previous, favorites: previous.favorites.some(item => item.id === food.id) ? previous.favorites : [...previous.favorites, food],
          }))} />
          <IconButton name="pencil-outline" label={t('edit')} onPress={() => { setEditing(food); setMeal(food.meal); setDrafts([fromFood(food)]); setStatus(''); }} />
          <IconButton name="trash-outline" label={t('remove')} onPress={() => {
            const list = tab === 'mealPlan' ? 'planned' : 'foods';
            update(previous => ({ ...previous, [list]: previous[list].filter(item => item.id !== food.id) }));
            if (editing?.id === food.id) { setEditing(undefined); setDrafts([]); }
          }} />
        </View>)}
      </Card>)}
      {tab === 'diary' && <Card>
        <View style={styles.spread}>
          {(['fiber', 'sugar', 'sodium'] as const).map(key => <View key={key}><Txt variant="small">{t(key)}</Txt>
            <Txt>{summary[key] === undefined ? '—' : `${format.format(summary[key])} ${key === 'sodium' ? 'mg' : 'g'}`}</Txt></View>)}
        </View>
        <Segments options={['weekly', 'monthly']} selected={range} onChange={setRange} />
        <Chart label={t('calories')} values={nutritionDays.map(date => {
          const foods = journal.foods.filter(item => item.day === dayKey(date));
          return foods.length ? totals(foods).calories : undefined;
        })} />
      </Card>}
    </>}
    {focused && (tab === 'recipes' || (tab === 'diary' && !mode)) && !editing && !drafts.length && !busy && <AdBanner />}
  </Screen>;

  function shiftDay(amount: number) {
    const date = new Date(`${day}T12:00:00`);
    date.setDate(date.getDate() + amount);
    setDateOverride(dayKey(date));
    setEditing(undefined); setDrafts([]); setStatus('');
  }
}
