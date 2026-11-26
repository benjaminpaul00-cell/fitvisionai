const VERSION = "2.2";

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
  olive_oil:      { p: 0, c: 0, f: 100, min: 5, max: 25 }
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
  olive_oil: ["Huile d'olive", "Olive oil", "Aceite de oliva"]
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
  const ingredients = day.meals.flatMap(
    meal => meal.ingredients
  );

  const keys = Object.keys(target);

  for (const item of ingredients) {
    item.grams = clamp(item.id, item.grams);
  }

  function evaluate() {
    const current = totals(day);

    let penalty = 0;

    for (const key of keys) {
      const deviation =
        Math.abs(current[key] - target[key]) /
        Math.max(target[key], 1);

      const excess = Math.max(
        0,
        deviation - TOLERANCE
      );

      penalty += deviation ** 2;
      penalty += 150 * excess ** 2;
    }

    for (const meal of day.meals) {
      const calories =
        nutrition(meal.ingredients).calories;

      const expected =
        target.calories *
        mealShare(meal.type, day.meals.length);

      const deviation =
        Math.abs(calories - expected) /
        Math.max(expected, 1);

      penalty += 0.08 * deviation ** 2;
    }

    return penalty;
  }

  let best = evaluate();

  for (const step of [40, 20, 10, 5, 2, 1]) {
    for (let pass = 0; pass < 25; pass++) {
      let improved = false;

      for (const item of ingredients) {
        const original = item.grams;
        let bestGrams = original;

        for (const delta of [-step, step]) {
          item.grams = clamp(
            item.id,
            original + delta
          );

          const result = evaluate();

          if (result < best - 0.00000001) {
            best = result;
            bestGrams = item.grams;
            improved = true;
          }
        }

        item.grams = bestGrams;
      }

      if (!improved) {
        for (let i = 0; i < ingredients.length; i++) {
          for (
            let j = i + 1;
            j < ingredients.length;
            j++
          ) {
            const a = ingredients[i];
            const b = ingredients[j];

            const originalA = a.grams;
            const originalB = b.grams;

            let bestA = originalA;
            let bestB = originalB;

            for (const da of [-step, step]) {
              for (const db of [-step, step]) {
                a.grams = clamp(
                  a.id,
                  originalA + da
                );

                b.grams = clamp(
                  b.id,
                  originalB + db
                );

                const result = evaluate();

                if (result < best - 0.00000001) {
                  best = result;
                  bestA = a.grams;
                  bestB = b.grams;
                  improved = true;
                }
              }
            }

            a.grams = bestA;
            b.grams = bestB;
          }
        }
      }

      if (!improved) break;
    }
  }

  for (const meal of day.meals) {
    Object.assign(
      meal,
      nutrition(meal.ingredients)
    );
  }

  day.totals = totals(day);

  day.within_target = withinTarget(
    day.totals,
    target
  );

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

function validateDay(
  day,
  number,
  count,
  language,
  target
) {
  if (
    !day ||
    !Array.isArray(day.meals) ||
    day.meals.length !== count
  ) {
    throw new Error("Incomplete meals");
  }

  const expectedTypes = mealTypes(count);

  day.day = number;

  for (let i = 0; i < day.meals.length; i++) {
    const meal = day.meals[i];

    if (
      !meal ||
      typeof meal.name !== "string" ||
      typeof meal.instructions !== "string" ||
      !meal.name.trim() ||
      !meal.instructions.trim() ||
      !Array.isArray(meal.ingredients) ||
      meal.ingredients.length < 2 ||
      meal.ingredients.length > 8
    ) {
      throw new Error("Invalid meal");
    }

    meal.type = expectedTypes[i];

    const seen = new Set();

    for (const item of meal.ingredients) {
      item.id = String(item.id ?? "")
        .trim()
        .toLowerCase()
        .replace(/[\s-]+/g, "_");

      if (!Object.hasOwn(FOODS, item.id)) {
        throw new Error(
          "Unknown food ID: " + item.id
        );
      }

      if (seen.has(item.id)) {
        throw new Error(
          "Duplicate ingredient: " + item.id
        );
      }

      seen.add(item.id);

      item.grams = Number(item.grams);

      if (
        !Number.isFinite(item.grams) ||
        item.grams <= 0
      ) {
        throw new Error("Invalid quantity");
      }

      item.grams = clamp(
        item.id,
        item.grams
      );

      item.name = label(
        item.id,
        language
      );
    }
  }

  return optimize(day, target);
}

function fallbackDay(
  number,
  count,
  language,
  target,
  variant = 0
) {
  const l = LANGUAGES.indexOf(language);

  const proteins = [
    "chicken",
    "turkey",
    "salmon",
    "beef",
    "tuna",
    "tofu"
  ];

  const carbs = [
    "rice",
    "pasta",
    "potato",
    "quinoa",
    "sweet_potato",
    "lentils",
    "chickpeas"
  ];

  const vegetables = [
    "broccoli",
    "spinach",
    "carrot",
    "tomato",
    "cucumber"
  ];

  const fruits = [
    "banana",
    "apple",
    "blueberries"
  ];

  const types = mealTypes(count);

  const meals = types.map((type, i) => {
    const index = number + i + variant;

    let ids;

    if (type === "breakfast") {
      ids = variant % 2 === 0
        ? [
            "oats",
            "greek_yogurt",
            fruits[index % fruits.length],
            "peanut_butter"
          ]
        : [
            "egg",
            "egg_white",
            "bread",
            fruits[index % fruits.length]
          ];
    } else if (type === "snack") {
      ids = [
        variant % 2 === 0
          ? "cottage_cheese"
          : "greek_yogurt",
        fruits[index % fruits.length],
        variant % 3 === 0
          ? "almonds"
          : "bread"
      ];
    } else {
      ids = [
        proteins[index % proteins.length],
        carbs[index % carbs.length],
        vegetables[index % vegetables.length],
        "olive_oil"
      ];
    }

    const ingredients = ids.map(id => {
      const food = FOODS[id];

      return {
        id,
        name: label(id, language),
        grams: Math.round(
          (food.min + food.max) / 2
        )
      };
    });

    const name = ingredients
      .map(item => item.name)
      .join(" + ");

    const instructions = [
      "Préparer les portions indiquées. Laver les fruits et légumes. Cuire complètement les viandes, poissons et œufs lorsque nécessaire. Les féculents et légumineuses sont indiqués en poids cuit, sauf l'avoine en poids sec. Assembler et servir.",
      "Prepare the listed portions. Wash fruits and vegetables. Fully cook meat, fish and eggs when required. Starches and legumes use cooked weights, except oats which use dry weight. Assemble and serve.",
      "Preparar las porciones indicadas. Lavar las frutas y verduras. Cocinar completamente las carnes, pescados y huevos cuando corresponda. Los cereales y legumbres se indican en peso cocido, excepto la avena en peso seco. Combinar y servir."
    ][l];

    return {
      type,
      name,
      ingredients,
      instructions
    };
  });

  return optimize(
    { day: number, meals },
    target
  );
}

function findFallback(
  number,
  count,
  language,
  target,
  signatures
) {
  let best = null;
  let bestError = Infinity;

  for (let variant = 0; variant < 12; variant++) {
    const day = fallbackDay(
      number,
      count,
      language,
      target,
      variant
    );

    const sig = signature(day);

    if (
      day.within_target &&
      !signatures.has(sig)
    ) {
      return day;
    }

    const error = Object.keys(target)
      .reduce((sum, key) => {
        const deviation =
          (day.totals[key] - target[key]) /
          Math.max(target[key], 1);

        return sum + deviation ** 2;
      }, 0);

    if (
      error < bestError &&
      !signatures.has(sig)
    ) {
      best = day;
      bestError = error;
    }
  }

  return best;
}

function buildPrompt(
  target,
  count,
  language
) {
  const languageName = {
    fr: "Canadian French",
    en: "English",
    es: "Latin American Spanish"
  }[language];

  const allowedFoods = Object.entries(FOODS)
    .map(([id, food]) => ({
      id,
      min_grams: food.min,
      max_grams: food.max,
      protein_per_100g: food.p,
      carbs_per_100g: food.c,
      fat_per_100g: food.f
    }));

  return `
Generate a realistic and varied 7-day meal plan.

LANGUAGE:
${languageName}

All meal names and cooking instructions must
be written entirely in ${languageName}.

DAILY TARGETS:
Calories: ${target.calories}
Protein: ${target.protein_g} grams
Carbohydrates: ${target.carbohydrates_g} grams
Fat: ${target.fat_g} grams

MEALS PER DAY:
${count}

MEAL ORDER:
${JSON.stringify(mealTypes(count))}

AUTHORIZED FOODS AND PORTION LIMITS:
${JSON.stringify(allowedFoods)}

MANDATORY RULES:

1. Use only authorized food IDs.
2. Never invent or translate food IDs.
3. Respect minimum and maximum portions.
4. Never repeat an ingredient within a meal.
5. Create seven distinct daily menus.
6. Vary proteins, carbohydrates and vegetables.
7. Do not repeat identical daily menus.
8. Distribute calories reasonably across meals.
9. Main meals must be larger than snacks.
10. Include realistic and appetizing combinations.
11. Use cooked edible weights for meat, fish,
    rice, pasta, potatoes, quinoa and legumes.
12. Use dry weight for oats.
13. Do not include fixed quantities in instructions.
14. Do not include unauthorized ingredients.
15. Do not calculate nutrition in the response.
16. Cooking instructions must match ingredients.
17. Do not mix languages.
18. Use water when necessary for cooking.
19. Return valid JSON only.
20. Return exactly seven days.

JSON FORMAT:

{
  "days": [
    {
      "day": 1,
      "meals": [
        {
          "type": "breakfast",
          "name": "Localized recipe name",
          "ingredients": [
            {
              "id": "oats",
              "grams": 60
            },
            {
              "id": "greek_yogurt",
              "grams": 150
            }
          ],
          "instructions": "Localized preparation instructions"
        }
      ]
    }
  ]
}

Each day must contain exactly ${count} meals.

No markdown.
No explanations.
Return JSON only.
`;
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
        !LANGUAGES.includes(language)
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

      const prompt = buildPrompt(
        target,
        meals_per_day,
        language
      );

      const accepted = Array(7).fill(null);
      const signatures = new Set();

      let feedback = "";
      let fallbackUsed = false;

      for (
        let attempt = 0;
        attempt < 2 && accepted.some(d => !d);
        attempt++
      ) {
        try {
          const result = await env.AI.run(
            "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
            {
              messages: [
                {
                  role: "system",
                  content:
                    "Return valid JSON only. " +
                    "Follow all food IDs, portion limits, " +
                    "language rules and meal plan requirements."
                },
                {
                  role: "user",
                  content: prompt + feedback
                }
              ],
              max_tokens: 8192,
              temperature: 0.35
            }
          );

          const raw = result.response;

          const candidate =
            typeof raw === "string"
              ? JSON.parse(
                  raw
                    .replace(/```json|```/gi, "")
                    .trim()
                )
              : raw;

          if (
            !Array.isArray(candidate?.days) ||
            candidate.days.length !== 7
          ) {
            throw new Error("Incomplete plan");
          }

          const errors = [];

          for (let i = 0; i < 7; i++) {
            if (accepted[i]) continue;

            try {
              const day = validateDay(
                candidate.days[i],
                i + 1,
                meals_per_day,
                language,
                target
              );

              const sig = signature(day);

              if (!day.within_target) {
                errors.push(
                  `Day ${i + 1}: macro targets not reached`
                );

                continue;
              }

              if (signatures.has(sig)) {
                errors.push(
                  `Day ${i + 1}: duplicate menu`
                );

                continue;
              }

              accepted[i] = day;
              signatures.add(sig);

            } catch (error) {
              errors.push(
                `Day ${i + 1}: ${error.message}`
              );
            }
          }

          feedback =
            "\nCorrect these errors:\n" +
            errors.join("\n");

          if (errors.length) {
            console.warn(feedback);
          }

        } catch (error) {
          feedback =
            "\nPrevious output failed: " +
            error.message;

          console.warn(feedback);
        }
      }

      for (let i = 0; i < 7; i++) {
        if (!accepted[i]) {
          fallbackUsed = true;

          const day = findFallback(
            i + 1,
            meals_per_day,
            language,
            target,
            signatures
          );

          if (day) {
            accepted[i] = day;
            signatures.add(signature(day));
          }
        }
      }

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