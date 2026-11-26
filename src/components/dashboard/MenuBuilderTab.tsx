import { useState } from 'react';
import { Plus, Eye, EyeOff } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';

export function MenuBuilderTab() {
  const {
    lang,
    activeRestaurant,
    categories,
    menuItems,
    stations,
    addMenuItem,
    toggleItemAvailability,
    updateItemStation,
  } = useApp();
  const isEn = lang === 'en';

  const [selectedCat, setSelectedCat] = useState<string>('all');
  const [showAddForm, setShowAddForm] = useState(false);
  const [nameAr, setNameAr] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [price, setPrice] = useState('180');
  const [catId, setCatId] = useState(categories[0]?.id || '');
  const [stationKey, setStationKey] = useState(stations[0]?.stationKey || 'kitchen');

  const visibleItems =
    selectedCat === 'all'
      ? menuItems
      : menuItems.filter((item) => item.categoryId === selectedCat);

  const handleCreateItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameAr.trim() && !nameEn.trim()) return;
    addMenuItem({
      categoryId: catId || categories[0]?.id || '',
      nameAr: nameAr.trim() || nameEn.trim(),
      nameEn: nameEn.trim() || nameAr.trim(),
      descriptionAr: 'صنف مضاف حديثاً من لوحة الإدارة.',
      descriptionEn: 'Freshly added from restaurant dashboard.',
      basePrice: Number(price) || 100,
      imageUrl: '/src/assets/images/dish_wagyu_steak_1795708400681.jpg',
      isSpicy: false,
      isAvailable: true,
      sizes: [],
      addons: [],
      badge: 'new',
      stationKey,
      sortOrder: menuItems.length + 1,
    });
    setNameAr('');
    setNameEn('');
    setShowAddForm(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            {isEn ? 'Menu & Kitchen Department Routing' : 'إدارة المنيو وربط الأصناف بالأقسام'}
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {isEn
              ? 'Assign every dish to its preparation station (Grill, Kitchen, Bar, Pastry) for automatic ticket splitting.'
              : 'تعيين قسم التحضير لكل طبق (الجريل، المطبخ، البار، الحلويات) لتوزيع الطلبات تلقائياً.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAddForm((prev) => !prev)}
          className="px-4 py-2 text-xs font-semibold rounded-lg bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950 hover:opacity-90 flex items-center gap-2 whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>{isEn ? 'Add Menu Item' : 'إضافة صنف جديد'}</span>
        </button>
      </div>

      {showAddForm && (
        <form
          onSubmit={handleCreateItem}
          className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
        >
          <div>
            <label className="block text-xs text-slate-500 mb-1">
              {isEn ? 'Name (AR)' : 'الاسم بالعربية'}
            </label>
            <input
              type="text"
              value={nameAr}
              onChange={(e) => setNameAr(e.target.value)}
              placeholder="مثال: ستيك مشوي"
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">
              {isEn ? 'Name (EN)' : 'الاسم بالإنجليزية'}
            </label>
            <input
              type="text"
              value={nameEn}
              onChange={(e) => setNameEn(e.target.value)}
              placeholder="Grilled Ribeye"
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">
              {isEn ? 'Category' : 'التصنيف'}
            </label>
            <select
              value={catId}
              onChange={(e) => setCatId(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {isEn ? c.nameEn : c.nameAr}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">
              {isEn ? 'Target Station' : 'قسم التحضير'}
            </label>
            <select
              value={stationKey}
              onChange={(e) => setStationKey(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
            >
              {stations.map((s) => (
                <option key={s.id} value={s.stationKey}>
                  {isEn ? s.nameEn : s.nameAr}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-end gap-2">
            <div className="flex-1">
              <label className="block text-xs text-slate-500 mb-1">
                {isEn ? 'Price' : 'السعر'}
              </label>
              <input
                type="number"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white tabular-nums"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 whitespace-nowrap"
            >
              {isEn ? 'Save' : 'حفظ'}
            </button>
          </div>
        </form>
      )}

      {/* Category Filter */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setSelectedCat('all')}
          className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
            selectedCat === 'all'
              ? 'border-slate-900 bg-slate-900 text-white dark:border-amber-500 dark:bg-amber-500 dark:text-slate-950'
              : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
          }`}
        >
          {isEn ? 'All Categories' : 'كل الأقسام'} ({menuItems.length})
        </button>
        {categories.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setSelectedCat(cat.id)}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
              selectedCat === cat.id
                ? 'border-slate-900 bg-slate-900 text-white dark:border-amber-500 dark:bg-amber-500 dark:text-slate-950'
                : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            {isEn ? cat.nameEn : cat.nameAr}
          </button>
        ))}
      </div>

      {/* Items Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-start">
            <thead className="bg-slate-50 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="px-4 py-3 text-start font-medium">{isEn ? 'Dish' : 'الصنف'}</th>
                <th className="px-4 py-3 text-start font-medium">{isEn ? 'Station Routing' : 'توجيه القسم'}</th>
                <th className="px-4 py-3 text-start font-medium">{isEn ? 'Price' : 'السعر'}</th>
                <th className="px-4 py-3 text-start font-medium">{isEn ? 'Status' : 'التوفر'}</th>
                <th className="px-4 py-3 text-end font-medium">{isEn ? 'Control' : 'تحكم'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {visibleItems.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <img
                        src={item.imageUrl}
                        alt={isEn ? item.nameEn : item.nameAr}
                        referrerPolicy="no-referrer"
                        className="w-11 h-11 rounded-lg object-cover bg-slate-100 dark:bg-slate-800 shrink-0"
                      />
                      <div>
                        <div className="font-semibold text-slate-900 dark:text-white">
                          {isEn ? item.nameEn : item.nameAr}
                        </div>
                        <div className="text-slate-500 dark:text-slate-400 line-clamp-1">
                          {isEn ? item.descriptionEn : item.descriptionAr}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <select
                      value={item.stationKey}
                      onChange={(e) => updateItemStation(item.id, e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                    >
                      {stations.map((s) => (
                        <option key={s.id} value={s.stationKey}>
                          {isEn ? s.nameEn : s.nameAr}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-3 font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                    {item.basePrice.toFixed(2)} {activeRestaurant.currency}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`font-semibold ${
                        item.isAvailable
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {item.isAvailable
                        ? isEn
                          ? 'Available'
                          : 'متاح'
                        : isEn
                          ? 'Paused'
                          : 'متوقف مؤقتاً'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-end">
                    <button
                      type="button"
                      onClick={() => toggleItemAvailability(item.id)}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5"
                    >
                      {item.isAvailable ? (
                        <EyeOff className="w-3.5 h-3.5" />
                      ) : (
                        <Eye className="w-3.5 h-3.5" />
                      )}
                      <span>{item.isAvailable ? (isEn ? 'Pause' : 'إيقاف') : isEn ? 'Resume' : 'تفعيل'}</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
