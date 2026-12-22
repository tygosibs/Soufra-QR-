import { useMemo, useState } from 'react';
import {
  BedDouble,
  CheckCircle2,
  ClipboardCheck,
  DollarSign,
  PartyPopper,
  Plus,
  ShieldCheck,
  Truck,
  Wrench,
  XCircle,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { useTygos } from '../../contexts/TygosContext';
import type { TygosAssetRecord, TygosHaccpLog, TygosHotelRoom } from '../../types/tygos';

type SuiteTab = 'pms' | 'catering' | 'aggregators' | 'haccp' | 'assets' | 'usali';

export function HospitalitySuiteWorkspace() {
  const { lang, activeRestaurant, activeStaffUser } = useApp();
  const {
    operatingBlueprint,
    hotelRooms,
    cateringEvents,
    aggregatorChannels,
    haccpLogs,
    assets,
    financialSummary,
    usaliSummary,
    addHotelRoom,
    updateHotelRoomStatus,
    postRoomCharge,
    addCateringEvent,
    updateAggregatorChannel,
    addHaccpLog,
    addAssetRecord,
    updateAssetStatus,
  } = useTygos();

  const isEn = lang === 'en';
  const currency = activeRestaurant.currency || (isEn ? 'EGP' : 'ج.م');
  const actorName = activeStaffUser?.name || (isEn ? 'Operations Manager' : 'مدير التشغيل');

  const [activeTab, setActiveTab] = useState<SuiteTab>('pms');

  // PMS Room form
  const [roomNo, setRoomNo] = useState('');
  const [roomFloor, setRoomFloor] = useState('1');
  const [guestDrafts, setGuestDrafts] = useState<Record<string, string>>({});
  const [chargeDesc, setChargeDesc] = useState<Record<string, string>>({});
  const [chargeAmount, setChargeAmount] = useState<Record<string, string>>({});

  // Catering form
  const [catTitle, setCatTitle] = useState('');
  const [catDate, setCatDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [catPax, setCatPax] = useState(80);
  const [catPrice, setCatPrice] = useState(450);
  const [catCost, setCatCost] = useState(190);
  const [catNotes, setCatNotes] = useState('');

  // HACCP form
  const [haccpType, setHaccpType] = useState<TygosHaccpLog['checkType']>('fridge_temp');
  const [haccpZone, setHaccpZone] = useState('ثلاجة اللحوم الرئيسية');
  const [haccpReading, setHaccpReading] = useState('3.2°C');
  const [haccpPassed, setHaccpPassed] = useState(true);
  const [haccpNotes, setHaccpNotes] = useState('');

  // Assets form
  const [assetName, setAssetName] = useState('');
  const [assetCategory, setAssetCategory] = useState('أفران ومعدات مطبخ');
  const [assetLocation, setAssetLocation] = useState('المطبخ الساخن');
  const [assetNextDate, setAssetNextDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    return d.toISOString().slice(0, 10);
  });
  const [repairCostDrafts, setRepairCostDrafts] = useState<Record<string, string>>({});

  const occupiedCount = useMemo(
    () => hotelRooms.filter((r) => r.status === 'occupied').length,
    [hotelRooms],
  );
  const totalFolioBalance = useMemo(
    () => hotelRooms.reduce((sum, r) => sum + (r.folioBalance || 0), 0),
    [hotelRooms],
  );

  const tabs: Array<{ id: SuiteTab; ar: string; en: string; icon: typeof BedDouble; enabled: boolean }> = [
    { id: 'pms', ar: 'الفنادق والغرف (PMS)', en: 'Hotel PMS & Folio', icon: BedDouble, enabled: operatingBlueprint.enableHotelPms },
    { id: 'catering', ar: 'الحفلات والبوفيهات', en: 'Banquets & Catering', icon: PartyPopper, enabled: operatingBlueprint.enableCatering },
    { id: 'aggregators', ar: 'منصات التوصيل والعمولات', en: 'Delivery Aggregators', icon: Truck, enabled: operatingBlueprint.enableAggregators },
    { id: 'haccp', ar: 'سلامة الغذاء HACCP', en: 'HACCP & FIFO/FEFO', icon: ShieldCheck, enabled: operatingBlueprint.enableHaccp },
    { id: 'assets', ar: 'الأصول والصيانة', en: 'Assets & Maintenance', icon: Wrench, enabled: operatingBlueprint.enableAssets },
    { id: 'usali', ar: 'تقارير الضيافة USALI', en: 'USALI P&L & Service', icon: DollarSign, enabled: operatingBlueprint.enableUsali },
  ];

  const handleAddRoom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomNo.trim()) return;
    addHotelRoom({ roomNumber: roomNo.trim(), floor: roomFloor.trim() || '1' });
    setRoomNo('');
  };

  const handleRoomStatus = (room: TygosHotelRoom, next: TygosHotelRoom['status']) => {
    const guestName = next === 'occupied' ? (guestDrafts[room.id] || room.guestName || (isEn ? 'Hotel Guest' : 'نزيل')) : undefined;
    updateHotelRoomStatus(room.id, next, guestName);
  };

  const handlePostCharge = (room: TygosHotelRoom) => {
    const amt = Number(chargeAmount[room.id] || 0);
    const desc = (chargeDesc[room.id] || '').trim() || (isEn ? 'Room Service F&B' : 'خدمة غرف / مطعم');
    if (amt <= 0) return;
    postRoomCharge(room.id, desc, amt, actorName);
    setChargeAmount((prev) => ({ ...prev, [room.id]: '' }));
    setChargeDesc((prev) => ({ ...prev, [room.id]: '' }));
  };

  const handleAddCatering = (e: React.FormEvent) => {
    e.preventDefault();
    if (!catTitle.trim()) return;
    addCateringEvent({
      titleAr: catTitle.trim(),
      titleEn: catTitle.trim(),
      eventDate: catDate,
      paxCount: Math.max(1, Number(catPax) || 1),
      pricePerPax: Math.max(0, Number(catPrice) || 0),
      estimatedCostPerPax: Math.max(0, Number(catCost) || 0),
      status: 'confirmed',
      notes: catNotes.trim(),
    });
    setCatTitle('');
    setCatNotes('');
  };

  const handleAddHaccp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!haccpZone.trim()) return;
    addHaccpLog({
      checkType: haccpType,
      zoneName: haccpZone.trim(),
      readingValue: haccpReading.trim() || (haccpPassed ? 'OK' : 'FAIL'),
      passed: haccpPassed,
      notes: haccpNotes.trim(),
      recordedBy: actorName,
    });
    setHaccpNotes('');
  };

  const handleAddAsset = (e: React.FormEvent) => {
    e.preventDefault();
    if (!assetName.trim()) return;
    addAssetRecord({
      nameAr: assetName.trim(),
      nameEn: assetName.trim(),
      category: assetCategory.trim(),
      location: assetLocation.trim(),
      status: 'operational',
      nextMaintenanceDate: assetNextDate,
      lastRepairCost: 0,
      notes: '',
    });
    setAssetName('');
  };

  const roomStatusMeta: Record<TygosHotelRoom['status'], { ar: string; en: string; cls: string }> = {
    vacant_clean: { ar: 'متاحة ونظيفة', en: 'Vacant Clean', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800' },
    occupied: { ar: 'مشغولة', en: 'Occupied', cls: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800' },
    dirty: { ar: 'تحتاج تنظيف', en: 'Dirty', cls: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800' },
    maintenance: { ar: 'صيانة', en: 'Maintenance', cls: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800' },
  };

  return (
    <div className="space-y-6 overflow-x-clip">
      {/* Header */}
      <div className="rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-[#FBF7EF] dark:bg-slate-900 p-5 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-extrabold text-[#E8833A]">
              {isEn ? 'TYGOS Hospitality Expansion Suite' : 'جناح الضيافة والفنادق والقرى السياحية والتوسع'}
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#0E1B3D] dark:text-white mt-1">
              {isEn
                ? 'Rooms, Banquets, Delivery Apps, Food Safety, Assets & Profit Reports'
                : 'إدارة الغرف، البوفيهات، تطبيقات التوصيل، الأمان الغذائي، الصيانة، وتقارير الأرباح'}
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
              {isEn
                ? 'Every enterprise hospitality module linked straight to your core inventory, sales & accounting engine.'
                : 'كل وحدات التوسع الفندقي والسياحي متصلة مباشرة بنفس المخزن والمبيعات وشجرة الحسابات بدون تكرار بيانات.'}
            </p>
          </div>
          <div className="grid grid-cols-3 gap-2.5 shrink-0">
            <div className="rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-start">
              <div className="text-[10px] font-bold text-slate-500">{isEn ? 'Occupancy' : 'إشغال الغرف'}</div>
              <div className="text-sm font-extrabold text-[#0E1B3D] dark:text-white tabular-nums">
                {occupiedCount}/{hotelRooms.length}
              </div>
            </div>
            <div className="rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-start">
              <div className="text-[10px] font-bold text-slate-500">{isEn ? 'Open Folio' : 'رصيد الغرف'}</div>
              <div className="text-sm font-extrabold text-[#0EA5E9] tabular-nums">
                {Math.round(totalFolioBalance).toLocaleString()} {currency}
              </div>
            </div>
            <div className="rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-[#0E1B3D] text-white px-3 py-2 text-start">
              <div className="text-[10px] font-bold text-[#FDBA74]">{isEn ? 'Prime Cost' : 'التكلفة الأساسية'}</div>
              <div className="text-sm font-extrabold tabular-nums">{usaliSummary.primeCostPct}%</div>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 pt-2 border-t border-[#E6D9C3] dark:border-slate-800">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-extrabold transition-colors ${
                  active
                    ? 'bg-[#0E1B3D] text-white dark:bg-[#E8833A] dark:text-slate-950'
                    : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-[#E6D9C3] dark:border-slate-700 hover:bg-[#F3EBDD] dark:hover:bg-slate-700'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{isEn ? t.en : t.ar}</span>
                {!t.enabled && (
                  <span className="text-[9px] px-1.5 py-0.5 rounded bg-slate-200/70 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                    {isEn ? 'Off' : 'معطّل'}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* 1. HOTEL PMS & ROOM CHARGE FOLIO */}
      {activeTab === 'pms' && (
        <div className="space-y-4">
          <form
            onSubmit={handleAddRoom}
            className="rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-end gap-3"
          >
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">
                {isEn ? 'Room Number' : 'رقم الغرفة'}
              </label>
              <input
                type="text"
                value={roomNo}
                onChange={(e) => setRoomNo(e.target.value)}
                placeholder="305"
                className="w-28 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-[#0E1B3D] dark:text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">
                {isEn ? 'Floor' : 'الدور'}
              </label>
              <input
                type="text"
                value={roomFloor}
                onChange={(e) => setRoomFloor(e.target.value)}
                className="w-24 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-[#0E1B3D] dark:text-white"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-[#0E1B3D] text-white dark:bg-[#E8833A] dark:text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isEn ? 'Add Room' : 'إضافة غرفة'}</span>
            </button>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {hotelRooms.map((rm) => {
              const meta = roomStatusMeta[rm.status];
              return (
                <div
                  key={rm.id}
                  className="rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-base font-extrabold text-[#0E1B3D] dark:text-white">
                        {isEn ? `Room ${rm.roomNumber}` : `غرفة ${rm.roomNumber}`}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {isEn ? `Floor ${rm.floor}` : `الدور ${rm.floor}`}
                        {rm.guestName ? ` · ${rm.guestName}` : ''}
                      </div>
                    </div>
                    <span className={`text-[10px] font-extrabold px-2 py-1 rounded-lg border ${meta.cls}`}>
                      {isEn ? meta.en : meta.ar}
                    </span>
                  </div>

                  <div className="rounded-xl bg-[#FAF6EE] dark:bg-slate-800 px-3 py-2 flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-600 dark:text-slate-300">
                      {isEn ? 'Folio Balance' : 'رصيد الفاتورة (Folio)'}
                    </span>
                    <span className="font-extrabold text-[#0E1B3D] dark:text-[#FDBA74] tabular-nums">
                      {rm.folioBalance.toLocaleString()} {currency}
                    </span>
                  </div>

                  {rm.status !== 'occupied' ? (
                    <div className="flex flex-wrap gap-2">
                      <input
                        type="text"
                        value={guestDrafts[rm.id] || ''}
                        onChange={(e) => setGuestDrafts((p) => ({ ...p, [rm.id]: e.target.value }))}
                        placeholder={isEn ? 'Guest name...' : 'اسم النزيل...'}
                        className="flex-1 min-w-[120px] px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-[#0E1B3D] dark:text-white"
                      />
                      <button
                        type="button"
                        onClick={() => handleRoomStatus(rm, 'occupied')}
                        className="px-3 py-1.5 rounded-lg bg-sky-600 text-white text-[11px] font-extrabold"
                      >
                        {isEn ? 'Check-In' : 'تسكين'}
                      </button>
                      {rm.status === 'dirty' && (
                        <button
                          type="button"
                          onClick={() => handleRoomStatus(rm, 'vacant_clean')}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-[11px] font-extrabold"
                        >
                          {isEn ? 'Mark Clean' : 'تم التنظيف'}
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="grid grid-cols-3 gap-1.5">
                        <input
                          type="text"
                          value={chargeDesc[rm.id] || ''}
                          onChange={(e) => setChargeDesc((p) => ({ ...p, [rm.id]: e.target.value }))}
                          placeholder={isEn ? 'Charge item' : 'بيان الطلب'}
                          className="col-span-2 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[11px] text-[#0E1B3D] dark:text-white"
                        />
                        <input
                          type="number"
                          min="0"
                          value={chargeAmount[rm.id] || ''}
                          onChange={(e) => setChargeAmount((p) => ({ ...p, [rm.id]: e.target.value }))}
                          placeholder={currency}
                          className="px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[11px] font-bold tabular-nums text-[#0E1B3D] dark:text-white"
                        />
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => handlePostCharge(rm)}
                          className="flex-1 py-1.5 rounded-lg bg-[#0E1B3D] text-white dark:bg-[#E8833A] dark:text-slate-950 text-[11px] font-extrabold"
                        >
                          {isEn ? 'Post Room Charge' : 'ترحيل للغرفة'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRoomStatus(rm, 'dirty')}
                          className="px-3 py-1.5 rounded-lg border border-rose-300 dark:border-rose-800 text-rose-600 dark:text-rose-300 text-[11px] font-extrabold"
                        >
                          {isEn ? 'Check-Out' : 'مغادرة'}
                        </button>
                      </div>
                    </div>
                  )}

                  {rm.charges.length > 0 && (
                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1 max-h-24 overflow-y-auto">
                      {rm.charges.map((chg) => (
                        <div key={chg.id} className="flex items-center justify-between text-[11px]">
                          <span className="text-slate-600 dark:text-slate-300 truncate">{chg.desc}</span>
                          <span className="font-bold tabular-nums text-[#0E1B3D] dark:text-white">
                            {chg.amount.toLocaleString()} {currency}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 2. BANQUETS & CATERING (PER PAX) */}
      {activeTab === 'catering' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <form
            onSubmit={handleAddCatering}
            className="xl:col-span-4 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 h-fit"
          >
            <h3 className="text-sm font-extrabold text-[#0E1B3D] dark:text-white">
              {isEn ? 'New Banquet / Catering Event' : 'حجز حفلة / بوفيه / مؤتمر (Per Pax)'}
            </h3>
            <input
              type="text"
              value={catTitle}
              onChange={(e) => setCatTitle(e.target.value)}
              placeholder={isEn ? 'Event title (e.g. Corporate Dinner)' : 'اسم الفعالية (مثال: مؤتمر شركة النور)'}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-[#0E1B3D] dark:text-white"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-1">{isEn ? 'Date' : 'التاريخ'}</label>
                <input
                  type="date"
                  value={catDate}
                  onChange={(e) => setCatDate(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-[#0E1B3D] dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-1">{isEn ? 'Guests (Pax)' : 'عدد الأفراد (Pax)'}</label>
                <input
                  type="number"
                  min="1"
                  value={catPax}
                  onChange={(e) => setCatPax(Number(e.target.value) || 1)}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold tabular-nums text-[#0E1B3D] dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-1">{isEn ? 'Price / Pax' : 'سعر الفرد'}</label>
                <input
                  type="number"
                  min="0"
                  value={catPrice}
                  onChange={(e) => setCatPrice(Number(e.target.value) || 0)}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold tabular-nums text-[#0E1B3D] dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-1">{isEn ? 'Est. Cost / Pax' : 'تكلفة الفرد التقديرية'}</label>
                <input
                  type="number"
                  min="0"
                  value={catCost}
                  onChange={(e) => setCatCost(Number(e.target.value) || 0)}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold tabular-nums text-[#0E1B3D] dark:text-white"
                />
              </div>
            </div>
            <input
              type="text"
              value={catNotes}
              onChange={(e) => setCatNotes(e.target.value)}
              placeholder={isEn ? 'Menu notes & special setups' : 'ملاحظات المنيو المجمع والتجهيز'}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-[#0E1B3D] dark:text-white"
            />
            <div className="rounded-xl bg-[#FAF6EE] dark:bg-slate-800 p-3 flex items-center justify-between text-xs font-extrabold">
              <span>{isEn ? 'Projected Margin' : 'الربح المتوقع للحفلة'}</span>
              <span className="text-emerald-600 tabular-nums">
                {((catPrice - catCost) * catPax).toLocaleString()} {currency}
              </span>
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#0E1B3D] text-white dark:bg-[#E8833A] dark:text-slate-950 text-xs font-extrabold"
            >
              {isEn ? 'Save Banquet Contract' : 'اعتماد وتخزين الحفلة'}
            </button>
          </form>

          <div className="xl:col-span-8 space-y-3">
            {cateringEvents.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#D8CBB4] dark:border-slate-700 bg-white dark:bg-slate-900 p-8 text-center text-xs text-slate-500">
                {isEn
                  ? 'No catering events recorded yet. Create your first Per-Pax quote on the left.'
                  : 'لا توجد حفلات أو بوفيهات مسجلة حالياً — أنشئ أول عرض سعر بعدد الأفراد (Per Pax).'}
              </div>
            ) : (
              cateringEvents.map((ev) => {
                const revenue = ev.paxCount * ev.pricePerPax;
                const cost = ev.paxCount * ev.estimatedCostPerPax;
                const profit = revenue - cost;
                const marginPct = revenue > 0 ? Math.round((profit / revenue) * 100) : 0;
                return (
                  <div
                    key={ev.id}
                    className="rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="text-sm font-extrabold text-[#0E1B3D] dark:text-white">
                        {isEn ? ev.titleEn : ev.titleAr}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {ev.eventDate} · {ev.paxCount} Pax · {ev.pricePerPax} {currency}/Pax
                      </div>
                      {ev.notes && <div className="text-[11px] text-slate-400 mt-1">{ev.notes}</div>}
                    </div>
                    <div className="text-start sm:text-end space-y-0.5 shrink-0">
                      <div className="text-sm font-extrabold text-[#0E1B3D] dark:text-[#FDBA74] tabular-nums">
                        {revenue.toLocaleString()} {currency}
                      </div>
                      <div className="text-xs font-bold text-emerald-600 tabular-nums">
                        {isEn ? `Net ${profit.toLocaleString()} (${marginPct}%)` : `صافي ${profit.toLocaleString()} (${marginPct}%)`}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* 3. DELIVERY AGGREGATORS & COMMISSION NET PROFIT */}
      {activeTab === 'aggregators' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {aggregatorChannels.map((ch) => {
            const platformOrderPrice = ch.avgBaseOrderValue * (1 + ch.markupPct / 100);
            const commissionAmt = platformOrderPrice * (ch.commissionPct / 100);
            const netPerOrder = platformOrderPrice - commissionAmt - ch.packagingFeePerOrder;
            const monthlyNet = netPerOrder * ch.monthlyOrders;
            const effectivePct = platformOrderPrice > 0 ? Math.round((netPerOrder / platformOrderPrice) * 100) : 0;
            return (
              <div
                key={ch.id}
                className="rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="text-base font-extrabold text-[#0E1B3D] dark:text-white">{ch.name}</div>
                  <button
                    type="button"
                    onClick={() => updateAggregatorChannel({ ...ch, active: !ch.active })}
                    className={`text-[10px] font-extrabold px-2.5 py-1 rounded-lg ${
                      ch.active
                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                        : 'bg-slate-100 text-slate-500 dark:bg-slate-800'
                    }`}
                  >
                    {ch.active ? (isEn ? 'Active' : 'مفعّل') : (isEn ? 'Paused' : 'متوقف')}
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <label className="space-y-1">
                    <span className="text-[10px] font-bold text-slate-500">{isEn ? 'Commission %' : 'العمولة %'}</span>
                    <input
                      type="number"
                      min="0"
                      max="60"
                      value={ch.commissionPct}
                      onChange={(e) => updateAggregatorChannel({ ...ch, commissionPct: Number(e.target.value) || 0 })}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-bold tabular-nums text-[#0E1B3D] dark:text-white"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[10px] font-bold text-slate-500">{isEn ? 'Menu Markup %' : 'رفع سعر المنصة %'}</span>
                    <input
                      type="number"
                      min="0"
                      max="50"
                      value={ch.markupPct}
                      onChange={(e) => updateAggregatorChannel({ ...ch, markupPct: Number(e.target.value) || 0 })}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-bold tabular-nums text-[#0E1B3D] dark:text-white"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[10px] font-bold text-slate-500">{isEn ? 'Packaging / Order' : 'تكلفة التغليف'}</span>
                    <input
                      type="number"
                      min="0"
                      value={ch.packagingFeePerOrder}
                      onChange={(e) => updateAggregatorChannel({ ...ch, packagingFeePerOrder: Number(e.target.value) || 0 })}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-bold tabular-nums text-[#0E1B3D] dark:text-white"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[10px] font-bold text-slate-500">{isEn ? 'Monthly Orders' : 'أوردرات الشهر'}</span>
                    <input
                      type="number"
                      min="0"
                      value={ch.monthlyOrders}
                      onChange={(e) => updateAggregatorChannel({ ...ch, monthlyOrders: Number(e.target.value) || 0 })}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-bold tabular-nums text-[#0E1B3D] dark:text-white"
                    />
                  </label>
                </div>

                <div className="rounded-xl bg-[#FAF6EE] dark:bg-slate-800 p-3 space-y-1.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-500">{isEn ? 'Platform Ticket' : 'سعر الطلب بالمنصة'}</span>
                    <span className="font-bold tabular-nums">{Math.round(platformOrderPrice)} {currency}</span>
                  </div>
                  <div className="flex justify-between text-rose-600 dark:text-rose-400">
                    <span>{isEn ? 'Commission + Pack' : 'العمولة + التغليف'}</span>
                    <span className="font-bold tabular-nums">-{Math.round(commissionAmt + ch.packagingFeePerOrder)} {currency}</span>
                  </div>
                  <div className="flex justify-between pt-1 border-t border-[#E6D9C3] dark:border-slate-700 font-extrabold text-[#0E1B3D] dark:text-[#FDBA74]">
                    <span>{isEn ? `Net / Order (${effectivePct}%)` : `الصافي للطلب (${effectivePct}%)`}</span>
                    <span className="tabular-nums">{Math.round(netPerOrder)} {currency}</span>
                  </div>
                  <div className="flex justify-between text-emerald-600 dark:text-emerald-400 font-extrabold">
                    <span>{isEn ? 'Monthly Net Revenue' : 'صافي الدخل الشهري'}</span>
                    <span className="tabular-nums">{Math.round(monthlyNet).toLocaleString()} {currency}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 4. HACCP, FIFO/FEFO DAILY CHECKLISTS */}
      {activeTab === 'haccp' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <form
            onSubmit={handleAddHaccp}
            className="xl:col-span-4 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 h-fit"
          >
            <h3 className="text-sm font-extrabold text-[#0E1B3D] dark:text-white">
              {isEn ? 'Log HACCP / FIFO / FEFO Check' : 'تسجيل فحص سلامة غذاء يومي (HACCP)'}
            </h3>
            <select
              value={haccpType}
              onChange={(e) => setHaccpType(e.target.value as TygosHaccpLog['checkType'])}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-[#0E1B3D] dark:text-white"
            >
              <option value="fridge_temp">{isEn ? 'Fridge Temperature (0-4°C)' : 'حرارة الثلاجات (0-4°C)'}</option>
              <option value="freezer_temp">{isEn ? 'Freezer Temperature (-18°C)' : 'حرارة الفريزر (-18°C)'}</option>
              <option value="expiry_fifo">{isEn ? 'FIFO / FEFO Expiry Check' : 'مراجعة الصلاحية FIFO/FEFO'}</option>
              <option value="sanitation">{isEn ? 'Sanitation & Hygiene' : 'النظافة والتعقيم اليومي'}</option>
            </select>
            <input
              type="text"
              value={haccpZone}
              onChange={(e) => setHaccpZone(e.target.value)}
              placeholder={isEn ? 'Zone / Equipment name' : 'المنطقة أو الثلاجة'}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-[#0E1B3D] dark:text-white"
            />
            <input
              type="text"
              value={haccpReading}
              onChange={(e) => setHaccpReading(e.target.value)}
              placeholder={isEn ? 'Reading (e.g. 3.2°C / Valid)' : 'القراءة (مثال: 3.2°C / سليم)'}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-[#0E1B3D] dark:text-white"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setHaccpPassed(true)}
                className={`flex-1 py-2 rounded-xl text-xs font-extrabold border inline-flex items-center justify-center gap-1 ${
                  haccpPassed ? 'bg-emerald-600 text-white border-emerald-600' : 'border-slate-200 dark:border-slate-700 text-slate-500'
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{isEn ? 'Passed' : 'مطابق'}</span>
              </button>
              <button
                type="button"
                onClick={() => setHaccpPassed(false)}
                className={`flex-1 py-2 rounded-xl text-xs font-extrabold border inline-flex items-center justify-center gap-1 ${
                  !haccpPassed ? 'bg-rose-600 text-white border-rose-600' : 'border-slate-200 dark:border-slate-700 text-slate-500'
                }`}
              >
                <XCircle className="w-3.5 h-3.5" />
                <span>{isEn ? 'Issue' : 'مخالفة'}</span>
              </button>
            </div>
            <input
              type="text"
              value={haccpNotes}
              onChange={(e) => setHaccpNotes(e.target.value)}
              placeholder={isEn ? 'Corrective action / note' : 'الإجراء التصحيحي أو ملاحظة'}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-[#0E1B3D] dark:text-white"
            />
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#0E1B3D] text-white dark:bg-[#E8833A] dark:text-slate-950 text-xs font-extrabold"
            >
              {isEn ? 'Save Daily Log' : 'حفظ القراءة في السجل'}
            </button>
          </form>

          <div className="xl:col-span-8 space-y-2.5">
            {haccpLogs.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#D8CBB4] dark:border-slate-700 bg-white dark:bg-slate-900 p-8 text-center text-xs text-slate-500">
                {isEn ? 'No HACCP checks logged today yet.' : 'لم يتم تسجيل فحوصات سلامة غذاء بعد.'}
              </div>
            ) : (
              haccpLogs.map((log) => (
                <div
                  key={log.id}
                  className="rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <div className="font-extrabold text-[#0E1B3D] dark:text-white">
                      {log.zoneName} · <span className="font-mono text-[#0EA5E9]">{log.readingValue}</span>
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {log.checkType} · {log.recordedBy} · {new Date(log.createdAt).toLocaleString()}
                    </div>
                    {log.notes && <div className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">{log.notes}</div>}
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold ${
                      log.passed
                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                        : 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300'
                    }`}
                  >
                    {log.passed ? (isEn ? 'Passed' : 'مطابق') : (isEn ? 'Action Required' : 'يحتاج متابعة')}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* 5. ASSETS & PREVENTIVE MAINTENANCE (6030) */}
      {activeTab === 'assets' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <form
            onSubmit={handleAddAsset}
            className="xl:col-span-4 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 h-fit"
          >
            <h3 className="text-sm font-extrabold text-[#0E1B3D] dark:text-white">
              {isEn ? 'Register Equipment / Asset' : 'تسجيل أصل / معدة وصيانة دورية'}
            </h3>
            <input
              type="text"
              value={assetName}
              onChange={(e) => setAssetName(e.target.value)}
              placeholder={isEn ? 'e.g. Rational Combi Oven #1' : 'مثال: فرن كومبي إيطالي #1'}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-[#0E1B3D] dark:text-white"
            />
            <input
              type="text"
              value={assetCategory}
              onChange={(e) => setAssetCategory(e.target.value)}
              placeholder={isEn ? 'Category' : 'التصنيف'}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-[#0E1B3D] dark:text-white"
            />
            <input
              type="text"
              value={assetLocation}
              onChange={(e) => setAssetLocation(e.target.value)}
              placeholder={isEn ? 'Location / Branch' : 'القسم / الفرع'}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-[#0E1B3D] dark:text-white"
            />
            <div>
              <label className="block text-[10px] font-bold text-slate-500 mb-1">
                {isEn ? 'Next Preventive Maintenance' : 'موعد الصيانة الدورية القادمة'}
              </label>
              <input
                type="date"
                value={assetNextDate}
                onChange={(e) => setAssetNextDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-[#0E1B3D] dark:text-white"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#0E1B3D] text-white dark:bg-[#E8833A] dark:text-slate-950 text-xs font-extrabold"
            >
              {isEn ? 'Add Asset' : 'إضافة المعدة للسجل'}
            </button>
          </form>

          <div className="xl:col-span-8 space-y-3">
            {assets.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#D8CBB4] dark:border-slate-700 bg-white dark:bg-slate-900 p-8 text-center text-xs text-slate-500">
                {isEn ? 'No assets registered yet.' : 'لم تتم إضافة معدات أو أصول بعد.'}
              </div>
            ) : (
              assets.map((ast) => (
                <div
                  key={ast.id}
                  className="rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <div className="font-extrabold text-[#0E1B3D] dark:text-white text-sm">
                      {isEn ? ast.nameEn : ast.nameAr}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {ast.category} · {ast.location} · {isEn ? 'Next Service' : 'الصيانة القادمة'}: {ast.nextMaintenanceDate}
                    </div>
                    {ast.lastRepairCost > 0 && (
                      <div className="text-[11px] font-bold text-rose-600 mt-0.5 tabular-nums">
                        {isEn ? 'Last repair (6030):' : 'آخر تكلفة صيانة (حساب 6030):'} {ast.lastRepairCost.toLocaleString()} {currency}
                      </div>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <input
                      type="number"
                      min="0"
                      value={repairCostDrafts[ast.id] || ''}
                      onChange={(e) => setRepairCostDrafts((p) => ({ ...p, [ast.id]: e.target.value }))}
                      placeholder={isEn ? 'Repair cost' : 'تكلفة صيانة'}
                      className="w-24 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[11px] font-bold tabular-nums text-[#0E1B3D] dark:text-white"
                    />
                    <select
                      value={ast.status}
                      onChange={(e) =>
                        updateAssetStatus(
                          ast.id,
                          e.target.value as TygosAssetRecord['status'],
                          Number(repairCostDrafts[ast.id] || 0) || undefined,
                        )
                      }
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[11px] font-extrabold text-[#0E1B3D] dark:text-white"
                    >
                      <option value="operational">{isEn ? 'Operational' : 'تعمل'}</option>
                      <option value="needs_service">{isEn ? 'Needs Service' : 'تحتاج صيانة'}</option>
                      <option value="out_of_order">{isEn ? 'Out of Order' : 'متوقفة'}</option>
                    </select>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* 6. USALI P&L + 12% SERVICE CHARGE + TIPS POOL */}
      {activeTab === 'usali' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              { labelAr: 'نسبة تكلفة الطعام (Food Cost %)', labelEn: 'Food Cost %', val: `${usaliSummary.foodCostPct}%`, subAr: 'الهدف الفندقي: 28% – 32%', subEn: 'Benchmark: 28% – 32%', cls: 'text-[#0EA5E9]' },
              { labelAr: 'نسبة تكلفة المشروبات (Beverage %)', labelEn: 'Beverage Cost %', val: `${usaliSummary.beverageCostPct}%`, subAr: 'الهدف الفندقي: 18% – 24%', subEn: 'Benchmark: 18% – 24%', cls: 'text-indigo-600 dark:text-indigo-400' },
              { labelAr: 'التكلفة الأولية (Prime Cost)', labelEn: 'Prime Cost (COGS + Labor)', val: `${usaliSummary.primeCostPct}%`, subAr: `${Math.round(usaliSummary.primeCost).toLocaleString()} ${currency}`, subEn: `${Math.round(usaliSummary.primeCost).toLocaleString()} ${currency}`, cls: usaliSummary.primeCostPct <= 60 ? 'text-emerald-600' : 'text-rose-600' },
              { labelAr: 'رسوم الخدمة الفندقية (12%)', labelEn: '12% Service Charge Pool', val: `${Math.round(usaliSummary.serviceCharge12).toLocaleString()} ${currency}`, subAr: 'توزيع تلقائي على الفريق في فريقي', subEn: 'Auto-distributed via Fareeqy', cls: 'text-[#E8833A]' },
              { labelAr: 'صندوق الإكراميات (Tips Pool)', labelEn: 'Tips Pool Estimate', val: `${Math.round(usaliSummary.tipsPoolEstimate).toLocaleString()} ${currency}`, subAr: 'مربوط بعدد ساعات العمل بالورديات', subEn: 'Linked to shift hours', cls: 'text-emerald-600' },
              { labelAr: 'صافي الربح التشغيلي (USALI GOP)', labelEn: 'Operating Profit (GOP)', val: `${Math.round(financialSummary.netProfit).toLocaleString()} ${currency}`, subAr: `إيراد: ${Math.round(financialSummary.revenue).toLocaleString()} ${currency}`, subEn: `Revenue: ${Math.round(financialSummary.revenue).toLocaleString()} ${currency}`, cls: financialSummary.netProfit >= 0 ? 'text-emerald-600' : 'text-rose-600' },
            ].map((kpi, i) => (
              <div
                key={i}
                className="rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-1.5"
              >
                <div className="text-xs font-bold text-slate-500">{isEn ? kpi.labelEn : kpi.labelAr}</div>
                <div className={`text-2xl font-extrabold tabular-nums ${kpi.cls}`}>{kpi.val}</div>
                <div className="text-[11px] font-semibold text-slate-400">{isEn ? kpi.subEn : kpi.subAr}</div>
              </div>
            ))}
          </div>

          <div className="rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-[#FBF7EF] dark:bg-slate-900 p-5 flex items-start gap-3 text-xs text-slate-700 dark:text-slate-300">
            <ClipboardCheck className="w-5 h-5 text-[#10B981] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="font-extrabold text-[#0E1B3D] dark:text-white">
                {isEn ? 'Hospitality Accounting Standard (USALI 11th Ed. Alignment)' : 'معيار المحاسبة الفندقية العالمي (USALI)'}
              </div>
              <p>
                {isEn
                  ? 'Food & Beverage costs are split cleanly from direct/indirect payroll, 12% service charge, waste (6020), and net VAT (2210 − 1150) so hotel owners, silent partners, and general managers read one verified profit figure.'
                  : 'يتم فصل تكلفة الأكل عن المشروبات وعن العمالة المباشرة والإدارية ورسوم الخدمة 12% والهدر (6020) وصافي ضريبة القيمة المضافة (2210 − 1150) عشان المالك التشغيلي والشركاء يقرأوا رقم ربح واحد مؤكد.'}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
