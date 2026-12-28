import type { Vehicle, MaintenanceRecord, TireSet } from '../models';
import { CATEGORY_LABELS } from '../models';
import { formatDate, formatOdometer, formatCurrency } from './formatters';
import { getTireSetTotalKm } from '../components/features/TireSetModal';

const PAGE_W = 210; // A4 mm
const PAGE_H = 297;
const MARGIN = 14;
const CONTENT_W = PAGE_W - MARGIN * 2;
const FOOTER_H = 14;

function detectImageFormat(dataUrl: string): 'JPEG' | 'PNG' | 'WEBP' {
  if (dataUrl.startsWith('data:image/png')) return 'PNG';
  if (dataUrl.startsWith('data:image/webp')) return 'WEBP';
  return 'JPEG';
}

function getImageDimensions(dataUrl: string): Promise<{ w: number; h: number } | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve({ w: img.naturalWidth || 1, h: img.naturalHeight || 1 });
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}

async function shareOrDownload(blob: Blob, fileName: string): Promise<void> {
  const file = new File([blob], fileName, { type: 'application/pdf' });
  if (navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file], title: fileName });
    return;
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/**
 * Resale-Ready Vehicle Service Dossier PDF.
 * Includes full vehicle specs, tire sets summary, multi-line wrapped service
 * titles, parts + part numbers, labor/parts/tax breakdown, notes, and an
 * aspect-ratio-preserving receipt appendix.
 */
export async function exportServiceHistoryPDF(
  vehicle: Vehicle,
  records: MaintenanceRecord[],
  tireSets: TireSet[] = [],
): Promise<void> {
  const { default: jsPDF } = await import('jspdf');

  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const sorted = [...records].sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
  );

  const operatingSpend = sorted
    .filter((r) => r.expenseType !== 'mod')
    .reduce((s, r) => s + r.totalCost, 0);
  const modsSpend = sorted
    .filter((r) => r.expenseType === 'mod')
    .reduce((s, r) => s + r.totalCost, 0);

  const drawHeader = (pageNum: number) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(15);
    doc.setTextColor(20, 20, 20);
    doc.text(`${vehicle.year} ${vehicle.make} ${vehicle.model} — Service Dossier`, MARGIN, 16);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 100, 100);
    const meta: string[] = [];
    if (vehicle.trim) meta.push(vehicle.trim);
    if (vehicle.engine) meta.push(vehicle.engine);
    if (vehicle.vin) meta.push(`VIN: ${vehicle.vin}`);
    meta.push(`Odo: ${formatOdometer(vehicle.currentOdometer, vehicle.units)}`);
    meta.push(`Generated ${formatDate(new Date())}`);
    doc.text(meta.join('  ·  '), MARGIN, 21.5);
    doc.text(`Page ${pageNum}`, PAGE_W - MARGIN, 16, { align: 'right' });

    doc.setDrawColor(210, 210, 210);
    doc.setLineWidth(0.35);
    doc.line(MARGIN, 24.5, PAGE_W - MARGIN, 24.5);
  };

  let page = 1;
  drawHeader(page);
  let y = 30;

  // Summary block
  doc.setFillColor(246, 245, 243);
  doc.roundedRect(MARGIN, y, CONTENT_W, 14, 2, 2, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(60, 60, 60);
  doc.text('RECORDS', MARGIN + 4, y + 5);
  doc.text('MAINTENANCE + REPAIRS', MARGIN + 42, y + 5);
  doc.text('MODS / UPGRADES', MARGIN + 100, y + 5);
  doc.text('TOTAL', PAGE_W - MARGIN - 4, y + 5, { align: 'right' });

  doc.setFontSize(10);
  doc.setTextColor(20, 20, 20);
  doc.text(String(sorted.length), MARGIN + 4, y + 10.5);
  doc.text(formatCurrency(operatingSpend, vehicle.currency), MARGIN + 42, y + 10.5);
  doc.text(formatCurrency(modsSpend, vehicle.currency), MARGIN + 100, y + 10.5);
  doc.text(formatCurrency(operatingSpend + modsSpend, vehicle.currency), PAGE_W - MARGIN - 4, y + 10.5, {
    align: 'right',
  });
  y += 19;

  // Tire sets summary if present
  if (tireSets.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(40, 40, 40);
    doc.text('Tire Sets', MARGIN, y);
    y += 4.5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(80, 80, 80);
    for (const set of tireSets) {
      const km = getTireSetTotalKm(set, vehicle.currentOdometer);
      const line = `${set.name} (${set.season}${set.size ? `, ${set.size}` : ''}) — ${formatOdometer(km, vehicle.units)}${set.mounted ? ' [MOUNTED]' : ''}${set.treadMm != null ? ` · ${set.treadMm} mm tread` : ''}`;
      doc.text(line, MARGIN + 2, y);
      y += 4.2;
    }
    y += 3;
  }

  // Ledger header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(110, 110, 110);
  doc.text('SERVICE ENTRY / DETAILS', MARGIN, y);
  doc.text('TOTAL', PAGE_W - MARGIN, y, { align: 'right' });
  doc.setDrawColor(210, 210, 210);
  doc.line(MARGIN, y + 1.8, PAGE_W - MARGIN, y + 1.8);
  y += 5.5;

  const receiptPages: MaintenanceRecord[] = [];

  for (const r of sorted) {
    if (r.receiptImage?.startsWith('data:image')) {
      receiptPages.push(r);
    }

    const titleLines = doc.splitTextToSize(r.title, CONTENT_W - 34);
    const metaParts = [
      formatDate(r.date),
      formatOdometer(r.odometer, vehicle.units),
      CATEGORY_LABELS[r.category],
    ];
    if (r.expenseType === 'mod') metaParts.push('MOD');
    if (r.shop) metaParts.push(r.shop);
    const metaLine = metaParts.join(' · ');

    const costParts: string[] = [];
    if (r.laborCost > 0) costParts.push(`Labor ${formatCurrency(r.laborCost, vehicle.currency)}`);
    if (r.partsCost > 0) costParts.push(`Parts ${formatCurrency(r.partsCost, vehicle.currency)}`);
    if (r.tax > 0) costParts.push(`Tax ${formatCurrency(r.tax, vehicle.currency)}`);

    const partLines = (r.parts ?? []).map(
      (p) => `• ${p.name}${p.partNumber ? ` (#${p.partNumber})` : ''} — ${formatCurrency(p.cost, vehicle.currency)}`,
    );
    const notesLines = r.notes ? doc.splitTextToSize(`Notes: ${r.notes}`, CONTENT_W - 4) : [];

    const estH =
      titleLines.length * 4.2 +
      4 +
      (costParts.length > 0 ? 3.8 : 0) +
      partLines.length * 3.6 +
      notesLines.length * 3.6 +
      4.5;

    if (y + estH > PAGE_H - FOOTER_H) {
      doc.addPage();
      page++;
      drawHeader(page);
      y = 30;
    }

    // Title + Total
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(20, 20, 20);
    doc.text(titleLines, MARGIN, y);
    doc.text(formatCurrency(r.totalCost, vehicle.currency), PAGE_W - MARGIN, y, { align: 'right' });
    y += titleLines.length * 4.2;

    // Meta line
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(95, 95, 95);
    doc.text(metaLine, MARGIN, y);
    y += 3.8;

    if (costParts.length > 0) {
      doc.setFontSize(7);
      doc.setTextColor(120, 120, 120);
      doc.text(costParts.join('  ·  '), MARGIN, y);
      y += 3.6;
    }

    if (partLines.length > 0) {
      doc.setFontSize(7.3);
      doc.setTextColor(55, 55, 55);
      for (const pl of partLines) {
        doc.text(pl, MARGIN + 2, y);
        y += 3.6;
      }
    }

    if (notesLines.length > 0) {
      doc.setFontSize(7.3);
      doc.setTextColor(90, 90, 90);
      doc.text(notesLines, MARGIN + 2, y);
      y += notesLines.length * 3.6;
    }

    doc.setDrawColor(232, 232, 232);
    doc.setLineWidth(0.2);
    doc.line(MARGIN, y + 1, PAGE_W - MARGIN, y + 1);
    y += 4.5;
  }

  // Receipt Appendix (aspect-ratio-preserving)
  for (const r of receiptPages) {
    doc.addPage();
    page++;
    drawHeader(page);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(20, 20, 20);
    doc.text(`Receipt: ${r.title}`, MARGIN, 31);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 100, 100);
    doc.text(`${formatDate(r.date)} · ${formatOdometer(r.odometer, vehicle.units)} · ${formatCurrency(r.totalCost, vehicle.currency)}`, MARGIN, 36);

    try {
      const dims = await getImageDimensions(r.receiptImage!);
      const maxW = CONTENT_W;
      const maxH = PAGE_H - 42 - FOOTER_H;
      if (dims) {
        const ratio = Math.min(maxW / dims.w, maxH / dims.h, 1);
        const drawW = dims.w * ratio;
        const drawH = dims.h * ratio;
        doc.addImage(
          r.receiptImage!,
          detectImageFormat(r.receiptImage!),
          MARGIN + (maxW - drawW) / 2,
          42,
          drawW,
          drawH,
        );
      }
    } catch {
      doc.text('Receipt image could not be embedded.', MARGIN, 50);
    }
  }

  const pdfBlob = new Blob([doc.output('arraybuffer')], { type: 'application/pdf' });
  const safeName = `${vehicle.year}-${vehicle.make}-${vehicle.model}-service-dossier.pdf`
    .toLowerCase()
    .replace(/\s+/g, '-');
  await shareOrDownload(pdfBlob, safeName);
}
