import 'dotenv/config';
import express, { Request, Response } from 'express';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;
const isProduction = process.env.NODE_ENV === 'production';

app.use(express.json());

// Initialize GoogleGenAI
const apiKey = process.env.GEMINI_API_KEY;
let ai: GoogleGenAI | null = null;
if (apiKey) {
  ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function withTimeout<T>(promise: Promise<T>, ms: number, errorMessage = 'Timeout'): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => setTimeout(() => reject(new Error(errorMessage)), ms)),
  ]);
}

// Comprehensive local food fallback database for zero-downtime & offline capability
const FALLBACK_FOOD_DB: Record<string, { calories: number; protein: number; carbs: number; fat: number; fiber: number; unit: string }> = {
  egg: { calories: 72, protein: 6.3, carbs: 0.4, fat: 4.8, fiber: 0, unit: '1 egg' },
  toast: { calories: 80, protein: 3.5, carbs: 14, fat: 1, fiber: 1.5, unit: '1 slice' },
  bread: { calories: 80, protein: 3.5, carbs: 14, fat: 1, fiber: 1.5, unit: '1 slice' },
  rice: { calories: 206, protein: 4.3, carbs: 45, fat: 0.4, fiber: 0.6, unit: '1 cup cooked' },
  chicken: { calories: 240, protein: 40, carbs: 0, fat: 8, fiber: 0, unit: '150g breast' },
  apple: { calories: 95, protein: 0.5, carbs: 25, fat: 0.3, fiber: 4.4, unit: '1 medium' },
  banana: { calories: 105, protein: 1.3, carbs: 27, fat: 0.3, fiber: 3.1, unit: '1 medium' },
  milk: { calories: 150, protein: 8, carbs: 12, fat: 8, fiber: 0, unit: '1 cup (240ml)' },
  oatmeal: { calories: 160, protein: 6, carbs: 28, fat: 3, fiber: 4, unit: '1 bowl cooked' },
  salad: { calories: 120, protein: 3, carbs: 8, fat: 8, fiber: 3, unit: '1 bowl with dressing' },
  pasta: { calories: 220, protein: 8, carbs: 43, fat: 1.3, fiber: 2.5, unit: '1 cup cooked' },
  biryani: { calories: 480, protein: 22, carbs: 58, fat: 18, fiber: 2, unit: '1 plate' },
  roti: { calories: 110, protein: 3.5, carbs: 22, fat: 1.5, fiber: 3, unit: '1 piece' },
  chapati: { calories: 110, protein: 3.5, carbs: 22, fat: 1.5, fiber: 3, unit: '1 piece' },
  dal: { calories: 180, protein: 10, carbs: 26, fat: 4, fiber: 6, unit: '1 bowl' },
  pizza: { calories: 285, protein: 12, carbs: 36, fat: 10, fiber: 2, unit: '1 slice' },
  burger: { calories: 450, protein: 24, carbs: 38, fat: 22, fiber: 2, unit: '1 item' },
  coffee: { calories: 35, protein: 1.5, carbs: 4, fat: 1.5, fiber: 0, unit: '1 cup with milk' },
  tea: { calories: 40, protein: 1.5, carbs: 5, fat: 1.5, fiber: 0, unit: '1 cup with milk & sugar' },
  yogurt: { calories: 100, protein: 12, carbs: 6, fat: 2.5, fiber: 0, unit: '150g' },
  salmon: { calories: 280, protein: 34, carbs: 0, fat: 15, fiber: 0, unit: '150g fillet' },
  avocado: { calories: 160, protein: 2, carbs: 8.5, fat: 14.7, fiber: 6.7, unit: 'half avocado' },
  nuts: { calories: 170, protein: 5, carbs: 6, fat: 15, fiber: 3, unit: '1 handful (30g)' },
};

function fallbackMealAnalysis(mealText: string) {
  const lower = mealText.toLowerCase();
  const matchedItems: Array<{
    name: string;
    portion: string;
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    fiber: number;
  }> = [];

  let totalCalories = 0;
  let totalProtein = 0;
  let totalCarbs = 0;
  let totalFat = 0;
  let totalFiber = 0;

  for (const [key, val] of Object.entries(FALLBACK_FOOD_DB)) {
    if (lower.includes(key)) {
      // detect basic multipliers like "2 eggs" or "3 slices"
      let multiplier = 1;
      const regex = new RegExp(`(\\d+)\\s*(?:x|of)?\\s*${key}`, 'i');
      const match = lower.match(regex);
      if (match && match[1]) {
        multiplier = Math.min(Math.max(parseInt(match[1], 10), 1), 6);
      }

      const itemCalories = Math.round(val.calories * multiplier);
      const itemProtein = Math.round(val.protein * multiplier * 10) / 10;
      const itemCarbs = Math.round(val.carbs * multiplier * 10) / 10;
      const itemFat = Math.round(val.fat * multiplier * 10) / 10;
      const itemFiber = Math.round(val.fiber * multiplier * 10) / 10;

      matchedItems.push({
        name: key.charAt(0).toUpperCase() + key.slice(1),
        portion: `${multiplier > 1 ? multiplier + 'x ' : ''}${val.unit}`,
        calories: itemCalories,
        protein: itemProtein,
        carbs: itemCarbs,
        fat: itemFat,
        fiber: itemFiber,
      });

      totalCalories += itemCalories;
      totalProtein += itemProtein;
      totalCarbs += itemCarbs;
      totalFat += itemFat;
      totalFiber += itemFiber;
    }
  }

  if (matchedItems.length === 0) {
    // General sensible estimate based on word count
    const words = mealText.trim().split(/\s+/).length;
    const estimatedCals = Math.min(Math.max(words * 90, 220), 650);
    const item = {
      name: mealText.trim().slice(0, 40),
      portion: 'Standard serving',
      calories: estimatedCals,
      protein: Math.round(estimatedCals * 0.2 / 4),
      carbs: Math.round(estimatedCals * 0.5 / 4),
      fat: Math.round(estimatedCals * 0.3 / 9),
      fiber: 4,
    };
    matchedItems.push(item);
    totalCalories = item.calories;
    totalProtein = item.protein;
    totalCarbs = item.carbs;
    totalFat = item.fat;
    totalFiber = item.fiber;
  }

  return {
    mealName: mealText.length > 50 ? mealText.slice(0, 47) + '...' : mealText,
    totalCalories: Math.round(totalCalories),
    protein: Math.round(totalProtein),
    carbs: Math.round(totalCarbs),
    fat: Math.round(totalFat),
    fiber: Math.round(totalFiber),
    items: matchedItems,
    healthTip: 'Balanced meal logged successfully. Remember to stay hydrated throughout your day!',
    glycemicIndex: totalCarbs > 60 ? 'Medium-High' : 'Moderate',
    confidenceScore: 0.88,
  };
}

// POST: /api/analyze-meal
// Analyzes natural meal descriptions (e.g., "2 boiled eggs with 1 slice whole grain bread and black coffee")
app.post('/api/analyze-meal', async (req: Request, res: Response) => {
  try {
    const { mealText, mealType = 'Meal', userGoal } = req.body;
    if (!mealText || typeof mealText !== 'string' || mealText.trim() === '') {
      return res.status(400).json({ error: 'Meal description is required' });
    }

    if (!ai) {
      // Fallback mode without API key
      const fallbackResult = fallbackMealAnalysis(mealText);
      return res.json(fallbackResult);
    }

    const prompt = `You are an expert clinical sports nutritionist and food data scientist for a mobile nutrition app.
The user logged what they ate: "${mealText.trim()}".
Meal type: ${mealType}. User fitness goal: ${userGoal || 'Healthy weight loss'}.

Break down the exact food items, portion quantities, total calories, macronutrients (Protein in grams, Carbs in grams, Fat in grams, Fiber in grams), a short 1-sentence supportive health insight, and glycemic impact (Low, Moderate, High).
Return precise, realistic nutritional values based on standard USDA/global food databases.`;

    const response = await withTimeout(
      ai.models.generateContent({
        model: 'gemini-3.8-flash',
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              mealName: {
                type: Type.STRING,
                description: 'Concise, clean title for the meal (e.g. Scrambled Eggs & Toast)',
              },
              totalCalories: {
                type: Type.INTEGER,
                description: 'Total combined calories in kcal',
              },
              protein: {
                type: Type.NUMBER,
                description: 'Total protein in grams',
              },
              carbs: {
                type: Type.NUMBER,
                description: 'Total carbohydrates in grams',
              },
              fat: {
                type: Type.NUMBER,
                description: 'Total dietary fat in grams',
              },
              fiber: {
                type: Type.NUMBER,
                description: 'Total dietary fiber in grams',
              },
              glycemicIndex: {
                type: Type.STRING,
                description: 'Low, Moderate, or High',
              },
              healthTip: {
                type: Type.STRING,
                description: 'Short encouraging insight or tip for this meal',
              },
              items: {
                type: Type.ARRAY,
                description: 'Detailed list of individual food components recognized in the input',
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    portion: { type: Type.STRING },
                    calories: { type: Type.INTEGER },
                    protein: { type: Type.NUMBER },
                    carbs: { type: Type.NUMBER },
                    fat: { type: Type.NUMBER },
                    fiber: { type: Type.NUMBER },
                  },
                  required: ['name', 'portion', 'calories', 'protein', 'carbs', 'fat'],
                },
              },
            },
            required: ['mealName', 'totalCalories', 'protein', 'carbs', 'fat', 'items'],
          },
        },
      }),
      8500,
      'Gemini meal analysis timed out'
    );

    const text = response.text;
    if (!text) {
      throw new Error('Empty response from Gemini');
    }

    const parsed = JSON.parse(text);
    return res.json({
      ...parsed,
      confidenceScore: 0.98,
    });
  } catch (error: any) {
    console.error('Error analyzing meal with Gemini:', error?.message || error);
    // Graceful fallback to local DB so app never crashes
    const fallback = fallbackMealAnalysis(req.body.mealText || 'Meal');
    return res.json({
      ...fallback,
      note: 'Analyzed using local nutritional database',
    });
  }
});

// POST: /api/generate-meal-plan
// Generates a full-day timed schedule (Breakfast, Lunch, Snacks, Dinner) calibrated to target calorie budget and weight loss goal
app.post('/api/generate-meal-plan', async (req: Request, res: Response) => {
  try {
    const {
      targetCalories = 1800,
      dietaryPreference = 'Balanced / Omnivore',
      weightLossGoalKg = 5,
      wakeTime = '07:00 AM',
      sleepTime = '11:00 PM',
      activityLevel = 'Moderate',
      userProfile = {},
    } = req.body;

    if (!ai) {
      // Local fallback plan
      return res.json(generateLocalMealPlan(targetCalories, dietaryPreference, wakeTime));
    }

    const prompt = `You are a certified sports dietitian. Create a full-day structured meal schedule for an Android fitness app user.
Target daily calorie budget: ${targetCalories} kcal (aim for ±50 kcal of this total).
Goal: Lose ${weightLossGoalKg} kg safely.
Dietary preference: ${dietaryPreference}.
Wake time: ${wakeTime}, Sleep time: ${sleepTime}, Activity level: ${activityLevel}.
User details: ${JSON.stringify(userProfile)}.

Return a structured schedule of 4-5 timed meals distributed throughout the day (e.g. Breakfast, Mid-Morning Snack, Lunch, Evening Snack / Pre-walk, Dinner).
Include exact recommended time, meal title, ingredients / instructions, calories, protein (g), carbs (g), fat (g), and benefits.`;

    const response = await withTimeout(
      ai.models.generateContent({
        model: 'gemini-3.8-flash',
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              planName: { type: Type.STRING },
              summary: { type: Type.STRING },
              targetCalories: { type: Type.INTEGER },
              estimatedDeficitKcal: { type: Type.INTEGER },
              projectedDaysToGoal: { type: Type.INTEGER },
              dailyWaterTargetMl: { type: Type.INTEGER },
              macroTargets: {
                type: Type.OBJECT,
                properties: {
                  proteinGrams: { type: Type.INTEGER },
                  carbsGrams: { type: Type.INTEGER },
                  fatGrams: { type: Type.INTEGER },
                },
                required: ['proteinGrams', 'carbsGrams', 'fatGrams'],
              },
              schedule: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    mealType: { type: Type.STRING },
                    recommendedTime: { type: Type.STRING },
                    title: { type: Type.STRING },
                    description: { type: Type.STRING },
                    calories: { type: Type.INTEGER },
                    protein: { type: Type.NUMBER },
                    carbs: { type: Type.NUMBER },
                    fat: { type: Type.NUMBER },
                    benefits: { type: Type.STRING },
                    portionSuggestion: { type: Type.STRING },
                  },
                  required: ['id', 'mealType', 'recommendedTime', 'title', 'calories', 'protein', 'carbs', 'fat'],
                },
              },
            },
            required: ['planName', 'summary', 'schedule', 'macroTargets', 'dailyWaterTargetMl'],
          },
        },
      }),
      8500,
      'Gemini meal plan generation timed out'
    );

    const text = response.text;
    if (!text) throw new Error('Empty response from model');
    const parsed = JSON.parse(text);
    return res.json(parsed);
  } catch (error: any) {
    console.error('Error generating meal plan with Gemini:', error?.message || error);
    const fallback = generateLocalMealPlan(
      req.body.targetCalories || 1800,
      req.body.dietaryPreference || 'Balanced',
      req.body.wakeTime || '07:30 AM'
    );
    return res.json(fallback);
  }
});

function generateLocalMealPlan(calories: number, diet: string, wakeTime: string) {
  const isVeg = diet.toLowerCase().includes('veg');
  const bCals = Math.round(calories * 0.25);
  const mCals = Math.round(calories * 0.10);
  const lCals = Math.round(calories * 0.35);
  const eCals = Math.round(calories * 0.10);
  const dCals = calories - (bCals + mCals + lCals + eCals);

  return {
    planName: `${diet} Weight Loss Schedule`,
    summary: `Structured timed meal plan distributing ${calories} kcal across your day to prevent cravings and optimize metabolism.`,
    targetCalories: calories,
    estimatedDeficitKcal: 500,
    projectedDaysToGoal: 70,
    dailyWaterTargetMl: 2800,
    macroTargets: {
      proteinGrams: Math.round((calories * 0.28) / 4),
      carbsGrams: Math.round((calories * 0.45) / 4),
      fatGrams: Math.round((calories * 0.27) / 9),
    },
    schedule: [
      {
        id: 'meal-1',
        mealType: 'Breakfast',
        recommendedTime: '08:00 AM',
        title: isVeg ? 'Rolled Oats with Chia, Almonds & Berries' : 'Egg White Omelet with Avocado & Toast',
        description: isVeg
          ? '45g oats cooked in warm almond milk, topped with 1 tbsp chia seeds, 10 crushed almonds, and fresh blueberries.'
          : '3 egg whites + 1 whole egg scrambled with spinach, served with 1 slice whole grain bread and sliced avocado.',
        calories: bCals,
        protein: Math.round(bCals * 0.25 / 4),
        carbs: Math.round(bCals * 0.50 / 4),
        fat: Math.round(bCals * 0.25 / 9),
        benefits: 'High fiber and lean protein to prevent mid-morning blood sugar spikes.',
        portionSuggestion: '1 hearty bowl / plate',
      },
      {
        id: 'meal-2',
        mealType: 'Mid-Morning Snack',
        recommendedTime: '11:00 AM',
        title: isVeg ? 'Greek Yogurt with Cinnamon' : 'Cottage Cheese & Sliced Apple',
        description: 'Low-fat probiotic yogurt or cottage cheese with a dash of Ceylon cinnamon.',
        calories: mCals,
        protein: Math.round(mCals * 0.35 / 4),
        carbs: Math.round(mCals * 0.45 / 4),
        fat: Math.round(mCals * 0.20 / 9),
        benefits: 'Sustains energy and provides gut-friendly probiotics.',
        portionSuggestion: '1 cup (150g)',
      },
      {
        id: 'meal-3',
        mealType: 'Lunch',
        recommendedTime: '01:30 PM',
        title: isVeg ? 'Paneer/Tofu Quinoa Power Bowl' : 'Grilled Chicken Breast with Brown Rice & Broccoli',
        description: isVeg
          ? '100g pan-seared paneer or spiced tofu, 1 cup cooked quinoa, steamed broccoli, carrots, and lemon-tahini dressing.'
          : '160g seasoned chicken breast, 3/4 cup steamed brown rice, generous steamed greens, and olive oil drizzle.',
        calories: lCals,
        protein: Math.round(lCals * 0.35 / 4),
        carbs: Math.round(lCals * 0.42 / 4),
        fat: Math.round(lCals * 0.23 / 9),
        benefits: 'Complex carbohydrates replenish glycogen while protein supports muscle repair.',
        portionSuggestion: '1 power plate (approx 400g)',
      },
      {
        id: 'meal-4',
        mealType: 'Pre-Walk / Evening Snack',
        recommendedTime: '05:00 PM',
        title: 'Green Tea & Roasted Makhana (Fox Nuts) or Walnuts',
        description: 'Brewed antioxidant green tea with a handful of crunchy lightly roasted seeds or makhana.',
        calories: eCals,
        protein: Math.round(eCals * 0.15 / 4),
        carbs: Math.round(eCals * 0.50 / 4),
        fat: Math.round(eCals * 0.35 / 9),
        benefits: 'Light fuel for your evening walk without feeling heavy.',
        portionSuggestion: '1 mug tea + 25g snack',
      },
      {
        id: 'meal-5',
        mealType: 'Dinner',
        recommendedTime: '08:00 PM',
        title: isVeg ? 'Mixed Dal Tadka with Steamed Cauliflower Rice & Salad' : 'Baked Salmon/Fish with Roasted Asparagus & Sweet Potato',
        description: isVeg
          ? 'Warm yellow lentil soup with cumin and garlic, served with spiced riced cauliflower and fresh cucumber tomato salad.'
          : '150g omega-3 rich salmon or white fish baked with herbs, served with roast vegetables and small sweet potato.',
        calories: dCals,
        protein: Math.round(dCals * 0.32 / 4),
        carbs: Math.round(dCals * 0.38 / 4),
        fat: Math.round(dCals * 0.30 / 9),
        benefits: 'Easy to digest dinner aiding overnight recovery without sluggishness.',
        portionSuggestion: '1 plate',
      },
    ],
  };
}

// Health check endpoint
app.get('/api/health', (req: Request, res: Response) => {
  res.json({
    status: 'ok',
    hasGeminiKey: Boolean(apiKey),
    timestamp: new Date().toISOString(),
    version: '1.0.0',
  });
});

// Android Digital Asset Links for Trusted Web Activity (TWA) verification
// Served explicitly because express.static ignores dotfiles (.well-known) by default.
app.get('/.well-known/assetlinks.json', (req: Request, res: Response) => {
  const filePath = isProduction
    ? path.resolve(__dirname, 'dist', '.well-known', 'assetlinks.json')
    : path.resolve(__dirname, 'public', '.well-known', 'assetlinks.json');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.sendFile(filePath, (err) => {
    if (err && !res.headersSent) {
      res.status(404).json({ error: 'assetlinks.json not found' });
    }
  });
});

async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });

    // Vite 8 injects /@vite/client with a hardcoded WebSocket connect to port 24678
    // even when server.ws and server.hmr are false in middlewareMode. Serve a
    // compatible no-WS client shim so styles and modules work with zero WS errors.
    app.get('/@vite/client', (_req: Request, res: Response) => {
      res.setHeader('Content-Type', 'application/javascript');
      res.setHeader('Cache-Control', 'no-cache');
      res.send(`
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function injectQuery(url, queryToInject) {
  if (!url) return url;
  if (!url.startsWith('.') && !url.startsWith('/')) return url;
  const [base, hash] = url.split('#');
  const sep = base.includes('?') ? '&' : '?';
  return base + sep + queryToInject + (hash ? '#' + hash : '');
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export class ErrorOverlay extends HTMLElement {}
if (typeof customElements !== 'undefined' && !customElements.get('vite-error-overlay')) {
  customElements.define('vite-error-overlay', ErrorOverlay);
}
`);
    });

    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(
      express.static(distPath, {
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('sw.js')) {
            res.setHeader('Service-Worker-Allowed', '/');
            res.setHeader('Cache-Control', 'no-cache');
            res.setHeader('Content-Type', 'application/javascript');
          } else if (filePath.endsWith('manifest.webmanifest')) {
            res.setHeader('Content-Type', 'application/manifest+json');
          }
        },
      })
    );
    app.get('*', (req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NutriTrack Android server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
