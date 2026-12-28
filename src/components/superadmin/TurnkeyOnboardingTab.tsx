import { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  FileUp,
  KeyRound,
  Loader2,
  MessageCircle,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Store,
  Trash2,
  Wand2,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { useTygos } from '../../contexts/TygosContext';
import { supabase } from '../../lib/supabaseClient';
import {
  buildMenuCsvTemplate,
  formatSpreadsheetAsMenuText,
} from '../../lib/spreadsheetMenuParser';
import { buildWhatsAppShareUrl } from '../../lib/thermalPrinter';
import type { FacilityType } from '../../types/soufra';
import type {
  MeasureUnit,
  TygosInventoryItem,
  TygosOperatingBlueprint,
  TygosRecipe,
  TygosSubRecipe,
} from '../../types/tygos';

interface ExtractedCategory {
  key: string;
  nameAr: string;
  nameEn: string;
}

interface ExtractedMenuItem {
  nameAr: string;
  nameEn: string;
  descriptionAr?: string;
  descriptionEn?: string;
  categoryKey: string;
  basePrice: number;
  stationKey: string;
  sizes?: Array<{ nameAr: string; nameEn: string; price: number }>;
}

interface ExtractedRawMaterial {
  sku: string;
  nameAr: string;
  nameEn: string;
  baseUnit: string;
  estimatedUnitCost: number;
  defaultStationKey?: string;
  parLevel?: number;
}

interface ExtractedSubRecipe {
  key: string;
  nameAr: string;
  nameEn: string;
  outputUnit: string;
  outputQty: number;
  yieldPct: number;
  prepStationKey?: string;
  ingredients: Array<{ rawMaterialSku: string; nameAr: string; qty: number; unit: string }>;
}

interface ExtractedItemRecipe {
  menuItemNameEn: string;
  menuItemNameAr: string;
  targetFoodCostPct?: number;
  prepTimeMinutes?: number;
  lines: Array<{
    refType: string;
    refKey: string;
    nameAr: string;
    qty: number;
    unit: string;
    wastePct: number;
  }>;
}

interface ExtractedBundle {
  categories: ExtractedCategory[];
  menuItems: ExtractedMenuItem[];
  rawMaterials: ExtractedRawMaterial[];
  subRecipes: ExtractedSubRecipe[];
  itemRecipes: ExtractedItemRecipe[];
}

function generateStrongPassword(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789!@#$%';
  let out = 'Ty!';
  for (let i = 0; i < 9; i += 1) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function normalizeUnit(u: string): MeasureUnit {
  const low = (u || '').trim().toLowerCase();
  if (low === 'kg' || low === 'g' || low === 'l' || low === 'ml' || low === 'pcs') {
    return low;
  }
  if (low.includes('gram') || low === 'جم' || low === 'غ') return 'g';
  if (low.includes('kilo') || low === 'كجم') return 'kg';
  if (low.includes('liter') || low === 'لتر') return 'l';
  if (low.includes('ml') || low === 'مل') return 'ml';
  return 'pcs';
}

function slugifyName(val: string): string {
  return val
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}

const STATION_PRESETS = [
  { key: 'kitchen', ar: 'المطبخ الرئيسي', en: 'Main Kitchen', color: '#D97706', type: 'prep' as const },
  { key: 'grill', ar: 'الجريل والمشويات', en: 'Grill & Charcoal', color: '#DC2626', type: 'prep' as const },
  { key: 'bar', ar: 'البار والمشروبات', en: 'Bar & Espresso', color: '#0284C7', type: 'prep' as const },
  { key: 'pastry', ar: 'الحلواني والمخبوزات', en: 'Pastry & Bakery', color: '#9333EA', type: 'prep' as const },
  { key: 'shisha', ar: 'شاشة الشيشة', en: 'Shisha Station', color: '#EA580C', type: 'prep' as const },
  { key: 'captain', ar: 'شاشة الكابتن', en: 'Captain / Pass', color: '#2563EB', type: 'captain' as const },
  { key: 'cashier', ar: 'شاشة الكاشير', en: 'Cashier POS', color: '#059669', type: 'cashier' as const },
];

export function TurnkeyOnboardingTab({
  onOpenRestaurant,
}: {
  onOpenRestaurant?: (restaurantId: string) => void;
}) {
  const { lang, createRestaurant, seedTurnkeyVenueAssets } = useApp();
  const { seedTurnkeyCostingBundle } = useTygos();
  const isEn = lang === 'en';

  // Step 1: Owner & Venue Identity
  const [ownerName, setOwnerName] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [ownerPhone, setOwnerPhone] = useState('');
  const [ownerPassword, setOwnerPassword] = useState(() => generateStrongPassword());
  const [nameAr, setNameAr] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [slug, setSlug] = useState('');
  const [facilityType, setFacilityType] = useState<FacilityType>('restaurant_cafe');
  const [currency, setCurrency] = useState('EGP');
  const [branchCount, setBranchCount] = useState<1 | 2 | 3>(1);

  // Step 2: Architecture, Tables & Stations (incl. Shisha)
  const [indoorCount, setIndoorCount] = useState(12);
  const [outdoorCount, setOutdoorCount] = useState(6);
  const [vipCount, setVipCount] = useState(2);
  const [kitchenMode, setKitchenMode] = useState<
    'single_kitchen' | 'prep_and_operating' | 'central_kitchen'
  >('prep_and_operating');
  const [selectedStations, setSelectedStations] = useState<string[]>([
    'kitchen',
    'grill',
    'bar',
    'shisha',
    'captain',
    'cashier',
  ]);
  const [qaNotes, setQaNotes] = useState('');

  // Step 3: PDF / Image / Text Menu Upload & Gemini AI Extraction
  const [menuText, setMenuText] = useState('');
  const [uploadedFileName, setUploadedFileName] = useState('');
  const [uploadedMime, setUploadedMime] = useState('');
  const [uploadedBase64, setUploadedBase64] = useState('');
  const [extracting, setExtracting] = useState(false);
  const [extractError, setExtractError] = useState('');
  const [extracted, setExtracted] = useState<ExtractedBundle | null>(null);

  // Step 4: Provisioning & Handover Credentials
  const [provisioning, setProvisioning] = useState(false);
  const [provisionError, setProvisionError] = useState('');
  const [copiedKey, setCopiedKey] = useState('');
  const [handover, setHandover] = useState<{
    restaurantId: string;
    restaurantName: string;
    slug: string;
    email: string;
    password: string;
    authProvisioned: boolean;
    authNotice?: string;
    stats: {
      tables: number;
      stations: number;
      categories: number;
      items: number;
      rawMaterials: number;
      subRecipes: number;
      recipes: number;
    };
  } | null>(null);

  const toggleStation = (key: string) => {
    setSelectedStations((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
  };

  const handleDownloadCsvTemplate = () => {
    const csv = buildMenuCsvTemplate(isEn);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = isEn ? 'tygos-menu-template.csv' : 'tygos-menu-template-ar.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 7 * 1024 * 1024) {
      setExtractError(
        isEn
          ? 'File exceeds 7MB limit. Please compress the file or paste text.'
          : 'حجم الملف أكبر من 7 ميجا. اضغط الملف أو الصق نص القائمة.',
      );
      return;
    }
    setExtractError('');
    setUploadedFileName(file.name);

    const ext = file.name.toLowerCase().split('.').pop() || '';
    const isTextSpreadsheet =
      ext === 'csv' ||
      ext === 'tsv' ||
      ext === 'txt' ||
      file.type.startsWith('text/');

    if (isTextSpreadsheet) {
      setUploadedBase64('');
      setUploadedMime('text/plain');
      const reader = new FileReader();
      reader.onload = () => {
        const raw = String(reader.result || '');
        const parsed =
          ext === 'csv' || ext === 'tsv' ? formatSpreadsheetAsMenuText(raw) : raw.trim();
        setMenuText(parsed);
      };
      reader.readAsText(file, 'utf-8');
      return;
    }

    setUploadedMime(file.type || 'application/pdf');
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      setUploadedBase64(base64);
    };
    reader.readAsDataURL(file);
  };

  const copyText = (key: string, value: string) => {
    void navigator.clipboard?.writeText(value);
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(''), 1800);
  };

  const getBearerToken = async (): Promise<string | undefined> => {
    if (!supabase) return undefined;
    try {
      const { data } = await supabase.auth.getSession();
      return data.session?.access_token;
    } catch {
      return undefined;
    }
  };

  const handleExtractMenu = async () => {
    if (!uploadedBase64 && !menuText.trim()) {
      setExtractError(
        isEn
          ? 'Upload a PDF/image menu or paste menu items text first.'
          : 'ارفع ملف PDF / صورة المنيو أو الصق نص الأصناف أولاً.',
      );
      return;
    }
    setExtracting(true);
    setExtractError('');
    try {
      const token = await getBearerToken();
      const res = await fetch('/api/onboarding/parse-menu', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          menuText: menuText.trim() || undefined,
          fileBase64: uploadedBase64 || undefined,
          fileMimeType: uploadedMime || undefined,
          restaurantContext: {
            nameAr: nameAr.trim(),
            nameEn: nameEn.trim(),
            facilityType,
            currency,
            kitchenMode,
            stations: selectedStations.filter((k) => k !== 'captain' && k !== 'cashier'),
            notes: qaNotes.trim(),
          },
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string; data?: ExtractedBundle };
      if (!res.ok || !json.ok || !json.data) {
        setExtractError(
          json.error || (isEn ? 'Failed to extract menu from AI.' : 'تعذّر تحليل المنيو عبر الذكاء الاصطناعي.'),
        );
        return;
      }
      setExtracted(json.data);
    } catch (err) {
      setExtractError(
        err instanceof Error ? err.message : isEn ? 'Network error.' : 'خطأ في الاتصال بالسيرفر.',
      );
    } finally {
      setExtracting(false);
    }
  };

  const handleProvisionAll = async () => {
    const cleanEmail = ownerEmail.trim().toLowerCase();
    const cleanNameAr = nameAr.trim() || nameEn.trim();
    const cleanNameEn = nameEn.trim() || nameAr.trim();
    const cleanSlug = slugifyName(slug || cleanNameEn || `venue-${Date.now()}`);

    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setProvisionError(
        isEn ? 'Please enter a valid owner email address.' : 'يرجى إدخال بريد إلكتروني صحيح لمالك المطعم.',
      );
      return;
    }
    if (ownerPassword.length < 8) {
      setProvisionError(
        isEn ? 'Password must be at least 8 characters.' : 'كلمة السر يجب ألا تقل عن 8 أحرف.',
      );
      return;
    }
    if (!cleanNameAr) {
      setProvisionError(isEn ? 'Enter the restaurant name.' : 'يرجى كتابة اسم المطعم.');
      return;
    }

    setProvisioning(true);
    setProvisionError('');
    try {
      // 1. Try creating Supabase Auth Owner account via secure server Admin endpoint
      const token = await getBearerToken();
      let authProvisioned = false;
      let authNotice: string | undefined;
      try {
        const authRes = await fetch('/api/onboarding/provision-owner', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({
            email: cleanEmail,
            password: ownerPassword,
            fullName: ownerName.trim() || cleanNameAr,
            phone: ownerPhone.trim(),
          }),
        });
        const authJson = (await authRes.json()) as {
          ok?: boolean;
          code?: string;
          message?: string;
          error?: string;
        };
        if (authJson.ok) {
          authProvisioned = true;
        } else if (authJson.code === 'needs_service_role_key') {
          authNotice = isEn
            ? 'Workspace created! To auto-create Auth login accounts, add SUPABASE_SERVICE_ROLE_KEY in Secrets, or invite this email manually in Supabase Auth.'
            : 'تم إنشاء المنشأة بالكامل! لتفعيل إنشاء حساب الدخول تلقائياً أضف SUPABASE_SERVICE_ROLE_KEY في الإعدادات السرية، أو قم بدعوة الإيميل يدوياً من لوحة Supabase.';
        } else {
          authNotice = authJson.error || authJson.message;
        }
      } catch {
        authNotice = isEn
          ? 'Could not reach owner provisioning route; invite owner email manually in Supabase Auth.'
          : 'تعذّر الوصول لمسار إنشاء حساب المالك؛ يمكنك دعوته يدوياً من Supabase Auth.';
      }

      // 2. Create restaurant workspace
      const created = createRestaurant({
        nameAr: cleanNameAr,
        nameEn: cleanNameEn,
        slug: cleanSlug,
        ownerName: ownerName.trim() || cleanNameAr,
        ownerPhone: ownerPhone.trim(),
        ownerEmail: cleanEmail,
        whatsappNumber: ownerPhone.trim(),
        activeTheme: 'royal-bistro',
        facilityType,
        mainBranchNameAr: branchCount > 1 ? 'الفرع الرئيسي' : cleanNameAr,
        mainBranchNameEn: branchCount > 1 ? 'Main Branch' : cleanNameEn,
      });

      // 3. Seed Stations (incl. Shisha), Halls (Indoor/Outdoor/VIP), Tables, Categories, Menu Items
      const stationsPayload = STATION_PRESETS.filter((p) => selectedStations.includes(p.key)).map(
        (p) => ({
          stationKey: p.key,
          nameAr: p.ar,
          nameEn: p.en,
          color: p.color,
          screenType: p.type,
        }),
      );
      if (stationsPayload.length === 0) {
        stationsPayload.push({
          stationKey: 'kitchen',
          nameAr: 'المطبخ الرئيسي',
          nameEn: 'Main Kitchen',
          color: '#D97706',
          screenType: 'prep',
        });
      }

      const hallsPayload = [
        { nameAr: 'الصالة الداخلية', nameEn: 'Indoor Hall', hallType: 'indoor' as const, prefix: 'IN-', tableCount: Math.max(0, indoorCount), seatsPerTable: 4 },
        { nameAr: 'الأوت دور / التراس', nameEn: 'Outdoor Terrace', hallType: 'outdoor' as const, prefix: 'OUT-', tableCount: Math.max(0, outdoorCount), seatsPerTable: 4 },
        { nameAr: 'صالة VIP', nameEn: 'VIP Lounge', hallType: 'vip' as const, prefix: 'VIP-', tableCount: Math.max(0, vipCount), seatsPerTable: 6 },
      ].filter((h) => h.tableCount > 0);

      const categoriesPayload = extracted?.categories?.length
        ? extracted.categories
        : [{ key: 'main', nameAr: 'الأطباق الرئيسية', nameEn: 'Main Dishes' }];

      const menuItemsPayload = extracted?.menuItems?.length
        ? extracted.menuItems
        : [];

      const { createdItems } = seedTurnkeyVenueAssets({
        restaurantId: created.id,
        stations: stationsPayload,
        halls: hallsPayload,
        categories: categoriesPayload,
        menuItems: menuItemsPayload,
      });

      // 4. Seed Operating Blueprint V2, Inventory Raw Materials, Prep Sub-Recipes, Item BOM Recipes
      const nowSuffix = Date.now().toString().slice(-5);
      const nowIso = new Date().toISOString();
      const skuToInvId = new Map<string, string>();
      const inventoryItems: TygosInventoryItem[] = (extracted?.rawMaterials || []).map((rm, idx) => {
        const id = `inv_tk_${nowSuffix}_${idx}`;
        const estCost = Math.max(0.1, Number(rm.estimatedUnitCost) || 1);
        skuToInvId.set(rm.sku, id);
        return {
          id,
          restaurantId: created.id,
          sku: rm.sku,
          nameAr: rm.nameAr,
          nameEn: rm.nameEn,
          category: rm.defaultStationKey || 'kitchen',
          baseUnit: normalizeUnit(rm.baseUnit),
          warehouseId: `wh_main_${created.id}`,
          currentStock: Math.max(20, rm.parLevel || 50),
          minStockAlert: Math.max(5, Math.round((rm.parLevel || 50) * 0.2)),
          weightedAvgCost: estCost,
          lastPurchaseCost: estCost,
          wastePercentDefault: 5,
          updatedAt: nowIso,
        };
      });

      // Also create inventory output items for each prep Sub-Recipe so recipes can reference them cleanly
      const subKeyToOutputId = new Map<string, string>();
      const subRecipes: TygosSubRecipe[] = (extracted?.subRecipes || []).map((sr, idx) => {
        const outInvId = `inv_sr_${nowSuffix}_${idx}`;
        subKeyToOutputId.set(sr.key, outInvId);
        inventoryItems.push({
          id: outInvId,
          restaurantId: created.id,
          sku: `PREP-${sr.key.toUpperCase().slice(0, 10)}`,
          nameAr: `${sr.nameAr} (تحضير)`,
          nameEn: `${sr.nameEn} (Prep)`,
          category: 'prep_sub_recipe',
          baseUnit: normalizeUnit(sr.outputUnit),
          warehouseId: `wh_prep_${created.id}`,
          currentStock: Math.max(5, sr.outputQty || 10),
          minStockAlert: 2,
          weightedAvgCost: 15,
          lastPurchaseCost: 15,
          wastePercentDefault: Math.max(0, 100 - (sr.yieldPct || 90)),
          updatedAt: nowIso,
        });
        return {
          id: `sr_tk_${nowSuffix}_${idx}`,
          restaurantId: created.id,
          nameAr: sr.nameAr,
          nameEn: sr.nameEn,
          outputItemId: outInvId,
          outputQty: Math.max(0.5, Number(sr.outputQty) || 1),
          outputUnit: normalizeUnit(sr.outputUnit),
          yieldPercent: Math.min(100, Math.max(50, Number(sr.yieldPct) || 90)),
          mode: kitchenMode === 'single_kitchen' ? 'backflushing' : 'production_orders',
          ingredients: (sr.ingredients || [])
            .map((line) => {
              const invId = skuToInvId.get(line.rawMaterialSku);
              if (!invId) return null;
              return {
                inventoryItemId: invId,
                quantity: Math.max(0.1, Number(line.qty) || 1),
                unit: normalizeUnit(line.unit),
                wastePercent: 5,
              };
            })
            .filter(Boolean) as TygosSubRecipe['ingredients'],
          updatedAt: nowIso,
        };
      });

      const recipes: TygosRecipe[] = (extracted?.itemRecipes || []).map((ir, idx) => {
        const matchedMenuItem = createdItems.find(
          (ci) =>
            ci.nameEn.toLowerCase() === (ir.menuItemNameEn || '').toLowerCase() ||
            ci.nameAr === ir.menuItemNameAr,
        );
        return {
          id: `rec_tk_${nowSuffix}_${idx}`,
          restaurantId: created.id,
          menuItemId: matchedMenuItem?.id,
          nameAr: ir.menuItemNameAr || matchedMenuItem?.nameAr || `وصفة ${idx + 1}`,
          nameEn: ir.menuItemNameEn || matchedMenuItem?.nameEn || `Recipe ${idx + 1}`,
          yieldServings: 1,
          sellingPrice: matchedMenuItem?.basePrice || 0,
          targetFoodCostPercent: ir.targetFoodCostPct || 30,
          prepLaborPerUnit: 5,
          packagingPerUnit: 4,
          overheadPerUnit: 3,
          ingredients: (ir.lines || [])
            .map((ln) => {
              const invId =
                ln.refType === 'sub_recipe'
                  ? subKeyToOutputId.get(ln.refKey)
                  : skuToInvId.get(ln.refKey);
              if (!invId) return null;
              return {
                inventoryItemId: invId,
                quantity: Math.max(0.1, Number(ln.qty) || 1),
                unit: normalizeUnit(ln.unit),
                wastePercent: Math.min(40, Math.max(0, Number(ln.wastePct) || 5)),
              };
            })
            .filter(Boolean) as TygosRecipe['ingredients'],
          versions: [],
        };
      });

      const blueprintPatch: Partial<TygosOperatingBlueprint> = {
        scalePreset:
          branchCount >= 3 || kitchenMode === 'central_kitchen'
            ? 'multi_branch'
            : kitchenMode === 'prep_and_operating'
              ? 'single_restaurant'
              : 'micro_kiosk',
        kitchenMode:
          kitchenMode === 'single_kitchen'
            ? 'single_direct'
            : kitchenMode === 'central_kitchen'
              ? 'central_commissary'
              : 'prep_and_line',
        warehouseMode: kitchenMode === 'single_kitchen' ? 'single_store' : 'hierarchical',
        recipeMode: kitchenMode === 'single_kitchen' ? 'backflushing' : 'production_orders',
        treasuryMode: branchCount >= 2 ? 'three_tier' : 'cashier_only',
        enableAuto86: true,
        enableDepartmentRequisitions: kitchenMode !== 'single_kitchen',
      };

      seedTurnkeyCostingBundle(created.id, {
        blueprint: blueprintPatch,
        inventoryItems,
        subRecipes,
        recipes,
      });

      setHandover({
        restaurantId: created.id,
        restaurantName: isEn ? cleanNameEn : cleanNameAr,
        slug: cleanSlug,
        email: cleanEmail,
        password: ownerPassword,
        authProvisioned,
        authNotice,
        stats: {
          tables: hallsPayload.reduce((acc, h) => acc + h.tableCount, 0),
          stations: stationsPayload.length,
          categories: categoriesPayload.length,
          items: createdItems.length,
          rawMaterials: extracted?.rawMaterials?.length || 0,
          subRecipes: subRecipes.length,
          recipes: recipes.length,
        },
      });
    } catch (err) {
      setProvisionError(
        err instanceof Error ? err.message : isEn ? 'Provisioning failed.' : 'فشل تجهيز المنشأة.',
      );
    } finally {
      setProvisioning(false);
    }
  };

  const originUrl = typeof window !== 'undefined' ? window.location.origin : 'https://saas.tygos.workers.dev';
  const loginUrl = `${originUrl}/login`;
  const menuUrl = handover ? `${originUrl}/m/${handover.slug}` : '';

  return (
    <div className="space-y-6">
      <div className="p-5 rounded-2xl border border-[#DDD0B8] dark:border-[#254185] bg-[#FCF8F0] dark:bg-[#0F2354] flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-xs font-extrabold text-[#EA6A10] dark:text-[#F97316]">
            <Sparkles className="w-4 h-4" />
            <span>{isEn ? 'TURNKEY RESTAURANT LAUNCHER' : 'التأسيس الكامل بالذكاء الاصطناعي من PDF المنيو'}</span>
          </div>
          <h2 className="text-lg font-extrabold text-[#0B1E4B] dark:text-[#F5EDE0]">
            {isEn
              ? 'Email + PDF Menu → Full Venue, Tables, Shisha/KDS Screens & Standard Recipes'
              : 'إيميل المالك + PDF المنيو ← منشأة جاهزة بطاولاتها وشاشاتها (بما فيها الشيشة) ووصفاتها العالمية'}
          </h2>
        </div>
      </div>

      {/* Handover Credentials Card (shown after provisioning) */}
      {handover && (
        <div className="p-6 rounded-2xl border-2 border-emerald-500/50 bg-emerald-500/8 dark:bg-[#081536] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-emerald-700 dark:text-emerald-300 font-extrabold text-base">
              <CheckCircle2 className="w-5 h-5" />
              <span>
                {isEn
                  ? `${handover.restaurantName} is Ready for Handover!`
                  : `تم تجهيز "${handover.restaurantName}" بالكامل وجاهز للتسليم!`}
              </span>
            </div>
            {onOpenRestaurant && (
              <button
                type="button"
                onClick={() => onOpenRestaurant(handover.restaurantId)}
                className="px-4 py-2 rounded-xl bg-[#0F2354] text-[#F5EDE0] dark:bg-[#F97316] dark:text-[#081536] text-xs font-extrabold"
              >
                {isEn ? 'Open Restaurant Dashboard' : 'افتح لوحة المطعم الآن'}
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
            {[
              { label: isEn ? 'Tables' : 'الطاولات', val: handover.stats.tables },
              { label: isEn ? 'Stations' : 'الشاشات', val: handover.stats.stations },
              { label: isEn ? 'Menu Items' : 'الأصناف', val: handover.stats.items },
              { label: isEn ? 'Sub-Recipes / BOM' : 'تحضيرات / وصفات', val: `${handover.stats.subRecipes} / ${handover.stats.recipes}` },
            ].map((s) => (
              <div key={s.label} className="p-3 rounded-xl bg-white dark:bg-[#0F2354] border border-[#DDD0B8] dark:border-[#254185]">
                <div className="text-[10px] text-[#626B80] dark:text-[#C9BDA8]">{s.label}</div>
                <div className="text-base font-extrabold font-mono text-[#0B1E4B] dark:text-[#F5EDE0]">{s.val}</div>
              </div>
            ))}
          </div>

          {handover.authNotice && (
            <div className="p-3 rounded-xl border border-amber-500/40 bg-amber-500/10 text-amber-900 dark:text-amber-200 text-xs flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{handover.authNotice}</span>
            </div>
          )}

          <div className="p-4 rounded-xl bg-[#0F2354] text-[#F5EDE0] space-y-2 font-mono text-xs" dir="ltr">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate">Login: {loginUrl}</span>
              <button type="button" onClick={() => copyText('login', loginUrl)} className="text-[#F97316] hover:underline shrink-0">
                {copiedKey === 'login' ? 'Copied' : 'Copy'}
              </button>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="truncate">QR Menu: {menuUrl}</span>
              <button type="button" onClick={() => copyText('menu', menuUrl)} className="text-[#F97316] hover:underline shrink-0">
                {copiedKey === 'menu' ? 'Copied' : 'Copy'}
              </button>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="truncate">Email: {handover.email}</span>
              <button type="button" onClick={() => copyText('email', handover.email)} className="text-[#F97316] hover:underline shrink-0">
                {copiedKey === 'email' ? 'Copied' : 'Copy'}
              </button>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="truncate">Password: {handover.password}</span>
              <button type="button" onClick={() => copyText('pass', handover.password)} className="text-[#F97316] hover:underline shrink-0">
                {copiedKey === 'pass' ? 'Copied' : 'Copy'}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                const msg = `مرحباً ${ownerName || handover.restaurantName}!\nتم تجهيز منظومة TYGOS لمطعمك بالكامل:\n\nرابط الدخول: ${loginUrl}\nرابط المنيو QR: ${menuUrl}\nالبريد الإلكتروني: ${handover.email}\nكلمة السر: ${handover.password}\n\nنتمنى لك تشغيلاً موفقاً!`;
                copyText('all', msg);
              }}
              className="px-4 py-2 rounded-xl border border-[#DDD0B8] dark:border-[#254185] bg-white dark:bg-[#0F2354] text-xs font-bold inline-flex items-center gap-1.5"
            >
              {copiedKey === 'all' ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{isEn ? 'Copy Full Handover Message' : 'نسخ رسالة التسليم كاملة'}</span>
            </button>

            {ownerPhone.trim() && (
              <a
                href={buildWhatsAppShareUrl(
                  ownerPhone.trim(),
                  `مرحباً ${ownerName || handover.restaurantName}!\nتم تجهيز منظومة TYGOS لمطعمك:\nالدخول: ${loginUrl}\nالمنيو QR: ${menuUrl}\nالإيميل: ${handover.email}\nكلمة السر: ${handover.password}`,
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold inline-flex items-center gap-1.5 hover:bg-emerald-700"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>{isEn ? 'Send via WhatsApp' : 'إرسال للمالك عبر واتساب'}</span>
              </a>
            )}
          </div>
        </div>
      )}

      {/* Step 1: Owner & Venue Identity */}
      <div className="p-5 rounded-2xl border border-[#DDD0B8] dark:border-[#254185] bg-[#FCF8F0] dark:bg-[#0F2354] space-y-4">
        <div className="flex items-center gap-2 text-sm font-extrabold text-[#0B1E4B] dark:text-[#F5EDE0]">
          <Store className="w-4 h-4 text-[#EA6A10] dark:text-[#F97316]" />
          <span>{isEn ? '1. Owner Account & Venue Identity' : '1. بيانات المالك والمنشأة'}</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <label className="space-y-1">
            <span className="font-semibold text-[#4A556E] dark:text-[#C9BDA8]">{isEn ? 'Owner Email *' : 'بريد المالك *'}</span>
            <input
              type="email"
              value={ownerEmail}
              onChange={(e) => setOwnerEmail(e.target.value)}
              placeholder="owner@restaurant.com"
              dir="ltr"
              className="w-full px-3 py-2 rounded-lg border border-[#DDD0B8] dark:border-[#2B4A96] bg-white dark:bg-[#081536] font-mono"
            />
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-[#4A556E] dark:text-[#C9BDA8]">{isEn ? 'Generated Password *' : 'كلمة سر جاهزة *'}</span>
            <div className="flex gap-1.5">
              <input
                type="text"
                value={ownerPassword}
                onChange={(e) => setOwnerPassword(e.target.value)}
                dir="ltr"
                className="w-full px-2.5 py-2 rounded-lg border border-[#DDD0B8] dark:border-[#2B4A96] bg-white dark:bg-[#081536] font-mono"
              />
              <button
                type="button"
                onClick={() => setOwnerPassword(generateStrongPassword())}
                title={isEn ? 'Regenerate' : 'توليد جديد'}
                className="p-2 rounded-lg border border-[#DDD0B8] dark:border-[#2B4A96] bg-white dark:bg-[#081536]"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => copyText('draft_pw', ownerPassword)}
                title={isEn ? 'Copy' : 'نسخ'}
                className="p-2 rounded-lg border border-[#DDD0B8] dark:border-[#2B4A96] bg-white dark:bg-[#081536]"
              >
                {copiedKey === 'draft_pw' ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <KeyRound className="w-3.5 h-3.5" />}
              </button>
            </div>
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-[#4A556E] dark:text-[#C9BDA8]">{isEn ? 'Owner Name' : 'اسم المالك'}</span>
            <input
              type="text"
              value={ownerName}
              onChange={(e) => setOwnerName(e.target.value)}
              placeholder="مثال: أ. كريم حسن"
              className="w-full px-3 py-2 rounded-lg border border-[#DDD0B8] dark:border-[#2B4A96] bg-white dark:bg-[#081536]"
            />
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-[#4A556E] dark:text-[#C9BDA8]">{isEn ? 'WhatsApp / Phone' : 'واتساب / موبايل'}</span>
            <input
              type="text"
              value={ownerPhone}
              onChange={(e) => setOwnerPhone(e.target.value)}
              placeholder="2010xxxxxxxx"
              dir="ltr"
              className="w-full px-3 py-2 rounded-lg border border-[#DDD0B8] dark:border-[#2B4A96] bg-white dark:bg-[#081536] font-mono"
            />
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-[#4A556E] dark:text-[#C9BDA8]">{isEn ? 'Venue Name (AR) *' : 'اسم المطعم بالعربي *'}</span>
            <input
              type="text"
              value={nameAr}
              onChange={(e) => setNameAr(e.target.value)}
              placeholder="مثال: ليالي الشرق"
              className="w-full px-3 py-2 rounded-lg border border-[#DDD0B8] dark:border-[#2B4A96] bg-white dark:bg-[#081536]"
            />
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-[#4A556E] dark:text-[#C9BDA8]">{isEn ? 'Venue Name (EN)' : 'الاسم بالإنجليزي'}</span>
            <input
              type="text"
              value={nameEn}
              onChange={(e) => {
                setNameEn(e.target.value);
                if (!slug) setSlug(slugifyName(e.target.value));
              }}
              placeholder="Layali Al Sharq"
              dir="ltr"
              className="w-full px-3 py-2 rounded-lg border border-[#DDD0B8] dark:border-[#2B4A96] bg-white dark:bg-[#081536]"
            />
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-[#4A556E] dark:text-[#C9BDA8]">{isEn ? 'Menu Slug (/m/...)' : 'رابط المنيو (/m/...)'}</span>
            <input
              type="text"
              value={slug}
              onChange={(e) => setSlug(slugifyName(e.target.value))}
              placeholder="layali-sharq"
              dir="ltr"
              className="w-full px-3 py-2 rounded-lg border border-[#DDD0B8] dark:border-[#2B4A96] bg-white dark:bg-[#081536] font-mono"
            />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="space-y-1">
              <span className="font-semibold text-[#4A556E] dark:text-[#C9BDA8]">{isEn ? 'Type' : 'النشاط'}</span>
              <select
                value={facilityType}
                onChange={(e) => setFacilityType(e.target.value as FacilityType)}
                className="w-full px-2 py-2 rounded-lg border border-[#DDD0B8] dark:border-[#2B4A96] bg-white dark:bg-[#081536]"
              >
                <option value="restaurant">{isEn ? 'Restaurant' : 'مطعم'}</option>
                <option value="cafe">{isEn ? 'Cafe' : 'كافيه'}</option>
                <option value="restaurant_cafe">{isEn ? 'Rest & Cafe' : 'مطعم وكافيه'}</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-[#4A556E] dark:text-[#C9BDA8]">{isEn ? 'Currency' : 'العملة'}</span>
              <input
                type="text"
                value={currency}
                onChange={(e) => setCurrency(e.target.value.toUpperCase().slice(0, 6))}
                dir="ltr"
                className="w-full px-2 py-2 rounded-lg border border-[#DDD0B8] dark:border-[#2B4A96] bg-white dark:bg-[#081536] font-mono"
              />
            </label>
          </div>
        </div>
      </div>

      {/* Step 2: Architecture, Tables & Stations */}
      <div className="p-5 rounded-2xl border border-[#DDD0B8] dark:border-[#254185] bg-[#FCF8F0] dark:bg-[#0F2354] space-y-4">
        <div className="text-sm font-extrabold text-[#0B1E4B] dark:text-[#F5EDE0]">
          {isEn ? '2. Tables, Kitchen Topology & Stations (incl. Shisha)' : '2. الطاولات وهيكل المطبخ والشاشات (بما فيها الشيشة)'}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 text-xs">
          <label className="space-y-1">
            <span className="font-semibold text-[#4A556E] dark:text-[#C9BDA8]">{isEn ? 'Indoor Tables' : 'طاولات داخلية'}</span>
            <input type="number" min={0} max={120} value={indoorCount} onChange={(e) => setIndoorCount(Number(e.target.value))} className="w-full px-3 py-2 rounded-lg border border-[#DDD0B8] dark:border-[#2B4A96] bg-white dark:bg-[#081536] font-mono" />
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-[#4A556E] dark:text-[#C9BDA8]">{isEn ? 'Outdoor Tables' : 'طاولات خارجية'}</span>
            <input type="number" min={0} max={120} value={outdoorCount} onChange={(e) => setOutdoorCount(Number(e.target.value))} className="w-full px-3 py-2 rounded-lg border border-[#DDD0B8] dark:border-[#2B4A96] bg-white dark:bg-[#081536] font-mono" />
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-[#4A556E] dark:text-[#C9BDA8]">{isEn ? 'VIP Tables' : 'طاولات VIP'}</span>
            <input type="number" min={0} max={40} value={vipCount} onChange={(e) => setVipCount(Number(e.target.value))} className="w-full px-3 py-2 rounded-lg border border-[#DDD0B8] dark:border-[#2B4A96] bg-white dark:bg-[#081536] font-mono" />
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-[#4A556E] dark:text-[#C9BDA8]">{isEn ? 'Branches' : 'عدد الفروع'}</span>
            <select value={branchCount} onChange={(e) => setBranchCount(Number(e.target.value) as 1 | 2 | 3)} className="w-full px-2.5 py-2 rounded-lg border border-[#DDD0B8] dark:border-[#2B4A96] bg-white dark:bg-[#081536]">
              <option value={1}>{isEn ? '1 Branch' : 'فرع واحد'}</option>
              <option value={2}>{isEn ? '2 Branches' : 'فرعين'}</option>
              <option value={3}>{isEn ? '3+ Branches' : '3 فروع أو أكثر'}</option>
            </select>
          </label>
          <label className="space-y-1 col-span-2 sm:col-span-1">
            <span className="font-semibold text-[#4A556E] dark:text-[#C9BDA8]">{isEn ? 'Kitchen Mode' : 'نظام المطبخ'}</span>
            <select value={kitchenMode} onChange={(e) => setKitchenMode(e.target.value as typeof kitchenMode)} className="w-full px-2.5 py-2 rounded-lg border border-[#DDD0B8] dark:border-[#2B4A96] bg-white dark:bg-[#081536]">
              <option value="single_kitchen">{isEn ? 'Single Kitchen' : 'مطبخ واحد (تفكيك تلقائي)'}</option>
              <option value="prep_and_operating">{isEn ? 'Prep + Operating' : 'تجهيزات + تشغيل'}</option>
              <option value="central_kitchen">{isEn ? 'Central Kitchen' : 'مطبخ مركزي للفروع'}</option>
            </select>
          </label>
        </div>

        <div className="space-y-1.5">
          <div className="text-xs font-semibold text-[#4A556E] dark:text-[#C9BDA8]">
            {isEn ? 'Active Screens & Stations:' : 'الشاشات والمحطات المطلوبة:'}
          </div>
          <div className="flex flex-wrap gap-2">
            {STATION_PRESETS.map((st) => {
              const active = selectedStations.includes(st.key);
              return (
                <button
                  key={st.key}
                  type="button"
                  onClick={() => toggleStation(st.key)}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-bold transition-colors ${
                    active
                      ? 'border-[#EA6A10] bg-[#F97316] text-[#081536]'
                      : 'border-[#DDD0B8] dark:border-[#2B4A96] bg-white dark:bg-[#081536] text-[#4A556E] dark:text-[#C9BDA8]'
                  }`}
                >
                  {active ? '✓ ' : '+ '}
                  {isEn ? st.en : st.ar}
                </button>
              );
            })}
          </div>
        </div>

        <label className="block space-y-1 text-xs">
          <span className="font-semibold text-[#4A556E] dark:text-[#C9BDA8]">
            {isEn ? 'Owner Q&A / Special Operational Notes' : 'إجابات أسئلة المالك وملاحظات التشغيل الخاصة'}
          </span>
          <textarea
            rows={2}
            value={qaNotes}
            onChange={(e) => setQaNotes(e.target.value)}
            placeholder={
              isEn
                ? 'e.g. Signature shisha mixes, local tax rules, takeaway packaging requirements...'
                : 'مثال: خلطات شيشة خاصة، وجبات عائلية، ملاحظات على التتبيلات والصوصات...'
            }
            className="w-full px-3 py-2 rounded-lg border border-[#DDD0B8] dark:border-[#2B4A96] bg-white dark:bg-[#081536]"
          />
        </label>
      </div>

      {/* Step 3: PDF / Image / CSV / Text Menu AI Extraction */}
      <div className="p-5 rounded-2xl border border-[#DDD0B8] dark:border-[#254185] bg-[#FCF8F0] dark:bg-[#0F2354] space-y-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 text-sm font-extrabold text-[#0B1E4B] dark:text-[#F5EDE0]">
            <FileUp className="w-4 h-4 text-[#EA6A10] dark:text-[#F97316]" />
            <span>
              {isEn
                ? '3. Upload Menu File (PDF, Image, CSV) & Extract Recipes'
                : '3. ارفع ملف القائمة (ملف إلكتروني، صورة، أو جدول CSV) لاستخراج الأصناف والوصفات'}
            </span>
          </div>
          <button
            type="button"
            onClick={handleDownloadCsvTemplate}
            className="px-3 py-1.5 rounded-lg border border-[#DDD0B8] dark:border-[#2B4A96] bg-white dark:bg-[#081536] text-[11px] font-bold text-[#0B1E4B] dark:text-[#FDBA74] hover:border-[#EA6A10]"
          >
            {isEn ? 'Download CSV Template' : 'تحميل نموذج جدول CSV'}
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
          <label className="p-4 rounded-xl border-2 border-dashed border-[#DDD0B8] dark:border-[#2B4A96] bg-white/70 dark:bg-[#081536] flex flex-col items-center justify-center gap-2 cursor-pointer hover:border-[#F97316] transition-colors min-h-[120px]">
            <FileUp className="w-6 h-6 text-[#EA6A10] dark:text-[#F97316]" />
            <span className="font-bold text-[#0B1E4B] dark:text-[#F5EDE0] text-center">
              {uploadedFileName ||
                (isEn
                  ? 'Upload PDF, Photo, CSV, TSV or TXT (max 7MB)'
                  : 'اختر ملف القائمة أو صورة أو جدول CSV / TXT (حتى 7 ميجا)')}
            </span>
            <input
              type="file"
              accept="application/pdf,image/jpeg,image/png,image/webp,.csv,.tsv,.txt,text/csv,text/plain"
              onChange={handleFileChange}
              className="hidden"
            />
          </label>

          <textarea
            rows={5}
            value={menuText}
            onChange={(e) => setMenuText(e.target.value)}
            placeholder={
              isEn
                ? 'Or paste menu text directly here (categories, items, prices)...'
                : 'أو الصق نص المنيو مباشرة هنا (الأقسام، الأصناف، الأسعار)...'
            }
            className="w-full px-3 py-2 rounded-xl border border-[#DDD0B8] dark:border-[#2B4A96] bg-white dark:bg-[#081536]"
          />
        </div>

        {extractError && (
          <div className="p-3 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-200 text-xs">
            {extractError}
          </div>
        )}

        <button
          type="button"
          disabled={extracting}
          onClick={() => void handleExtractMenu()}
          className="px-5 py-2.5 rounded-xl bg-[#0F2354] text-[#F5EDE0] dark:bg-[#F97316] dark:text-[#081536] text-xs font-extrabold inline-flex items-center gap-2 disabled:opacity-50"
        >
          {extracting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />}
          <span>
            {extracting
              ? isEn
                ? 'Analyzing Menu & Generating Sub-Recipes...'
                : 'جاري قراءة المنيو واستخراج الوصفات العالمية...'
              : isEn
                ? 'Extract Menu + Global Prep & BOM Recipes'
                : 'استخراج المنيو + كروت التحضير والوصفات'}
          </span>
        </button>
      </div>

      {/* Step 4: Preview Extracted Items & One-Click Provision */}
      {extracted && (
        <div className="p-5 rounded-2xl border border-[#EA6A10]/50 bg-[#FCF8F0] dark:bg-[#0F2354] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-[#0B1E4B] dark:text-[#F5EDE0]">
              {isEn ? 'Extracted Menu Preview (Editable)' : 'معاينة البيانات المستخرجة (قابلة للتعديل قبل الإنشاء)'}
            </h3>
            <span className="text-[11px] font-mono text-[#EA6A10] dark:text-[#F97316]">
              {extracted.categories.length} {isEn ? 'cats' : 'أقسام'} · {extracted.menuItems.length} {isEn ? 'items' : 'صنف'} · {extracted.subRecipes.length} {isEn ? 'preps' : 'تحضير'} · {extracted.rawMaterials.length} {isEn ? 'raw' : 'خامات'}
            </span>
          </div>

          <div className="max-h-72 overflow-y-auto space-y-1.5 pe-1">
            {extracted.menuItems.map((item, idx) => (
              <div
                key={`${item.nameEn}-${idx}`}
                className="p-2.5 rounded-xl border border-[#DDD0B8] dark:border-[#254185] bg-white dark:bg-[#081536] grid grid-cols-12 gap-2 items-center text-xs"
              >
                <input
                  value={item.nameAr}
                  onChange={(e) => {
                    const next = [...extracted.menuItems];
                    next[idx] = { ...next[idx], nameAr: e.target.value };
                    setExtracted({ ...extracted, menuItems: next });
                  }}
                  className="col-span-4 px-2 py-1 rounded border border-[#DDD0B8] dark:border-[#2B4A96] bg-transparent font-bold"
                />
                <input
                  value={item.nameEn}
                  onChange={(e) => {
                    const next = [...extracted.menuItems];
                    next[idx] = { ...next[idx], nameEn: e.target.value };
                    setExtracted({ ...extracted, menuItems: next });
                  }}
                  dir="ltr"
                  className="col-span-3 px-2 py-1 rounded border border-[#DDD0B8] dark:border-[#2B4A96] bg-transparent"
                />
                <input
                  type="number"
                  value={item.basePrice}
                  onChange={(e) => {
                    const next = [...extracted.menuItems];
                    next[idx] = { ...next[idx], basePrice: Number(e.target.value) };
                    setExtracted({ ...extracted, menuItems: next });
                  }}
                  className="col-span-2 px-2 py-1 rounded border border-[#DDD0B8] dark:border-[#2B4A96] bg-transparent font-mono"
                />
                <select
                  value={item.stationKey}
                  onChange={(e) => {
                    const next = [...extracted.menuItems];
                    next[idx] = { ...next[idx], stationKey: e.target.value };
                    setExtracted({ ...extracted, menuItems: next });
                  }}
                  className="col-span-2 px-1.5 py-1 rounded border border-[#DDD0B8] dark:border-[#2B4A96] bg-[#FCF8F0] dark:bg-[#0F2354]"
                >
                  {selectedStations
                    .filter((k) => k !== 'captain' && k !== 'cashier')
                    .map((k) => (
                      <option key={k} value={k}>
                        {k}
                      </option>
                    ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    setExtracted({
                      ...extracted,
                      menuItems: extracted.menuItems.filter((_, i) => i !== idx),
                    });
                  }}
                  className="col-span-1 flex justify-center text-rose-500 hover:text-rose-600"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {provisionError && (
        <div className="p-3 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-200 text-xs">
          {provisionError}
        </div>
      )}

      <div className="flex justify-end">
        <button
          type="button"
          disabled={provisioning}
          onClick={() => void handleProvisionAll()}
          className="px-6 py-3 rounded-xl bg-[#F97316] text-[#081536] text-xs sm:text-sm font-extrabold hover:opacity-95 inline-flex items-center gap-2 disabled:opacity-50"
        >
          {provisioning ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
          <span>
            {provisioning
              ? isEn
                ? 'Creating Venue & Recipes...'
                : 'جاري تجهيز المنشأة بالكامل...'
              : isEn
                ? 'Create & Provision Full Restaurant'
                : 'إنشاء وتجهيز المنشأة بالكامل الآن'}
          </span>
        </button>
      </div>
    </div>
  );
}
