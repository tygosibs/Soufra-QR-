import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Calculator,
  ChefHat,
  CreditCard,
  Hash,
  Layers,
  Package,
  Search,
  Sparkles,
  TrendingUp,
  Users,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { useTygos } from '../../contexts/TygosContext';
import { TYGOS_UNITS_CATALOG } from '../../data/tygosUnits';
import type { DashboardTab } from '../dashboard/RestaurantDashboard';
import type { TygosUnitId } from '../../types/tygos';

interface GlobalSearchModalProps {
  open: boolean;
  onClose: () => void;
  onOpenUnit: (unitId: TygosUnitId) => void;
  onEnterWorkspaceTab: (tab: DashboardTab) => void;
  onOpenSoufraShowcase: () => void;
  onOpenKds: () => void;
}

export const GlobalSearchModal: React.FC<GlobalSearchModalProps> = ({
  open,
  onClose,
  onOpenUnit,
  onEnterWorkspaceTab,
  onOpenSoufraShowcase,
  onOpenKds,
}) => {
  const {
    lang,
    isRtl,
    menuItems,
    customers,
    restaurants,
    isSuperAdmin,
    activeRestaurant,
  } = useApp();
  const { inventoryItems, recipes, suppliers, journals } = useTygos();

  const [query, setQuery] = useState('');
  const isEn = lang === 'en';
  const ArrowIcon = isRtl ? ArrowLeft : ArrowRight;
  const currency = activeRestaurant.currency || (isEn ? 'EGP' : 'ج.م');

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const q = query.trim().toLowerCase();

  const matchedDishes = useMemo(() => {
    if (!q) return [];
    return menuItems
      .filter(
        (m) =>
          m.nameAr.toLowerCase().includes(q) ||
          m.nameEn.toLowerCase().includes(q) ||
          m.descriptionAr.toLowerCase().includes(q),
      )
      .slice(0, 4);
  }, [menuItems, q]);

  const matchedInventory = useMemo(() => {
    if (!q) return [];
    return inventoryItems
      .filter(
        (item) =>
          item.nameAr.toLowerCase().includes(q) ||
          item.nameEn.toLowerCase().includes(q) ||
          item.sku.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q),
      )
      .slice(0, 4);
  }, [inventoryItems, q]);

  const matchedRecipes = useMemo(() => {
    if (!q) return [];
    return recipes
      .filter(
        (r) => r.nameAr.toLowerCase().includes(q) || r.nameEn.toLowerCase().includes(q),
      )
      .slice(0, 3);
  }, [recipes, q]);

  const matchedCustomers = useMemo(() => {
    if (!q) return [];
    return customers
      .filter(
        (c) =>
          c.fullName.toLowerCase().includes(q) ||
          c.phone.toLowerCase().includes(q) ||
          (c.address || '').toLowerCase().includes(q),
      )
      .slice(0, 4);
  }, [customers, q]);

  const matchedSuppliersAndJournals = useMemo(() => {
    if (!q) return { sups: [] as typeof suppliers, jrnls: [] as typeof journals };
    return {
      sups: suppliers
        .filter(
          (s) =>
            s.nameAr.toLowerCase().includes(q) ||
            s.nameEn.toLowerCase().includes(q) ||
            s.category.toLowerCase().includes(q),
        )
        .slice(0, 3),
      jrnls: journals
        .filter(
          (j) =>
            j.entryNumber.toLowerCase().includes(q) ||
            j.descriptionAr.toLowerCase().includes(q) ||
            j.descriptionEn.toLowerCase().includes(q),
        )
        .slice(0, 3),
    };
  }, [journals, q, suppliers]);

  const matchedUnits = useMemo(() => {
    if (!q) return TYGOS_UNITS_CATALOG;
    return TYGOS_UNITS_CATALOG.filter(
      (u) =>
        u.nameAr.toLowerCase().includes(q) ||
        u.nameEn.toLowerCase().includes(q) ||
        u.taglineAr.toLowerCase().includes(q) ||
        u.taglineEn.toLowerCase().includes(q),
    );
  }, [q]);

  if (!open) return null;

  const jumpWorkspace = (tab: DashboardTab) => {
    onEnterWorkspaceTab(tab);
    setQuery('');
    onClose();
  };

  const jumpUnit = (unitId: TygosUnitId) => {
    onOpenUnit(unitId);
    setQuery('');
    onClose();
  };

  const noResults =
    Boolean(q) &&
    matchedDishes.length === 0 &&
    matchedInventory.length === 0 &&
    matchedRecipes.length === 0 &&
    matchedCustomers.length === 0 &&
    matchedSuppliersAndJournals.sups.length === 0 &&
    matchedSuppliersAndJournals.jrnls.length === 0 &&
    matchedUnits.length === 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-20 px-4 bg-[#071A3D]/65 backdrop-blur-xs no-print"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl rounded-2xl border border-[#E4D8C5] dark:border-slate-700 bg-[#FFFDF8] dark:bg-[#0F172A] shadow-2xl overflow-hidden flex flex-col text-[#0E2356] dark:text-slate-100"
      >
        {/* Search Input Bar */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[#E4D8C5] dark:border-slate-800 bg-[#FAF6EE] dark:bg-[#0B1120]">
          <Search className="w-5 h-5 text-[#F97316] shrink-0" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
            placeholder={
              isEn
                ? 'Search across Menu, Inventory SKUs, Recipes, Guests, Suppliers, Units...'
                : 'ابحث في الأصناف، الخامات، الوصفات، العملاء، الموردين، القيود، أو وحدات TYGOS...'
            }
            className="w-full bg-transparent text-xs sm:text-sm font-medium text-[#0E2356] dark:text-white placeholder-slate-400 focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="p-1 rounded-lg text-slate-400 hover:text-[#0E2356] dark:hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <span
            className="text-[10px] font-mono font-bold px-2 py-0.5 rounded border border-[#E4D8C5] dark:border-slate-700 text-slate-500"
            dir="ltr"
          >
            ESC
          </span>
        </div>

        {/* Results Stream */}
        <div className="max-h-[70vh] overflow-y-auto p-4 space-y-5">
          {!q && (
            <div className="space-y-3">
              <div className="text-xs font-extrabold text-[#0E2356] dark:text-white">
                {isEn ? 'Quick Operational Workspaces' : 'الوصول السريع لشاشات التشغيل'}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => jumpWorkspace('analytics')}
                  className="p-2.5 rounded-xl border border-[#E4D8C5] dark:border-slate-800 bg-[#FAF6EE] dark:bg-slate-900 hover:border-[#F97316] text-xs font-bold flex items-center gap-2 text-start transition-colors"
                >
                  <TrendingUp className="w-4 h-4 text-[#F97316] shrink-0" />
                  <span>{isEn ? 'Command Hub BI' : 'مركز القيادة والتحليلات'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => jumpWorkspace('cashier_pos')}
                  className="p-2.5 rounded-xl border border-[#E4D8C5] dark:border-slate-800 bg-[#FAF6EE] dark:bg-slate-900 hover:border-[#F97316] text-xs font-bold flex items-center gap-2 text-start transition-colors"
                >
                  <CreditCard className="w-4 h-4 text-[#0E2356] dark:text-sky-400 shrink-0" />
                  <span>{isEn ? 'Salaty POS & Drawer' : 'صالتي · الكاشير والدرج'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => jumpWorkspace('taklefy_cost')}
                  className="p-2.5 rounded-xl border border-[#E4D8C5] dark:border-slate-800 bg-[#FAF6EE] dark:bg-slate-900 hover:border-[#F97316] text-xs font-bold flex items-center gap-2 text-start transition-colors"
                >
                  <Calculator className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{isEn ? 'Taklefy Stock & BOM' : 'تكاليفي · المخزون والوصفات'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => jumpWorkspace('hesabaty_finance')}
                  className="p-2.5 rounded-xl border border-[#E4D8C5] dark:border-slate-800 bg-[#FAF6EE] dark:bg-slate-900 hover:border-[#F97316] text-xs font-bold flex items-center gap-2 text-start transition-colors"
                >
                  <Layers className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>{isEn ? 'Hesabaty Finance & VAT' : 'حساباتي · القيود والضرائب'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => jumpWorkspace('team_chat')}
                  className="p-2.5 rounded-xl border border-[#E4D8C5] dark:border-slate-800 bg-[#FAF6EE] dark:bg-slate-900 hover:border-[#F97316] text-xs font-bold flex items-center gap-2 text-start transition-colors"
                >
                  <Hash className="w-4 h-4 text-[#F97316] shrink-0" />
                  <span>{isEn ? 'Team Chat Channels' : 'محادثات فريق العمل'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onOpenKds();
                    onClose();
                  }}
                  className="p-2.5 rounded-xl border border-[#E4D8C5] dark:border-slate-800 bg-[#FAF6EE] dark:bg-slate-900 hover:border-[#F97316] text-xs font-bold flex items-center gap-2 text-start transition-colors"
                >
                  <ChefHat className="w-4 h-4 text-rose-500 shrink-0" />
                  <span>{isEn ? 'Kitchen KDS Screens' : 'شاشات المطبخ الحية'}</span>
                </button>
              </div>
            </div>
          )}

          {/* Menu Items */}
          {matchedDishes.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                <UtensilsCrossed className="w-3.5 h-3.5 text-[#F97316]" />
                <span>{isEn ? 'Menu Dishes' : 'أصناف المنيو'}</span>
              </div>
              {matchedDishes.map((dish) => (
                <button
                  key={dish.id}
                  type="button"
                  onClick={() => jumpWorkspace('menu')}
                  className="w-full p-2.5 rounded-xl hover:bg-[#FAF6EE] dark:hover:bg-slate-800/70 flex items-center justify-between text-xs text-start"
                >
                  <div>
                    <div className="font-bold text-[#0E2356] dark:text-white">
                      {isEn ? dish.nameEn : dish.nameAr}
                    </div>
                    <div className="text-[11px] text-slate-500 line-clamp-1">
                      {isEn ? dish.descriptionEn : dish.descriptionAr}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono font-bold text-[#F97316] tabular-nums" dir="ltr">
                      {dish.basePrice} {currency}
                    </span>
                    <ArrowIcon className="w-3.5 h-3.5 text-slate-400" />
                  </div>
                </button>
              ))}
            </div>
          )}

          {/* Inventory & Recipes */}
          {(matchedInventory.length > 0 || matchedRecipes.length > 0) && (
            <div className="space-y-1.5 pt-2 border-t border-[#E4D8C5]/70 dark:border-slate-800">
              <div className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                <Package className="w-3.5 h-3.5 text-emerald-600" />
                <span>{isEn ? 'Taklefy Stock & Recipes' : 'مخزون الخامات والوصفات (تكاليفي)'}</span>
              </div>
              {matchedInventory.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => jumpWorkspace('taklefy_cost')}
                  className="w-full p-2.5 rounded-xl hover:bg-[#FAF6EE] dark:hover:bg-slate-800/70 flex items-center justify-between text-xs text-start"
                >
                  <div>
                    <div className="font-bold text-[#0E2356] dark:text-white">
                      {isEn ? item.nameEn : item.nameAr}
                    </div>
                    <div className="text-[11px] text-slate-500 font-mono" dir="ltr">
                      {item.sku} · {item.currentStock} {item.baseUnit}
                    </div>
                  </div>
                  <span className="font-mono text-xs font-bold tabular-nums text-emerald-600 dark:text-emerald-400" dir="ltr">
                    {item.weightedAvgCost} {currency}/{item.baseUnit}
                  </span>
                </button>
              ))}
              {matchedRecipes.map((rec) => (
                <button
                  key={rec.id}
                  type="button"
                  onClick={() => jumpWorkspace('taklefy_cost')}
                  className="w-full p-2.5 rounded-xl hover:bg-[#FAF6EE] dark:hover:bg-slate-800/70 flex items-center justify-between text-xs text-start"
                >
                  <div className="font-bold text-[#0E2356] dark:text-white">
                    {isEn ? rec.nameEn : rec.nameAr}
                  </div>
                  <span className="font-mono text-xs font-bold tabular-nums text-[#F97316]" dir="ltr">
                    {rec.sellingPrice} {currency}
                  </span>
                </button>
              ))}
            </div>
          )}

          {/* Guests CRM */}
          {matchedCustomers.length > 0 && (
            <div className="space-y-1.5 pt-2 border-t border-[#E4D8C5]/70 dark:border-slate-800">
              <div className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-pink-600" />
                <span>{isEn ? 'Guests & CRM' : 'سجل العملاء والولاء'}</span>
              </div>
              {matchedCustomers.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => jumpWorkspace('amelai_crm')}
                  className="w-full p-2.5 rounded-xl hover:bg-[#FAF6EE] dark:hover:bg-slate-800/70 flex items-center justify-between text-xs text-start"
                >
                  <div>
                    <div className="font-bold text-[#0E2356] dark:text-white">{c.fullName}</div>
                    <div className="text-[11px] text-slate-500 font-mono" dir="ltr">
                      {c.phone} · {c.totalOrders} {isEn ? 'orders' : 'طلبات'}
                    </div>
                  </div>
                  <ArrowIcon className="w-3.5 h-3.5 text-slate-400" />
                </button>
              ))}
            </div>
          )}

          {/* Suppliers & Journals */}
          {(matchedSuppliersAndJournals.sups.length > 0 || matchedSuppliersAndJournals.jrnls.length > 0) && (
            <div className="space-y-1.5 pt-2 border-t border-[#E4D8C5]/70 dark:border-slate-800">
              <div className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wider">
                {isEn ? 'Suppliers & Accounting Journals' : 'الموردون وقيود اليومية'}
              </div>
              {matchedSuppliersAndJournals.sups.map((sup) => (
                <button
                  key={sup.id}
                  type="button"
                  onClick={() => jumpWorkspace('taklefy_cost')}
                  className="w-full p-2.5 rounded-xl hover:bg-[#FAF6EE] dark:hover:bg-slate-800/70 flex items-center justify-between text-xs text-start"
                >
                  <span className="font-bold">{isEn ? sup.nameEn : sup.nameAr}</span>
                  <span className="font-mono text-xs text-[#F97316] tabular-nums">
                    {sup.balancePayable} {currency}
                  </span>
                </button>
              ))}
              {matchedSuppliersAndJournals.jrnls.map((je) => (
                <button
                  key={je.id}
                  type="button"
                  onClick={() => jumpWorkspace('hesabaty_finance')}
                  className="w-full p-2.5 rounded-xl hover:bg-[#FAF6EE] dark:hover:bg-slate-800/70 flex items-center justify-between text-xs text-start"
                >
                  <span className="truncate font-semibold">
                    {je.entryNumber} — {isEn ? je.descriptionEn : je.descriptionAr}
                  </span>
                  <span className="font-mono text-xs text-[#0E2356] dark:text-slate-200 tabular-nums shrink-0">
                    {je.totalAmount} {currency}
                  </span>
                </button>
              ))}
            </div>
          )}

          {/* TYGOS Units Directory */}
          {matchedUnits.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-[#E4D8C5]/70 dark:border-slate-800">
              <div className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#F97316]" />
                <span>{isEn ? 'TYGOS Ecosystem Modules (8 Units)' : 'وحدات منظومة TYGOS المستقلة'}</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {matchedUnits.map((unit) => (
                  <button
                    key={unit.id}
                    type="button"
                    onClick={() => jumpUnit(unit.id)}
                    className="p-2.5 rounded-xl border border-[#E4D8C5] dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-[#F97316] flex items-center justify-between text-xs text-start transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="font-extrabold text-[#0E2356] dark:text-white truncate">
                        {isEn ? unit.nameEn : `${unit.nameAr} · ${unit.nameEn}`}
                      </div>
                      <div className="text-[10px] text-slate-500 truncate">
                        {isEn ? unit.subtitleEn : unit.subtitleAr}
                      </div>
                    </div>
                    <ArrowIcon className="w-3.5 h-3.5 text-[#F97316] shrink-0" />
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  onOpenSoufraShowcase();
                  onClose();
                }}
                className="w-full p-2.5 rounded-xl bg-[#0E2356] text-white dark:bg-[#F97316] dark:text-slate-950 text-xs font-extrabold flex items-center justify-between"
              >
                <span>{isEn ? 'Open Soufra QR Full 75+ Menu Themes Showcase' : 'عرض معرض سفرة QR الكامل (أكثر من 75 تصميماً للمنيو)'}</span>
                <ArrowIcon className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* SuperAdmin Establishment Quick List */}
          {isSuperAdmin && q && (
            <div className="space-y-1.5 pt-2 border-t border-[#E4D8C5]/70 dark:border-slate-800">
              <div className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-sky-500" />
                <span>{isEn ? 'Registered Establishments' : 'المنشآت المسجلة'}</span>
              </div>
              {restaurants
                .filter(
                  (r) =>
                    r.nameAr.toLowerCase().includes(q) ||
                    r.nameEn.toLowerCase().includes(q) ||
                    r.facilityCode.toLowerCase().includes(q),
                )
                .slice(0, 3)
                .map((r) => (
                  <div
                    key={r.id}
                    className="p-2.5 rounded-xl bg-[#FAF6EE] dark:bg-slate-900 flex items-center justify-between text-xs"
                  >
                    <span className="font-bold">{isEn ? r.nameEn : r.nameAr}</span>
                    <span className="font-mono text-[#F97316]">{r.facilityCode}</span>
                  </div>
                ))}
            </div>
          )}

          {noResults && (
            <div className="py-10 text-center text-xs text-slate-500">
              {isEn ? `No results matching "${query}"` : `لم يتم العثور على نتائج مطابقة لـ "${query}"`}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-2.5 border-t border-[#E4D8C5] dark:border-slate-800 bg-[#FAF6EE] dark:bg-[#0B1120] flex items-center justify-between text-[11px] text-slate-500">
          <span>
            {isEn ? 'Tip: Press Ctrl+K / ⌘K anytime to jump anywhere' : 'اختصار: اضغط Ctrl+K من أي شاشة للانتقال الفوري'}
          </span>
          <span className="font-extrabold text-[#0E2356] dark:text-white">TYGOS Search</span>
        </div>
      </div>
    </div>
  );
};
