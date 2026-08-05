/**
 * DOLE ENERGY LOG MONITORING SYSTEM
 * Official Hourly Electrical Recordings Excel Export Service
 */

import ExcelJS from 'exceljs';
import { EnergyReadingRecord, SlotHour } from '../types/energy';
import { SLOT_HOURS, formatFullTimestamp } from './timeService';
import { FieldKeyMapper } from '../types/roiOcr';

/**
 * Utility to extract a numeric parameter value from approved_values_json
 * checking both legacy key and canonical ROI key formats.
 */
function getFieldValue(
  approvedValues: Record<string, any> | undefined,
  legacyKey: string,
  roiKey?: string
): number | null {
  if (!approvedValues) return null;

  if (legacyKey in approvedValues && approvedValues[legacyKey] !== null && approvedValues[legacyKey] !== undefined) {
    const val = Number(approvedValues[legacyKey]);
    return isNaN(val) ? null : val;
  }

  if (roiKey && roiKey in approvedValues && approvedValues[roiKey] !== null && approvedValues[roiKey] !== undefined) {
    const val = Number(approvedValues[roiKey]);
    return isNaN(val) ? null : val;
  }

  // Fallback using FieldKeyMapper
  const altKey = FieldKeyMapper.fromLegacyKey(legacyKey);
  if (altKey in approvedValues && approvedValues[altKey] !== null && approvedValues[altKey] !== undefined) {
    const val = Number(approvedValues[altKey]);
    return isNaN(val) ? null : val;
  }

  return null;
}

/**
 * Gets default shift name for a slot hour
 */
function getDefaultShiftForSlot(slot: SlotHour): string {
  const h = parseInt(slot, 10) / 100;
  if (h >= 7 && h <= 14) return 'Shift A';
  if (h >= 15 && h <= 22) return 'Shift B';
  return 'Shift C';
}

/**
 * Formats slot hour string for display e.g. '0800' -> '08:00'
 */
function formatSlotDisplay(slot: SlotHour): string {
  if (slot && slot.length === 4) {
    return `${slot.substring(0, 2)}:${slot.substring(2, 4)}`;
  }
  return slot;
}

/**
 * Styles a rectangular range of cells in an ExcelJS worksheet
 */
function styleCellRange(
  worksheet: ExcelJS.Worksheet,
  startRow: number,
  startCol: number,
  endRow: number,
  endCol: number,
  style: {
    font?: Partial<ExcelJS.Font>;
    fill?: ExcelJS.Fill;
    alignment?: Partial<ExcelJS.Alignment>;
    border?: Partial<ExcelJS.Borders>;
    numFmt?: string;
  }
) {
  for (let r = startRow; r <= endRow; r++) {
    for (let c = startCol; c <= endCol; c++) {
      const cell = worksheet.getCell(r, c);
      if (style.font) cell.font = { ...cell.font, ...style.font };
      if (style.fill) cell.fill = style.fill;
      if (style.alignment) cell.alignment = { ...cell.alignment, ...style.alignment };
      if (style.border) cell.border = { ...cell.border, ...style.border };
      if (style.numFmt) cell.numFmt = style.numFmt;
    }
  }
}

export async function exportReadingsToExcel(
  readings: EnergyReadingRecord[],
  filename = 'DOLE_Energy_Readings.xlsx',
  filterDate?: string
) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'DOLE Energy Log Monitoring System';
  workbook.lastModifiedBy = 'DOLE Supervisor';
  workbook.created = new Date();

  // Determine target dates
  let datesToExport: string[] = [];
  if (filterDate && filterDate !== 'ALL') {
    datesToExport = [filterDate];
  } else {
    // Extract unique operational dates from readings
    const dateSet = new Set<string>();
    readings.forEach(r => {
      if (r.operational_date) dateSet.add(r.operational_date);
    });
    datesToExport = Array.from(dateSet).sort().reverse();
    if (datesToExport.length === 0) {
      // Default to today's date if no readings
      const today = new Date().toISOString().slice(0, 10);
      datesToExport = [today];
    }
  }

  // Border presets
  const thinBorder: Partial<ExcelJS.Borders> = {
    top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    right: { style: 'thin', color: { argb: 'FFCBD5E1' } }
  };

  const headerBorder: Partial<ExcelJS.Borders> = {
    top: { style: 'medium', color: { argb: 'FF0F172A' } },
    left: { style: 'thin', color: { argb: 'FF475569' } },
    bottom: { style: 'medium', color: { argb: 'FF0F172A' } },
    right: { style: 'thin', color: { argb: 'FF475569' } }
  };

  const doubleBottomBorder: Partial<ExcelJS.Borders> = {
    top: { style: 'thin', color: { argb: 'FF0F172A' } },
    left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    bottom: { style: 'double', color: { argb: 'FF0F172A' } },
    right: { style: 'thin', color: { argb: 'FFCBD5E1' } }
  };

  // Build a worksheet for each date
  for (const opDate of datesToExport) {
    const sheetName = opDate.length === 10 ? opDate : `Log_${opDate}`;
    const worksheet = workbook.addWorksheet(sheetName, {
      pageSetup: {
        orientation: 'landscape',
        paperSize: 9, // A4
        fitToWidth: 1,
        fitToHeight: 0,
        showGridLines: true
      }
    });

    const dateReadings = readings.filter(r => r.operational_date === opDate);
    const readingBySlot = new Map<SlotHour, EnergyReadingRecord>();
    dateReadings.forEach(r => readingBySlot.set(r.slot_hour, r));

    // Column definitions (Total 57 columns)
    const totalCols = 57;

    // Set column widths
    // Metadata: Cols 1-5
    worksheet.getColumn(1).width = 16; // Operational Date
    worksheet.getColumn(2).width = 12; // Slot Hour
    worksheet.getColumn(3).width = 22; // Operator Name
    worksheet.getColumn(4).width = 14; // Shift
    worksheet.getColumn(5).width = 14; // Status

    // Main Power: Cols 6-9
    worksheet.getColumn(6).width = 14; // Vab (V)
    worksheet.getColumn(7).width = 14; // A1 (A)
    worksheet.getColumn(8).width = 18; // Active Power (kW)
    worksheet.getColumn(9).width = 16; // Frequency (Hz)

    // Feeders 1..12: Cols 10..57
    for (let c = 10; c <= totalCols; c++) {
      worksheet.getColumn(c).width = 15;
    }

    // --- ROW 1: Title Banner ---
    worksheet.getRow(1).height = 32;
    worksheet.mergeCells(1, 1, 1, totalCols);
    const titleCell = worksheet.getCell(1, 1);
    titleCell.value = 'DOLE ENERGY LOG MONITORING SYSTEM - HOURLY ELECTRICAL RECORDINGS';
    titleCell.font = { name: 'Calibri', size: 16, bold: true, color: { argb: 'FFFFFFFF' } };
    titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F172A' } }; // Slate 900
    titleCell.alignment = { vertical: 'middle', horizontal: 'center' };

    // --- ROW 2: Subtitle Banner ---
    worksheet.getRow(2).height = 22;
    worksheet.mergeCells(2, 1, 2, totalCols);
    const subTitleCell = worksheet.getCell(2, 1);
    subTitleCell.value = 'Official Electrical Monitoring Logs';
    subTitleCell.font = { name: 'Calibri', size: 12, bold: true, color: { argb: 'FF94A3B8' } }; // Slate 400
    subTitleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F172A' } };
    subTitleCell.alignment = { vertical: 'middle', horizontal: 'center' };

    // --- ROW 3: Export Info ---
    worksheet.getRow(3).height = 20;
    worksheet.mergeCells(3, 1, 3, totalCols);
    const infoCell = worksheet.getCell(3, 1);
    infoCell.value = `Operational Date: ${opDate}   |   Exported on: ${formatFullTimestamp(new Date())}`;
    infoCell.font = { name: 'Calibri', size: 10, italic: true, color: { argb: 'FFCBD5E1' } };
    infoCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E293B' } }; // Slate 800
    infoCell.alignment = { vertical: 'middle', horizontal: 'center' };

    // --- ROW 4: Empty Spacer ---
    worksheet.getRow(4).height = 10;

    // --- ROW 5: Group Headers ---
    worksheet.getRow(5).height = 28;

    // 1. Metadata Group (Cols 1-5)
    worksheet.mergeCells(5, 1, 5, 5);
    const metaHeader = worksheet.getCell(5, 1);
    metaHeader.value = 'OPERATIONAL METADATA';

    styleCellRange(worksheet, 5, 1, 5, 5, {
      font: { name: 'Calibri', size: 11, bold: true, color: { argb: 'FFFFFFFF' } },
      fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E293B' } },
      alignment: { vertical: 'middle', horizontal: 'center' },
      border: headerBorder
    });

    // 2. Main Power Group (Cols 6-9)
    worksheet.mergeCells(5, 6, 5, 9);
    const mainHeader = worksheet.getCell(5, 6);
    mainHeader.value = 'MAIN POWER';

    styleCellRange(worksheet, 5, 6, 5, 9, {
      font: { name: 'Calibri', size: 11, bold: true, color: { argb: 'FFFFFFFF' } },
      fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A8A' } }, // Deep Navy
      alignment: { vertical: 'middle', horizontal: 'center' },
      border: headerBorder
    });

    // 3. Feeder Groups (Cols 10-57: 12 Feeders, 4 cols each)
    for (let f = 1; f <= 12; f++) {
      const startCol = 10 + (f - 1) * 4;
      const endCol = startCol + 3;
      worksheet.mergeCells(5, startCol, 5, endCol);
      const fCell = worksheet.getCell(5, startCol);
      fCell.value = `FEEDER ${f}`;

      // Alternate header color between Deep Slate and Deep Navy for visual grouping
      const bgColor = f % 2 === 1 ? 'FF172554' : 'FF1E293B';

      styleCellRange(worksheet, 5, startCol, 5, endCol, {
        font: { name: 'Calibri', size: 11, bold: true, color: { argb: 'FFFFFFFF' } },
        fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: bgColor } },
        alignment: { vertical: 'middle', horizontal: 'center' },
        border: headerBorder
      });
    }

    // --- ROW 6: Sub-column Metric Headers ---
    worksheet.getRow(6).height = 26;

    const subHeaders: { col: number; text: string }[] = [
      { col: 1, text: 'Operational Date' },
      { col: 2, text: 'Slot Hour' },
      { col: 3, text: 'Operator Name' },
      { col: 4, text: 'Shift' },
      { col: 5, text: 'Slot Status' },

      // Main Power
      { col: 6, text: 'Vab (V)' },
      { col: 7, text: 'A1 (A)' },
      { col: 8, text: 'Active Power (kW)' },
      { col: 9, text: 'Frequency (Hz)' },
    ];

    // Feeders 1 to 12
    for (let f = 1; f <= 12; f++) {
      const startCol = 10 + (f - 1) * 4;
      subHeaders.push({ col: startCol, text: 'Vab (V)' });
      subHeaders.push({ col: startCol + 1, text: 'A1 (A)' });
      subHeaders.push({ col: startCol + 2, text: 'kW (kW)' });
      subHeaders.push({ col: startCol + 3, text: 'kWh (kWh)' });
    }

    subHeaders.forEach(sh => {
      const cell = worksheet.getCell(6, sh.col);
      cell.value = sh.text;
    });

    styleCellRange(worksheet, 6, 1, 6, totalCols, {
      font: { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFF8FAFC' } },
      fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF334155' } }, // Slate 700
      alignment: { vertical: 'middle', horizontal: 'center', wrapText: true },
      border: headerBorder
    });

    // --- ROWS 7 to 30: 24 Hourly Slots (0000 to 2300) ---
    const startDataRow = 7;
    SLOT_HOURS.forEach((slot, idx) => {
      const rowNum = startDataRow + idx;
      worksheet.getRow(rowNum).height = 20;

      const record = readingBySlot.get(slot);
      const isEven = idx % 2 === 0;
      const rowBgColor = isEven ? 'FFFFFFFF' : 'FFF8FAFC'; // Alternating row striping

      // Metadata values
      const dateVal = record ? record.operational_date : opDate;
      const slotVal = formatSlotDisplay(slot);
      const operatorVal = record ? record.operator_name_snapshot : '-';
      const shiftVal = record ? record.shift_snapshot : getDefaultShiftForSlot(slot);
      const statusVal = record ? record.status.toUpperCase() : 'MISSING';

      worksheet.getCell(rowNum, 1).value = dateVal;
      worksheet.getCell(rowNum, 2).value = slotVal;
      worksheet.getCell(rowNum, 3).value = operatorVal;
      worksheet.getCell(rowNum, 4).value = shiftVal;

      const statusCell = worksheet.getCell(rowNum, 5);
      statusCell.value = statusVal;

      // Metadata cell alignments
      worksheet.getCell(rowNum, 1).alignment = { vertical: 'middle', horizontal: 'center' };
      worksheet.getCell(rowNum, 2).alignment = { vertical: 'middle', horizontal: 'center' };
      worksheet.getCell(rowNum, 3).alignment = { vertical: 'middle', horizontal: 'left' };
      worksheet.getCell(rowNum, 4).alignment = { vertical: 'middle', horizontal: 'center' };
      statusCell.alignment = { vertical: 'middle', horizontal: 'center' };

      // Status styling
      const statusFontColor = statusVal === 'COMPLETED' ? 'FF166534' : 'FF991B1B';
      statusCell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: statusFontColor } };

      // Values map
      const approvedValues = record ? record.approved_values_json : undefined;

      // Main Power Values
      const mainVab = getFieldValue(approvedValues, 'main_voltage_vab', 'main.voltage');
      const mainA1 = getFieldValue(approvedValues, 'main_current_a1', 'main.current');
      const mainKW = getFieldValue(approvedValues, 'main_active_power_kw', 'main.kw');
      const mainHz = getFieldValue(approvedValues, 'main_frequency_hz', 'main.hz');

      worksheet.getCell(rowNum, 6).value = mainVab;
      worksheet.getCell(rowNum, 7).value = mainA1;
      worksheet.getCell(rowNum, 8).value = mainKW;
      worksheet.getCell(rowNum, 9).value = mainHz;

      // Feeder 1..12 Values
      for (let f = 1; f <= 12; f++) {
        const startCol = 10 + (f - 1) * 4;
        const padF = String(f).padStart(2, '0');

        const fVab = getFieldValue(approvedValues, `feeder_${f}_voltage_vab`, `feeder.${padF}.voltage`);
        const fA1 = getFieldValue(approvedValues, `feeder_${f}_current_a1`, `feeder.${padF}.current`);
        const fKW = getFieldValue(approvedValues, `feeder_${f}_active_power_kw`, `feeder.${padF}.kw`);
        const fKWh = getFieldValue(approvedValues, `feeder_${f}_energy_kwh`, `feeder.${padF}.kwh`);

        worksheet.getCell(rowNum, startCol).value = fVab;
        worksheet.getCell(rowNum, startCol + 1).value = fA1;
        worksheet.getCell(rowNum, startCol + 2).value = fKW;
        worksheet.getCell(rowNum, startCol + 3).value = fKWh;
      }

      // Format row cells (Borders, Backgrounds, Number formatting)
      styleCellRange(worksheet, rowNum, 1, rowNum, totalCols, {
        font: { name: 'Calibri', size: 10, color: { argb: 'FF0F172A' } },
        fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: rowBgColor } },
        border: thinBorder
      });

      // Align and format numbers for electrical cells (Cols 6 to 57)
      for (let c = 6; c <= totalCols; c++) {
        const cell = worksheet.getCell(rowNum, c);
        cell.alignment = { vertical: 'middle', horizontal: 'right' };
        cell.numFmt = '#,##0.00';
      }
    });

    // --- ROW 31: Summary Row ---
    const summaryRow = startDataRow + 24; // Row 31
    worksheet.getRow(summaryRow).height = 24;

    worksheet.mergeCells(summaryRow, 1, summaryRow, 5);
    const summaryLabelCell = worksheet.getCell(summaryRow, 1);
    summaryLabelCell.value = 'DAILY AVERAGE / TOTAL SUMMARY';

    // Set Formulas for Summary Row
    // Main Power
    worksheet.getCell(summaryRow, 6).value = { formula: `AVERAGE(F7:F30)` };
    worksheet.getCell(summaryRow, 7).value = { formula: `AVERAGE(G7:G30)` };
    worksheet.getCell(summaryRow, 8).value = { formula: `AVERAGE(H7:H30)` };
    worksheet.getCell(summaryRow, 9).value = { formula: `AVERAGE(I7:I30)` };

    // Feeders
    for (let f = 1; f <= 12; f++) {
      const startCol = 10 + (f - 1) * 4;
      const colVabLetter = worksheet.getColumn(startCol).letter;
      const colA1Letter = worksheet.getColumn(startCol + 1).letter;
      const colKWLetter = worksheet.getColumn(startCol + 2).letter;
      const colKWhLetter = worksheet.getColumn(startCol + 3).letter;

      worksheet.getCell(summaryRow, startCol).value = { formula: `AVERAGE(${colVabLetter}7:${colVabLetter}30)` };
      worksheet.getCell(summaryRow, startCol + 1).value = { formula: `AVERAGE(${colA1Letter}7:${colA1Letter}30)` };
      worksheet.getCell(summaryRow, startCol + 2).value = { formula: `AVERAGE(${colKWLetter}7:${colKWLetter}30)` };
      worksheet.getCell(summaryRow, startCol + 3).value = { formula: `MAX(${colKWhLetter}7:${colKWhLetter}30)` };
    }

    styleCellRange(worksheet, summaryRow, 1, summaryRow, totalCols, {
      font: { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF0F172A' } },
      fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } }, // Slate 200
      border: doubleBottomBorder
    });

    for (let c = 6; c <= totalCols; c++) {
      const cell = worksheet.getCell(summaryRow, c);
      cell.alignment = { vertical: 'middle', horizontal: 'right' };
      cell.numFmt = '#,##0.00';
    }
  }

  // Generate buffer & trigger download
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = URL.createObjectURL(blob);

  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

