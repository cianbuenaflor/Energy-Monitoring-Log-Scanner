/**
 * DOLE SUBSTATION MONITORING & POWER PLANT DISTRIBUTION LOG SHEET
 * Official Single-Page A3 Landscape PDF Export Service
 * Strictly Black & White Logsheet Format with Official Dole Emblem
 */

import { jsPDF } from 'jspdf';
import { EnergyReadingRecord } from '../types/energy';
import { FieldKeyMapper } from '../types/roiOcr';
import { DOLE_LOGO_BW_DATA_URL } from '../assets/doleLogoBase64';

/**
 * 24-Hour Slot Display Sequence (0100 through 2400)
 */
export const OFFICIAL_24_HOUR_SLOTS = [
  '0100', '0200', '0300', '0400', '0500', '0600',
  '0700', '0800', '0900', '1000', '1100', '1200',
  '1300', '1400', '1500', '1600', '1700', '1800',
  '1900', '2000', '2100', '2200', '2300', '2400'
];

/**
 * Utility to extract a numeric parameter value from approved_values_json.
 * Returns formatted string (1 decimal place) or '' if missing/blank.
 */
function getFieldValueFormatted(
  approvedValues: Record<string, any> | undefined,
  legacyKey: string,
  roiKey?: string
): string {
  if (!approvedValues) return '';

  let val: any = undefined;
  if (legacyKey in approvedValues && approvedValues[legacyKey] !== null && approvedValues[legacyKey] !== undefined) {
    val = approvedValues[legacyKey];
  } else if (roiKey && roiKey in approvedValues && approvedValues[roiKey] !== null && approvedValues[roiKey] !== undefined) {
    val = approvedValues[roiKey];
  } else {
    const altKey = FieldKeyMapper.fromLegacyKey(legacyKey);
    if (altKey in approvedValues && approvedValues[altKey] !== null && approvedValues[altKey] !== undefined) {
      val = approvedValues[altKey];
    }
  }

  if (val === undefined || val === null || val === '' || val === 'NaN') return '';
  const num = Number(val);
  return isNaN(num) ? String(val) : num.toFixed(1);
}

/**
 * Asynchronously loads the exact Dole logo image asset and converts it to a Base64 Black & White JPEG data URL.
 */
async function loadDoleLogoDataUrl(): Promise<string> {
  return DOLE_LOGO_BW_DATA_URL;
}

/**
 * Generates an official single-page A3 Landscape PDF report in clean, simplified
 * Black & White format with the official Dole logo.
 */
export async function exportReadingsToPdf(
  readings: EnergyReadingRecord[],
  targetDate: string,
  filename?: string
) {
  // Filter records strictly for the selected operational date
  const dateReadings = readings.filter(r => r.operational_date === targetDate);
  const readingBySlot = new Map<string, EnergyReadingRecord>();
  dateReadings.forEach(r => {
    const slotStr = String(r.slot_hour);
    readingBySlot.set(slotStr, r);
    // Map 0000 to 2400 fallback
    if (slotStr === '0000') {
      readingBySlot.set('2400', r);
    } else if (slotStr === '2400') {
      readingBySlot.set('0000', r);
    }
  });

  // Initialize jsPDF A3 Landscape (420mm x 297mm)
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a3'
  });

  const pageWidth = 420;
  const pageHeight = 297;

  // 0. Paint solid white canvas page background first to avoid any transparent compositing issues
  doc.setFillColor(255, 255, 255);
  doc.rect(0, 0, pageWidth, pageHeight, 'F');

  // Table Geometry Setup:
  // 1 Time Column (16mm) + 4 Main Columns (8.5mm * 4 = 34mm) + 12 Feeders (29.16mm * 12 = 349.92mm)
  const colTimeW = 16;
  const colMainSubW = 8.5; // 34mm total for main
  const colFeederSubW = 9.72; // 29.16mm per feeder group
  const feederGroupW = colFeederSubW * 3;
  const totalTableW = colTimeW + (colMainSubW * 4) + (feederGroupW * 12); // ~399.92mm
  const startX = (pageWidth - totalTableW) / 2; // ~10.04mm left & right margins

  let currentY = 8;

  // --- 1. PDF HEADER SECTION ---
  // A. Dole Logo (Upper Left)
  const logoDataUrl = await loadDoleLogoDataUrl();
  if (logoDataUrl) {
    try {
      doc.addImage(logoDataUrl, 'JPEG', startX, currentY - 1, 28, 15.27);
    } catch (err) {
      console.warn('Could not render logo image to PDF', err);
    }
  }

  // B. Centered Black & White Document Header
  doc.setTextColor(0, 0, 0); // Pure Black
  doc.setFont('Helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text('Engineering Services', startX + totalTableW / 2, currentY + 3.5, { align: 'center' });

  doc.setFont('Helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text('Plant Utilities', startX + totalTableW / 2, currentY + 7.5, { align: 'center' });

  doc.setFont('Helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('DOLE SUBSTATION MONITORING & POWER PLANT DISTRIBUTION LOG SHEET', startX + totalTableW / 2, currentY + 13, { align: 'center' });

  // C. Upper-Right Date Box (Black & White)
  const dateBoxW = 45;
  const dateBoxX = startX + totalTableW - dateBoxW;
  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.3);
  doc.setFillColor(255, 255, 255);
  doc.rect(dateBoxX, currentY + 1, dateBoxW, 11, 'FD');

  doc.setFont('Helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(0, 0, 0);
  doc.text('Date:', dateBoxX + 4, currentY + 7.5);
  doc.setFont('Helvetica', 'bold');
  doc.text(targetDate, dateBoxX + 16, currentY + 7.5);

  currentY += 17;

  // --- 2. MULTI-LEVEL TABLE HEADERS (Strictly Black & White) ---
  const headerY = currentY;
  const row1H = 5.5; // Feeder Title Row
  const row2H = 4.5; // kW, Volt, Amp Subcolumns Row
  const row3H = 4.0; // kWh Merged Label Row
  const totalHeaderH = row1H + row2H + row3H; // 14.0mm

  doc.setDrawColor(0, 0, 0); // Pure Black Borders
  doc.setLineWidth(0.3);

  // A. TIME Header Cell (Spans rows 1, 2, 3)
  doc.setFillColor(255, 255, 255); // White fill
  doc.rect(startX, headerY, colTimeW, totalHeaderH, 'FD');
  doc.setTextColor(0, 0, 0);
  doc.setFont('Helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('TIME', startX + colTimeW / 2, headerY + totalHeaderH / 2 + 1, { align: 'center' });

  // B. MAIN Group Header
  const mainX = startX + colTimeW;
  const mainW = colMainSubW * 4;

  // Row 1: MAIN Title
  doc.setFillColor(255, 255, 255);
  doc.rect(mainX, headerY, mainW, row1H, 'FD');
  doc.setTextColor(0, 0, 0);
  doc.setFontSize(8.5);
  doc.setFont('Helvetica', 'bold');
  doc.text('MAIN', mainX + mainW / 2, headerY + 3.8, { align: 'center' });

  // Rows 2 & 3 Merged Sub-columns (kW, Volt, Amp, Hz)
  const mainSubHeaders = ['kW', 'Volt', 'Amp', 'Hz'];
  const mainSubH = row2H + row3H; // 8.5mm
  for (let m = 0; m < 4; m++) {
    const mx = mainX + m * colMainSubW;
    doc.setFillColor(255, 255, 255);
    doc.rect(mx, headerY + row1H, colMainSubW, mainSubH, 'FD');
    doc.setTextColor(0, 0, 0);
    doc.setFontSize(7);
    doc.setFont('Helvetica', 'bold');
    doc.text(mainSubHeaders[m], mx + colMainSubW / 2, headerY + row1H + mainSubH / 2 + 0.8, { align: 'center' });
  }

  // C. FEEDER 1 to 12 Group Headers
  const feedersStartX = mainX + mainW;

  for (let f = 1; f <= 12; f++) {
    const fx = feedersStartX + (f - 1) * feederGroupW;

    // Header Row 1: FEEDER X
    doc.setFillColor(255, 255, 255);
    doc.rect(fx, headerY, feederGroupW, row1H, 'FD');
    doc.setTextColor(0, 0, 0);
    doc.setFontSize(7.5);
    doc.setFont('Helvetica', 'bold');
    doc.text(`FEEDER ${f}`, fx + feederGroupW / 2, headerY + 3.8, { align: 'center' });

    // Header Row 2: kW | Volt | Amp
    const feederSubLabels = ['kW', 'Volt', 'Amp'];
    for (let s = 0; s < 3; s++) {
      const fsx = fx + s * colFeederSubW;
      doc.setFillColor(255, 255, 255);
      doc.rect(fsx, headerY + row1H, colFeederSubW, row2H, 'FD');
      doc.setTextColor(0, 0, 0);
      doc.setFontSize(6.5);
      doc.setFont('Helvetica', 'bold');
      doc.text(feederSubLabels[s], fsx + colFeederSubW / 2, headerY + row1H + 3.2, { align: 'center' });
    }

    // Header Row 3: kWh Merged Header Label
    doc.setFillColor(255, 255, 255);
    doc.rect(fx, headerY + row1H + row2H, feederGroupW, row3H, 'FD');
    doc.setTextColor(0, 0, 0);
    doc.setFontSize(7);
    doc.setFont('Helvetica', 'bold');
    doc.text('kWh', fx + feederGroupW / 2, headerY + row1H + row2H + 2.8, { align: 'center' });
  }

  currentY += totalHeaderH;

  // --- 3. 24 HOURLY DATA ROWS (0100 through 2400) ---
  const tier1H = 3.8; // kW, Volt, Amp upper sub-row
  const tier2H = 3.0; // kWh merged lower sub-row
  const totalHourH = tier1H + tier2H; // 6.8mm per hour
  doc.setDrawColor(0, 0, 0); // Pure Black Grid Lines
  doc.setLineWidth(0.2);

  OFFICIAL_24_HOUR_SLOTS.forEach((slot, idx) => {
    const rowY = currentY + idx * totalHourH;

    // Pure White Background for all rows
    doc.setFillColor(255, 255, 255);
    doc.rect(startX, rowY, totalTableW, totalHourH, 'F');

    const record = readingBySlot.get(slot);
    const approved = record ? record.approved_values_json : undefined;

    // A. TIME Cell (Spans Tier 1 + Tier 2)
    doc.rect(startX, rowY, colTimeW, totalHourH, 'D');
    doc.setTextColor(0, 0, 0);
    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.text(slot, startX + colTimeW / 2, rowY + totalHourH / 2 + 0.8, { align: 'center' });

    // B. MAIN POWER Data (kW, Volt, Amp, Hz) - Spans Tier 1 + Tier 2
    const mainValues = [
      getFieldValueFormatted(approved, 'main_active_power_kw', 'main.kw'),
      getFieldValueFormatted(approved, 'main_voltage_vab', 'main.voltage'),
      getFieldValueFormatted(approved, 'main_current_a1', 'main.current'),
      getFieldValueFormatted(approved, 'main_frequency_hz', 'main.hz')
    ];

    for (let m = 0; m < 4; m++) {
      const mx = mainX + m * colMainSubW;
      doc.rect(mx, rowY, colMainSubW, totalHourH, 'D');

      const valStr = mainValues[m];
      if (valStr) {
        doc.setFont('Helvetica', 'normal');
        doc.setFontSize(6.5);
        doc.setTextColor(0, 0, 0);
        doc.text(valStr, mx + colMainSubW / 2, rowY + totalHourH / 2 + 0.8, { align: 'center' });
      }
    }

    // C. FEEDERS 1..12 Data Blocks
    for (let f = 1; f <= 12; f++) {
      const fx = feedersStartX + (f - 1) * feederGroupW;
      const padF = String(f).padStart(2, '0');

      const fkW = getFieldValueFormatted(approved, `feeder_${f}_active_power_kw`, `feeder.${padF}.kw`);
      const fV = getFieldValueFormatted(approved, `feeder_${f}_voltage_vab`, `feeder.${padF}.voltage`);
      const fI = getFieldValueFormatted(approved, `feeder_${f}_current_a1`, `feeder.${padF}.current`);
      const fkWh = getFieldValueFormatted(approved, `feeder_${f}_energy_kwh`, `feeder.${padF}.kwh`);

      // Tier 1: kW | Volt | Amp (3 separate upper sub-cells)
      const fUpperVals = [fkW, fV, fI];
      for (let s = 0; s < 3; s++) {
        const fsx = fx + s * colFeederSubW;
        doc.rect(fsx, rowY, colFeederSubW, tier1H, 'D');

        const valStr = fUpperVals[s];
        if (valStr) {
          doc.setFont('Helvetica', 'normal');
          doc.setFontSize(6.5);
          doc.setTextColor(0, 0, 0);
          doc.text(valStr, fsx + colFeederSubW / 2, rowY + 2.7, { align: 'center' });
        }
      }

      // Tier 2: kWh Larger Merged Cell (Spans full width of the 3 upper subcolumns)
      doc.rect(fx, rowY + tier1H, feederGroupW, tier2H, 'D');
      if (fkWh) {
        doc.setFont('Helvetica', 'bold');
        doc.setFontSize(6.5);
        doc.setTextColor(0, 0, 0);
        doc.text(fkWh, fx + feederGroupW / 2, rowY + tier1H + 2.1, { align: 'center' });
      }
    }
  });

  currentY += OFFICIAL_24_HOUR_SLOTS.length * totalHourH + 4;

  // --- 4. LOWER SECTION: SHIFT APPROVALS & REMARKS (Strictly White Boxes with Black Lines) ---
  const footerH = 68;
  const footerY = currentY;

  // Left Shift Box Widths & Positions
  const shiftBoxW = 90;
  const dayShiftX = startX;
  const nightShiftX = startX + shiftBoxW + 4;
  const remarksX = nightShiftX + shiftBoxW + 4;
  const remarksW = totalTableW - (shiftBoxW * 2 + 8); // ~207.92mm (Wider than shift boxes)

  // A. DAY SHIFT SECTION
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.3);
  doc.rect(dayShiftX, footerY, shiftBoxW, footerH, 'FD');

  doc.setFillColor(255, 255, 255);
  doc.rect(dayShiftX, footerY, shiftBoxW, 5.5, 'FD');
  doc.setTextColor(0, 0, 0);
  doc.setFont('Helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('DAY SHIFT', dayShiftX + shiftBoxW / 2, footerY + 3.8, { align: 'center' });

  // Operator Signature Box (Day Shift)
  doc.setFont('Helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(0, 0, 0);
  doc.text('OPERATOR:', dayShiftX + 4, footerY + 12);
  const dayOpLineY = footerY + 32;
  doc.setDrawColor(0, 0, 0);
  doc.line(dayShiftX + 6, dayOpLineY, dayShiftX + shiftBoxW - 6, dayOpLineY);

  // Supervisor Signature Box (Day Shift)
  doc.setFont('Helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(0, 0, 0);
  doc.text('SUPERVISOR:', dayShiftX + 4, footerY + 42);
  const daySupLineY = footerY + 62;
  doc.line(dayShiftX + 6, daySupLineY, dayShiftX + shiftBoxW - 6, daySupLineY);

  // B. NIGHT SHIFT SECTION
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.3);
  doc.rect(nightShiftX, footerY, shiftBoxW, footerH, 'FD');

  doc.setFillColor(255, 255, 255);
  doc.rect(nightShiftX, footerY, shiftBoxW, 5.5, 'FD');
  doc.setTextColor(0, 0, 0);
  doc.setFont('Helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('NIGHT SHIFT', nightShiftX + shiftBoxW / 2, footerY + 3.8, { align: 'center' });

  // Operator Signature Box (Night Shift)
  doc.setFont('Helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(0, 0, 0);
  doc.text('OPERATOR:', nightShiftX + 4, footerY + 12);
  const nightOpLineY = footerY + 32;
  doc.setDrawColor(0, 0, 0);
  doc.line(nightShiftX + 6, nightOpLineY, nightShiftX + shiftBoxW - 6, nightOpLineY);

  // Supervisor Signature Box (Night Shift)
  doc.setFont('Helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(0, 0, 0);
  doc.text('SUPERVISOR:', nightShiftX + 4, footerY + 42);
  const nightSupLineY = footerY + 62;
  doc.line(nightShiftX + 6, nightSupLineY, nightShiftX + shiftBoxW - 6, nightSupLineY);

  // C. REMARKS SECTION (Large Bordered Area)
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.3);
  doc.rect(remarksX, footerY, remarksW, footerH, 'FD');

  doc.setFillColor(255, 255, 255);
  doc.rect(remarksX, footerY, remarksW, 5.5, 'FD');
  doc.setTextColor(0, 0, 0);
  doc.setFont('Helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('REMARKS', remarksX + remarksW / 2, footerY + 3.8, { align: 'center' });

  // Horizontal writing lines for handwritten notes
  doc.setDrawColor(180, 180, 180);
  doc.setLineWidth(0.15);
  const lineCount = 8;
  const lineGap = (footerH - 12) / (lineCount + 1);
  for (let l = 1; l <= lineCount; l++) {
    const ly = footerY + 7 + l * lineGap;
    doc.line(remarksX + 6, ly, remarksX + remarksW - 6, ly);
  }

  // --- 5. PAGE FOOTER ---
  const docFooterY = pageHeight - 5;
  doc.setFont('Helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(0, 0, 0);
  doc.text('Revision No: 03   |   Impl. Date: 2026-01-01', startX, docFooterY);
  doc.text('Page 1 of 1', startX + totalTableW / 2, docFooterY, { align: 'center' });
  doc.text('DOLE Substation Monitoring & Power Plant Distribution Logsheet   |   Ref. No: DOLE-ENG-LOG-01', startX + totalTableW, docFooterY, { align: 'right' });

  // Download PDF file
  const outputFileName = filename || `DOLE_Substation_Distribution_Log_${targetDate}.pdf`;
  doc.save(outputFileName);
}
