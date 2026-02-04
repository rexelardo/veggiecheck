import OpenAI from 'openai';

// Lazy-load the OpenAI client to avoid errors when API key is not set
let openaiClient: OpenAI | null = null;

function getOpenAIClient(): OpenAI | null {
  if (!process.env.OPENAI_API_KEY) {
    return null;
  }
  if (!openaiClient) {
    openaiClient = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
    });
  }
  return openaiClient;
}

export type CheckMode = 'vegetarian' | 'kosher';

export interface FoodAnalysisResult {
  success: boolean;
  isFood: boolean;
  productName?: string;
  isVegetarian?: boolean;
  isKosher?: boolean;
  confidence: 'high' | 'medium' | 'low';
  reasoning?: string;
  nonVegIngredients?: string[];
  nonKosherIngredients?: string[];
  warnings?: string[];
  error?: string;
}

const VEGETARIAN_PROMPT = `You are a food product analyzer. Analyze this image of a food package/product.

IMPORTANT RULES:
1. First, determine if this is actually a food product image
2. If it IS a food product, identify the product and determine if it's VEGETARIAN
3. Be thorough - look for hidden non-vegetarian ingredients

NON-VEGETARIAN ingredients to watch for:
- Meat: beef, pork, chicken, turkey, lamb, bacon, ham, sausage, pepperoni, etc.
- Seafood: fish, shrimp, crab, lobster, anchovies, fish sauce, oyster sauce, etc.
- Animal-derived: gelatin, lard, tallow, carmine (red dye from beetles), cochineal, isinglass
- Broths: chicken broth, beef broth, bone broth, fish stock
- Hidden: rennet (in some cheeses), L-cysteine (from feathers/hair), certain omega-3s (from fish)

Respond in this exact JSON format:
{
  "isFood": true/false,
  "productName": "Name of the product (or null if not food)",
  "isVegetarian": true/false/null,
  "confidence": "high"/"medium"/"low",
  "reasoning": "Brief explanation of your determination",
  "nonVegIngredients": ["list", "of", "non-veg", "ingredients", "found"] or [],
  "warnings": ["any", "uncertain", "ingredients", "to", "note"] or []
}

If not a food product, set isFood to false and explain in reasoning.
If you can't determine vegetarian status with certainty, set confidence to "low" and explain.`;

const KOSHER_PROMPT = `You are a food product analyzer specializing in kosher dietary laws. Analyze this image of a food package/product.

IMPORTANT RULES:
1. First, determine if this is actually a food product image
2. If it IS a food product, identify the product and determine if it appears KOSHER
3. Look for kosher certification symbols (OU, OK, Kof-K, Star-K, CRC, etc.)
4. Be thorough - analyze ingredients for kosher compliance

KOSHER RULES TO CHECK:
- No pork or pork derivatives (bacon, ham, lard, gelatin from pigs)
- No shellfish (shrimp, crab, lobster, clams, oysters, etc.)
- No insects or insect-derived ingredients (carmine, cochineal, shellac)
- Fish must have fins and scales (no catfish, shark, eel, etc.)
- No mixing of meat and dairy in the same product
- Look for kosher certification symbols on packaging

NON-KOSHER ingredients to watch for:
- Pork products: bacon, ham, lard, pork gelatin, pancetta, prosciutto
- Shellfish: shrimp, crab, lobster, clam, oyster, mussel, scallop
- Non-kosher additives: carmine (E120), cochineal, shellac, civet
- Non-kosher fish: catfish, shark, swordfish, eel, monkfish
- Meat + dairy combinations in same product

POSITIVE INDICATORS:
- Kosher certification symbols (OU, OK, Kof-K, Star-K, cRc, etc.)
- "Pareve" or "Parve" label (neither meat nor dairy)
- "Kosher" written on package

Respond in this exact JSON format:
{
  "isFood": true/false,
  "productName": "Name of the product (or null if not food)",
  "isKosher": true/false/null,
  "confidence": "high"/"medium"/"low",
  "reasoning": "Brief explanation including any kosher symbols found",
  "nonKosherIngredients": ["list", "of", "non-kosher", "ingredients", "found"] or [],
  "warnings": ["any", "uncertain", "ingredients", "or", "notes"] or []
}

If not a food product, set isFood to false and explain in reasoning.
If no kosher certification is visible, note this in warnings and set confidence appropriately.
If you can't determine kosher status with certainty, set confidence to "low" and explain.`;

export async function analyzeFoodPackage(imageBase64: string, mode: CheckMode = 'vegetarian'): Promise<FoodAnalysisResult> {
  const openai = getOpenAIClient();
  
  if (!openai) {
    return {
      success: false,
      isFood: false,
      confidence: 'low',
      error: 'OpenAI API key not configured. Please add OPENAI_API_KEY to your environment variables.',
    };
  }

  try {
    // Remove data URL prefix if present
    const base64Data = imageBase64.replace(/^data:image\/\w+;base64,/, '');
    
    const prompt = mode === 'kosher' ? KOSHER_PROMPT : VEGETARIAN_PROMPT;
    
    const response = await openai.chat.completions.create({
      model: 'gpt-4o',
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: prompt,
            },
            {
              type: 'image_url',
              image_url: {
                url: `data:image/jpeg;base64,${base64Data}`,
                detail: 'high',
              },
            },
          ],
        },
      ],
      max_tokens: 1000,
    });

    const content = response.choices[0]?.message?.content;
    if (!content) {
      return {
        success: false,
        isFood: false,
        confidence: 'low',
        error: 'No response from AI',
      };
    }

    // Parse the JSON response
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return {
        success: false,
        isFood: false,
        confidence: 'low',
        error: 'Could not parse AI response',
      };
    }

    const parsed = JSON.parse(jsonMatch[0]);
    
    return {
      success: true,
      isFood: parsed.isFood ?? false,
      productName: parsed.productName,
      isVegetarian: parsed.isVegetarian,
      isKosher: parsed.isKosher,
      confidence: parsed.confidence ?? 'low',
      reasoning: parsed.reasoning,
      nonVegIngredients: parsed.nonVegIngredients ?? [],
      nonKosherIngredients: parsed.nonKosherIngredients ?? [],
      warnings: parsed.warnings ?? [],
    };
  } catch (error) {
    console.error('Vision API Error:', error);
    return {
      success: false,
      isFood: false,
      confidence: 'low',
      error: error instanceof Error ? error.message : 'Failed to analyze image',
    };
  }
}

export function isVisionConfigured(): boolean {
  return !!process.env.OPENAI_API_KEY;
}
