import { env } from '../config/env.js';
import { MenuItem } from '../models/MenuItem.js';
import { Offer } from '../models/Offer.js';
import { RestaurantSettings } from '../models/RestaurantSettings.js';

export interface AssistantRecommendation {
  id: string;
  name: string;
  categoryName: string;
  price: number;
  isVeg: boolean;
  spiceLevel: string;
  portionSize: string;
  allergens: string[];
  slug: string;
  reason: string;
}

export interface AssistantResponse {
  mode: 'gemini' | 'rule-based';
  notice: string;
  reply: string;
  recommendations: AssistantRecommendation[];
  activeOffers: Array<{ title: string; description: string }>;
  allergenDisclaimer: string;
}

const ALLERGEN_DISCLAIMER =
  'Allergen note: Kitchen dishes may come into contact with dairy, nuts, gluten, soy, fish, or shellfish. We cannot guarantee any dish is 100% allergen-free, please confirm severe allergies with restaurant staff before ordering.';

function runRuleBasedAssistant(params: {
  message: string;
  budgetMax?: number;
  dietaryPreference?: 'all' | 'veg' | 'non-veg';
  spicePreference?: 'any' | 'mild' | 'medium' | 'hot';
  menuItems: Array<{
    _id: { toString(): string };
    name: string;
    slug: string;
    categoryName: string;
    description: string;
    price: number;
    isVeg: boolean;
    spiceLevel: string;
    portionSize: string;
    ingredients: string[];
    allergens: string[];
    addOns: Array<{ name: string; price: number; isAvailable: boolean }>;
    isChefRecommended: boolean;
    orderCount: number;
  }>;
  offers: Array<{ title: string; description: string }>;
  settings: {
    restaurantName: string;
    address: string;
    phone: string;
    openingHours: string;
    currencySymbol: string;
  };
}): AssistantResponse {
  const lower = params.message.toLowerCase();
  const sym = params.settings.currencySymbol;

  // Answer restaurant hours / address / contact directly from live settings
  if (/\b(hours|open|timing|close|address|location|phone|contact)\b/.test(lower)) {
    return {
      mode: 'rule-based',
      notice: 'Rule-based restaurant assistant active (Gemini API key not configured).',
      reply: `${params.settings.restaurantName} is open ${params.settings.openingHours}. Location: ${params.settings.address}. Desk phone: ${params.settings.phone}.`,
      recommendations: [],
      activeOffers: params.offers,
      allergenDisclaimer: ALLERGEN_DISCLAIMER,
    };
  }

  let filtered = [...params.menuItems];

  const wantsVeg =
    params.dietaryPreference === 'veg' || /\b(veg|vegetarian|paneer|dal|gobi)\b/.test(lower);
  const wantsNonVeg =
    params.dietaryPreference === 'non-veg' ||
    /\b(non-veg|chicken|mutton|meat|lamb|fish|prawn)\b/.test(lower);

  if (wantsVeg && !wantsNonVeg) {
    filtered = filtered.filter((item) => item.isVeg);
  } else if (wantsNonVeg && !wantsVeg) {
    filtered = filtered.filter((item) => !item.isVeg);
  }

  if (params.budgetMax) {
    filtered = filtered.filter((item) => item.price <= params.budgetMax!);
  } else {
    const budgetMatch = lower.match(/(?:under|below|max|budget|within)\s*(?:₹|rs\.?|inr)?\s*(\d+)/);
    if (budgetMatch) {
      const cap = Number(budgetMatch[1]);
      if (Number.isFinite(cap) && cap > 0) {
        filtered = filtered.filter((item) => item.price <= cap);
      }
    }
  }

  if (params.spicePreference && params.spicePreference !== 'any') {
    filtered = filtered.filter((item) => item.spiceLevel === params.spicePreference);
  } else if (/\b(mild|not spicy|less spicy)\b/.test(lower)) {
    filtered = filtered.filter((item) => item.spiceLevel === 'mild' || item.spiceLevel === 'none');
  } else if (/\b(spicy|hot|fiery)\b/.test(lower)) {
    filtered = filtered.filter((item) => item.spiceLevel === 'hot' || item.spiceLevel === 'extra_hot');
  }

  const wantsDessert = /\b(dessert|sweet|gulab|rasmalai|halwa|kheer|kulfi|jalebi|brownie)\b/.test(lower);
  const wantsDrink = /\b(drink|beverage|lassi|coffee|soda|chai|chaas|falooda|milk)\b/.test(lower);
  const wantsBiryani = /\b(biryani|rice|pulao)\b/.test(lower);
  const wantsStarter = /\b(starter|appetizer|snack|tikka|kabab)\b/.test(lower);
  const wantsBread = /\b(naan|roti|paratha|kulcha|bread)\b/.test(lower);
  const wantsChinese = /\b(chinese|noodle|manchurian|schezwan|spring roll|soup)\b/.test(lower);

  const scored = filtered.map((item) => {
    let score = item.isChefRecommended ? 4 : 0;
    score += Math.min(item.orderCount, 20) * 0.2;
    const hay = `${item.name} ${item.categoryName} ${item.description} ${item.ingredients.join(' ')}`.toLowerCase();
    for (const token of lower.split(/\s+/)) {
      if (token.length > 2 && hay.includes(token)) score += 3;
    }
    if (wantsDessert && item.categoryName === 'Desserts') score += 7;
    if (wantsDrink && item.categoryName === 'Beverages') score += 7;
    if (wantsBiryani && item.categoryName.includes('Biryani')) score += 7;
    if (wantsStarter && item.categoryName.includes('Starters')) score += 7;
    if (wantsBread && item.categoryName.includes('Breads')) score += 7;
    if (wantsChinese && item.categoryName.includes('Chinese')) score += 7;
    return { item, score };
  });

  scored.sort((a, b) => b.score - a.score || a.item.price - b.item.price);
  const top = scored.slice(0, 4).map(({ item }) => {
    const addOnNames = item.addOns.filter((a) => a.isAvailable).map((a) => a.name);
    const allergenNote =
      item.allergens.length > 0 ? `Allergens: ${item.allergens.join(', ')}` : 'No primary listed allergens';
    return {
      id: item._id.toString(),
      name: item.name,
      categoryName: item.categoryName,
      price: item.price,
      isVeg: item.isVeg,
      spiceLevel: item.spiceLevel,
      portionSize: item.portionSize || 'Standard',
      allergens: item.allergens || [],
      slug: item.slug,
      reason: `${item.categoryName} • ${item.portionSize || 'Standard'} • ${allergenNote}${
        addOnNames.length > 0 ? ` • Add-ons: ${addOnNames.join(', ')}` : ''
      }`,
    };
  });

  const offersText =
    params.offers.length > 0
      ? ` Active offers: ${params.offers.map((o) => o.title).join('; ')}.`
      : '';

  const reply =
    top.length > 0
      ? `From our live ${params.menuItems.length}-dish kitchen catalog, here are ${top.length} verified matches: ${top
          .map((t) => `${t.name} (${sym}${t.price}, ${t.spiceLevel})`)
          .join(', ')}.${offersText}`
      : `No available dishes matched all of those exact filters right now. Try increasing your budget or clearing spice/dietary filters.${offersText}`;

  return {
    mode: 'rule-based',
    notice: 'Rule-based menu assistant active (Gemini API key not configured).',
    reply,
    recommendations: top,
    activeOffers: params.offers,
    allergenDisclaimer: ALLERGEN_DISCLAIMER,
  };
}

export async function generateFoodAssistantResponse(params: {
  message: string;
  budgetMax?: number;
  dietaryPreference?: 'all' | 'veg' | 'non-veg';
  spicePreference?: 'any' | 'mild' | 'medium' | 'hot';
}): Promise<AssistantResponse> {
  const now = new Date();
  const [menuItems, offers, settings] = await Promise.all([
    MenuItem.find({ isAvailable: true }).lean(),
    Offer.find({ isActive: true, startsAt: { $lte: now }, expiresAt: { $gte: now } })
      .select('title description')
      .lean(),
    RestaurantSettings.findOne().lean(),
  ]);

  const cleanSettings = {
    restaurantName: settings?.restaurantName || 'SmartDine',
    address: settings?.address || 'Restaurant address configured in Admin Settings',
    phone: settings?.phone || 'Restaurant phone configured in Admin Settings',
    openingHours: settings?.openingHours || '11:30 AM – 11:00 PM Daily',
    currencySymbol: settings?.currencySymbol || '₹',
  };
  const cleanOffers = offers.map((o) => ({ title: o.title, description: o.description }));

  if (!env.isGeminiConfigured) {
    return runRuleBasedAssistant({
      ...params,
      menuItems,
      offers: cleanOffers,
      settings: cleanSettings,
    });
  }

  const menuContext = menuItems.map((m) => ({
    id: m._id.toString(),
    name: m.name,
    category: m.categoryName,
    price: m.price,
    portionSize: m.portionSize,
    isVeg: m.isVeg,
    spiceLevel: m.spiceLevel,
    ingredients: m.ingredients,
    allergens: m.allergens,
    addOns: m.addOns.filter((a) => a.isAvailable).map((a) => `${a.name} (+${a.price})`),
    chefRecommended: m.isChefRecommended,
  }));

  const systemPrompt = [
    'You are the SmartDine dining assistant. Answer ONLY using the provided live restaurant menu, settings, and active offers JSON.',
    'STRICT RULES:',
    '1. Never invent dishes, prices, ingredients, allergens, hours, or addresses.',
    '2. Warn about listed allergens and never guarantee any dish is 100% allergen-free; advise consulting restaurant staff for severe allergies.',
    '3. Respect budget, dietary, and spice preferences; suggest full meal combinations (starters, mains, breads, desserts, drinks) or add-ons when asked.',
    '4. Respond concisely in JSON with keys: "reply" (string) and "recommendedIds" (array of up to 4 exact dish IDs from Menu JSON).',
    `Restaurant Info JSON: ${JSON.stringify(cleanSettings)}`,
    `Active Offers JSON: ${JSON.stringify(cleanOffers)}`,
    `Menu JSON: ${JSON.stringify(menuContext)}`,
  ].join('\n');

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      env.GEMINI_MODEL
    )}:generateContent?key=${encodeURIComponent(env.GEMINI_API_KEY)}`;

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: `${systemPrompt}\n\nGuest request: ${params.message}\nFilters: ${JSON.stringify({
                  budgetMax: params.budgetMax,
                  dietaryPreference: params.dietaryPreference,
                  spicePreference: params.spicePreference,
                })}`,
              },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.3,
          responseMimeType: 'application/json',
        },
      }),
    });

    if (!response.ok) {
      throw new Error(`Gemini API HTTP ${response.status}`);
    }

    const payload = (await response.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const parsed = JSON.parse(rawText) as { reply?: string; recommendedIds?: string[] };

    const itemById = new Map(menuItems.map((m) => [m._id.toString(), m]));
    const recommendations: AssistantRecommendation[] = (parsed.recommendedIds || [])
      .map((id) => itemById.get(id))
      .filter((m): m is NonNullable<typeof m> => Boolean(m))
      .slice(0, 4)
      .map((m) => ({
        id: m._id.toString(),
        name: m.name,
        categoryName: m.categoryName,
        price: m.price,
        isVeg: m.isVeg,
        spiceLevel: m.spiceLevel,
        portionSize: m.portionSize || 'Standard',
        allergens: m.allergens || [],
        slug: m.slug,
        reason: `${m.categoryName} • ${cleanSettings.currencySymbol}${m.price} • ${m.portionSize || 'Standard'}`,
      }));

    return {
      mode: 'gemini',
      notice: 'Powered by Gemini grounded in live SmartDine menu data.',
      reply: parsed.reply || 'Here are curated suggestions from our live kitchen menu.',
      recommendations,
      activeOffers: cleanOffers,
      allergenDisclaimer: ALLERGEN_DISCLAIMER,
    };
  } catch (err) {
    console.warn('[Gemini Assistant] Falling back to rule-based assistant:', err);
    const fallback = runRuleBasedAssistant({
      ...params,
      menuItems,
      offers: cleanOffers,
      settings: cleanSettings,
    });
    return {
      ...fallback,
      notice: 'Rule-based menu assistant active (Gemini service temporarily unavailable).',
    };
  }
}
