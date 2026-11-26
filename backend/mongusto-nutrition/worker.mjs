const locales = new Set(['en', 'fr', 'es-419']);
const columns = 'f.id, f.name, f.calories, f.protein, f.carbs, f.fat, f.fiber, f.sugar, f.sodium';
const normalize = text => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
const keys = ['calories', 'protein', 'carbs', 'fat', 'fiber', 'sugar', 'sodium'];
const translatedTerms = {
  fr: { banane: 'banana', boeuf: 'beef', braise: 'braised', poulet: 'chicken', dinde: 'turkey', porc: 'pork', saumon: 'salmon', thon: 'tuna', lait: 'milk', fromage: 'cheese', riz: 'rice', avoine: 'oats', cuit: 'cooked', bouilli: 'boiled', cru: 'raw', roti: 'roasted', pomme: 'apple', carotte: 'carrot', lentille: 'lentil', haricot: 'bean', champignon: 'mushroom', oeuf: 'egg', farine: 'flour', pain: 'bread' },
  'es-419': { platano: 'banana', banano: 'banana', res: 'beef', pollo: 'chicken', pavo: 'turkey', cerdo: 'pork', atun: 'tuna', leche: 'milk', queso: 'cheese', arroz: 'rice', avena: 'oats', cocido: 'cooked', hervido: 'boiled', crudo: 'raw', asado: 'roasted', manzana: 'apple', zanahoria: 'carrot', lenteja: 'lentil', frijol: 'bean', champinon: 'mushroom', huevo: 'egg', harina: 'flour', pan: 'bread' },
};
const json = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
const product = row => ({
  id: String(row.id), name: row.localized ?? row.name, source: 'fdc',
  per100: Object.fromEntries(keys.map(key => [key, row[key]])), revision: 'SR Legacy 2018-04',
});

export default {
  async fetch(request, env) {
    const { pathname, searchParams } = new URL(request.url);
    if (request.method !== 'GET') return json({ error: 'method' }, 405);
    if (pathname === '/health') return json({ status: 'ok' });
    if (!env.CATALOG_TOKEN || request.headers.get('Authorization') !== `Bearer ${env.CATALOG_TOKEN}`) return json({ error: 'auth' }, 401);
    const locale = searchParams.get('locale') ?? 'en';
    if (!locales.has(locale)) return json({ error: 'locale' }, 400);
    const catalog = env.CATALOG;
    try {
      if (pathname === '/v1/foods/search') {
        const query = searchParams.get('q')?.trim() ?? '';
        const terms = normalize(query).match(/[a-z0-9]+/g) ?? [];
        if (query.length < 2 || query.length > 120 || !terms.length || terms.length > 10) return json({ error: 'query' }, 400);
        const localized = await catalog.prepare(`SELECT ${columns}, a.name AS localized FROM aliases a
          JOIN foods f ON f.id=a.food_id WHERE a.locale=? ORDER BY length(a.name), a.food_id LIMIT 500`)
          .bind(locale).all();
        const localizedMatches = localized.results.filter(row => {
          const words = normalize(row.localized).match(/[a-z0-9]+/g) ?? [];
          return terms.every(term => words.some(word => word.startsWith(term)));
        });
        const dictionary = translatedTerms[locale] ?? {};
        const englishTerms = terms.map(term => Object.hasOwn(dictionary, term) ? dictionary[term] : term);
        const english = await catalog.prepare(`SELECT ${columns},
          (SELECT name FROM aliases WHERE locale=? AND food_id=f.id LIMIT 1) AS localized
          FROM food_search JOIN foods f ON f.id=food_search.rowid WHERE food_search MATCH ?
          ORDER BY bm25(food_search), length(f.name), f.id LIMIT 18`)
          .bind(locale, englishTerms.map(term => `"${term}"*`).join(' AND ')).all();
        const products = new Map();
        for (const row of [...localizedMatches, ...english.results]) if (!products.has(row.id)) products.set(row.id, product(row));
        return json({ products: [...products.values()].slice(0, 18) });
      }
      const code = pathname.match(/^\/v1\/barcodes\/(\d{8}|\d{12,14})$/)?.[1];
      if (code) {
        const fields = 'code,product_name,product_name_en,product_name_fr,product_name_es,nutriments';
        const response = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=${fields}`, {
          headers: { 'User-Agent': 'MonGusto-Nutrition/1.0 (https://mongusto.ca)' }, signal: AbortSignal.timeout(5000), redirect: 'manual',
        });
        if (response.status === 404) return json({ products: [] });
        if (!response.ok) return json({ error: 'provider' }, 502);
        const { product: item } = await response.json();
        const name = item?.[`product_name_${locale.split('-')[0]}`] || item?.product_name;
        if (typeof name !== 'string' || !item.nutriments) return json({ products: [] });
        const n = item.nutriments;
        const read = key => typeof n[key] === 'number' && Number.isFinite(n[key]) && n[key] >= 0 ? n[key] : null;
        const per100 = {
          calories: read('energy-kcal_100g'), protein: read('proteins_100g'), carbs: read('carbohydrates_100g'), fat: read('fat_100g'),
          fiber: read('fiber_100g'), sugar: read('sugars_100g'), sodium: read('sodium_100g') === null ? null : read('sodium_100g') * 1000,
        };
        if (keys.slice(0, 4).some(key => per100[key] === null)) return json({ products: [] });
        return json({ products: [{ id: code, name, source: 'off', per100 }] });
      }
      const id = pathname.match(/^\/v1\/foods\/(\d+)$/)?.[1];
      const ingredient = pathname.match(/^\/v1\/ingredients\/([a-z_]+)$/)?.[1];
      if (id || ingredient) {
        const row = await catalog.prepare(`SELECT ${columns},
          (SELECT name FROM aliases WHERE locale=? AND food_id=f.id LIMIT 1) AS localized
          FROM foods f WHERE f.id=${id ? '?' : '(SELECT food_id FROM ingredient_links WHERE ingredient_id=?)'}`)
          .bind(locale, id ?? ingredient).first();
        if (!row) return json({ error: 'not_found' }, 404);
        const portions = await catalog.prepare('SELECT label, grams FROM portions WHERE food_id=? ORDER BY label LIMIT 40').bind(row.id).all();
        return json({ ...product(row), portions: portions.results });
      }
    } catch (error) {
      console.warn('Nutrition source unavailable', error.name);
      return json({ error: 'catalog_unavailable' }, 503);
    }
    return json({ error: 'not_found' }, 404);
  },
};
