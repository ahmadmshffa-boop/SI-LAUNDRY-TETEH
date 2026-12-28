import { dateFmt, dateTime } from '../data/formatters.js';

// ============================================================================
// Minimal Standard ZIP Builder (Store method, CRC-32) for native .xlsx (OOXML)
// ============================================================================
const CRC_TABLE = (() => {
  const tbl = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    tbl[i] = c >>> 0;
  }
  return tbl;
})();

function crc32(bytes) {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) {
    crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function encodeUtf8(str) {
  return new TextEncoder().encode(String(str));
}

function createZipBlob(files) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  const now = new Date();
  const dosTime =
    ((now.getHours() & 0x1f) << 11) |
    ((now.getMinutes() & 0x3f) << 5) |
    ((now.getSeconds() >> 1) & 0x1f);
  const dosDate =
    (((Math.max(1980, now.getFullYear()) - 1980) & 0x7f) << 9) |
    (((now.getMonth() + 1) & 0x0f) << 5) |
    (now.getDate() & 0x1f);

  for (const file of files) {
    const nameBytes = encodeUtf8(file.name);
    const dataBytes = typeof file.content === 'string' ? encodeUtf8(file.content) : file.content;
    const crc = crc32(dataBytes);
    const size = dataBytes.length;

    // Local file header (30 bytes + filename)
    const lh = new ArrayBuffer(30 + nameBytes.length);
    const lv = new DataView(lh);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true); // UTF-8 filename flag
    lv.setUint16(8, 0, true); // Store (no compression)
    lv.setUint16(10, dosTime, true);
    lv.setUint16(12, dosDate, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, size, true);
    lv.setUint32(22, size, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    new Uint8Array(lh, 30).set(nameBytes);

    localParts.push(new Uint8Array(lh), dataBytes);

    // Central directory header (46 bytes + filename)
    const ch = new ArrayBuffer(46 + nameBytes.length);
    const cv = new DataView(ch);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, dosTime, true);
    cv.setUint16(14, dosDate, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, size, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    new Uint8Array(ch, 46).set(nameBytes);

    centralParts.push(new Uint8Array(ch));
    offset += 30 + nameBytes.length + size;
  }

  let centralSize = 0;
  for (const part of centralParts) centralSize += part.length;

  // End of central directory record (22 bytes)
  const eocd = new ArrayBuffer(22);
  const ev = new DataView(eocd);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  return new Blob([...localParts, ...centralParts, new Uint8Array(eocd)], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  });
}

// ============================================================================
// OOXML Helpers
// ============================================================================
function escXml(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function colLetter(idx) {
  let s = '';
  let n = idx;
  while (n > 0) {
    const rem = (n - 1) % 26;
    s = String.fromCharCode(65 + rem) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

function cellStr(ref, text, styleIdx = 0) {
  return `<c r="${ref}" t="inlineStr" s="${styleIdx}"><is><t>${escXml(text)}</t></is></c>`;
}

function cellNum(ref, num, styleIdx = 0) {
  const safe = Number.isFinite(Number(num)) ? Number(num) : 0;
  return `<c r="${ref}" s="${styleIdx}"><v>${safe}</v></c>`;
}

function cellFormula(ref, formula, cachedVal, styleIdx = 0) {
  const safe = Number.isFinite(Number(cachedVal)) ? Number(cachedVal) : 0;
  return `<c r="${ref}" s="${styleIdx}"><f>${escXml(formula)}</f><v>${safe}</v></c>`;
}

function emptyCell(ref, styleIdx = 0) {
  return `<c r="${ref}" s="${styleIdx}"/>`;
}

// Style Indices (mapped in xl/styles.xml below):
// 0: Default
// 1: Title Banner (Dark Navy #0B1220, White Bold 14pt, left/vcenter)
// 2: Subtitle Outlet Info (Soft Blue #EFF6FF, Deep Blue #1E3A8A 10pt, left/vcenter)
// 3: Meta Bar (Light Slate #F8FAFC, Muted #475569 Italic 9pt, left/vcenter, bottom border)
// 4: KPI Header (Slate #E2E8F0, Dark #334155 Bold 9pt, center, border)
// 5: KPI Value Blue (#DBEAFE, #1E40AF Bold 12pt, center, border)
// 6: KPI Value Green Currency (#DCFCE7, #166534 Bold 12pt, center, border, Rp #,##0)
// 7: KPI Value Amber Currency (#FEF3C7, #92400E Bold 12pt, center, border, Rp #,##0)
// 8: KPI Value Blue Currency (#DBEAFE, #1E40AF Bold 12pt, center, border, Rp #,##0)
// 9: Table Header (#1D4ED8, White Bold 10pt, center, border, wrap)
// 10: Data Center (White, #1E293B 10pt, center, thin border)
// 11: Data Left (White, #1E293B 10pt, left, thin border)
// 12: Data Number Right (White, #1E293B 10pt, right, thin border, #,##0.##)
// 13: Data Currency Right (White, #0F172A Bold 10pt, right, thin border, Rp #,##0)
// 14: Data Center Zebra (#F8FAFC, #1E293B 10pt, center, thin border)
// 15: Data Left Zebra (#F8FAFC, #1E293B 10pt, left, thin border)
// 16: Data Number Right Zebra (#F8FAFC, #1E293B 10pt, right, thin border, #,##0.##)
// 17: Data Currency Right Zebra (#F8FAFC, #0F172A Bold 10pt, right, thin border, Rp #,##0)
// 18: Payment Badge Lunas (#DCFCE7, #166534 Bold 9.5pt, center, thin border)
// 19: Payment Badge DP (#FEF3C7, #92400E Bold 9.5pt, center, thin border)
// 20: Payment Badge Belum Bayar (#FEE2E2, #B91C1C Bold 9.5pt, center, thin border)
// 21: Footer Label (#0F172A, White Bold 10pt, right, border)
// 22: Footer Total Currency (#1E3A8A, White Bold 11pt, right, border, Rp #,##0)
// 23: Footer Note (#0F172A, #CBD5E1 9.5pt, center, border)
// 24: Code Nota Bold (White, #1D4ED8 Bold 10pt, center, thin border)
// 25: Code Nota Bold Zebra (#F8FAFC, #1D4ED8 Bold 10pt, center, thin border)

function buildStylesXml() {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <numFmts count="2">
    <numFmt numFmtId="164" formatCode="&quot;Rp &quot;#,##0"/>
    <numFmt numFmtId="165" formatCode="#,##0.##"/>
  </numFmts>
  <fonts count="12">
    <font><sz val="10"/><color rgb="FF1E293B"/><name val="Calibri"/></font>
    <font><b/><sz val="14"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FF1E3A8A"/><name val="Calibri"/></font>
    <font><i/><sz val="9"/><color rgb="FF475569"/><name val="Calibri"/></font>
    <font><b/><sz val="9"/><color rgb="FF334155"/><name val="Calibri"/></font>
    <font><b/><sz val="12"/><color rgb="FF1E40AF"/><name val="Calibri"/></font>
    <font><b/><sz val="12"/><color rgb="FF166534"/><name val="Calibri"/></font>
    <font><b/><sz val="12"/><color rgb="FF92400E"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FF0F172A"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FF1D4ED8"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FFB91C1C"/><name val="Calibri"/></font>
  </fonts>
  <fills count="12">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF0B1220"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFEFF6FF"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF8FAFC"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFE2E8F0"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFDBEAFE"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFDCFCE7"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFFEF3C7"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF1D4ED8"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFFEE2E2"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF1E3A8A"/></patternFill></fill>
  </fills>
  <borders count="4">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border>
      <left style="thin"><color rgb="FFCBD5E1"/></left>
      <right style="thin"><color rgb="FFCBD5E1"/></right>
      <top style="thin"><color rgb="FFCBD5E1"/></top>
      <bottom style="thin"><color rgb="FFCBD5E1"/></bottom>
      <diagonal/>
    </border>
    <border>
      <left/><right/><top/>
      <bottom style="medium"><color rgb="FF2563EB"/></bottom>
      <diagonal/>
    </border>
    <border>
      <left style="thin"><color rgb="FF1E3A8A"/></left>
      <right style="thin"><color rgb="FF1E3A8A"/></right>
      <top style="medium"><color rgb="FF0B1220"/></top>
      <bottom style="medium"><color rgb="FF0B1220"/></bottom>
      <diagonal/>
    </border>
  </borders>
  <cellStyleXfs count="1">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
  </cellStyleXfs>
  <cellXfs count="26">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="left" vertical="center" indent="1"/></xf>
    <xf numFmtId="0" fontId="2" fillId="3" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="left" vertical="center" indent="1"/></xf>
    <xf numFmtId="0" fontId="3" fillId="4" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" indent="1"/></xf>
    <xf numFmtId="0" fontId="4" fillId="5" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="5" fillId="6" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="164" fontId="6" fillId="7" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="164" fontId="7" fillId="8" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="164" fontId="5" fillId="6" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="8" fillId="9" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" indent="1"/></xf>
    <xf numFmtId="165" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="164" fontId="9" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="0" fontId="0" fillId="4" borderId="1" xfId="0" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="0" fillId="4" borderId="1" xfId="0" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" indent="1"/></xf>
    <xf numFmtId="165" fontId="0" fillId="4" borderId="1" xfId="0" applyNumberFormat="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="164" fontId="9" fillId="4" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="0" fontId="6" fillId="7" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="7" fillId="8" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="11" fillId="10" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="8" fillId="2" borderId="3" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center" indent="1"/></xf>
    <xf numFmtId="164" fontId="8" fillId="11" borderId="3" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="0" fontId="8" fillId="2" borderId="3" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="10" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="10" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
  </cellXfs>
</styleSheet>`;
}

export function buildReportXlsxBlob({
  transactions = [],
  customers = [],
  services = [],
  summary = null,
  storeSettings = null,
  startDate = '',
  endDate = '',
  printedBy = 'Admin'
}) {
  const customerById = (id) => customers.find((c) => c.id === Number(id));
  const serviceById = (id) => services.find((s) => s.id === Number(id));

  const outletName = storeSettings?.outletName || 'TETEH LAUNDRY';
  const branchLabel = storeSettings?.branchLabel || 'BUKIT DURI';
  const outletAddress = storeSettings?.outletAddress || 'Jl. ROOS BARAT 4 Jakarta Selatan';
  const outletPhone = storeSettings?.outletPhone || '0857-7265-4880';
  const outletNib = storeSettings?.outletNib || '021 8304279';

  const periodText =
    startDate || endDate
      ? `${startDate ? dateFmt(startDate) : 'Awal'} s.d. ${endDate ? dateFmt(endDate) : 'Sekarang'}`
      : 'Semua Periode Transaksi';

  const totalCount = summary?.totalTransactions ?? transactions.length;
  const paidRevenue =
    summary?.paidRevenue ??
    transactions
      .filter((t) => t.paymentStatus === 'Lunas')
      .reduce((acc, t) => acc + (Number(t.total) || 0), 0);
  const unpaidReceivable =
    summary?.unpaidReceivable ??
    transactions
      .filter((t) => t.paymentStatus !== 'Lunas')
      .reduce((acc, t) => acc + (Number(t.total) || 0), 0);
  const grandTotal = transactions.reduce((acc, t) => acc + (Number(t.total) || 0), 0);

  const rowsXml = [];
  const merges = [
    'A1:K1',
    'A2:K2',
    'A3:K3',
    'A5:C5',
    'D5:F5',
    'G5:I5',
    'J5:K5',
    'A6:C6',
    'D6:F6',
    'G6:I6',
    'J6:K6'
  ];

  // Row 1: Title Banner
  rowsXml.push(
    `<row r="1" ht="32" customHeight="1">${cellStr('A1', `${outletName.toUpperCase()} — LAPORAN TRANSAKSI & KEUANGAN`, 1)}${Array.from({ length: 10 }, (_, i) => emptyCell(`${colLetter(i + 2)}1`, 1)).join('')}</row>`
  );

  // Row 2: Outlet Info
  rowsXml.push(
    `<row r="2" ht="22" customHeight="1">${cellStr('A2', `Cabang ${branchLabel}  •  ${outletAddress}  •  Telp/WA: ${outletPhone}  •  NIB: ${outletNib}`, 2)}${Array.from({ length: 10 }, (_, i) => emptyCell(`${colLetter(i + 2)}2`, 2)).join('')}</row>`
  );

  // Row 3: Report Meta
  rowsXml.push(
    `<row r="3" ht="20" customHeight="1">${cellStr('A3', `Periode Laporan: ${periodText}   |   Diekspor pada: ${dateTime(new Date())}   |   Oleh: ${printedBy}`, 3)}${Array.from({ length: 10 }, (_, i) => emptyCell(`${colLetter(i + 2)}3`, 3)).join('')}</row>`
  );

  // Row 4: Spacer
  rowsXml.push(`<row r="4" ht="10" customHeight="1"/>`);

  // Row 5: KPI Headers
  rowsXml.push(
    `<row r="5" ht="22" customHeight="1">${cellStr('A5', 'TOTAL TRANSAKSI PERIODE', 4)}${emptyCell('B5', 4)}${emptyCell('C5', 4)}${cellStr('D5', 'PENDAPATAN LUNAS (MASUK)', 4)}${emptyCell('E5', 4)}${emptyCell('F5', 4)}${cellStr('G5', 'PIUTANG / BELUM LUNAS', 4)}${emptyCell('H5', 4)}${emptyCell('I5', 4)}${cellStr('J5', 'TOTAL NILAI TRANSAKSI', 4)}${emptyCell('K5', 4)}</row>`
  );

  // Row 6: KPI Values
  rowsXml.push(
    `<row r="6" ht="28" customHeight="1">${cellStr('A6', `${totalCount} Pesanan`, 5)}${emptyCell('B6', 5)}${emptyCell('C6', 5)}${cellNum('D6', paidRevenue, 6)}${emptyCell('E6', 6)}${emptyCell('F6', 6)}${cellNum('G6', unpaidReceivable, 7)}${emptyCell('H6', 7)}${emptyCell('I6', 7)}${cellNum('J6', grandTotal, 8)}${emptyCell('K6', 8)}</row>`
  );

  // Row 7: Spacer
  rowsXml.push(`<row r="7" ht="12" customHeight="1"/>`);

  // Row 8: Table Header
  const headers = [
    'No.',
    'Kode Nota',
    'Tanggal Masuk',
    'Pelanggan',
    'Layanan',
    'Kuantitas',
    'Satuan',
    'Total Biaya (Rp)',
    'Status Cucian',
    'Status Pembayaran',
    'Metode Bayar'
  ];
  rowsXml.push(
    `<row r="8" ht="26" customHeight="1">${headers.map((h, i) => cellStr(`${colLetter(i + 1)}8`, h, 9)).join('')}</row>`
  );

  // Row 9+: Data Rows
  const startDataRow = 9;
  transactions.forEach((t, idx) => {
    const r = startDataRow + idx;
    const isZebra = idx % 2 === 1;
    const sCenter = isZebra ? 14 : 10;
    const sLeft = isZebra ? 15 : 11;
    const sNum = isZebra ? 16 : 12;
    const sCurr = isZebra ? 17 : 13;
    const sCode = isZebra ? 25 : 24;

    const payStyle =
      t.paymentStatus === 'Lunas' ? 18 : t.paymentStatus === 'DP' ? 19 : 20;

    const c = t.customer || customerById(t.customerId);
    const s = t.service || serviceById(t.serviceId);
    const custName = t.customerName || c?.name || '-';
    const svcName = t.serviceName || s?.name || '-';
    const svcUnit = t.unit || s?.unit || 'kg';

    rowsXml.push(
      `<row r="${r}" ht="21" customHeight="1">` +
        cellNum(`A${r}`, idx + 1, sCenter) +
        cellStr(`B${r}`, t.code || '-', sCode) +
        cellStr(`C${r}`, dateTime(t.createdAt), sCenter) +
        cellStr(`D${r}`, custName, sLeft) +
        cellStr(`E${r}`, svcName, sLeft) +
        cellNum(`F${r}`, Number(t.quantity) || 0, sNum) +
        cellStr(`G${r}`, svcUnit, sCenter) +
        cellNum(`H${r}`, Number(t.total) || 0, sCurr) +
        cellStr(`I${r}`, t.status || '-', sCenter) +
        cellStr(`J${r}`, t.paymentStatus || '-', payStyle) +
        cellStr(`K${r}`, t.paymentMethod || 'Tunai', sCenter) +
      `</row>`
    );
  });

  const lastDataRow =
    transactions.length > 0 ? startDataRow + transactions.length - 1 : startDataRow;

  if (transactions.length === 0) {
    merges.push(`A${startDataRow}:K${startDataRow}`);
    rowsXml.push(
      `<row r="${startDataRow}" ht="24" customHeight="1">${cellStr(`A${startDataRow}`, 'Tidak ada data transaksi pada periode yang dipilih.', 10)}${Array.from({ length: 10 }, (_, i) => emptyCell(`${colLetter(i + 2)}${startDataRow}`, 10)).join('')}</row>`
    );
  }

  // Footer Grand Total Row
  const footerRow = lastDataRow + 1;
  merges.push(`A${footerRow}:G${footerRow}`);
  merges.push(`I${footerRow}:K${footerRow}`);

  const totalCell =
    transactions.length > 0
      ? cellFormula(`H${footerRow}`, `SUM(H${startDataRow}:H${lastDataRow})`, grandTotal, 22)
      : cellNum(`H${footerRow}`, 0, 22);

  rowsXml.push(
    `<row r="${footerRow}" ht="26" customHeight="1">` +
      cellStr(`A${footerRow}`, 'TOTAL AKUMULASI TRANSAKSI', 21) +
      emptyCell(`B${footerRow}`, 21) +
      emptyCell(`C${footerRow}`, 21) +
      emptyCell(`D${footerRow}`, 21) +
      emptyCell(`E${footerRow}`, 21) +
      emptyCell(`F${footerRow}`, 21) +
      emptyCell(`G${footerRow}`, 21) +
      totalCell +
      cellStr(`I${footerRow}`, `${transactions.length} Pesanan Tercatat`, 23) +
      emptyCell(`J${footerRow}`, 23) +
      emptyCell(`K${footerRow}`, 23) +
    `</row>`
  );

  const sheetXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetViews>
    <sheetView workbookViewId="0">
      <pane ySplit="8" topLeftCell="A9" activePane="bottomLeft" state="frozen"/>
    </sheetView>
  </sheetViews>
  <sheetFormatPr defaultRowHeight="20"/>
  <cols>
    <col min="1" max="1" width="6" customWidth="1"/>
    <col min="2" max="2" width="21" customWidth="1"/>
    <col min="3" max="3" width="22" customWidth="1"/>
    <col min="4" max="4" width="23" customWidth="1"/>
    <col min="5" max="5" width="21" customWidth="1"/>
    <col min="6" max="6" width="12" customWidth="1"/>
    <col min="7" max="7" width="10" customWidth="1"/>
    <col min="8" max="8" width="19" customWidth="1"/>
    <col min="9" max="9" width="19" customWidth="1"/>
    <col min="10" max="10" width="19" customWidth="1"/>
    <col min="11" max="11" width="15" customWidth="1"/>
  </cols>
  <sheetData>
    ${rowsXml.join('\n    ')}
  </sheetData>
  <autoFilter ref="A8:K${lastDataRow}"/>
  <mergeCells count="${merges.length}">
    ${merges.map((m) => `<mergeCell ref="${m}"/>`).join('\n    ')}
  </mergeCells>
  <pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.2" footer="0.2"/>
  <pageSetup orientation="landscape" paperSize="9" fitToWidth="1" fitToHeight="0"/>
</worksheet>`;

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`;

  const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    <sheet name="Laporan Transaksi" sheetId="1" r:id="rId1"/>
  </sheets>
</workbook>`;

  const workbookRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

  return createZipBlob([
    { name: '[Content_Types].xml', content: contentTypesXml },
    { name: '_rels/.rels', content: rootRelsXml },
    { name: 'xl/workbook.xml', content: workbookXml },
    { name: 'xl/_rels/workbook.xml.rels', content: workbookRelsXml },
    { name: 'xl/styles.xml', content: buildStylesXml() },
    { name: 'xl/worksheets/sheet1.xml', content: sheetXml }
  ]);
}

export function exportReportToExcel(options) {
  const { startDate = '', endDate = '' } = options || {};
  const todayStr = new Date().toISOString().slice(0, 10);
  const periodSuffix =
    startDate || endDate
      ? `${startDate || 'awal'}_sd_${endDate || todayStr}`
      : todayStr;
  const filename = `Laporan_Teteth_Laundry_${periodSuffix}.xlsx`;

  const blob = buildReportXlsxBlob(options);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return filename;
}
