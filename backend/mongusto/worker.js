const VERSION = "2.3";

const FOODS = {
  chicken:        { p: 31, c: 0, f: 3.6, min: 80, max: 250 },
  turkey:         { p: 29, c: 0, f: 2, min: 80, max: 250 },
  salmon:         { p: 22, c: 0, f: 12, min: 80, max: 220 },
  tuna:           { p: 29, c: 0, f: 1, min: 80, max: 200 },
  beef:           { p: 26, c: 0, f: 10, min: 80, max: 220 },
  egg:            { p: 12.6, c: 0.7, f: 10.6, min: 50, max: 200 },
  egg_white:      { p: 10.9, c: 0.7, f: 0.2, min: 50, max: 250 },
  greek_yogurt:   { p: 10, c: 3.6, f: 0.4, min: 100, max: 300 },
  cottage_cheese: { p: 11, c: 3.4, f: 4.3, min: 80, max: 250 },
  tofu:           { p: 17, c: 2.8, f: 8.7, min: 80, max: 250 },
  rice:           { p: 2.7, c: 28, f: 0.3, min: 60, max: 300 },
  pasta:          { p: 5.8, c: 30.9, f: 0.9, min: 60, max: 300 },
  oats:           { p: 13.2, c: 67.7, f: 6.5, min: 30, max: 120 },
  potato:         { p: 2, c: 20, f: 0.1, min: 80, max: 350 },
  sweet_potato:   { p: 1.6, c: 20, f: 0.1, min: 80, max: 350 },
  quinoa:         { p: 4.4, c: 21.3, f: 1.9, min: 60, max: 250 },
  bread:          { p: 12, c: 43, f: 3.5, min: 30, max: 150 },
  lentils:        { p: 9, c: 20, f: 0.4, min: 60, max: 250 },
  chickpeas:      { p: 8.9, c: 27.4, f: 2.6, min: 60, max: 250 },
  broccoli:       { p: 2.4, c: 7.2, f: 0.4, min: 50, max: 200 },
  spinach:        { p: 3, c: 3.8, f: 0.3, min: 30, max: 150 },
  carrot:         { p: 0.8, c: 8.2, f: 0.2, min: 40, max: 200 },
  tomato:         { p: 0.9, c: 3.9, f: 0.2, min: 40, max: 200 },
  cucumber:       { p: 0.7, c: 3.6, f: 0.1, min: 40, max: 200 },
  apple:          { p: 0.3, c: 13.8, f: 0.2, min: 80, max: 250 },
  banana:         { p: 1.1, c: 22.8, f: 0.3, min: 60, max: 200 },
  blueberries:    { p: 0.7, c: 14.5, f: 0.3, min: 40, max: 200 },
  avocado:        { p: 2, c: 8.5, f: 14.7, min: 30, max: 120 },
  almonds:        { p: 21.2, c: 21.6, f: 49.9, min: 10, max: 40 },
  peanut_butter:  { p: 25, c: 20, f: 50, min: 10, max: 35 },
  olive_oil:      { p: 0, c: 0, f: 100, min: 5, max: 25 },
  // USDA FoodData Central SR Legacy, grams of nutrients per 100 g.
  black_beans:    { p: 8.86, c: 23.7, f: 0.54, min: 60, max: 250, fdc: 173735 },
  bulgur:         { p: 3.08, c: 18.6, f: 0.24, min: 60, max: 250, fdc: 170287 },
  strawberry:     { p: 0.67, c: 7.68, f: 0.3, min: 50, max: 200, fdc: 167762 },
  zucchini:       { p: 1.14, c: 2.69, f: 0.36, min: 50, max: 200, fdc: 169292 },
  edamame:        { p: 11.9, c: 8.91, f: 5.2, min: 50, max: 160, fdc: 168411 }
};

const LABELS = {
  chicken: ["Poulet", "Chicken", "Pollo"],
  turkey: ["Dinde", "Turkey", "Pavo"],
  salmon: ["Saumon", "Salmon", "Salmón"],
  tuna: ["Thon", "Tuna", "Atún"],
  beef: ["Bœuf", "Beef", "Carne de res"],
  egg: ["Œuf", "Egg", "Huevo"],
  egg_white: ["Blanc d'œuf", "Egg white", "Clara de huevo"],
  greek_yogurt: ["Yogourt grec", "Greek yogurt", "Yogur griego"],
  cottage_cheese: ["Fromage cottage", "Cottage cheese", "Queso cottage"],
  tofu: ["Tofu", "Tofu", "Tofu"],
  rice: ["Riz", "Rice", "Arroz"],
  pasta: ["Pâtes", "Pasta", "Pasta"],
  oats: ["Flocons d'avoine", "Oats", "Avena"],
  potato: ["Pomme de terre", "Potato", "Papa"],
  sweet_potato: ["Patate douce", "Sweet potato", "Camote"],
  quinoa: ["Quinoa", "Quinoa", "Quinoa"],
  bread: ["Pain", "Bread", "Pan"],
  lentils: ["Lentilles", "Lentils", "Lentejas"],
  chickpeas: ["Pois chiches", "Chickpeas", "Garbanzos"],
  broccoli: ["Brocoli", "Broccoli", "Brócoli"],
  spinach: ["Épinards", "Spinach", "Espinaca"],
  carrot: ["Carotte", "Carrot", "Zanahoria"],
  tomato: ["Tomate", "Tomato", "Tomate"],
  cucumber: ["Concombre", "Cucumber", "Pepino"],
  apple: ["Pomme", "Apple", "Manzana"],
  banana: ["Banane", "Banana", "Banana"],
  blueberries: ["Bleuets", "Blueberries", "Arándanos"],
  avocado: ["Avocat", "Avocado", "Aguacate"],
  almonds: ["Amandes", "Almonds", "Almendras"],
  peanut_butter: ["Beurre d'arachide", "Peanut butter", "Mantequilla de maní"],
  olive_oil: ["Huile d'olive", "Olive oil", "Aceite de oliva"],
  black_beans: ["Haricots noirs cuits", "Cooked black beans", "Frijoles negros cocidos"],
  bulgur: ["Boulgour cuit", "Cooked bulgur", "Bulgur cocido"],
  strawberry: ["Fraises", "Strawberries", "Fresas"],
  zucchini: ["Courgette cuite", "Cooked zucchini", "Calabacita cocida"],
  edamame: ["Edamames préparés", "Prepared edamame", "Edamame preparado"]
};

const LANGUAGES = ["fr", "en", "es"];
const TOLERANCE = 0.05;

const round = n => Math.round(n * 10) / 10;

function label(id, language) {
  return LABELS[id][LANGUAGES.indexOf(language)];
}

function clamp(id, grams) {
  const food = FOODS[id];

  return Math.min(
    food.max,
    Math.max(food.min, Math.round(grams))
  );
}

function nutrition(ingredients) {
  let p = 0;
  let c = 0;
  let f = 0;

  for (const item of ingredients) {
    const food = FOODS[item.id];

    if (!food) {
      throw new Error("Unknown food ID: " + item.id);
    }

    const factor = item.grams / 100;

    p += food.p * factor;
    c += food.c * factor;
    f += food.f * factor;
  }

  return {
    calories: round(p * 4 + c * 4 + f * 9),
    protein_g: round(p),
    carbohydrates_g: round(c),
    fat_g: round(f)
  };
}

function totals(day) {
  return nutrition(
    day.meals.flatMap(meal => meal.ingredients)
  );
}

function mealTypes(count) {
  if (count === 3) {
    return ["breakfast", "lunch", "dinner"];
  }

  if (count === 4) {
    return ["breakfast", "lunch", "snack", "dinner"];
  }

  if (count === 5) {
    return [
      "breakfast", "snack", "lunch", "snack", "dinner"
    ];
  }

  return [
    "breakfast", "snack", "lunch",
    "snack", "dinner", "snack"
  ];
}

function mealShare(type, count) {
  const snacks = count - 3;

  if (snacks === 0) {
    return 1 / 3;
  }

  const snackTotal = snacks === 1
    ? 0.15
    : snacks === 2
      ? 0.22
      : 0.30;

  return type === "snack"
    ? snackTotal / snacks
    : (1 - snackTotal) / 3;
}

function withinTarget(current, target) {
  return Object.keys(target).every(key =>
    Math.abs(current[key] - target[key])
      <= target[key] * TOLERANCE
  );
}

function optimize(day, target) {
  const keys = Object.keys(target);
  const goal = keys.map(key => target[key]);
  const current = [0, 0, 0, 0];
  const mealCalories = day.meals.map(() => 0);
  const expected = day.meals.map(meal => target.calories * mealShare(meal.type, day.meals.length));
  const items = day.meals.flatMap((meal, index) => meal.ingredients.map(item => {
    const food = FOODS[item.id];
    const coefficients = [4 * food.p + 4 * food.c + 9 * food.f, food.p, food.c, food.f].map(n => n / 100);
    item.grams = clamp(item.id, item.grams);
    coefficients.forEach((factor, axis) => { current[axis] += factor * item.grams; });
    mealCalories[index] += coefficients[0] * item.grams;
    return { item, index, coefficients };
  }));

  function penalty(coefficients, index, change) {
    let score = 0;
    for (let axis = 0; axis < goal.length; axis++) {
      const deviation = Math.abs(current[axis] + coefficients[axis] * change - goal[axis]) / goal[axis];
      score += deviation ** 2 + 150 * Math.max(0, deviation - 0.047) ** 2;
    }
    const mealDeviation = (mealCalories[index] + coefficients[0] * change - expected[index]) / expected[index];
    return score + 0.025 * mealDeviation ** 2;
  }

  for (const step of [40, 20, 10, 5, 2, 1]) {
    for (let pass = 0; pass < 12; pass++) {
      let improved = false;
      for (const { item, index, coefficients } of items) {
        let bestChange = 0;
        let best = penalty(coefficients, index, 0);
        for (const direction of [-1, 1]) {
          const change = clamp(item.id, item.grams + direction * step) - item.grams;
          if (!change) continue;
          const score = penalty(coefficients, index, change);
          if (score < best - 1e-10) {
            best = score;
            bestChange = change;
          }
        }
        if (!bestChange) continue;
        item.grams += bestChange;
        coefficients.forEach((factor, axis) => { current[axis] += factor * bestChange; });
        mealCalories[index] += coefficients[0] * bestChange;
        improved = true;
      }
      if (!improved) break;
    }
  }

  for (const meal of day.meals) Object.assign(meal, nutrition(meal.ingredients));
  day.totals = totals(day);
  // FitVision recomputes totals from the rounded per-meal fields.
  const summedMeals = Object.fromEntries(keys.map(key => [key, round(day.meals.reduce((sum, meal) => sum + meal[key], 0))]));
  day.within_target = withinTarget(day.totals, target) && withinTarget(summedMeals, target);
  return day;
}

function signature(day) {
  return day.meals.map(meal =>
    meal.type + ":" +
    meal.ingredients
      .map(item => item.id)
      .sort()
      .join(",")
  ).sort().join("|");
}

const FRUITS = ["banana", "apple", "blueberries", "strawberry"];
const BREAKFASTS = [
  ["oats", "greek_yogurt", "@fruit", "peanut_butter"],
  ["egg", "egg_white", "bread", "@fruit"],
  ["oats", "cottage_cheese", "@fruit", "almonds"],
  ["egg", "egg_white", "potato", "spinach", "olive_oil"],
  ["greek_yogurt", "oats", "@fruit", "almonds"],
  ["egg", "egg_white", "bread", "tomato", "avocado"],
  ["oats", "@fruit", "peanut_butter", "almonds"],
  ["bread", "avocado", "tomato", "@fruit"]
];
const SNACKS = [
  ["greek_yogurt", "@fruit", "almonds"],
  ["cottage_cheese", "@fruit", "bread"],
  ["greek_yogurt", "@fruit", "bread"],
  ["cottage_cheese", "@fruit", "almonds"],
  ["edamame", "cucumber", "bread"],
  ["cottage_cheese", "tomato", "bread"],
  ["greek_yogurt", "@fruit", "peanut_butter"],
  ["@fruit", "almonds", "bread"],
  ["@fruit", "peanut_butter", "bread"]
];
const MAINS = [
  ["chicken", "rice", "broccoli", "olive_oil"],
  ["turkey", "bulgur", "zucchini", "olive_oil"],
  ["salmon", "quinoa", "spinach", "olive_oil"],
  ["beef", "potato", "carrot", "olive_oil"],
  ["tuna", "pasta", "tomato", "olive_oil"],
  ["tofu", "rice", "edamame", "zucchini", "olive_oil"],
  ["turkey", "sweet_potato", "broccoli", "olive_oil"],
  ["chicken", "quinoa", "cucumber", "olive_oil"],
  ["salmon", "potato", "zucchini", "olive_oil"],
  ["tuna", "black_beans", "rice", "tomato", "olive_oil"],
  ["beef", "bulgur", "spinach", "olive_oil"],
  ["chicken", "chickpeas", "bulgur", "carrot", "olive_oil"],
  ["turkey", "lentils", "pasta", "tomato", "olive_oil"],
  ["tofu", "chickpeas", "quinoa", "spinach", "olive_oil"],
  ["tuna", "sweet_potato", "cucumber", "olive_oil"],
  ["chicken", "pasta", "zucchini", "olive_oil"],
  ["turkey", "rice", "spinach", "olive_oil"],
  ["salmon", "bulgur", "broccoli", "olive_oil"],
  ["beef", "rice", "black_beans", "tomato", "olive_oil"],
  ["tofu", "bulgur", "edamame", "carrot", "olive_oil"],
  ["black_beans", "rice", "avocado", "tomato", "olive_oil"],
  ["chickpeas", "bulgur", "cucumber", "avocado", "olive_oil"],
  ["lentils", "potato", "carrot", "olive_oil"],
  ["chickpeas", "pasta", "zucchini", "olive_oil"],
  ["chicken", "rice", "black_beans", "avocado", "tomato", "olive_oil"],
  ["turkey", "bulgur", "chickpeas", "carrot", "avocado", "olive_oil"],
  ["salmon", "quinoa", "sweet_potato", "spinach", "olive_oil"]
];
const LOWER_PROTEIN_MAINS = MAINS.filter(ids => ["black_beans", "chickpeas", "lentils", "tofu"].includes(ids[0]));
const LOWER_PROTEIN_SNACKS = SNACKS.filter(ids => ids[0] !== "greek_yogurt" && ids[0] !== "cottage_cheese");

function preparation(ids, language) {
  const l = LANGUAGES.indexOf(language);
  if (ids.includes("oats")) {
    const dairy = ids.find(id => id === "greek_yogurt" || id === "cottage_cheese");
    return [
      "Cuire l’avoine pesée sèche dans de l’eau en remuant jusqu’à tendreté. " +
        (dairy ? "Laisser tiédir, puis incorporer " + label(dairy, language) + ". " : "") +
        "Garnir des fruits lavés et des noix ou du beurre d’arachide indiqué.",
      "Simmer the dry-weight oats in water, stirring until tender. " +
        (dairy ? "Cool slightly and fold in the " + label(dairy, language) + ". " : "") +
        "Top with washed fruit and the listed nuts or peanut butter.",
      "Cocina la avena, medida en seco, en agua y remueve hasta que esté tierna. " +
        (dairy ? "Deja entibiar e incorpora " + label(dairy, language) + ". " : "") +
        "Añade la fruta lavada y las nueces o la mantequilla de maní indicada."
    ][l];
  }
  if (ids.includes("egg")) return [
    "Battre les œufs et les blancs, puis les cuire à la poêle jusqu’à ce qu’ils soient pris. Faire dorer le pain ou réchauffer la pomme de terre pesée cuite. Laver et préparer la garniture indiquée, puis servir avec les œufs.",
    "Beat the eggs and egg whites and cook in a skillet until set. Toast the bread or reheat the potato weighed cooked. Wash and prepare the listed side, then serve with the eggs.",
    "Bate los huevos con las claras y cocínalos en sartén hasta que cuajen. Tuesta el pan o recalienta la papa pesada ya cocida. Lava y prepara la guarnición indicada y sirve con los huevos."
  ][l];
  if (ids.includes("greek_yogurt") || ids.includes("cottage_cheese")) return [
    "Laver et couper le fruit ou la tomate. Déposer le produit laitier dans un bol ou sur le pain grillé, ajouter la garniture et servir frais.",
    "Wash and slice the fruit or tomato. Spoon the dairy into a bowl or onto toasted bread, add the topping and serve chilled.",
    "Lava y corta la fruta o el tomate. Coloca el lácteo en un tazón o sobre pan tostado, añade la guarnición y sirve frío."
  ][l];
  if (ids[0] === "edamame") return [
    "Réchauffer les edamames préparés selon l’emballage, égoutter et laisser tiédir. Couper le concombre lavé et servir avec le pain grillé.",
    "Reheat the prepared edamame following the package, drain and cool slightly. Slice the washed cucumber and serve with toasted bread.",
    "Recalienta el edamame preparado según el envase, escurre y deja entibiar. Corta el pepino lavado y sirve con pan tostado."
  ][l];
  if (ids.includes("bread") && !ids.includes("olive_oil")) return [
    "Griller le pain. Laver et couper les fruits ou les légumes indiqués. Garnir le pain avec l’avocat ou le beurre d’arachide si la recette en contient. Servir avec le reste de la garniture.",
    "Toast the bread. Wash and slice the listed fruit or vegetables. Spread avocado or peanut butter on the toast if listed. Serve with the remaining toppings.",
    "Tuesta el pan. Lava y corta la fruta o verdura indicada. Unta aguacate o mantequilla de maní si aparece en la lista. Sirve con el resto de los ingredientes."
  ][l];
  const main = label(ids[0], language);
  const base = label(ids[1], language);
  const proteinSteps = ["black_beans", "chickpeas", "lentils"].includes(ids[0]) ? [
    "Égoutter les légumineuses cuites, puis les réchauffer à feu doux avec un peu d’eau.",
    "Drain the cooked legumes and warm them gently with a splash of water.",
    "Escurre las legumbres cocidas y caliéntalas a fuego bajo con un poco de agua."
  ] : ids[0] === "tofu" ? [
    "Éponger le tofu, le couper en dés et le faire dorer dans une poêle antiadhésive.",
    "Pat the tofu dry, cut into cubes and brown in a nonstick skillet.",
    "Seca el tofu, córtalo en cubos y dóralo en una sartén antiadherente."
  ] : ["salmon", "tuna"].includes(ids[0]) ? [
    "Cuire le poisson à la vapeur ou au four jusqu’à cuisson complète, puis le séparer en morceaux.",
    "Steam or bake the fish until fully cooked, then break it into pieces.",
    "Cocina el pescado al vapor o al horno hasta que esté bien cocido y sepáralo en trozos."
  ] : [
    "Couper la viande en morceaux réguliers et la faire dorer à la poêle jusqu’à cuisson complète.",
    "Cut the meat into even pieces and brown in a skillet until fully cooked.",
    "Corta la carne en piezas parejas y dórala en una sartén hasta que esté bien cocida."
  ];
  const produceSteps = ids.includes("cucumber") ? [
    "Couper le concombre lavé et l’ajouter au moment de servir.",
    "Slice the washed cucumber and add just before serving.",
    "Corta el pepino lavado y agrégalo justo antes de servir."
  ] : [
    "Laver et couper les légumes indiqués. Cuire les légumes fermes à la vapeur jusqu’à ce qu’ils soient tendres.",
    "Wash and cut the listed vegetables. Steam firm vegetables until tender.",
    "Lava y corta las verduras indicadas. Cocina las verduras firmes al vapor hasta que estén tiernas."
  ];
  return [
    proteinSteps[l] + " Peser " + main + " prêt à servir et réchauffer " + base + " selon les quantités cuites indiquées. " + produceSteps[l] + " Assembler avec les autres ingrédients et terminer avec l’huile mesurée.",
    proteinSteps[l] + " Weigh the ready-to-serve " + main + " and reheat the listed cooked portion of " + base + ". " + produceSteps[l] + " Assemble with the remaining ingredients and finish with the measured oil.",
    proteinSteps[l] + " Pesa " + main + " listo para servir y recalienta la porción cocida indicada de " + base + ". " + produceSteps[l] + " Combina con el resto de los ingredientes y añade el aceite medido al servir."
  ][l];
}

function choiceIndex(seed, length) {
  return (Math.imul(seed ^ (seed >>> 16), 0x45d9f3b) >>> 0) % length;
}

function catalogDay(number, count, language, target, seed) {
  const lowerProtein = target.protein_g * 4 / target.calories < 0.17;
  const meals = mealTypes(count).map((type, index) => {
    const catalog = type === "breakfast" ? BREAKFASTS
      : type === "snack" ? (lowerProtein && index % 2 === 1 ? LOWER_PROTEIN_SNACKS : SNACKS)
      : lowerProtein ? LOWER_PROTEIN_MAINS : MAINS;
    const pick = seed + index * 0x9e3779b9;
    const ids = catalog[choiceIndex(pick, catalog.length)]
      .map(id => id === "@fruit" ? FRUITS[choiceIndex(pick + 101, FRUITS.length)] : id);
    const ingredients = ids.map(id => {
      const food = FOODS[id];
      return { id, name: label(id, language), grams: Math.round((food.min + food.max) / 2) };
    });
    return {
      type, ingredients,
      name: ids.slice(0, 3).map(id => label(id, language)).join(" · "),
      instructions: preparation(ids, language)
    };
  });
  return optimize({ day: number, meals }, target);
}

function mealSignature(meal) {
  return meal.ingredients.map(item => item.id).sort().join(",");
}

function buildWeek(count, language, target) {
  const seed = Math.floor(Math.random() * 0x7fffffff);
  const accepted = [];
  const signatures = new Set();
  const usage = new Map();
  const proteins = new Map();
  for (let day = 1; day <= 7; day++) {
    let selected = null;
    let best = Infinity;
    let validCandidates = 0;
    for (let variant = 0; variant < 160; variant++) {
      const candidate = catalogDay(day, count, language, target, seed + day * 0x85ebca6b + variant * 0x27d4eb2d);
      if (!candidate.within_target || signatures.has(signature(candidate))) continue;
      const meals = candidate.meals;
      const snacks = meals.filter(meal => meal.type === "snack");
      const mains = meals.filter(meal => meal.type !== "snack");
      if (snacks.some(snack => mains.some(main => main.calories <= snack.calories))) continue;
      if (meals.some(meal => meal.ingredients.reduce((sum, item) => sum + item.grams, 0) >
        (meal.type === "snack" ? 475 : 1000))) continue;
      const keys = meals.map(mealSignature);
      if (new Set(keys).size !== keys.length) continue;
      const anchor = meals.filter(meal => meal.type === "lunch" || meal.type === "dinner").map(meal => meal.ingredients[0].id);
      const diversity =
        keys.reduce((sum, key) => sum + (usage.get(key) ?? 0) * 5, 0) +
        anchor.reduce((sum, id) => sum + (proteins.get(id) ?? 0), 0) +
        (anchor[0] === anchor[1] ? 5 : 0);
      if (diversity < best) {
        selected = candidate;
        best = diversity;
      }
      if (++validCandidates >= 10) break;
    }
    accepted.push(selected);
    if (!selected) continue;
    signatures.add(signature(selected));
    for (const meal of selected.meals) {
      const key = mealSignature(meal);
      usage.set(key, (usage.get(key) ?? 0) + 1);
      if (meal.type === "lunch" || meal.type === "dinner") {
        const id = meal.ingredients[0].id;
        proteins.set(id, (proteins.get(id) ?? 0) + 1);
      }
    }
  }
  return accepted;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    const json = (data, status = 200) =>
      new Response(JSON.stringify(data), {
        status,
        headers: {
          "Content-Type":
            "application/json; charset=utf-8",
          "Cache-Control": "no-store"
        }
      });

    if (
      url.pathname === "/" &&
      request.method === "GET"
    ) {
      return json({
        name: "MonGusto Meal Plan API",
        version: VERSION,
        status: "online",
        endpoint: "/api/meal-plan"
      });
    }

    if (url.pathname !== "/api/meal-plan") {
      return json({
        error: "Not found"
      }, 404);
    }

    if (request.method !== "POST") {
      return json({
        error: "Use POST"
      }, 405);
    }

    if (
      !env.API_KEY ||
      request.headers.get("Authorization") !==
        `Bearer ${env.API_KEY}`
    ) {
      return json({
        error: "Unauthorized"
      }, 401);
    }

    try {
      let data;

      try {
        data = await request.json();
      } catch {
        return json({
          success: false,
          error: "Invalid JSON"
        }, 400);
      }

      if (
        !data ||
        typeof data !== "object" ||
        Array.isArray(data)
      ) {
        return json({
          success: false,
          error: "Invalid request body"
        }, 400);
      }

      const {
        daily_calories,
        protein_g,
        carbohydrates_g,
        fat_g,
        meals_per_day = 4,
        language = "fr"
      } = data;

      const recipeLanguage = language === 'es-419' ? 'es' : language;

      const values = [
        daily_calories,
        protein_g,
        carbohydrates_g,
        fat_g
      ];

      if (
        values.some(
          v => !Number.isFinite(v) || v <= 0
        ) ||
        daily_calories < 1200 ||
        daily_calories > 5000 ||
        !Number.isInteger(meals_per_day) ||
        meals_per_day < 3 ||
        meals_per_day > 6 ||
        !LANGUAGES.includes(recipeLanguage)
      ) {
        return json({
          success: false,
          error: "Invalid parameters"
        }, 400);
      }

      const calculated =
        protein_g * 4 +
        carbohydrates_g * 4 +
        fat_g * 9;

      if (
        Math.abs(calculated - daily_calories) >
        daily_calories * TOLERANCE
      ) {
        return json({
          success: false,
          error: "Calories and macros are inconsistent"
        }, 400);
      }

      const target = {
        calories: daily_calories,
        protein_g,
        carbohydrates_g,
        fat_g
      };

      const accepted = buildWeek(meals_per_day, recipeLanguage, target);
      const fallbackUsed = true;

      const compliant = accepted.every(
        day => day && day.within_target
      );

      if (!compliant) {
        return json({
          success: false,
          version: VERSION,
          error: "MACRO_TARGET_NOT_REACHED",
          target,
          fallback_used: fallbackUsed,
          days: accepted.map((day, i) => ({
            day: i + 1,
            totals: day?.totals ?? null,
            within_target:
              day?.within_target ?? false
          }))
        }, 422);
      }

      const plan = {
        days: accepted
      };

      const grocery = Object.create(null);

      for (const day of plan.days) {
        for (const meal of day.meals) {
          for (const item of meal.ingredients) {
            if (!grocery[item.id]) {
              grocery[item.id] = {
                id: item.id,
                name: item.name,
                grams: 0
              };
            }

            grocery[item.id].grams += item.grams;
          }
        }
      }

      const groceryList = Object.values(grocery)
        .sort((a, b) =>
          a.name.localeCompare(b.name, language)
        );

      return json({
        success: true,
        provider: "MonGusto",
        version: VERSION,
        nutrition_estimated: true,
        all_days_within_target: true,
        fallback_used: fallbackUsed,
        target,
        plan,
        grocery_list: groceryList
      });

    } catch (error) {
      console.error(
        "MEAL PLAN ERROR:",
        error.message,
        error.stack
      );

      return json({
        success: false,
        version: VERSION,
        error: "Meal plan generation failed"
      }, 502);
    }
  }
};
