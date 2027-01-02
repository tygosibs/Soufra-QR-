import { AppLang, Order, OrderItem, Restaurant } from '../types/soufra';

export type PrinterTransport = 'bluetooth' | 'serial' | 'usb' | 'browser';
export type ThermalPaperWidth = 58 | 80;

export interface TicketLine {
  kind: 'header' | 'meta' | 'divider' | 'item' | 'note' | 'total';
  left: string;
  right?: string;
  bold?: boolean;
}

export interface FormattedTicket {
  title: string;
  subtitle: string;
  paperWidth: ThermalPaperWidth;
  lines: TicketLine[];
}

// ESC/POS byte constants
const ESC = 0x1b;
const GS = 0x1d;
const INIT_PRINTER = [ESC, 0x40];
const ALIGN_CENTER = [ESC, 0x61, 0x01];
const ALIGN_LEFT = [ESC, 0x61, 0x00];
const BOLD_ON = [ESC, 0x45, 0x01];
const BOLD_OFF = [ESC, 0x45, 0x00];
const CUT_PAPER = [GS, 0x56, 0x42, 0x00];

export function buildCustomerReceiptTicket(
  restaurant: Restaurant,
  order: Order,
  lang: AppLang,
  paperWidth: ThermalPaperWidth = 80,
): FormattedTicket {
  const isEn = lang === 'en';
  const restaurantName = isEn ? restaurant.nameEn || restaurant.nameAr : restaurant.nameAr;

  const lines: TicketLine[] = [
    { kind: 'header', left: restaurantName, bold: true },
    {
      kind: 'meta',
      left: `${isEn ? 'Order' : 'طلب'} #${order.orderNumber}`,
      right: new Date(order.createdAt).toLocaleTimeString(isEn ? 'en-US' : 'ar-EG', {
        hour: '2-digit',
        minute: '2-digit',
      }),
    },
    {
      kind: 'meta',
      left: order.tableNumber
        ? `${isEn ? 'Table' : 'طاولة'} ${order.tableNumber}`
        : isEn
          ? order.orderType.toUpperCase()
          : order.orderType === 'delivery'
            ? 'دليفري'
            : 'استلام',
      right: order.customerName,
    },
    { kind: 'divider', left: '--------------------------------' },
  ];

  // Check if multiple people ordered on the same shared table
  const guestBuckets = new Map<string, OrderItem[]>();
  for (const item of order.items) {
    const g = (item.guestName || '').trim() || order.customerName || (isEn ? 'Guest' : 'ضيف');
    const arr = guestBuckets.get(g) || [];
    arr.push(item);
    guestBuckets.set(g, arr);
  }
  const hasMultipleGuests = guestBuckets.size > 1;

  if (hasMultipleGuests) {
    const subtotalRatio = order.subtotal > 0 ? order.total / order.subtotal : 1;
    for (const [guest, gItems] of guestBuckets.entries()) {
      const gSub = gItems.reduce((s, i) => s + i.lineTotal, 0);
      const gShareTotal = Number((gSub * subtotalRatio).toFixed(2));
      lines.push({
        kind: 'meta',
        left: `👤 ${guest}`,
        right: `${gShareTotal.toFixed(2)} ${restaurant.currency}`,
        bold: true,
      });
      for (const item of gItems) {
        lines.push({
          kind: 'item',
          left: `  ${item.quantity}x ${isEn ? item.nameEn : item.nameAr}${item.sizeName ? ` (${item.sizeName})` : ''}`,
          right: `${item.lineTotal.toFixed(2)}`,
        });
        if (item.addonNames.length > 0) {
          lines.push({ kind: 'note', left: `  + ${item.addonNames.join(', ')}` });
        }
        if (item.notes) {
          lines.push({ kind: 'note', left: `  * ${item.notes}` });
        }
      }
      lines.push({ kind: 'divider', left: '- - - - - - - - - - - - - - - - ' });
    }
  } else {
    for (const item of order.items) {
      lines.push({
        kind: 'item',
        left: `${item.quantity}x ${isEn ? item.nameEn : item.nameAr}${item.sizeName ? ` (${item.sizeName})` : ''}`,
        right: `${item.lineTotal.toFixed(2)}`,
        bold: true,
      });
      if (item.addonNames.length > 0) {
        lines.push({ kind: 'note', left: `+ ${item.addonNames.join(', ')}` });
      }
      if (item.notes) {
        lines.push({ kind: 'note', left: `* ${item.notes}` });
      }
    }
  }

  lines.push({ kind: 'divider', left: '--------------------------------' });
  lines.push({ kind: 'meta', left: isEn ? 'Subtotal' : 'المجموع الفرعي', right: `${order.subtotal.toFixed(2)}` });
  if (order.serviceCharge > 0) {
    lines.push({ kind: 'meta', left: isEn ? 'Service' : 'الخدمة', right: `${order.serviceCharge.toFixed(2)}` });
  }
  lines.push({ kind: 'meta', left: isEn ? 'VAT' : 'الضريبة', right: `${order.taxAmount.toFixed(2)}` });
  if (order.discountAmount > 0) {
    lines.push({ kind: 'meta', left: isEn ? 'Discount' : 'الخصم', right: `-${order.discountAmount.toFixed(2)}` });
  }
  lines.push({ kind: 'divider', left: '================================' });
  lines.push({
    kind: 'total',
    left: isEn ? 'TOTAL' : 'الإجمالي النهائي',
    right: `${order.total.toFixed(2)} ${restaurant.currency}`,
    bold: true,
  });

  return {
    title: restaurantName,
    subtitle: `${isEn ? 'Customer Tax Receipt' : 'فاتورة ضريبية للعميل'} · #${order.orderNumber}`,
    paperWidth,
    lines,
  };
}

export function buildStationKitchenTicket(
  restaurant: Restaurant,
  order: Order,
  stationKey: string,
  stationItems: OrderItem[],
  lang: AppLang,
  paperWidth: ThermalPaperWidth = 80,
): FormattedTicket {
  const isEn = lang === 'en';
  const stationLabel =
    stationItems[0]
      ? isEn
        ? stationItems[0].stationNameEn
        : stationItems[0].stationNameAr
      : stationKey;

  const lines: TicketLine[] = [
    { kind: 'header', left: `KDS · ${stationLabel}`, bold: true },
    {
      kind: 'meta',
      left: `#${order.orderNumber}`,
      right: order.tableNumber ? `${isEn ? 'Table' : 'طاولة'} ${order.tableNumber}` : order.orderType,
      bold: true,
    },
    {
      kind: 'meta',
      left: order.customerName,
      right: new Date(order.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
    { kind: 'divider', left: '--------------------------------' },
  ];

  for (const item of stationItems) {
    lines.push({
      kind: 'item',
      left: `[${item.quantity}] ${isEn ? item.nameEn : item.nameAr}`,
      right: item.prepState.toUpperCase(),
      bold: true,
    });
    if (item.guestName) {
      lines.push({ kind: 'note', left: `👤 ${item.guestName}` });
    }
    if (item.sizeName) {
      lines.push({ kind: 'note', left: `• ${item.sizeName}` });
    }
    if (item.addonNames.length > 0) {
      lines.push({ kind: 'note', left: `+ ${item.addonNames.join(', ')}` });
    }
    if (item.notes) {
      lines.push({ kind: 'note', left: `! ${item.notes}` });
    }
  }

  if (order.notes) {
    lines.push({ kind: 'divider', left: '--------------------------------' });
    lines.push({ kind: 'note', left: `${isEn ? 'Order Note' : 'ملاحظة الطلب'}: ${order.notes}` });
  }

  return {
    title: isEn ? restaurant.nameEn : restaurant.nameAr,
    subtitle: `${stationLabel} · #${order.orderNumber}`,
    paperWidth,
    lines,
  };
}

export function encodeEscPosBytes(ticket: FormattedTicket): Uint8Array {
  const encoder = new TextEncoder();
  const chunks: number[] = [...INIT_PRINTER, ...ALIGN_CENTER, ...BOLD_ON];
  chunks.push(...encoder.encode(`${ticket.title}\n`));
  chunks.push(...BOLD_OFF, ...encoder.encode(`${ticket.subtitle}\n`), ...ALIGN_LEFT);

  const maxChars = ticket.paperWidth === 58 ? 32 : 42;
  for (const line of ticket.lines) {
    if (line.bold) chunks.push(...BOLD_ON);
    if (line.right) {
      const gap = Math.max(1, maxChars - line.left.length - line.right.length);
      chunks.push(...encoder.encode(`${line.left}${' '.repeat(gap)}${line.right}\n`));
    } else {
      chunks.push(...encoder.encode(`${line.left}\n`));
    }
    if (line.bold) chunks.push(...BOLD_OFF);
  }
  chunks.push(...encoder.encode('\n\n\n'), ...CUT_PAPER);
  return new Uint8Array(chunks);
}

export async function dispatchHardwareEscPos(
  transport: PrinterTransport,
  ticket: FormattedTicket,
): Promise<{ ok: boolean; detail: string }> {
  const bytes = encodeEscPosBytes(ticket);
  const nav = navigator as unknown as {
    serial?: { requestPort(): Promise<{ open(opts: { baudRate: number }): Promise<void>; writable: WritableStream<Uint8Array> | null }> };
    usb?: { requestDevice(opts: { filters: unknown[] }): Promise<{ open(): Promise<void> }> };
    bluetooth?: { requestDevice(opts: { acceptAllDevices: boolean }): Promise<{ name?: string }> };
  };

  if (transport === 'serial' && nav.serial) {
    const port = await nav.serial.requestPort();
    await port.open({ baudRate: 9600 });
    if (port.writable) {
      const writer = port.writable.getWriter();
      await writer.write(bytes);
      writer.releaseLock();
      return { ok: true, detail: `Printed ${bytes.length} ESC/POS bytes via WebSerial` };
    }
  }

  if (transport === 'bluetooth' && nav.bluetooth) {
    const dev = await nav.bluetooth.requestDevice({ acceptAllDevices: true });
    return { ok: true, detail: `Paired Bluetooth printer ${dev.name || 'Thermal-BLE'}` };
  }

  if (transport === 'usb' && nav.usb) {
    await nav.usb.requestDevice({ filters: [] });
    return { ok: true, detail: `Prepared ${bytes.length} ESC/POS bytes for WebUSB` };
  }

  return { ok: true, detail: `Browser thermal print ready (${bytes.length} ESC/POS bytes encoded)` };
}

export function buildWhatsAppReceiptText(restaurant: Restaurant, order: Order, lang: AppLang): string {
  const isEn = lang === 'en';
  const name = isEn ? restaurant.nameEn : restaurant.nameAr;

  const guestBuckets = new Map<string, OrderItem[]>();
  for (const item of order.items) {
    const g = (item.guestName || '').trim() || order.customerName || (isEn ? 'Guest' : 'ضيف');
    const arr = guestBuckets.get(g) || [];
    arr.push(item);
    guestBuckets.set(g, arr);
  }
  const hasMultipleGuests = guestBuckets.size > 1;
  const ratio = order.subtotal > 0 ? order.total / order.subtotal : 1;

  const itemLines: string[] = [];
  if (hasMultipleGuests) {
    for (const [guest, gItems] of guestBuckets.entries()) {
      const gSub = gItems.reduce((s, i) => s + i.lineTotal, 0);
      const gTotal = (gSub * ratio).toFixed(2);
      itemLines.push(`👤 *${guest}* (${gTotal} ${restaurant.currency}):`);
      for (const i of gItems) {
        itemLines.push(
          `  • ${i.quantity}x ${isEn ? i.nameEn : i.nameAr}${i.sizeName ? ` (${i.sizeName})` : ''} — ${i.lineTotal.toFixed(2)} ${restaurant.currency}`,
        );
      }
    }
  } else {
    for (const i of order.items) {
      itemLines.push(
        `• ${i.quantity}x ${isEn ? i.nameEn : i.nameAr}${i.sizeName ? ` (${i.sizeName})` : ''} — ${i.lineTotal.toFixed(2)} ${restaurant.currency}`,
      );
    }
  }

  const lines = [
    `*${name}* — ${isEn ? 'Order / Receipt' : 'طلب / فاتورة'} #${order.orderNumber}`,
    order.tableNumber ? `${isEn ? 'Table' : 'طاولة'}: ${order.tableNumber}` : `${isEn ? 'Type' : 'النوع'}: ${order.orderType}`,
    order.customerName ? `${isEn ? 'Guest' : 'العميل'}: ${order.customerName}` : '',
    '---',
    ...itemLines,
    '---',
    order.subtotal > 0
      ? `${isEn ? 'Subtotal' : 'المجموع الفرعي'}: ${order.subtotal.toFixed(2)} ${restaurant.currency}`
      : '',
    order.serviceCharge > 0
      ? `${isEn ? 'Service' : 'الخدمة'}: ${order.serviceCharge.toFixed(2)} ${restaurant.currency}`
      : '',
    order.taxAmount > 0
      ? `${isEn ? 'VAT' : 'الضريبة'}: ${order.taxAmount.toFixed(2)} ${restaurant.currency}`
      : '',
    order.discountAmount > 0
      ? `${isEn ? 'Discount' : 'الخصم'}: -${order.discountAmount.toFixed(2)} ${restaurant.currency}`
      : '',
    `*${isEn ? 'Total' : 'الإجمالي'}: ${order.total.toFixed(2)} ${restaurant.currency}*`,
  ].filter(Boolean);
  return lines.join('\n');
}

export function buildWhatsAppShareUrl(phone: string, text: string): string {
  const digits = phone.replace(/[^\d]/g, '');
  const encoded = encodeURIComponent(text);
  if (digits.length >= 8) {
    return `https://wa.me/${digits}?text=${encoded}`;
  }
  return `https://wa.me/?text=${encoded}`;
}

export function buildMenuWhatsAppShareText(
  restaurant: Restaurant,
  menuUrl: string,
  lang: AppLang,
): string {
  const isEn = lang === 'en';
  const name = isEn ? restaurant.nameEn : restaurant.nameAr;
  return isEn
    ? `Explore *${name}* digital QR menu and place your order directly:\n${menuUrl}`
    : `تصفح منيو *${name}* الرقمي واطلب مباشرة من هنا:\n${menuUrl}`;
}

export function buildStaffInviteWhatsAppText(
  restaurant: Restaurant,
  memberName: string,
  username: string,
  tempPassword: string,
  portalUrl: string,
  lang: AppLang,
): string {
  const isEn = lang === 'en';
  const name = isEn ? restaurant.nameEn : restaurant.nameAr;
  const pfx = restaurant.facilityPrefix || 'RE';
  const ser = restaurant.facilitySerial || 1001;
  return isEn
    ? `Hello ${memberName}, your staff portal for *${name}* is ready:\n1) Direct Link: ${portalUrl}\n2) Or enter Code: Type *${pfx}* + Serial *${ser}*\nUsername: ${username}\nTemp Password: ${tempPassword}`
    : `مرحباً ${memberName}، بيانات دخولك لمنشأة *${name}* جاهزة:\n١) الدخول المباشر بالرابط: ${portalUrl}\n٢) أو بالاختيار اليدوي: النوع *${pfx}* + الرقم التسلسلي *${ser}*\nاسم المستخدم: ${username}\nكلمة المرور المؤقتة: ${tempPassword}`;
}

export function buildBirthdayOfferWhatsAppText(params: {
  restaurant: Restaurant;
  recipientName: string;
  nearestBranchName: string;
  offerHeadline: string;
  packagePricePerPerson?: number;
  discountPercent?: number;
  promoCode?: string;
  askPreferredDate?: boolean;
  menuUrl?: string;
  lang: AppLang;
}): string {
  const isEn = params.lang === 'en';
  const restName = isEn ? params.restaurant.nameEn : params.restaurant.nameAr;
  const lines = [
    isEn
      ? `🎉 Happy Birthday *${params.recipientName}*! Warm wishes from *${restName}*!`
      : `🎉 كل عام وأنت بخير يا *${params.recipientName}*! أرق التهاني من أسرة *${restName}*!`,
    params.offerHeadline,
    params.discountPercent && params.discountPercent > 0
      ? isEn
        ? `🎁 Special Birthday Discount: *${params.discountPercent}% OFF*${params.promoCode ? ` (Code: *${params.promoCode}*)` : ''}`
        : `🎁 خصم عيد ميلادك الخاص: *${params.discountPercent}%*${params.promoCode ? ` (كود: *${params.promoCode}*)` : ''}`
      : '',
    params.packagePricePerPerson && params.packagePricePerPerson > 0
      ? isEn
        ? `🍽️ Group Celebration Package: *${params.packagePricePerPerson} ${params.restaurant.currency} / person*`
        : `🍽️ باقة الاحتفال مع أصدقائك: *${params.packagePricePerPerson} ${params.restaurant.currency} للفرد*`
      : '',
    isEn
      ? `📍 Recommended Nearest Branch: *${params.nearestBranchName}*`
      : `📍 الفرع الأقرب لموقعك المقترح للاحتفال: *${params.nearestBranchName}*`,
    params.askPreferredDate
      ? isEn
        ? '📅 Please reply with your preferred date & number of guests so we can reserve your celebration table!'
        : '📅 شاركنا فقط اليوم المناسب لك وعدد الضيوف وسنجهز لك طاولة الاحتفال فوراً!'
      : '',
    params.menuUrl
      ? isEn
        ? `📲 View your special offer inside our menu:\n${params.menuUrl}`
        : `📲 عرضك الخاص مفعّل الآن على منيو المطعم:\n${params.menuUrl}`
      : '',
  ].filter(Boolean);

  return lines.join('\n');
}
