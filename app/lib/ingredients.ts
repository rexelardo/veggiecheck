// Comprehensive database of non-vegetarian ingredients
// Organized by category for easy maintenance

export const NON_VEGETARIAN_INGREDIENTS: Record<string, string[]> = {
  // Meat & Poultry
  meat: [
    'beef', 'pork', 'lamb', 'mutton', 'veal', 'venison', 'bison', 'buffalo',
    'goat', 'rabbit', 'duck', 'chicken', 'turkey', 'goose', 'quail', 'pheasant',
    'bacon', 'ham', 'prosciutto', 'salami', 'pepperoni', 'chorizo', 'sausage',
    'hot dog', 'frankfurter', 'bratwurst', 'kielbasa', 'mortadella', 'bologna',
    'pastrami', 'corned beef', 'jerky', 'beef jerky', 'pork rinds', 'chicharron',
    'carnitas', 'pulled pork', 'ground beef', 'ground pork', 'ground turkey',
    'meatball', 'meat extract', 'meat broth', 'beef broth', 'chicken broth',
    'bone broth', 'beef stock', 'chicken stock', 'pork stock',
  ],
  
  // Seafood
  seafood: [
    'fish', 'salmon', 'tuna', 'cod', 'tilapia', 'halibut', 'trout', 'bass',
    'mackerel', 'sardine', 'anchovy', 'anchovies', 'herring', 'carp', 'catfish',
    'snapper', 'grouper', 'mahi mahi', 'swordfish', 'shark', 'eel', 'caviar',
    'roe', 'fish roe', 'tobiko', 'ikura', 'fish sauce', 'fish oil', 'fish extract',
    'fish gelatin', 'fish paste', 'fish meal', 'shrimp', 'prawn', 'crab', 'lobster',
    'crawfish', 'crayfish', 'scallop', 'oyster', 'mussel', 'clam', 'squid',
    'calamari', 'octopus', 'abalone', 'sea cucumber', 'sea urchin', 'shellfish',
    'crustacean', 'surimi', 'crab stick', 'krill', 'krill oil', 'bonito',
    'bonito flakes', 'katsuobushi', 'dashi', 'fish dashi', 'worcestershire',
    'worcestershire sauce', 'caesar dressing', 'nam pla', 'nuoc mam',
  ],
  
  // Animal-derived additives
  additives: [
    'gelatin', 'gelatine', 'animal gelatin', 'pork gelatin', 'beef gelatin',
    'collagen', 'animal collagen', 'isinglass', 'lard', 'tallow', 'suet',
    'dripping', 'schmaltz', 'animal fat', 'animal shortening',
    'carmine', 'cochineal', 'e120', 'carminic acid', 'natural red 4',
    'l-cysteine', 'e920', 'shellac', 'e904', 'castoreum',
    'animal rennet', 'rennet', 'animal enzymes', 'lipase',
    'pepsin', 'animal-derived vitamin d3', 'lanolin',
    'oleic acid', 'stearic acid', 'animal glycerin', 'animal glycerine',
  ],
  
  // Hidden meat ingredients
  hidden: [
    'natural flavors', // often contains meat derivatives (flagged as uncertain)
    'animal stock', 'meat stock', 'bone char', 'animal char',
    'aspic', 'head cheese', 'blood sausage', 'black pudding', 'blood',
    'liver', 'kidney', 'heart', 'tongue', 'tripe', 'sweetbread', 'offal',
    'giblet', 'gizzard', 'marrow', 'bone marrow', 'oxtail',
  ],
};

// Flatten all non-vegetarian ingredients into a single array
export const ALL_NON_VEG = Object.values(NON_VEGETARIAN_INGREDIENTS).flat();

// Ingredients that need special attention (may or may not be vegetarian)
export const UNCERTAIN_INGREDIENTS = [
  'natural flavors', 'natural flavor', 'natural flavoring',
  'mono and diglycerides', 'monoglycerides', 'diglycerides',
  'glycerin', 'glycerine', 'glycerol',
  'vitamin d3', 'cholecalciferol',
  'stearic acid', 'magnesium stearate',
  'oleic acid',
  'enzymes', 'enzyme',
  'lecithin', // usually soy but can be animal
  'confectioner\'s glaze', 'shellac glaze',
  'l-cysteine',
  'carmine', 'cochineal', 'natural red',
  'bone char sugar', 'refined sugar',
];

export interface IngredientCheckResult {
  isVegetarian: boolean;
  confidence: 'high' | 'medium' | 'low';
  nonVegFound: string[];
  uncertainFound: string[];
  allIngredients: string[];
}

/**
 * Check if an ingredient list is vegetarian
 */
export function checkIngredients(ingredientText: string): IngredientCheckResult {
  // Clean and normalize the input
  const cleaned = ingredientText
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ') // Remove parenthetical notes but keep content
    .replace(/[^\w\s,]/g, ' ') // Remove special chars except commas
    .replace(/\s+/g, ' ')
    .trim();
  
  // Split into individual ingredients
  const ingredients = cleaned
    .split(/[,;]/)
    .map(i => i.trim())
    .filter(i => i.length > 0);
  
  const nonVegFound: string[] = [];
  const uncertainFound: string[] = [];
  
  // Check each ingredient
  for (const ingredient of ingredients) {
    // Check against non-vegetarian list
    for (const nonVeg of ALL_NON_VEG) {
      if (ingredient.includes(nonVeg) || 
          new RegExp(`\\b${nonVeg}\\b`, 'i').test(ingredient)) {
        if (!nonVegFound.includes(nonVeg)) {
          nonVegFound.push(nonVeg);
        }
      }
    }
    
    // Check against uncertain list
    for (const uncertain of UNCERTAIN_INGREDIENTS) {
      if (ingredient.includes(uncertain) ||
          new RegExp(`\\b${uncertain}\\b`, 'i').test(ingredient)) {
        if (!uncertainFound.includes(uncertain)) {
          uncertainFound.push(uncertain);
        }
      }
    }
  }
  
  // Determine result
  const isVegetarian = nonVegFound.length === 0;
  let confidence: 'high' | 'medium' | 'low' = 'high';
  
  if (nonVegFound.length > 0) {
    confidence = 'high'; // High confidence it's NOT vegetarian
  } else if (uncertainFound.length > 0) {
    confidence = 'medium'; // Some uncertainty
  } else if (ingredients.length < 3) {
    confidence = 'low'; // Too few ingredients to be sure
  }
  
  return {
    isVegetarian,
    confidence,
    nonVegFound,
    uncertainFound,
    allIngredients: ingredients,
  };
}

// Sample products for demo
export const SAMPLE_PRODUCTS = [
  {
    name: "Organic Tomato Soup",
    ingredients: "Water, Organic Tomatoes, Organic Onions, Organic Celery, Sea Salt, Organic Garlic, Organic Black Pepper",
  },
  {
    name: "Classic Chicken Noodle",
    ingredients: "Water, Enriched Egg Noodles (Wheat Flour, Eggs), Chicken Meat, Carrots, Celery, Chicken Fat, Salt, Chicken Broth, Modified Corn Starch",
  },
  {
    name: "Gummy Bears",
    ingredients: "Corn Syrup, Sugar, Gelatin, Citric Acid, Natural and Artificial Flavors, Carnauba Wax, Confectioner's Glaze",
  },
  {
    name: "Veggie Chips",
    ingredients: "Potatoes, Vegetable Oil (Sunflower, Safflower), Spinach Powder, Tomato Paste, Salt, Beet Powder, Natural Flavors",
  },
  {
    name: "Caesar Salad Kit",
    ingredients: "Romaine Lettuce, Caesar Dressing (Soybean Oil, Water, Parmesan Cheese, Anchovies, Egg Yolk, Garlic), Croutons, Parmesan Cheese",
  },
];
