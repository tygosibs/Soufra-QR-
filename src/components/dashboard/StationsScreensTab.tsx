import { useState } from 'react';
import { Monitor, Plus, Trash2, Check } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';

export function StationsScreensTab() {
  const {
    lang,
    stations,
    menuItems,
    addPrepStation,
    updatePrepStation,
    deletePrepStation,
    updateItemStation,
  } = useApp();
  const isEn = lang === 'en';

  const [selectedStationKey, setSelectedStationKey] = useState<string>(
    stations[0]?.stationKey || 'grill',
  );
  const [nameAr, setNameAr] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [screenType, setScreenType] = useState<'prep' | 'captain' | 'cashier'>('prep');
  const [paperWidth, setPaperWidth] = useState<58 | 80>(80);

  const selectedStation =
    stations.find((s) => s.stationKey === selectedStationKey) || stations[0];

  const handleCreateScreen = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameAr.trim() && !nameEn.trim()) return;
    const keyBase = (nameEn || nameAr)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '');
    const uniqueKey = keyBase ? `${keyBase}_${Date.now().toString().slice(-3)}` : `screen_${Date.now()}`;

    const created = addPrepStation({
      stationKey: uniqueKey,
      nameAr: nameAr.trim() || nameEn.trim(),
      nameEn: nameEn.trim() || nameAr.trim(),
      color: screenType === 'cashier' ? '#10B981' : screenType === 'captain' ? '#3B82F6' : '#D97706',
      screenType,
      isActive: true,
      showPrices: screenType === 'cashier',
      thermalPrintMode: 'auto',
      paperWidth,
      overdueAlertMinutes: 15,
    });

    setSelectedStationKey(created.stationKey);
    setNameAr('');
    setNameEn('');
  };

  return (
    <div className="space-y-6">
      <div className="pb-4 border-b border-slate-200 dark:border-slate-800">
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">
          {isEn
            ? 'Dynamic Kitchen, Captain & Cashier Screens'
            : 'إدارة شاشات التحضير والكابتن والكاشير'}
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          {isEn
            ? 'Add preparation, bar, hall captain, or cashier screens and route dishes cleanly. Prices are strictly hidden on Kitchen/Bar and Captain screens.'
            : 'أضف شاشات المطبخ أو البار أو الكابتن أو الكاشير ووجّه الأصناف إليها. الأسعار مخفية تلقائياً في شاشات التحضير والكابتن وتظهر فقط في شاشات الكاشير.'}
        </p>
      </div>

      {/* Quick-Add Preset Stations (incl. Shisha) */}
      <div className="p-4 rounded-xl border border-[#DDD0B8] dark:border-[#254185] bg-[#FCF8F0] dark:bg-[#0F2354] space-y-2.5">
        <div className="text-xs font-extrabold text-[#0B1E4B] dark:text-[#F5EDE0]">
          {isEn ? 'One-Click Quick-Add Screens' : 'إضافة سريعة لشاشات المحطات الجاهزة (بضغطة واحدة)'}
        </div>
        <div className="flex flex-wrap gap-2">
          {[
            { key: 'kitchen', ar: 'المطبخ الرئيسي', en: 'Main Kitchen', type: 'prep' as const, color: '#D97706' },
            { key: 'grill', ar: 'الجريل والمشويات', en: 'Grill & Charcoal', type: 'prep' as const, color: '#DC2626' },
            { key: 'bar', ar: 'البار والمشروبات', en: 'Bar & Espresso', type: 'prep' as const, color: '#0284C7' },
            { key: 'pastry', ar: 'الحلواني والمخبوزات', en: 'Pastry & Bakery', type: 'prep' as const, color: '#9333EA' },
            { key: 'shisha', ar: 'شاشة الشيشة', en: 'Shisha Station', type: 'prep' as const, color: '#EA580C' },
            { key: 'captain', ar: 'كابتن الصالة', en: 'Captain / Pass', type: 'captain' as const, color: '#2563EB' },
            { key: 'cashier', ar: 'شاشة الكاشير', en: 'Cashier POS', type: 'cashier' as const, color: '#059669' },
          ].map((preset) => {
            const exists = stations.some(
              (s) =>
                s.stationKey.toLowerCase() === preset.key ||
                s.stationKey.toLowerCase().startsWith(`${preset.key}_`),
            );
            return (
              <button
                key={preset.key}
                type="button"
                disabled={exists}
                onClick={() => {
                  const created = addPrepStation({
                    stationKey: preset.key,
                    nameAr: preset.ar,
                    nameEn: preset.en,
                    color: preset.color,
                    screenType: preset.type,
                    isActive: true,
                    showPrices: preset.type === 'cashier',
                    thermalPrintMode: 'auto',
                    paperWidth: 80,
                    overdueAlertMinutes: preset.key === 'shisha' ? 12 : 15,
                  });
                  setSelectedStationKey(created.stationKey);
                }}
                className={`px-3 py-1.5 rounded-lg border text-xs font-bold transition-colors ${
                  exists
                    ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 cursor-default'
                    : preset.key === 'shisha'
                      ? 'border-[#EA6A10] bg-[#EA6A10]/10 text-[#EA6A10] dark:border-[#F97316] dark:text-[#F97316] hover:bg-[#F97316] hover:text-[#081536]'
                      : 'border-[#DDD0B8] dark:border-[#2B4A96] bg-white dark:bg-[#081536] text-[#0B1E4B] dark:text-[#F5EDE0] hover:border-[#F97316]'
                }`}
              >
                {exists ? `✓ ${isEn ? preset.en : preset.ar}` : `+ ${isEn ? preset.en : preset.ar}`}
              </button>
            );
          })}
        </div>
      </div>

      {/* Add New Screen Form */}
      <form
        onSubmit={handleCreateScreen}
        className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
      >
        <div>
          <label className="block text-xs text-slate-500 mb-1">
            {isEn ? 'Screen Name (AR)' : 'اسم الشاشة بالعربية'}
          </label>
          <input
            type="text"
            value={nameAr}
            onChange={(e) => setNameAr(e.target.value)}
            placeholder="مثال: ركن السوشي / البار"
            className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
          />
        </div>
        <div>
          <label className="block text-xs text-slate-500 mb-1">
            {isEn ? 'Screen Name (EN)' : 'اسم الشاشة بالإنجليزية'}
          </label>
          <input
            type="text"
            value={nameEn}
            onChange={(e) => setNameEn(e.target.value)}
            placeholder="Sushi Counter"
            className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
          />
        </div>
        <div>
          <label className="block text-xs text-slate-500 mb-1">
            {isEn ? 'Screen Type' : 'نوع الشاشة'}
          </label>
          <select
            value={screenType}
            onChange={(e) => setScreenType(e.target.value as 'prep' | 'captain' | 'cashier')}
            className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
          >
            <option value="prep">{isEn ? 'Kitchen / Bar Prep (No Prices)' : 'شاشة تحضير مطبخ / بار (بدون أسعار)'}</option>
            <option value="captain">{isEn ? 'Hall Captain / Pass (No Prices)' : 'شاشة كابتن صالة (بدون أسعار)'}</option>
            <option value="cashier">{isEn ? 'Cashier POS (Prices Enabled)' : 'شاشة كاشير (تظهر الأسعار)'}</option>
          </select>
        </div>
        <div>
          <label className="block text-xs text-slate-500 mb-1">
            {isEn ? 'Thermal Printer Width' : 'مقاس الطابعة الحرارية'}
          </label>
          <select
            value={paperWidth}
            onChange={(e) => setPaperWidth(Number(e.target.value) as 58 | 80)}
            className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
          >
            <option value={80}>80mm</option>
            <option value={58}>58mm</option>
          </select>
        </div>
        <button
          type="submit"
          className="px-4 py-2 text-xs font-semibold rounded-lg bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950 hover:opacity-90 flex items-center justify-center gap-1.5"
        >
          <Plus className="w-4 h-4" />
          <span>{isEn ? 'Add Screen' : 'إضافة شاشة'}</span>
        </button>
      </form>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Active Screens List */}
        <div className="space-y-3">
          {stations.map((st) => {
            const active = selectedStation?.id === st.id;
            const assignedCount = menuItems.filter((m) => m.stationKey === st.stationKey).length;
            const isCashierScreen = st.screenType === 'cashier';
            return (
              <div
                key={st.id}
                onClick={() => setSelectedStationKey(st.stationKey)}
                className={`cursor-pointer p-4 rounded-xl border transition-colors bg-white dark:bg-slate-900 ${
                  active
                    ? 'border-amber-500 ring-1 ring-amber-500/40'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-400'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <Monitor className="w-4 h-4 text-amber-500 shrink-0" />
                    <div>
                      <div className="text-sm font-bold text-slate-900 dark:text-white">
                        {isEn ? st.nameEn : st.nameAr}
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono">
                        {st.stationKey} ·{' '}
                        {st.screenType === 'cashier'
                          ? isEn
                            ? 'Cashier'
                            : 'كاشير'
                          : st.screenType === 'captain'
                            ? isEn
                              ? 'Captain'
                              : 'كابتن'
                            : isEn
                              ? 'Prep'
                              : 'تحضير'}{' '}
                        · {st.paperWidth}mm · {assignedCount} {isEn ? 'dishes' : 'أصناف'}
                      </div>
                    </div>
                  </div>
                  {stations.length > 1 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        deletePrepStation(st.id);
                      }}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500"
                      title={isEn ? 'Delete screen' : 'حذف الشاشة'}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                  {isCashierScreen ? (
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(st.showPrices)}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) =>
                          updatePrepStation(st.id, { showPrices: e.target.checked })
                        }
                      />
                      <span className="text-slate-600 dark:text-slate-300">
                        {isEn ? 'Show Prices' : 'إظهار الأسعار'}
                      </span>
                    </label>
                  ) : (
                    <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                      {isEn ? 'Prices Hidden (Strict)' : 'الأسعار مخفية تماماً'}
                    </span>
                  )}

                  <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                    <select
                      value={st.screenType}
                      onChange={(e) => {
                        const nextType = e.target.value as 'prep' | 'captain' | 'cashier';
                        updatePrepStation(st.id, {
                          screenType: nextType,
                          showPrices: nextType === 'cashier' ? st.showPrices : false,
                        });
                      }}
                      className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-[11px]"
                    >
                      <option value="prep">{isEn ? 'Prep' : 'تحضير'}</option>
                      <option value="captain">{isEn ? 'Captain' : 'كابتن'}</option>
                      <option value="cashier">{isEn ? 'Cashier' : 'كاشير'}</option>
                    </select>

                    <select
                      value={st.thermalPrintMode}
                      onChange={(e) =>
                        updatePrepStation(st.id, {
                          thermalPrintMode: e.target.value as typeof st.thermalPrintMode,
                        })
                      }
                      className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-[11px]"
                    >
                      <option value="auto">{isEn ? 'Auto Print' : 'طباعة تلقائية'}</option>
                      <option value="manual">{isEn ? 'Manual Print' : 'طباعة يدوية'}</option>
                      <option value="off">{isEn ? 'No Print' : 'بدون طباعة'}</option>
                    </select>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Dish-to-Screen Assignment Matrix */}
        {selectedStation && (
          <div className="lg:col-span-2 p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {isEn
                  ? `Dishes Displayed on "${selectedStation.nameEn}"`
                  : `الأطباق التي تظهر على شاشة "${selectedStation.nameAr}"`}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isEn
                  ? 'Select any dish below to route its orders directly to this screen.'
                  : 'اضغط على أي صنف ليتم توجيه طلباته مباشرة إلى هذه الشاشة عند الطلب.'}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {menuItems.map((item) => {
                const isRoutedHere = item.stationKey === selectedStation.stationKey;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => updateItemStation(item.id, selectedStation.stationKey)}
                    className={`p-3 rounded-xl border text-start flex items-center justify-between gap-3 transition-colors ${
                      isRoutedHere
                        ? 'border-emerald-500 bg-emerald-500/10'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-400'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={item.imageUrl}
                        alt={item.nameEn}
                        referrerPolicy="no-referrer"
                        className="w-10 h-10 rounded-lg object-cover shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                          {isEn ? item.nameEn : item.nameAr}
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono">
                          {isEn ? 'Current:' : 'الشاشة الحالية:'} {item.stationKey}
                        </div>
                      </div>
                    </div>
                    {isRoutedHere && <Check className="w-4 h-4 text-emerald-500 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
