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

export interface FoodAnalysisResult {
  success: boolean;
  isFood: boolean;
  productName?: string;
  isVegetarian?: boolean;
  confidence: 'high' | 'medium' | 'low';
  reasoning?: string;
  nonVegIngredients?: string[];
  warnings?: string[];
  error?: string;
}

const ANALYSIS_PROMPT = `You are a food product analyzer. Analyze this image of a food package/product.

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

export async function analyzeFoodPackage(imageBase64: string): Promise<FoodAnalysisResult> {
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
    
    const response = await openai.chat.completions.create({
      model: 'gpt-4o',
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: ANALYSIS_PROMPT,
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
      confidence: parsed.confidence ?? 'low',
      reasoning: parsed.reasoning,
      nonVegIngredients: parsed.nonVegIngredients ?? [],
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
