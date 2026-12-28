/**
 * Converts CSV / TSV / UTF-8 Excel exports into readable structured menu lines
 * for Turnkey AI Onboarding (zero external binary dependencies).
 */
export function parseSpreadsheetLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export function detectSpreadsheetDelimiter(sample: string): string {
  const firstLine = sample.split(/\r?\n/)[0] || '';
  const tabCount = (firstLine.match(/\t/g) || []).length;
  const semiCount = (firstLine.match(/;/g) || []).length;
  const commaCount = (firstLine.match(/,/g) || []).length;
  if (tabCount > commaCount && tabCount > semiCount) return '\t';
  if (semiCount > commaCount) return ';';
  return ',';
}

export function formatSpreadsheetAsMenuText(rawContent: string): string {
  const cleaned = rawContent.replace(/^\uFEFF/, '').trim();
  if (!cleaned) return '';

  const delimiter = detectSpreadsheetDelimiter(cleaned);
  const rows = cleaned
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => parseSpreadsheetLine(line, delimiter));

  if (rows.length === 0) return '';

  const headers = rows[0].map((h) => h.trim());
  const looksLikeHeader = headers.some((h) =>
    /category|section|name|item|price|station|desc|قسم|صنف|اسم|سعر|محطة|وصف/i.test(h),
  );

  const dataRows = looksLikeHeader ? rows.slice(1) : rows;
  return dataRows
    .filter((cols) => cols.some(Boolean))
    .map((cols) => {
      if (looksLikeHeader) {
        return cols
          .map((val, idx) => (val ? `${headers[idx] || `Col${idx + 1}`}: ${val}` : ''))
          .filter(Boolean)
          .join(' | ');
      }
      return cols.filter(Boolean).join(' | ');
    })
    .join('\n');
}

export function buildMenuCsvTemplate(isEn: boolean): string {
  const bom = '\uFEFF';
  if (isEn) {
    return (
      bom +
      [
        'Category,Item Name AR,Item Name EN,Price,Station,Description',
        'Grills,كباب مشوي,Grilled Kebab,240,grill,Served with rice and tahini',
        'Drinks,لاتيه مثلج,Iced Latte,85,bar,Double espresso with cold milk',
        'Desserts,تشيز كيك لوتس,Lotus Cheesecake,110,pastry,Rich creamy slice',
      ].join('\n')
    );
  }
  return (
    bom +
    [
      'القسم,الاسم بالعربي,الاسم بالإنجليزي,السعر,المحطة,الوصف',
      'المشويات,كباب مشوي,Grilled Kebab,240,grill,يقدم مع أرز وسلطة طحينة',
      'المشروبات,لاتيه مثلج,Iced Latte,85,bar,إسبريسو مزدوج مع حليب بارد',
      'الحلويات,تشيز كيك لوتس,Lotus Cheesecake,110,pastry,قطعة غنية بالجبن الكريمي',
    ].join('\n')
  );
}
