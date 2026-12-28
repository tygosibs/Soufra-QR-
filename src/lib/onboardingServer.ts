import { GoogleGenAI } from '@google/genai';

const SUPER_ADMIN_EMAIL = 'tygosibs@gmail.com';
const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export interface OnboardingServerEnv {
  supabaseUrl?: string;
  supabaseAnonKey?: string;
  supabaseServiceRoleKey?: string;
  geminiApiKey?: string;
}

export interface OnboardingHandlerResult {
  status: number;
  body: Record<string, unknown>;
}

async function verifySuperAdminBearer(
  env: OnboardingServerEnv,
  bearerToken?: string,
): Promise<{ ok: true; email: string } | { ok: false; status: number; error: string }> {
  if (!env.supabaseUrl || !env.supabaseAnonKey) {
    return {
      ok: false,
      status: 503,
      error: 'Supabase is not configured on the server.',
    };
  }
  if (!bearerToken) {
    return {
      ok: false,
      status: 401,
      error: 'Authentication required. Please sign in as Super Admin.',
    };
  }
  try {
    const res = await fetch(`${env.supabaseUrl}/auth/v1/user`, {
      headers: {
        Authorization: `Bearer ${bearerToken}`,
        apikey: env.supabaseAnonKey,
      },
    });
    if (!res.ok) {
      return {
        ok: false,
        status: 401,
        error: 'Invalid or expired session token.',
      };
    }
    const user = (await res.json()) as { email?: string };
    const email = String(user.email || '').trim().toLowerCase();
    if (email !== SUPER_ADMIN_EMAIL) {
      return {
        ok: false,
        status: 403,
        error: 'Forbidden: Super Admin access required.',
      };
    }
    return { ok: true, email };
  } catch {
    return {
      ok: false,
      status: 502,
      error: 'Unable to verify authentication token with Supabase.',
    };
  }
}

const PARSED_MENU_SCHEMA = {
  type: 'object',
  properties: {
    categories: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          key: { type: 'string' },
          nameAr: { type: 'string' },
          nameEn: { type: 'string' },
        },
        required: ['key', 'nameAr', 'nameEn'],
      },
    },
    menuItems: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          nameAr: { type: 'string' },
          nameEn: { type: 'string' },
          descriptionAr: { type: 'string' },
          descriptionEn: { type: 'string' },
          categoryKey: { type: 'string' },
          basePrice: { type: 'number' },
          stationKey: { type: 'string' },
          sizes: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                nameAr: { type: 'string' },
                nameEn: { type: 'string' },
                price: { type: 'number' },
              },
              required: ['nameAr', 'nameEn', 'price'],
            },
          },
        },
        required: ['nameAr', 'nameEn', 'categoryKey', 'basePrice', 'stationKey'],
      },
    },
    rawMaterials: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          sku: { type: 'string' },
          nameAr: { type: 'string' },
          nameEn: { type: 'string' },
          baseUnit: { type: 'string' },
          estimatedUnitCost: { type: 'number' },
          defaultStationKey: { type: 'string' },
          parLevel: { type: 'number' },
        },
        required: ['sku', 'nameAr', 'nameEn', 'baseUnit', 'estimatedUnitCost'],
      },
    },
    subRecipes: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          key: { type: 'string' },
          nameAr: { type: 'string' },
          nameEn: { type: 'string' },
          outputUnit: { type: 'string' },
          outputQty: { type: 'number' },
          yieldPct: { type: 'number' },
          prepStationKey: { type: 'string' },
          ingredients: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                rawMaterialSku: { type: 'string' },
                nameAr: { type: 'string' },
                qty: { type: 'number' },
                unit: { type: 'string' },
              },
              required: ['rawMaterialSku', 'nameAr', 'qty', 'unit'],
            },
          },
        },
        required: ['key', 'nameAr', 'nameEn', 'outputUnit', 'outputQty', 'yieldPct', 'ingredients'],
      },
    },
    itemRecipes: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          menuItemNameEn: { type: 'string' },
          menuItemNameAr: { type: 'string' },
          targetFoodCostPct: { type: 'number' },
          prepTimeMinutes: { type: 'number' },
          lines: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                refType: { type: 'string' },
                refKey: { type: 'string' },
                nameAr: { type: 'string' },
                qty: { type: 'number' },
                unit: { type: 'string' },
                wastePct: { type: 'number' },
              },
              required: ['refType', 'refKey', 'nameAr', 'qty', 'unit', 'wastePct'],
            },
          },
        },
        required: ['menuItemNameEn', 'menuItemNameAr', 'lines'],
      },
    },
  },
  required: ['categories', 'menuItems', 'rawMaterials', 'subRecipes', 'itemRecipes'],
};

export async function handleOnboardingParseMenuRequest(
  env: OnboardingServerEnv,
  rawBody: unknown,
  bearerToken?: string,
): Promise<OnboardingHandlerResult> {
  const auth = await verifySuperAdminBearer(env, bearerToken);
  if (!auth.ok) {
    return { status: auth.status, body: { ok: false, error: auth.error } };
  }

  const apiKey =
    env.geminiApiKey || (typeof process !== 'undefined' ? process.env?.GEMINI_API_KEY : undefined);
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return {
      status: 503,
      body: {
        ok: false,
        code: 'missing_gemini_key',
        error: 'GEMINI_API_KEY is not configured on the server.',
      },
    };
  }

  const body = (rawBody || {}) as {
    menuText?: string;
    fileBase64?: string;
    fileMimeType?: string;
    restaurantContext?: {
      nameAr?: string;
      nameEn?: string;
      facilityType?: string;
      currency?: string;
      kitchenMode?: string;
      stations?: string[];
      notes?: string;
    };
  };

  const menuText = typeof body.menuText === 'string' ? body.menuText.trim().slice(0, 60000) : '';
  const fileBase64 = typeof body.fileBase64 === 'string' ? body.fileBase64.trim() : '';
  const fileMimeType = typeof body.fileMimeType === 'string' ? body.fileMimeType.trim().toLowerCase() : '';

  if (!menuText && !fileBase64) {
    return {
      status: 400,
      body: { ok: false, error: 'Please upload a PDF/image menu or paste menu text.' },
    };
  }

  if (fileBase64 && !ALLOWED_MIME_TYPES.has(fileMimeType)) {
    return {
      status: 400,
      body: {
        ok: false,
        error: 'Unsupported file type. Upload PDF, JPEG, PNG, or WEBP.',
      },
    };
  }

  if (fileBase64 && fileBase64.length > 10_000_000) {
    return {
      status: 413,
      body: { ok: false, error: 'Menu file is too large. Please keep it under 7MB.' },
    };
  }

  const ctx = body.restaurantContext || {};
  const allowedStations = Array.isArray(ctx.stations) && ctx.stations.length > 0
    ? ctx.stations.join(', ')
    : 'kitchen, grill, bar, pastry, shisha';

  const systemPrompt = [
    'You are an executive hospitality F&B chef and cost controller setting up a new venue in TYGOS Hospitality Ecosystem.',
    `Venue: ${ctx.nameAr || ''} / ${ctx.nameEn || ''} (${ctx.facilityType || 'restaurant_cafe'}). Currency: ${ctx.currency || 'EGP'}.`,
    `Kitchen mode: ${ctx.kitchenMode || 'prep_and_operating'}.`,
    `Available prep stationKey values (STRICTLY use one of these): ${allowedStations}. Route shisha/hookah/tobacco items to "shisha" if available, drinks/coffee/juices to "bar", grills/charcoal to "grill", desserts/cakes/bakery to "pastry", hot dishes/appetizers to "kitchen".`,
    ctx.notes ? `Additional Owner Q&A Notes: ${ctx.notes}` : '',
    'Extract ALL categories and menu items from the attached menu file/text with accurate Arabic and English names and exact prices.',
    'Also generate realistic, global-standard culinary specs:',
    '1. rawMaterials: clean base raw ingredients with short uppercase SKU (e.g. RAW-CHKN, RAW-BEEF, RAW-TOM, RAW-MOZZ, RAW-COFFEE, RAW-MILK, RAW-TOBACCO), baseUnit strictly one of: kg, g, l, ml, pcs.',
    '2. subRecipes: global-standard prep kitchen sub-recipes needed for these dishes (marinades, signature sauces, pizza dough, garlic dip, simple syrup, shisha fruit mix) with realistic outputUnit, outputQty, yieldPct (75-98), and raw material lines.',
    '3. itemRecipes: BOM recipes for each extracted menu item referencing either refType "raw" (matching rawMaterials.sku) or refType "sub_recipe" (matching subRecipes.key), with realistic portion quantities, units (g/ml/pcs), and wastePct (0-18).',
    'Return valid JSON matching the exact schema requested. Do not include markdown fences.',
  ]
    .filter(Boolean)
    .join('\n');

  const inputParts: Array<Record<string, unknown>> = [{ type: 'text', text: systemPrompt }];
  if (fileBase64 && fileMimeType) {
    if (fileMimeType === 'application/pdf') {
      inputParts.push({ type: 'document', data: fileBase64, mime_type: 'application/pdf' });
    } else {
      inputParts.push({ type: 'image', data: fileBase64, mime_type: fileMimeType });
    }
  }
  if (menuText) {
    inputParts.push({ type: 'text', text: `MENU TEXT:\n${menuText}` });
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: inputParts as unknown as string,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: PARSED_MENU_SCHEMA,
      },
      store: false,
    });

    const rawOutput = String(interaction.output_text || '').trim();
    if (!rawOutput) {
      return {
        status: 502,
        body: { ok: false, error: 'Gemini returned an empty extraction response.' },
      };
    }

    const cleaned = rawOutput.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
    const parsed = JSON.parse(cleaned);
    return {
      status: 200,
      body: { ok: true, data: parsed },
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to parse menu with Gemini.';
    return {
      status: 502,
      body: { ok: false, error: message },
    };
  }
}

export async function handleOnboardingProvisionOwnerRequest(
  env: OnboardingServerEnv,
  rawBody: unknown,
  bearerToken?: string,
): Promise<OnboardingHandlerResult> {
  const auth = await verifySuperAdminBearer(env, bearerToken);
  if (!auth.ok) {
    return { status: auth.status, body: { ok: false, error: auth.error } };
  }

  const body = (rawBody || {}) as {
    email?: string;
    password?: string;
    fullName?: string;
    phone?: string;
  };
  const email = String(body.email || '').trim().toLowerCase();
  const password = String(body.password || '');
  const fullName = String(body.fullName || '').trim() || 'Restaurant Owner';
  const phone = String(body.phone || '').trim();

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { status: 400, body: { ok: false, error: 'Please provide a valid owner email address.' } };
  }
  if (password.length < 8) {
    return { status: 400, body: { ok: false, error: 'Password must be at least 8 characters.' } };
  }

  if (!env.supabaseServiceRoleKey || !env.supabaseUrl) {
    return {
      status: 200,
      body: {
        ok: false,
        code: 'needs_service_role_key',
        message:
          'SUPABASE_SERVICE_ROLE_KEY is not configured on the server. Workspace will be created locally/cloud and you can invite the owner manually in Supabase Auth.',
      },
    };
  }

  try {
    const res = await fetch(`${env.supabaseUrl}/auth/v1/admin/users`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.supabaseServiceRoleKey}`,
        apikey: env.supabaseServiceRoleKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        email,
        password,
        email_confirm: true,
        user_metadata: {
          full_name: fullName,
          phone,
          role: 'owner',
        },
      }),
    });

    const data = (await res.json()) as { id?: string; msg?: string; message?: string; error?: string };
    if (!res.ok) {
      return {
        status: res.status >= 400 && res.status < 600 ? res.status : 400,
        body: {
          ok: false,
          error: data.msg || data.message || data.error || 'Failed to create owner auth account.',
        },
      };
    }

    return {
      status: 200,
      body: {
        ok: true,
        userId: data.id || null,
        email,
      },
    };
  } catch (err) {
    return {
      status: 502,
      body: {
        ok: false,
        error: err instanceof Error ? err.message : 'Unable to reach Supabase Admin Auth API.',
      },
    };
  }
}
