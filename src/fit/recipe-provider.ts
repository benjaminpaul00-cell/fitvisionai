import type { Language, Meal, Nutrients } from './model';

export type RecipeDiet = 'balanced' | 'vegetarian' | 'vegan' | 'halal' | 'glutenFree' | 'dairyFree' | 'highProtein' | 'budget';
export type RecipeIngredient = { name: string; grams: number; foodId?: string };
export type RecipeCard = {
  id: string;
  name: string;
  imageUrl?: string;
  servings: number;
  prepMinutes: number;
  cookMinutes: number;
  ingredients: RecipeIngredient[];
  instructions: string[];
  perServing: Nutrients;
  attribution?: { provider: string; url?: string };
  allergenDisclaimerRequired: true;
};

export type RecipeRequest = {
  language: Language;
  meal: Meal;
  servings: number;
  targetCalories?: number;
  targetProtein?: number;
  availableIngredients: string[];
  restrictions: string[];
  preferences: RecipeDiet[];
  budget?: 'low' | 'medium' | 'flexible';
  maxTotalMinutes?: number;
};

export interface RecipeProvider {
  readonly name: string;
  generate(request: RecipeRequest): Promise<RecipeCard[]>;
}

export type RecipeOperation = 'generate';
export interface RecipeTransport {
  request(operation: RecipeOperation, input: RecipeRequest): Promise<unknown>;
}

function validRecipe(value: unknown): value is RecipeCard {
  if (!value || typeof value !== 'object') return false;
  const recipe = value as Partial<RecipeCard>;
  const nutrients = recipe.perServing;
  return typeof recipe.id === 'string' && recipe.id.length > 0 && recipe.id.length <= 180 &&
    typeof recipe.name === 'string' && recipe.name.trim().length > 0 && recipe.name.length <= 180 &&
    Number.isInteger(recipe.servings) && Number(recipe.servings) > 0 && Number(recipe.servings) <= 24 &&
    Number.isFinite(recipe.prepMinutes) && Number(recipe.prepMinutes) >= 0 &&
    Number.isFinite(recipe.cookMinutes) && Number(recipe.cookMinutes) >= 0 &&
    Array.isArray(recipe.ingredients) && recipe.ingredients.length <= 80 && recipe.ingredients.every(item =>
      item && typeof item.name === 'string' && item.name.length > 0 && item.name.length <= 180 && Number.isFinite(item.grams) && item.grams > 0 && item.grams <= 100_000) &&
    Array.isArray(recipe.instructions) && recipe.instructions.length > 0 && recipe.instructions.length <= 40 &&
    recipe.instructions.every(step => typeof step === 'string' && step.length > 0 && step.length <= 1_000) &&
    Boolean(nutrients) && ['calories', 'protein', 'carbs', 'fat'].every(key => {
      const amount = nutrients?.[key as keyof Nutrients];
      return typeof amount === 'number' && Number.isFinite(amount) && amount >= 0 && amount <= 100_000;
    }) && recipe.allergenDisclaimerRequired === true;
}

export function createMongustoRecipeProvider(transport: RecipeTransport): RecipeProvider {
  return {
    name: 'recipe-provider',
    async generate(request) {
      if (!validateRecipeRequest(request)) throw new Error('recipe request');
      const response = await transport.request('generate', request);
      if (!response || typeof response !== 'object' || !Array.isArray((response as { recipes?: unknown }).recipes)) return [];
      return (response as { recipes: unknown[] }).recipes.filter(validRecipe).slice(0, 20);
    },
  };
}

export function validateRecipeRequest(request: RecipeRequest) {
  return request.availableIngredients.length <= 80 && request.availableIngredients.every(item => item.length > 0 && item.length <= 120) &&
    request.restrictions.length <= 40 && request.restrictions.every(item => item.length > 0 && item.length <= 120) &&
    Number.isInteger(request.servings) && request.servings >= 1 && request.servings <= 24 &&
    (request.targetCalories === undefined || (Number.isFinite(request.targetCalories) && request.targetCalories >= 0 && request.targetCalories <= 10_000)) &&
    (request.targetProtein === undefined || (Number.isFinite(request.targetProtein) && request.targetProtein >= 0 && request.targetProtein <= 500)) &&
    (request.maxTotalMinutes === undefined || (Number.isFinite(request.maxTotalMinutes) && request.maxTotalMinutes >= 1 && request.maxTotalMinutes <= 1_440));
}
