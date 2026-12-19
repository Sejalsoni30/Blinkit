import { CatalogProduct } from '../types/index.js';

export const SAMPLE_CATALOG_CSV = [
  'sku,name,category,aisle,rack,unitPrice,stock,reorderLevel,substitutionSku,avgPickSeconds,isPopular',
  'SKU-1002,Amul Gold Full Cream Milk 500ml,Dairy & Breakfast,Aisle 1,R-01,34,7,30,SKU-1001,16,true',
  'SKU-1012,Fresh Coriander Bunch 100g,Fruits & Vegetables,Aisle 2,R-05,15,6,25,SKU-1016,22,true',
  'SKU-1025,Maggi 2-Minute Masala Noodles 70g,Instant Food & Noodles,Aisle 5,R-03,14,11,25,SKU-1026,18,true',
  'SKU-1035,"Lay\'s India\'s Magic Masala Chips 50g",Snacks & Munchies,Aisle 3,R-02,20,64,20,SKU-1018,19,true',
].join('\n');

export const splitCsvLine = (line: string): string[] => {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
};

export interface ParsedCatalogCsvPreview {
  validRows: CatalogProduct[];
  errors: { row: number; message: string }[];
}

const pickCell = (row: Record<string, string>, keys: string[]): string => {
  for (const key of keys) {
    if (row[key] !== undefined && row[key] !== '') return row[key];
  }
  return '';
};

export const parseCatalogCsvPreview = (csvText: string): ParsedCatalogCsvPreview => {
  const lines = csvText
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    return { validRows: [], errors: [] };
  }

  const headers = splitCsvLine(lines[0]).map((h) => h.replace(/[\s_-]+/g, '').toLowerCase());
  const validRows: CatalogProduct[] = [];
  const errors: { row: number; message: string }[] = [];

  lines.slice(1).forEach((line, idx) => {
    const values = splitCsvLine(line);
    const map: Record<string, string> = {};
    headers.forEach((h, i) => {
      map[h] = values[i] ?? '';
    });

    const sku = pickCell(map, ['sku', 'skuid', 'productsku']).toUpperCase();
    const name = pickCell(map, ['name', 'productname', 'itemname', 'title']);
    const priceRaw = pickCell(map, ['unitprice', 'price', 'baseprice', 'basepriceinr', 'mrp']);
    const stockRaw = pickCell(map, ['stock', 'stockcount', 'currentstock', 'qty']);
    const reorderRaw = pickCell(map, ['reorderlevel', 'reorderpoint', 'minstock']);

    if (!sku || !name) {
      errors.push({ row: idx + 1, message: 'Missing required SKU ID or product name' });
      return;
    }

    const unitPrice = Number(priceRaw);
    const stock = Number(stockRaw || '0');
    const reorderLevel = Number(reorderRaw || '20');

    if (Number.isNaN(unitPrice) || unitPrice <= 0) {
      errors.push({ row: idx + 1, message: `${sku}: Invalid base price (₹)` });
      return;
    }
    if (Number.isNaN(stock) || stock < 0) {
      errors.push({ row: idx + 1, message: `${sku}: Stock count must be >= 0` });
      return;
    }

    const sub = pickCell(map, ['substitutionsku', 'substitutesku', 'substitute', 'alternativesku']).toUpperCase();
    if (sub && sub === sku) {
      errors.push({ row: idx + 1, message: `${sku}: Substitute SKU cannot equal SKU ID` });
      return;
    }

    const avgPickSeconds = Number(pickCell(map, ['avgpickseconds', 'pickseconds']) || '24');
    const weightGrams = Number(pickCell(map, ['weightgrams', 'weight']) || '500');
    const isPopular = ['true', '1', 'yes', 'y'].includes(
      pickCell(map, ['ispopular', 'popular', 'fastmoving']).toLowerCase()
    );

    validRows.push({
      sku,
      name,
      category: pickCell(map, ['category', 'dept']) || 'General Essentials',
      aisle: pickCell(map, ['aisle', 'aislelocation', 'location']) || 'Aisle 1',
      rack: (pickCell(map, ['rack', 'bin', 'shelf']) || 'R-01').toUpperCase(),
      unitPrice: Number(unitPrice.toFixed(2)),
      stock: Math.round(stock),
      reorderLevel: Number.isNaN(reorderLevel) ? 20 : Math.max(1, Math.round(reorderLevel)),
      avgPickSeconds: Number.isNaN(avgPickSeconds) ? 24 : Math.max(5, Math.round(avgPickSeconds)),
      weightGrams: Number.isNaN(weightGrams) ? 500 : Math.max(10, Math.round(weightGrams)),
      isPopular,
      substitutionSku: sub || undefined,
    });
  });

  return { validRows, errors };
};

export const formatInrPrice = (amount: number): string =>
  `₹${Number(amount || 0).toLocaleString('en-IN')}`;
