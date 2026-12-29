import React, { useState, useCallback, useRef, useMemo } from 'react';
import { useInventory } from '../context/InventoryContext';
import { useLanguage } from '../context/LanguageContext';
import { STOR_INDUK, type InventoryItem } from '../types';
import { getWorkshopCategories } from './WorkshopCategoryManager';

// ─── Types ────────────────────────────────────────────────────────────────────

type DuplicateAction = 'add_stock' | 'create_new';

interface ImportRow {
  _id: string;
  isSelected: boolean;
  // Core fields from Excel
  namaBarang: string;
  jenis: 'Peralatan' | 'Barang Luak';
  kategori: string;
  kod: string;
  kuantitiBaki: number | '';
  jumlahStok: number | '';
  unit: string;
  hadStokMin: number | '';
  lokasi: string;
  importedStatus?: string;
  // Duplicate detection
  matchedItemId?: string;
  isInFileDuplicate: boolean;
  duplicateAction: DuplicateAction;
  // Parse status
  hasError: boolean;
  errorMsg: string;
}

interface ExcelImportModalProps {
  onClose: () => void;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const UNIT_OPTIONS = ['unit', 'pcs', 'roll', 'kotak', 'set', 'meter', 'botol', 'biji', 'tong', 'keping', 'pasang'];

const KATEGORI_LIST: [string, string][] = [
  ['AT',  'Alat Tangan'],
  ['ATE', 'Alat Tangan Elektrik'],
  ['AU',  'Alat Ukur'],
  ['AKT', 'Alat Khas & Testing'],
  ['AK',  'Alat Khas'],
  ['KGM', 'Kelengkapan & Mesin'],
  ['AKE', 'Alat Khas Elektrik'],
  ['ME',  'Mesin & Peralatan'],
  ['MKE', 'Mesin & Kelengkapan Elektrik'],
  ['AUE', 'Alat Ukur Elektrik'],
  ['UE',  'Ukuran & Ujian Elektrik'],
  ['KE',  'Kelengkapan Elektrik'],
  ['ICT', 'Teknologi Maklumat & Komunikasi'],
];

// 9 Official Standardized Template Headers (selaras dengan Import Preview, Eksport Excel & Jadual Inventori)
const getTemplateHeaders = (lang: 'ms' | 'en') =>
  lang === 'en'
    ? ['NO.', 'ITEM NAME', 'TYPE', 'CATEGORY', 'LOCATION', 'STOCK', 'MIN STOCK', 'UNIT', 'STATUS']
    : ['BIL', 'NAMA ALATAN', 'JENIS', 'KATEGORI', 'KEDUDUKAN', 'BAKI STOK', 'HAD STOK MIN', 'UNIT', 'STATUS'];

const getTemplateSampleRows = (lang: 'ms' | 'en') =>
  lang === 'en'
    ? [
        [1, 'Leak Detector Refrigerant Gas', 'Equipment', 'AKT', 'Metal Rack 1', 4, 2, 'unit', 'Available'],
        [2, 'Combination Spanner 10mm', 'Equipment', 'AT', 'Metal Rack 2', 10, 5, 'unit', 'Available'],
        [3, '3M Electrical Tape', 'Consumable', 'AKE', 'Metal Rack 3', 3, 5, 'roll', 'Low Stock'],
        [4, 'R32 Refrigerant Gas (Cylinder)', 'Consumable', 'KGM', 'Gas Storage Rack', 0, 2, 'tong', 'Out of Stock'],
      ]
    : [
        [1, 'Leak Detector Refrigerant Gas', 'Peralatan', 'AKT', 'Rak Logam 1', 4, 2, 'unit', 'Tersedia'],
        [2, 'Spanar Kombinasi 10mm', 'Peralatan', 'AT', 'Rak Logam 2', 10, 5, 'unit', 'Tersedia'],
        [3, 'Pita Elektrik 3M', 'Bahan Habis Guna', 'AKE', 'Rak Logam 3', 3, 5, 'roll', 'Stok Rendah'],
        [4, 'Gas Pendingin R32 (Silinder)', 'Bahan Habis Guna', 'KGM', 'Rak Khas Gas', 0, 2, 'tong', 'Kehabisan Stok'],
      ];

// ─── Helpers ──────────────────────────────────────────────────────────────────

const generateTempId = () => '_' + Math.random().toString(36).substr(2, 9);

const normalizeItemName = (name: string): string =>
  name.trim().toLowerCase().replace(/\s+/g, ' ');

const normalizeJenis = (val: string): 'Peralatan' | 'Barang Luak' => {
  const lower = (val || '').toLowerCase().trim();
  if (lower.includes('luak') || lower.includes('habis') || lower.includes('consumable') || lower.includes('pakai')) {
    return 'Barang Luak';
  }
  return 'Peralatan';
};

// Regex numeric parser: extracts numeric values from string e.g. "8 roll" -> 8, "1 pcs" -> 1
const cleanNumericValue = (val: unknown): number | null => {
  if (val === undefined || val === null || val === '') return null;
  if (typeof val === 'number') return isNaN(val) ? null : val;
  const str = String(val).trim();
  const cleaned = str.replace(/[^0-9]/g, '');
  if (!cleaned) return null;
  const parsed = parseInt(cleaned, 10);
  return isNaN(parsed) ? null : parsed;
};

// Unit string extractor: extracts non-numeric unit suffix e.g. "8 roll" -> "roll", "1 pcs" -> "pcs"
const extractUnitString = (val: unknown): string | null => {
  if (val === undefined || val === null || typeof val === 'number') return null;
  const str = String(val).trim();
  const unitText = str.replace(/[0-9.]/g, '').trim().toLowerCase();
  if (unitText.length > 0) {
    return unitText;
  }
  return null;
};

type TargetField =
  | 'bil'
  | 'namaBarang'
  | 'jenis'
  | 'kategori'
  | 'kod'
  | 'lokasi'
  | 'kuantitiBaki'
  | 'hadStokMin'
  | 'unit'
  | 'jumlahStok'
  | 'status';

// Maps official & user Excel headers (lowercase trimmed) to internal fields
const HEADER_MAP: Record<string, TargetField> = {
  // BIL (diabaikan semasa simpan)
  'bil': 'bil',
  'no': 'bil',
  'no.': 'bil',
  'num': 'bil',
  '#': 'bil',

  // NAMA ALATAN / NAMA BARANG
  'nama alatan': 'namaBarang',
  'nama barang': 'namaBarang',
  'nama item': 'namaBarang',
  'nama': 'namaBarang',
  'name': 'namaBarang',
  'alatan': 'namaBarang',
  'item': 'namaBarang',
  'item name': 'namaBarang',

  // JENIS (pilihan dalam fail Excel)
  'jenis': 'jenis',
  'jenis barang': 'jenis',
  'type': 'jenis',
  'item type': 'jenis',

  // KATEGORI (kod kategori e.g. INF, PAN, AT, AK)
  'kategori': 'kategori',
  'category': 'kategori',
  'nama kategori': 'kategori',

  // KOD (sokongan fail lama)
  'kod': 'kod',
  'code': 'kod',
  'kod kategori': 'kod',
  'category code': 'kod',

  // KEDUDUKAN / LOKASI
  'kedudukan': 'lokasi',
  'kedudukan rak': 'lokasi',
  'lokasi': 'lokasi',
  'rak': 'lokasi',
  'location': 'lokasi',
  'shelf': 'lokasi',
  'rack': 'lokasi',

  // BAKI STOK / KUANTITI BAKI
  'baki stok': 'kuantitiBaki',
  'kuantiti baki': 'kuantitiBaki',
  'baki kuantiti': 'kuantitiBaki',
  'kuantiti': 'kuantitiBaki',
  'baki': 'kuantitiBaki',
  'stock': 'kuantitiBaki',
  'quantity': 'kuantitiBaki',
  'qty': 'kuantitiBaki',
  'balance': 'kuantitiBaki',

  // HAD STOK MIN (pilihan dalam fail Excel)
  'had stok min': 'hadStokMin',
  'had stok minima': 'hadStokMin',
  'had min': 'hadStokMin',
  'had minima': 'hadStokMin',
  'stok min': 'hadStokMin',
  'stok minima': 'hadStokMin',
  'min stock': 'hadStokMin',
  'minimum stock': 'hadStokMin',
  'minimum': 'hadStokMin',
  'min': 'hadStokMin',

  // UNIT
  'unit': 'unit',
  'unit ukuran': 'unit',
  'uom': 'unit',

  // JUMLAH STOK (pilihan)
  'jumlah stok': 'jumlahStok',
  'jumlah': 'jumlahStok',
  'total stock': 'jumlahStok',
  'total quantity': 'jumlahStok',
  'total': 'jumlahStok',

  // STATUS (rujukan paparan sahaja; status sebenar dikira automatik)
  'status': 'status',
  'keadaan': 'status',
};

// Robust dynamic header resolver: strips parenthetical notes, normalizes whitespace, and matches keywords
const resolveHeaderField = (header: string): TargetField | null => {
  if (!header || typeof header !== 'string') return null;

  // 1. Strip notes in parentheses e.g. "BAKI STOK (Angka)" -> "BAKI STOK"
  const withoutBrackets = header.replace(/\(.*?\)/g, '').trim();
  const clean = withoutBrackets.toLowerCase().replace(/[\r\n\t_]+/g, ' ').replace(/\s+/g, ' ').trim();

  if (HEADER_MAP[clean]) return HEADER_MAP[clean];

  const rawClean = header.toLowerCase().replace(/[\r\n\t_]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (HEADER_MAP[rawClean]) return HEADER_MAP[rawClean];

  // 2. Keyword heuristic matching (order matters)
  if (clean === 'bil' || clean === 'no' || clean === 'no.') return 'bil';
  if (clean.includes('baki') || clean.includes('kuantiti') || clean.includes('quantity') || clean.includes('qty')) {
    if (clean.includes('min')) return 'hadStokMin';
    if (clean.includes('jumlah') || clean.includes('total')) return 'jumlahStok';
    return 'kuantitiBaki';
  }
  if (clean.includes('min')) return 'hadStokMin';
  if (clean.includes('jumlah') || clean.includes('total')) return 'jumlahStok';
  if (clean.includes('nama') || clean.includes('item') || clean === 'alatan') return 'namaBarang';
  if (clean.includes('jenis') || clean === 'type') return 'jenis';
  if (clean === 'kod' || clean === 'code' || clean === 'kod kategori') return 'kod';
  if (clean.includes('kategori') || clean.includes('category')) return 'kategori';
  if (clean.includes('lokasi') || clean.includes('kedudukan') || clean.includes('location') || clean.includes('rak') || clean.includes('shelf')) return 'lokasi';
  if (clean.includes('unit') || clean === 'uom') return 'unit';
  if (clean.includes('status') || clean.includes('keadaan')) return 'status';

  return null;
};

// ─── Template Download (ExcelJS with Native Data Validation Dropdowns) ────────

const TEMPLATE_UNIT_LIST = [
  'unit',
  'set',
  'kotak',
  'pcs',
  'meter',
  'liter',
  'botol',
  'gulung',
  'batang',
  'pasang',
  'roll',
  'tong',
  'biji',
  'keping',
];

const downloadTemplate = async (workshop?: string, lang: 'ms' | 'en' = 'ms') => {
  const ExcelJSModule = await import('exceljs');
  const ExcelJS = ExcelJSModule.default ?? ExcelJSModule;
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'KV Inventori';
  workbook.created = new Date();

  const headers = getTemplateHeaders(lang);
  const sampleRows = getTemplateSampleRows(lang);

  const ws = workbook.addWorksheet('Inventori', {
    views: [{ state: 'frozen', ySplit: 1 }],
  });

  // Column widths: 9 Standardized Columns (BIL/NO. hingga STATUS)
  ws.columns = [
    { header: headers[0], key: 'bil', width: 8 },
    { header: headers[1], key: 'nama', width: 34 },
    { header: headers[2], key: 'jenis', width: 20 },
    { header: headers[3], key: 'kategori', width: 16 },
    { header: headers[4], key: 'kedudukan', width: 20 },
    { header: headers[5], key: 'baki', width: 13 },
    { header: headers[6], key: 'hadMin', width: 15 },
    { header: headers[7], key: 'unit', width: 14 },
    { header: headers[8], key: 'status', width: 18 },
  ];

  // Style Row 1 (headers): bold white text on dark navy fill
  const headerRow = ws.getRow(1);
  headerRow.height = 24;
  headerRow.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF1E293B' },
    };
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
    cell.border = {
      bottom: { style: 'medium', color: { argb: 'FF0F766E' } },
    };
  });

  // Add sample rows (Rows 2..5)
  sampleRows.forEach((row) => {
    const added = ws.addRow(row);
    added.eachCell((cell, colNumber) => {
      cell.alignment = {
        vertical: 'middle',
        horizontal: colNumber === 1 || colNumber === 6 || colNumber === 7 ? 'center' : 'left',
      };
    });
  });

  // Build valid category code list from active workshop + defaults
  const workshopCats = workshop
    ? getWorkshopCategories(workshop as Parameters<typeof getWorkshopCategories>[0])
    : [];
  const mergedCatEntries = new Map<string, string>();
  KATEGORI_LIST.forEach(([code, label]) => mergedCatEntries.set(code.toUpperCase(), label));
  workshopCats.forEach((c) => mergedCatEntries.set(c.code.toUpperCase(), c.label));
  const categoryCodes = Array.from(mergedCatEntries.keys());

  const jenisCsv = lang === 'en' ? 'Equipment,Consumable' : 'Peralatan,Bahan Habis Guna';
  const categoryCsv = categoryCodes.join(',');
  const unitCsv = TEMPLATE_UNIT_LIST.join(',');
  const statusCsv = lang === 'en' ? 'Available,Low Stock,Out of Stock' : 'Tersedia,Stok Rendah,Kehabisan Stok';

  // Apply Excel Data Validation dropdowns to Rows 2..500
  for (let rowIdx = 2; rowIdx <= 500; rowIdx++) {
    // Column C: JENIS / TYPE (strict dropdown)
    ws.getCell(rowIdx, 3).dataValidation = {
      type: 'list',
      allowBlank: false,
      showErrorMessage: true,
      errorStyle: 'error',
      errorTitle: 'Jenis Tidak Sah / Invalid Type',
      error: `Sila pilih jenis daripada dropdown (${jenisCsv}).`,
      formulae: [`"${jenisCsv}"`],
    };

    // Column D: KATEGORI / CATEGORY (strict dropdown)
    ws.getCell(rowIdx, 4).dataValidation = {
      type: 'list',
      allowBlank: false,
      showErrorMessage: true,
      errorStyle: 'error',
      errorTitle: 'Kategori Tidak Sah / Invalid Category',
      error: `Sila pilih kod kategori daripada dropdown (${categoryCsv}).`,
      formulae: [`"${categoryCsv}"`],
    };

    // Column H: UNIT (dropdown with custom values allowed)
    ws.getCell(rowIdx, 8).dataValidation = {
      type: 'list',
      allowBlank: true,
      showErrorMessage: false,
      formulae: [`"${unitCsv}"`],
    };

    // Column I: STATUS (helpful dropdown)
    ws.getCell(rowIdx, 9).dataValidation = {
      type: 'list',
      allowBlank: true,
      showErrorMessage: false,
      formulae: [`"${statusCsv}"`],
    };
  }

  // Instruction / Reference sheet
  const guideSheet = workbook.addWorksheet('Panduan & Instructions');
  guideSheet.columns = [
    { header: 'Medan / Field', width: 24 },
    { header: 'Peraturan / Rules (BM & EN)', width: 72 },
  ];
  const guideHeader = guideSheet.getRow(1);
  guideHeader.height = 22;
  guideHeader.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F766E' } };
    cell.alignment = { vertical: 'middle', horizontal: 'left' };
  });

  const guideRows: [string, string][] = [
    ['BIL / NO.', 'Nombor urutan baris (cth: 1, 2, 3...). / Row sequence number.'],
    ['NAMA ALATAN / ITEM NAME', 'Nama penuh alatan atau bahan (wajib diisi). / Full item or material name (required).'],
    ['JENIS / TYPE', 'Pilih daripada dropdown: Peralatan / Bahan Habis Guna (atau Equipment / Consumable). / Select from dropdown.'],
    ['KATEGORI / CATEGORY', 'Pilih kod kategori daripada dropdown pada lajur D (wajib sah). / Select a valid category code from column D dropdown (strict).'],
    ['KEDUDUKAN / LOCATION', 'Lokasi rak atau stor simpanan (cth: Rak Logam 1). / Rack or storage location.'],
    ['BAKI STOK / STOCK', 'Nombor bulat kuantiti stok semasa (cth: 4). / Whole number for current stock quantity.'],
    ['HAD STOK MIN / MIN STOCK', 'Nombor bulat had stok minima amaran (lalai: 5). / Minimum stock threshold for low-stock alerts (default: 5).'],
    ['UNIT', 'Pilih daripada dropdown (unit, set, kotak, pcs, meter, liter, botol, gulung, batang, pasang) atau taip unit lain jika perlu. / Select from dropdown or type custom unit.'],
    ['STATUS', 'Pilihan rujukan sahaja (dikira automatik oleh sistem). / Optional reference status (auto-calculated on import).'],
    ['', ''],
    ['Kod Kategori / Category Codes', 'Rujukan Penuh / Full Reference'],
    ...Array.from(mergedCatEntries.entries()).map(([code, label]): [string, string] => [code, label]),
  ];
  guideRows.forEach((r) => guideSheet.addRow(r));

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'Template_Inventori_KV.xlsx';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};

// ─── InlineNumber ─────────────────────────────────────────────────────────────

interface InlineNumberProps {
  value: number | '';
  onChange: (v: number | '') => void;
  min?: number;
  placeholder?: string;
  disabled?: boolean;
  id?: string;
}

const InlineNumber: React.FC<InlineNumberProps> = ({ value, onChange, min = 0, placeholder, disabled, id }) => (
  <input
    id={id}
    type="number"
    className="import-inline-input"
    value={value === undefined || value === null ? '' : value}
    min={min}
    placeholder={placeholder}
    disabled={disabled}
    onFocus={(e) => e.target.select()}
    onChange={(e) => {
      const raw = e.target.value;
      const cleaned = raw.replace(/^0+(?=\d)/, '');
      if (cleaned === '') { onChange(''); return; }
      const n = Number(cleaned);
      onChange(isNaN(n) ? '' : n);
    }}
  />
);

// ─── Kategori Badge ───────────────────────────────────────────────────────────

const KATEGORI_COLORS: Record<string, { bg: string; text: string }> = {
  AT:   { bg: '#1e3a5f', text: '#60a5fa' },
  ATE:  { bg: '#1e3a5f', text: '#93c5fd' },
  AU:   { bg: '#1a3a2e', text: '#34d399' },
  AKT:  { bg: '#2d2a1e', text: '#fbbf24' },
  AK:   { bg: '#2d1e3a', text: '#c084fc' },
  KGM:  { bg: '#3a1e1e', text: '#f87171' },
  AKE:  { bg: '#1e2d3a', text: '#38bdf8' },
  ME:   { bg: '#1a2d1e', text: '#4ade80' },
  MKE:  { bg: '#1a2d1e', text: '#86efac' },
  AUE:  { bg: '#2d2a1e', text: '#fde68a' },
  UE:   { bg: '#1e1e3a', text: '#818cf8' },
  KE:   { bg: '#1e1e3a', text: '#a5b4fc' },
  ICT:  { bg: '#1e2d3a', text: '#7dd3fc' },
};

const KategoriBadge: React.FC<{ value: string }> = ({ value }) => {
  const style = KATEGORI_COLORS[value] || { bg: '#1e2430', text: '#94a3b8' };
  return (
    <span style={{
      background: style.bg,
      color: style.text,
      border: `1px solid ${style.text}40`,
      borderRadius: 4,
      padding: '1px 6px',
      fontSize: '0.7rem',
      fontWeight: 700,
      letterSpacing: '0.03em',
      whiteSpace: 'nowrap',
    }}>
      {value || '—'}
    </span>
  );
};

// ─── Main Component ───────────────────────────────────────────────────────────

export const ExcelImportModal: React.FC<ExcelImportModalProps> = ({ onClose }) => {
  const { t, lang } = useLanguage();
  const { addItem, updateItem, items, user } = useInventory();

  const existingItems = useMemo(() => {
    if (!user) return [];
    return items.filter(
      item =>
        item.workshop === user.workshop &&
        (user.selectedStore === STOR_INDUK || item.store === user.selectedStore)
    );
  }, [items, user]);

  const existingByName = useMemo(() => {
    const map = new Map<string, InventoryItem>();
    for (const item of existingItems) {
      const key = normalizeItemName(item.name);
      if (key && !map.has(key)) {
        map.set(key, item);
      }
    }
    return map;
  }, [existingItems]);

  const existingById = useMemo(() => {
    const map = new Map<string, InventoryItem>();
    for (const item of existingItems) {
      map.set(item.id, item);
    }
    return map;
  }, [existingItems]);

  const existingRackOptions = useMemo(() => {
    const set = new Set<string>();
    for (const item of existingItems) {
      const loc = (item.location || '').trim();
      if (loc) set.add(loc);
    }
    return Array.from(set).sort();
  }, [existingItems]);

  // ── State ──────────────────────────────────────────────────────────────────
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [fileName, setFileName] = useState('');
  const [parseError, setParseError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [savedCount, setSavedCount] = useState<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Preview filter states
  const [previewSearch, setPreviewSearch] = useState('');
  const [previewJenis, setPreviewJenis] = useState('Semua');
  const [previewKategori, setPreviewKategori] = useState('Semua');
  const [previewStatus, setPreviewStatus] = useState('Semua');

  // ── Parse Excel ────────────────────────────────────────────────────────────

  // ── Parse Excel (Dynamic Header Mapping) ────────────────────────────────────

  const parseExcel = useCallback((file: File) => {
    setParseError('');
    setRows([]);
    setSavedCount(null);

    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const XLSX = await import('xlsx');
        const data = new Uint8Array(e.target!.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: 'array' });
        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];

        if (!sheet) {
          setParseError('Fail Excel tidak mengandungi helaian (sheet) yang sah.');
          return;
        }

        // 1. Convert sheet to 2D array of rows
        const rawAoa: unknown[][] = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });

        if (rawAoa.length === 0) {
          setParseError('Fail Excel ini kosong atau tidak mengandungi data.');
          return;
        }

        // 2. Locate header row dynamically (scans first 15 rows)
        let headerRowIdx = -1;
        let colIndexToField: Record<number, TargetField> = {};

        for (let r = 0; r < Math.min(rawAoa.length, 15); r++) {
          const row = rawAoa[r];
          if (!Array.isArray(row)) continue;
          const tempMap: Record<number, TargetField> = {};
          let matchedCount = 0;

          for (let c = 0; c < row.length; c++) {
            const cellVal = String(row[c] ?? '').trim();
            if (!cellVal) continue;
            const field = resolveHeaderField(cellVal);
            if (field) {
              tempMap[c] = field;
              matchedCount++;
            }
          }

          // Found header row if at least 2 known column headers match
          if (matchedCount >= 2) {
            headerRowIdx = r;
            colIndexToField = tempMap;
            break;
          }
        }

        type RowDataHolder = {
          fields: Partial<Record<TargetField, string>>;
          rawBaki?: unknown;
          rawJumlah?: unknown;
          rawUnit?: unknown;
          rawHadMin?: unknown;
        };

        const parsedRowsData: RowDataHolder[] = [];

        if (headerRowIdx !== -1) {
          for (let r = headerRowIdx + 1; r < rawAoa.length; r++) {
            const rowData = rawAoa[r];
            if (!Array.isArray(rowData)) continue;
            const hasAnyData = rowData.some(cell => cell !== '' && cell !== null && cell !== undefined);
            if (!hasAnyData) continue;

            const fields: Partial<Record<TargetField, string>> = {};
            let rawBaki: unknown = undefined;
            let rawJumlah: unknown = undefined;
            let rawUnit: unknown = undefined;
            let rawHadMin: unknown = undefined;

            for (let c = 0; c < rowData.length; c++) {
              const field = colIndexToField[c];
              if (!field) continue;
              const val = rowData[c];

              if (field === 'kuantitiBaki') {
                rawBaki = val;
              } else if (field === 'jumlahStok') {
                rawJumlah = val;
              } else if (field === 'unit') {
                rawUnit = val;
              } else if (field === 'hadStokMin') {
                rawHadMin = val;
              } else {
                fields[field] = String(val ?? '').trim();
              }
            }

            parsedRowsData.push({ fields, rawBaki, rawJumlah, rawUnit, rawHadMin });
          }
        } else {
          // Object-based fallback
          const rawObjRows: Record<string, unknown>[] = XLSX.utils.sheet_to_json(sheet, { defval: '' });
          for (const objRow of rawObjRows) {
            const fields: Partial<Record<TargetField, string>> = {};
            let rawBaki: unknown = undefined;
            let rawJumlah: unknown = undefined;
            let rawUnit: unknown = undefined;
            let rawHadMin: unknown = undefined;

            for (const [colKey, rawVal] of Object.entries(objRow)) {
              const field = resolveHeaderField(colKey);
              if (!field) continue;

              if (field === 'kuantitiBaki') {
                rawBaki = rawVal;
              } else if (field === 'jumlahStok') {
                rawJumlah = rawVal;
              } else if (field === 'unit') {
                rawUnit = rawVal;
              } else if (field === 'hadStokMin') {
                rawHadMin = rawVal;
              } else {
                fields[field] = String(rawVal ?? '').trim();
              }
            }

            parsedRowsData.push({ fields, rawBaki, rawJumlah, rawUnit, rawHadMin });
          }
        }

        if (parsedRowsData.length === 0) {
          setParseError('Tiada baris data dijumpai dalam fail Excel anda.');
          return;
        }

        const workshopCategories = user?.workshop ? getWorkshopCategories(user.workshop) : [];
        const seenInFile = new Set<string>();

        const mapped: ImportRow[] = parsedRowsData.map(({ fields, rawBaki, rawJumlah, rawUnit, rawHadMin }) => {
          const namaBarang = fields.namaBarang || '';
          const jenis = fields.jenis ? normalizeJenis(fields.jenis) : 'Peralatan';
          let kategori = (fields.kategori || '').trim();
          let kod = (fields.kod || '').trim().toUpperCase();
          const rawLokasi = (fields.lokasi || '').trim();
          const importedStatus = (fields.status || '').trim() || undefined;

          // Match code/label against active workshop categories + KATEGORI_LIST
          const allKnownCategories: [string, string][] = [
            ...workshopCategories.map(c => [c.code, c.label] as [string, string]),
            ...KATEGORI_LIST,
          ];

          if (kod && !kategori) {
            const found = allKnownCategories.find(([code]) => code.toUpperCase() === kod);
            kategori = found ? found[1] : kod;
          }
          if (kategori && !kod) {
            const foundByCode = allKnownCategories.find(([code]) => code.toUpperCase() === kategori.toUpperCase());
            if (foundByCode) {
              kod = foundByCode[0].toUpperCase();
              kategori = foundByCode[1];
            } else {
              const foundByLabel = allKnownCategories.find(([, label]) => label.toLowerCase() === kategori.toLowerCase());
              if (foundByLabel) {
                kod = foundByLabel[0].toUpperCase();
              } else {
                // Treat custom KATEGORI values like INF, PAN, AT, AK directly as the category code
                kod = kategori.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10) || 'AT';
              }
            }
          }

          const finalKod = kod || 'AT';
          const finalKategori = kategori || finalKod;

          // 1. Clean & Parse BAKI (kuantitiBaki) using regex numeric parser
          const parsedBaki = cleanNumericValue(rawBaki);
          const kuantitiBaki = parsedBaki !== null ? parsedBaki : '';

          // 2. Clean & Parse JUMLAH STOK (jumlahStok) — Fallback to kuantitiBaki if empty
          const parsedJumlah = cleanNumericValue(rawJumlah);
          const jumlahStok = parsedJumlah !== null ? parsedJumlah : (parsedBaki !== null ? parsedBaki : '');

          // 3. Unit Determination (lalai 'unit' jika kosong)
          let unit = 'unit';
          if (rawUnit && String(rawUnit).trim()) {
            unit = String(rawUnit).trim();
          } else {
            const extracted = extractUnitString(rawBaki) || extractUnitString(rawJumlah);
            if (extracted) unit = extracted;
          }

          // 4. HAD MIN (hadStokMin) — Default to 5 if missing or empty
          const parsedHadMin = cleanNumericValue(rawHadMin);
          const hadStokMin = parsedHadMin !== null ? parsedHadMin : 5;

          // 5. Duplicate detection (store + in-file)
          const normName = normalizeItemName(namaBarang);
          const matchedExisting = normName ? existingByName.get(normName) : undefined;
          const isInFileDuplicate = Boolean(normName && seenInFile.has(normName));
          if (normName) seenInFile.add(normName);

          const isDuplicate = Boolean(matchedExisting) || isInFileDuplicate;
          const lokasi = rawLokasi || matchedExisting?.location || 'RAK-A1';

          const rowItem: ImportRow = {
            _id: generateTempId(),
            isSelected: false,
            namaBarang,
            jenis,
            kategori: finalKategori,
            kod: finalKod,
            lokasi,
            kuantitiBaki,
            jumlahStok,
            unit,
            hadStokMin,
            importedStatus,
            matchedItemId: matchedExisting?.id,
            isInFileDuplicate,
            duplicateAction: matchedExisting ? 'add_stock' : 'create_new',
            hasError: false,
            errorMsg: '',
          };

          // Validate required fields
          const errors: string[] = [];
          if (!rowItem.namaBarang) errors.push('Nama Alatan kosong');
          if (rowItem.kuantitiBaki === '') errors.push('Baki Stok diperlukan');
          rowItem.hasError = errors.length > 0;
          rowItem.errorMsg = errors.join(', ');
          // Uncheck duplicate rows by default so users do not blindly create duplicates
          rowItem.isSelected = !rowItem.hasError && !isDuplicate;

          return rowItem;
        }).filter(r => r.namaBarang && r.namaBarang.length > 0);

        if (mapped.length === 0) {
          setParseError('Tiada baris data yang sah dijumpai. Pastikan fail mengandungi tajuk kolom seperti NAMA ALATAN dan BAKI STOK.');
          return;
        }

        setRows(mapped);
      } catch {
        setParseError('Gagal membaca fail Excel. Pastikan fail adalah format .xlsx atau .xls yang sah.');
      }
    };
    reader.readAsArrayBuffer(file);
  }, [existingByName, user?.workshop]);

  const handleFile = (file: File | null) => {
    if (!file) return;
    if (!file.name.match(/\.(xlsx|xls)$/i)) {
      setParseError('Hanya fail format .xlsx atau .xls dibenarkan.');
      return;
    }
    setFileName(file.name);
    parseExcel(file);
  };

  // ── Drag & Drop ────────────────────────────────────────────────────────────

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    handleFile(e.dataTransfer.files[0]);
  };

  // ── Filtered Preview Rows ─────────────────────────────────────────────────

  const duplicateSummary = useMemo(() => {
    let storeCount = 0;
    let inFileCount = 0;
    for (const r of rows) {
      const hasStoreMatch = Boolean(r.matchedItemId && existingById.has(r.matchedItemId));
      if (hasStoreMatch) storeCount++;
      if (r.isInFileDuplicate) inFileCount++;
    }
    const total = rows.filter(
      r => (r.matchedItemId && existingById.has(r.matchedItemId)) || r.isInFileDuplicate
    ).length;
    return { storeCount, inFileCount, total };
  }, [rows, existingById]);

  const filteredRows = useMemo(() => {
    return rows.filter(r => {
      const isStoreDup = Boolean(r.matchedItemId && existingById.has(r.matchedItemId));
      const isRowDup = isStoreDup || r.isInFileDuplicate;

      if (previewSearch) {
        const term = previewSearch.toLowerCase();
        const matchesName = r.namaBarang.toLowerCase().includes(term);
        const matchesKod = r.kod.toLowerCase().includes(term);
        const matchesLokasi = r.lokasi.toLowerCase().includes(term);
        if (!matchesName && !matchesKod && !matchesLokasi) return false;
      }
      if (previewJenis !== 'Semua' && r.jenis !== previewJenis) return false;
      if (previewKategori !== 'Semua' && r.kod !== previewKategori && r.kategori !== previewKategori) return false;
      if (previewStatus === 'Dipilih' && !r.isSelected) return false;
      if (previewStatus === 'Tidak Dipilih' && r.isSelected) return false;
      if (previewStatus === 'Bertindih' && !isRowDup) return false;
      if (previewStatus === 'Ada Ralat' && !r.hasError) return false;
      return true;
    });
  }, [rows, existingById, previewSearch, previewJenis, previewKategori, previewStatus]);

  // ── Checkbox Logic ─────────────────────────────────────────────────────────

  const allFilteredSelected = filteredRows.length > 0 && filteredRows.every(r => r.isSelected);
  const someFilteredSelected = filteredRows.some(r => r.isSelected);
  const totalSelected = rows.filter(r => r.isSelected);

  const toggleRow = (id: string) => {
    setRows(prev => prev.map(r => r._id === id ? { ...r, isSelected: !r.isSelected } : r));
  };

  const toggleAll = () => {
    const next = !allFilteredSelected;
    const filteredIds = new Set(filteredRows.map(r => r._id));
    setRows(prev => prev.map(r => filteredIds.has(r._id) ? { ...r, isSelected: next } : r));
  };

  const updateRow = <K extends keyof ImportRow>(id: string, field: K, value: ImportRow[K]) => {
    setRows(prev => prev.map(r => r._id === id ? { ...r, [field]: value } : r));
  };

  // ── Validation ─────────────────────────────────────────────────────────────

  const getRowError = (row: ImportRow): string | null => {
    if (!row.isSelected) return null;
    if (row.kuantitiBaki === '' || Number(row.kuantitiBaki) < 0) return 'Kuantiti Baki diperlukan';
    if (row.hadStokMin === '' || Number(row.hadStokMin) < 0) return 'Had Stok Min diperlukan';
    if (!row.unit) return 'Unit diperlukan';
    return null;
  };

  const hasValidationErrors = totalSelected.some(r => getRowError(r) !== null);

  // ── Save ───────────────────────────────────────────────────────────────────

  const handleSave = async () => {
    if (hasValidationErrors || totalSelected.length === 0) return;
    setIsSaving(true);
    await new Promise(r => setTimeout(r, 400));

    // Track cumulative stock updates if multiple selected rows target the same existing item
    const updatedItemsMap = new Map<string, InventoryItem>();

    totalSelected.forEach((row, index) => {
      const bakiNum = Number(row.kuantitiBaki);
      const jumlahNum = row.jumlahStok !== '' ? Number(row.jumlahStok) : bakiNum;

      const matchedBase = row.matchedItemId
        ? (updatedItemsMap.get(row.matchedItemId) ?? existingById.get(row.matchedItemId))
        : undefined;

      if (matchedBase && row.duplicateAction === 'add_stock') {
        const oldQty = matchedBase.quantity;
        const nextLocation = row.lokasi.trim() || matchedBase.location;
        const nextItem: InventoryItem = {
          ...matchedBase,
          location: nextLocation,
          quantity: oldQty + bakiNum,
          totalQuantity: matchedBase.totalQuantity + bakiNum,
        };
        updatedItemsMap.set(matchedBase.id, nextItem);
        updateItem(nextItem, oldQty);
        return;
      }

      const kodKategori = (row.kod || 'AT').trim().toUpperCase().replace(/[^A-Z0-9]/g, '') || 'AT';
      const generatedSku = `${kodKategori}-${Date.now().toString(36).toUpperCase().slice(-4)}-${index}`;

      addItem({
        name: row.namaBarang.trim(),
        brand: 'N/A',
        sku: generatedSku,
        quantity: bakiNum,
        totalQuantity: Math.max(jumlahNum, bakiNum),
        location: row.lokasi.trim() || 'RAK-A1',
        kategori: row.jenis === 'Barang Luak' ? 'habis_pakai' : 'peralatan',
        unit: (row.unit || 'unit').trim() || 'unit',
        stokMinima: Number(row.hadStokMin),
      });
    });

    setIsSaving(false);
    setSavedCount(totalSelected.length);
  };

  // ── Unique filter options from data ────────────────────────────────────────
  const uniqueKategoriCodes = useMemo(() => {
    const workshopCats = user?.workshop ? getWorkshopCategories(user.workshop) : [];
    const labelMap = new Map<string, string>([
      ...KATEGORI_LIST,
      ...workshopCats.map(c => [c.code.toUpperCase(), c.label] as [string, string]),
    ]);
    const codes = Array.from(new Set(rows.map(r => r.kod).filter(Boolean))).sort();
    return codes.map(code => ({
      code,
      label: labelMap.get(code.toUpperCase()) || code,
    }));
  }, [rows, user?.workshop]);

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="import-modal-panel"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ── Header ── */}
        <div className="modal-header" style={{ flexShrink: 0 }}>
          <div style={{ flex: 1 }}>
            <h2 className="modal-title">📂 {t('import_title')}</h2>
            <p className="modal-subtitle">{t('import_subtitle')}</p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            {/* Template Download Button */}
            <button
              className="btn btn-outline"
              style={{ fontSize: '0.75rem', padding: '0.4rem 0.85rem', display: 'flex', alignItems: 'center', gap: '0.4rem', whiteSpace: 'nowrap' }}
              onClick={() => downloadTemplate(user?.workshop, lang)}
              title="Muat turun fail template Excel dengan header rasmi"
            >
              ⬇️ {t('import_download_template')}
            </button>
            <button className="modal-close-btn" onClick={onClose}>✕</button>
          </div>
        </div>

        {/* ── Success State ── */}
        {savedCount !== null ? (
          <div className="import-success-state">
            <div className="import-success-icon">✅</div>
            <h3>{savedCount} barang berjaya diimport!</h3>
            <p>Semua barang yang dipilih telah ditambah ke inventori stor semasa.</p>
            <button className="btn" onClick={onClose}>{t('btn_close')}</button>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, overflow: 'hidden' }}>

            {/* ── Upload Zone ── */}
            {rows.length === 0 && (
              <div
                className={`import-dropzone ${isDragging ? 'dragging' : ''}`}
                onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.xls"
                  style={{ display: 'none' }}
                  onChange={(e) => handleFile(e.target.files?.[0] ?? null)}
                />
                <div className="import-dropzone-icon">📊</div>
                <h3 className="import-dropzone-title">Seret &amp; Lepas Fail Excel di Sini</h3>
                <p className="import-dropzone-sub">atau klik untuk pilih fail (.xlsx / .xls)</p>
                <div className="import-dropzone-hint">
                  <strong>{lang === 'en' ? 'Official Template Headers:' : 'Header Rasmi Template:'}</strong>{' '}
                  {getTemplateHeaders(lang).join(' · ')}
                </div>
              </div>
            )}

            {/* ── Error Banner ── */}
            {parseError && (
              <div className="import-error-banner">
                ⚠️ {parseError}
                <button
                  onClick={() => setParseError('')}
                  style={{ marginLeft: 'auto', background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', fontSize: '0.9rem' }}
                >✕</button>
              </div>
            )}

            {/* ── Preview Section ── */}
            {rows.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>

                {/* File Info */}
                <div className="import-file-info">
                  <span className="import-file-badge">📄 {fileName}</span>
                  <span className="import-row-count">{rows.length} baris dijumpai</span>
                  <button
                    className="btn-change-store"
                    style={{ marginLeft: 'auto', fontSize: '0.75rem' }}
                    onClick={() => { setRows([]); setFileName(''); setParseError(''); setPreviewSearch(''); setPreviewJenis('Semua'); setPreviewKategori('Semua'); setPreviewStatus('Semua'); }}
                  >
                    🔄 Tukar Fail
                  </button>
                </div>

                {/* ── Preview Filter Bar ── */}
                <div style={{
                  display: 'flex',
                  gap: '0.5rem',
                  padding: '0.6rem 1rem',
                  background: 'rgba(15,23,42,0.6)',
                  borderBottom: '1px solid rgba(100,116,139,0.15)',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  flexShrink: 0,
                }}>
                  {/* Search */}
                  <div style={{ position: 'relative', flex: '1 1 150px', minWidth: 120 }}>
                    <span style={{ position: 'absolute', left: '0.5rem', top: '50%', transform: 'translateY(-50%)', fontSize: '0.75rem', opacity: 0.5 }}>🔍</span>
                    <input
                      type="text"
                      placeholder="Cari nama / kategori / kedudukan..."
                      value={previewSearch}
                      onChange={(e) => setPreviewSearch(e.target.value)}
                      style={{
                        width: '100%',
                        paddingLeft: '1.6rem',
                        paddingRight: '0.5rem',
                        paddingTop: '0.3rem',
                        paddingBottom: '0.3rem',
                        background: 'rgba(30,41,59,0.9)',
                        border: '1px solid rgba(100,116,139,0.35)',
                        borderRadius: 6,
                        color: '#e2e8f0',
                        fontSize: '0.75rem',
                        outline: 'none',
                        boxSizing: 'border-box',
                      }}
                    />
                  </div>

                  {/* Jenis filter */}
                  <select
                    className="filter-dropdown-select"
                    value={previewJenis}
                    onChange={(e) => setPreviewJenis(e.target.value)}
                    style={{ flex: '0 0 auto', minWidth: 110 }}
                  >
                    <option value="Semua">Semua Jenis</option>
                    <option value="Peralatan">Peralatan</option>
                    <option value="Barang Luak">Barang Luak</option>
                  </select>

                  {/* Kategori filter */}
                  <select
                    className="filter-dropdown-select"
                    value={previewKategori}
                    onChange={(e) => setPreviewKategori(e.target.value)}
                    style={{ flex: '0 0 auto', minWidth: 180 }}
                  >
                    <option value="Semua" style={{ background: '#0f172a', color: '#f1f5f9' }}>Semua Kategori</option>
                    {uniqueKategoriCodes.map(({ code, label }) => (
                      <option key={code} value={code} style={{ background: '#0f172a', color: '#f1f5f9' }}>
                        {label !== code ? `${code} — ${label}` : code}
                      </option>
                    ))}
                  </select>

                  {/* Status filter */}
                  <select
                    className="filter-dropdown-select"
                    value={previewStatus}
                    onChange={(e) => setPreviewStatus(e.target.value)}
                    style={{ flex: '0 0 auto', minWidth: 120 }}
                  >
                    <option value="Semua">Semua Status</option>
                    <option value="Dipilih">✅ Dipilih</option>
                    <option value="Tidak Dipilih">☐ Tidak Dipilih</option>
                    <option value="Bertindih">⚠️ Bertindih ({duplicateSummary.total})</option>
                    <option value="Ada Ralat">⚠️ Ada Ralat</option>
                  </select>

                  {/* Result count */}
                  <span style={{ fontSize: '0.7rem', color: '#64748b', whiteSpace: 'nowrap' }}>
                    {filteredRows.length}/{rows.length} baris
                  </span>
                </div>

                {/* ── Duplicate Detection Summary Banner ── */}
                {duplicateSummary.total > 0 && (
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.75rem',
                    flexWrap: 'wrap',
                    padding: '0.55rem 1.25rem',
                    background: 'rgba(245, 158, 11, 0.12)',
                    borderBottom: '1px solid rgba(245, 158, 11, 0.3)',
                    color: '#fbbf24',
                    fontSize: '0.78rem',
                    fontWeight: 600,
                    flexShrink: 0,
                  }}>
                    <span>
                      ⚠️ {duplicateSummary.total} barang bertindih dikesan
                      {duplicateSummary.storeCount > 0 ? ` (${duplicateSummary.storeCount} sudah wujud dalam stor ini` : ' ('}
                      {duplicateSummary.inFileCount > 0
                        ? `${duplicateSummary.storeCount > 0 ? ', ' : ''}${duplicateSummary.inFileCount} pendua dalam fail Excel)`
                        : ')'}
                      {' — '}dinyahpilih secara lalai. Pilih tindakan (Tambah Stok / Cipta Baru) dan tandakan jika mahu import.
                    </span>
                  </div>
                )}

                {/* ── Cadangan Rak Sedia Ada (Datalist) ── */}
                <datalist id="import-rack-options">
                  {existingRackOptions.map(rack => (
                    <option key={rack} value={rack} />
                  ))}
                </datalist>

                {/* ── Preview Table ── */}
                <div className="import-table-wrapper" style={{ flex: 1, minHeight: 0 }}>
                  <table className="import-table">
                    <thead>
                      <tr>
                        <th className="import-th-check">
                          <input
                            type="checkbox"
                            className="import-checkbox"
                            checked={allFilteredSelected}
                            ref={el => { if (el) el.indeterminate = someFilteredSelected && !allFilteredSelected; }}
                            onChange={toggleAll}
                            title="Pilih / Nyahpilih Semua (dalam paparan)"
                          />
                        </th>
                        <th style={{ minWidth: 210 }}>Nama Alatan</th>
                        <th style={{ minWidth: 110 }}>Jenis</th>
                        <th style={{ minWidth: 90 }}>Kategori</th>
                        <th style={{ minWidth: 145 }}>Kedudukan</th>
                        <th className="import-th-required" style={{ minWidth: 95 }}>Baki Stok <span className="required-star">*</span></th>
                        <th className="import-th-required" style={{ minWidth: 95 }}>Had Stok Min <span className="required-star">*</span></th>
                        <th className="import-th-required" style={{ minWidth: 85 }}>Unit <span className="required-star">*</span></th>
                        <th style={{ minWidth: 115 }}>Status</th>
                        <th style={{ minWidth: 135 }}>Tindakan</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredRows.length === 0 ? (
                        <tr>
                          <td colSpan={10} style={{ textAlign: 'center', padding: '2rem', color: '#64748b', fontSize: '0.85rem' }}>
                            Tiada baris yang sepadan dengan penapis semasa.
                          </td>
                        </tr>
                      ) : (
                        filteredRows.map((row) => {
                          const rowErr = getRowError(row);
                          const matchedExisting = row.matchedItemId ? existingById.get(row.matchedItemId) : undefined;
                          const qtyNum = row.kuantitiBaki === '' ? null : Number(row.kuantitiBaki);
                          const minNum = row.hadStokMin === '' ? 5 : Number(row.hadStokMin);
                          const computedStatus =
                            qtyNum === null
                              ? (row.importedStatus || '—')
                              : qtyNum === 0
                                ? 'Kehabisan Stok'
                                : qtyNum <= minNum
                                  ? 'Stok Rendah'
                                  : 'Tersedia';
                          const statusClass =
                            computedStatus === 'Kehabisan Stok'
                              ? 'out'
                              : computedStatus === 'Stok Rendah'
                                ? 'low'
                                : 'available';

                          return (
                            <tr
                              key={row._id}
                              className={`import-row ${row.isSelected ? 'selected' : 'unselected'} ${rowErr ? 'has-error' : ''}`}
                            >
                              {/* Checkbox */}
                              <td className="import-td-check">
                                <input
                                  type="checkbox"
                                  className="import-checkbox"
                                  checked={row.isSelected}
                                  onChange={() => toggleRow(row._id)}
                                />
                              </td>

                              {/* Nama Alatan + Duplicate Warning Badge */}
                              <td className="import-td-name">
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                                  <div>
                                    <span className="import-item-name" title={row.namaBarang}>{row.namaBarang}</span>
                                    {row.hasError && !row.isSelected && (
                                      <span title={row.errorMsg} style={{ marginLeft: 4, color: '#f97316', fontSize: '0.65rem' }}>⚠️</span>
                                    )}
                                  </div>
                                  {matchedExisting && (
                                    <span style={{
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      alignSelf: 'flex-start',
                                      gap: '0.25rem',
                                      background: 'rgba(245, 158, 11, 0.16)',
                                      color: '#fbbf24',
                                      border: '1px solid rgba(245, 158, 11, 0.35)',
                                      borderRadius: 4,
                                      padding: '1px 6px',
                                      fontSize: '0.68rem',
                                      fontWeight: 700,
                                      whiteSpace: 'nowrap',
                                    }}>
                                      ⚠️ Wujud (Baki: {matchedExisting.quantity})
                                    </span>
                                  )}
                                  {row.isInFileDuplicate && (
                                    <span style={{
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      alignSelf: 'flex-start',
                                      gap: '0.25rem',
                                      background: 'rgba(249, 115, 22, 0.16)',
                                      color: '#fb923c',
                                      border: '1px solid rgba(249, 115, 22, 0.35)',
                                      borderRadius: 4,
                                      padding: '1px 6px',
                                      fontSize: '0.68rem',
                                      fontWeight: 700,
                                      whiteSpace: 'nowrap',
                                    }}>
                                      ⚠️ Pendua dalam fail Excel
                                    </span>
                                  )}
                                </div>
                              </td>

                              {/* Jenis (editable) */}
                              <td className="import-td-input">
                                <select
                                  className="import-inline-select"
                                  style={{ width: 108 }}
                                  value={row.jenis}
                                  disabled={!row.isSelected}
                                  onChange={(e) => updateRow(row._id, 'jenis', e.target.value as 'Peralatan' | 'Barang Luak')}
                                >
                                  <option value="Peralatan">Peralatan</option>
                                  <option value="Barang Luak">Barang Luak</option>
                                </select>
                              </td>

                              {/* Kategori */}
                              <td className="import-td-sm">
                                <KategoriBadge value={row.kod} />
                              </td>

                              {/* Kedudukan (editable + cadangan rak sedia ada) */}
                              <td className="import-td-input">
                                <input
                                  type="text"
                                  list="import-rack-options"
                                  className="import-inline-input"
                                  style={{ width: 130 }}
                                  value={row.lokasi}
                                  placeholder="Contoh: RAK-A1"
                                  disabled={!row.isSelected}
                                  onChange={(e) => updateRow(row._id, 'lokasi', e.target.value)}
                                />
                              </td>

                              {/* Baki Stok (editable) */}
                              <td className="import-td-input">
                                <InlineNumber
                                  id={`qty-${row._id}`}
                                  value={row.kuantitiBaki}
                                  onChange={(v) => updateRow(row._id, 'kuantitiBaki', v)}
                                  min={0}
                                  placeholder="0"
                                  disabled={!row.isSelected}
                                />
                              </td>

                              {/* Had Stok Min (editable) */}
                              <td className="import-td-input">
                                <InlineNumber
                                  id={`min-${row._id}`}
                                  value={row.hadStokMin}
                                  onChange={(v) => updateRow(row._id, 'hadStokMin', v)}
                                  min={0}
                                  placeholder="5"
                                  disabled={!row.isSelected}
                                />
                              </td>

                              {/* Unit (editable) */}
                              <td className="import-td-input">
                                <select
                                  className="import-inline-select"
                                  value={row.unit}
                                  disabled={!row.isSelected}
                                  onChange={(e) => updateRow(row._id, 'unit', e.target.value)}
                                >
                                  {Array.from(new Set([...UNIT_OPTIONS, row.unit].filter(Boolean))).map(u => (
                                    <option key={u} value={u}>{u}</option>
                                  ))}
                                </select>
                              </td>

                              {/* Status (dikira automatik daripada baki stok & had minima) */}
                              <td className="import-td-sm">
                                {qtyNum === null ? (
                                  <span style={{ color: '#64748b', fontSize: '0.75rem' }}>{computedStatus}</span>
                                ) : (
                                  <span
                                    className={`badge-status ${statusClass}`}
                                    title={row.importedStatus ? `Status dalam fail: ${row.importedStatus}` : undefined}
                                  >
                                    {computedStatus}
                                  </span>
                                )}
                              </td>

                              {/* Tindakan untuk baris bertindih */}
                              <td className="import-td-input">
                                {matchedExisting ? (
                                  <select
                                    className="import-inline-select"
                                    style={{ width: 130 }}
                                    value={row.duplicateAction}
                                    onChange={(e) => updateRow(row._id, 'duplicateAction', e.target.value as DuplicateAction)}
                                  >
                                    <option value="add_stock">➕ Tambah Stok</option>
                                    <option value="create_new">🆕 Cipta Baru</option>
                                  </select>
                                ) : (
                                  <span style={{ color: '#64748b', fontSize: '0.72rem' }}>
                                    {row.isInFileDuplicate ? '🆕 Cipta Baru' : '🆕 Rekod Baru'}
                                  </span>
                                )}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                {/* ── Footer ── */}
                <div className="import-footer" style={{ flexShrink: 0 }}>
                  <div className="import-footer-info">
                    {totalSelected.length > 0 ? (
                      <>
                        <span className="import-selected-count">✅ {totalSelected.length} barang dipilih</span>
                        {hasValidationErrors && (
                          <span className="import-validation-warn">⚠️ Lengkapkan semua medan wajib (*) untuk barang dipilih</span>
                        )}
                      </>
                    ) : (
                      <span style={{ opacity: 0.5, fontSize: '0.8rem' }}>Tiada barang dipilih. Tandakan checkbox untuk memilih.</span>
                    )}
                  </div>
                  <div className="import-footer-actions">
                    <button className="btn btn-outline" onClick={onClose}>Batal</button>
                    <button
                      className="btn btn-success"
                      disabled={totalSelected.length === 0 || hasValidationErrors || isSaving}
                      onClick={handleSave}
                    >
                      {isSaving
                        ? '⏳ Menyimpan...'
                        : `💾 Simpan ${totalSelected.length > 0 ? `(${totalSelected.length})` : ''} Barang Dipilih`}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default ExcelImportModal;
