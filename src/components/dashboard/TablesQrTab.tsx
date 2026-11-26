import { useState } from 'react';
import { Plus, ExternalLink } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { QrCodeStyledPreview } from '../QrCodeStyledPreview';
import { QrStyleConfig, RestaurantTable } from '../../types/soufra';

interface TablesQrTabProps {
  onOpenTableMenu: (tableNumber: string, hallName: string) => void;
}

export function TablesQrTab({ onOpenTableMenu }: TablesQrTabProps) {
  const {
    lang,
    activeRestaurant,
    halls,
    tables,
    addTable,
    updateTableQrStyle,
    updateTableStatus,
  } = useApp();
  const isEn = lang === 'en';

  const [selectedTableId, setSelectedTableId] = useState<string>(tables[0]?.id || '');
  const [newTableNo, setNewTableNo] = useState('');
  const [newSeats, setNewSeats] = useState('4');
  const [newHallId, setNewHallId] = useState(halls[0]?.id || '');

  const selectedTable = tables.find((t) => t.id === selectedTableId) || tables[0];

  const handleAddTable = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTableNo.trim()) return;
    addTable({
      hallId: newHallId || halls[0]?.id || '',
      tableNumber: newTableNo.trim(),
      seats: Number(newSeats) || 4,
    });
    setNewTableNo('');
  };

  const updateSelectedQr = (patch: Partial<QrStyleConfig>) => {
    if (!selectedTable) return;
    updateTableQrStyle(selectedTable.id, { ...selectedTable.qrStyle, ...patch });
  };

  const statusLabel = (s: RestaurantTable['status']) => {
    if (s === 'empty') return isEn ? 'Available' : 'متاحة';
    if (s === 'occupied') return isEn ? 'Occupied' : 'مشغولة';
    if (s === 'bill_requested') return isEn ? 'Bill Requested' : 'طلب شيك';
    return isEn ? 'Overdue' : 'متأخرة';
  };

  const qrTargetUrl = selectedTable
    ? `${window.location.origin}/?menu=${activeRestaurant.slug}&table=${encodeURIComponent(
        selectedTable.tableNumber,
      )}&hall=${encodeURIComponent(selectedTable.hallNameEn)}`
    : `${window.location.origin}/?menu=${activeRestaurant.slug}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            {isEn ? 'Dining Tables & Custom Branded QR Studio' : 'إدارة الطاولات واستوديو QR المخصص'}
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {isEn
              ? 'Generate styled table QR codes with embedded Soufra QR branding and instant PNG/SVG downloads.'
              : 'تخصيص أكواد QR لكل طاولة وصالة مع الشعار والألوان وتحميلها للطباعة فوراً.'}
          </p>
        </div>

        <form onSubmit={handleAddTable} className="flex flex-wrap items-center gap-2">
          <select
            value={newHallId}
            onChange={(e) => setNewHallId(e.target.value)}
            className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
          >
            {halls.map((h) => (
              <option key={h.id} value={h.id}>
                {isEn ? h.nameEn : h.nameAr}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={newTableNo}
            onChange={(e) => setNewTableNo(e.target.value)}
            placeholder={isEn ? 'Table # (e.g. T-09)' : 'رقم الطاولة (T-09)'}
            className="w-32 px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
          />
          <input
            type="number"
            value={newSeats}
            onChange={(e) => setNewSeats(e.target.value)}
            min={1}
            max={20}
            className="w-16 px-2.5 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white tabular-nums"
          />
          <button
            type="submit"
            className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950 hover:opacity-90 flex items-center gap-1.5 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{isEn ? 'Add Table' : 'إضافة طاولة'}</span>
          </button>
        </form>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Tables Floor Grid */}
        <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {tables.map((tbl) => {
            const isSelected = selectedTable?.id === tbl.id;
            return (
              <div
                key={tbl.id}
                onClick={() => setSelectedTableId(tbl.id)}
                className={`cursor-pointer p-4 rounded-xl border transition-colors bg-white dark:bg-slate-900 ${
                  isSelected
                    ? 'border-amber-500 ring-1 ring-amber-500/40'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-600'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {isEn ? tbl.hallNameEn : tbl.hallNameAr} · {tbl.seats}{' '}
                      {isEn ? 'Seats' : 'مقاعد'}
                    </div>
                    <div className="mt-1 text-lg font-bold text-slate-900 dark:text-white tabular-nums">
                      {tbl.tableNumber}
                    </div>
                  </div>
                  <span
                    className={`text-xs font-semibold ${
                      tbl.status === 'empty'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : tbl.status === 'occupied'
                          ? 'text-blue-600 dark:text-blue-400'
                          : tbl.status === 'bill_requested'
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {statusLabel(tbl.status)}
                  </span>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                  <select
                    value={tbl.status}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) =>
                      updateTableStatus(tbl.id, e.target.value as RestaurantTable['status'])
                    }
                    className="px-2 py-1 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200"
                  >
                    <option value="empty">{isEn ? 'Available' : 'متاحة'}</option>
                    <option value="occupied">{isEn ? 'Occupied' : 'مشغولة'}</option>
                    <option value="bill_requested">{isEn ? 'Bill Requested' : 'طلب شيك'}</option>
                    <option value="overdue">{isEn ? 'Overdue' : 'متأخرة'}</option>
                  </select>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenTableMenu(
                        tbl.tableNumber,
                        isEn ? tbl.hallNameEn : tbl.hallNameAr,
                      );
                    }}
                    className="text-xs font-medium text-amber-600 dark:text-amber-400 hover:underline inline-flex items-center gap-1"
                  >
                    <span>{isEn ? 'Test Scan' : 'معاينة المنيو'}</span>
                    <ExternalLink className="w-3 h-3" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* QR Customizer Panel */}
        {selectedTable && (
          <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-5">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                {isEn
                  ? `QR Studio — Table ${selectedTable.tableNumber}`
                  : `تخصيص QR — طاولة ${selectedTable.tableNumber}`}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 break-all font-mono mt-1">
                {qrTargetUrl}
              </p>
            </div>

            <QrCodeStyledPreview
              url={qrTargetUrl}
              styleConfig={selectedTable.qrStyle}
              logoUrl={activeRestaurant.logoUrl}
              downloadName={`${activeRestaurant.slug}-${selectedTable.tableNumber}`}
              isEn={isEn}
            />

            <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
              <div>
                <label className="block text-slate-500 mb-1">
                  {isEn ? 'Dot Geometry' : 'شكل النقاط'}
                </label>
                <select
                  value={selectedTable.qrStyle.dotStyle}
                  onChange={(e) =>
                    updateSelectedQr({
                      dotStyle: e.target.value as QrStyleConfig['dotStyle'],
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                >
                  <option value="rounded">Rounded</option>
                  <option value="dots">Circular Dots</option>
                  <option value="classy-rounded">Classy Rounded</option>
                  <option value="square">Classic Square</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-500 mb-1">
                    {isEn ? 'QR Color' : 'لون الكود'}
                  </label>
                  <input
                    type="color"
                    value={selectedTable.qrStyle.fgColor}
                    onChange={(e) => updateSelectedQr({ fgColor: e.target.value })}
                    className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer"
                  />
                </div>
                <div>
                  <label className="block text-slate-500 mb-1">
                    {isEn ? 'Background' : 'لون الخلفية'}
                  </label>
                  <input
                    type="color"
                    value={selectedTable.qrStyle.bgColor}
                    onChange={(e) => updateSelectedQr({ bgColor: e.target.value })}
                    className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer"
                  />
                </div>
              </div>

              <label className="flex items-center justify-between pt-2 cursor-pointer">
                <span className="text-slate-700 dark:text-slate-300">
                  {isEn ? 'Embed Soufra QR Logo' : 'دمج شعار سفرة QR بالمنتصف'}
                </span>
                <input
                  type="checkbox"
                  checked={selectedTable.qrStyle.includeLogo}
                  onChange={(e) => updateSelectedQr({ includeLogo: e.target.checked })}
                  className="h-4 w-4 rounded border-slate-300 text-amber-500"
                />
              </label>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
