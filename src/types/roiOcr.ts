/**
 * DOLE ENERGY LOG MONITORING SCANNER
 * Template-Based ROI OCR Pipeline Data Models & Field Key Schema
 * Exactly 52 Required Fields (Main Panel: 4, Feeders 1-12: 48)
 */

export type MetricType = 'voltage' | 'current' | 'kw' | 'hz' | 'kwh';

export type SectionType = 'main' | 'feeders_1_4' | 'feeders_5_8' | 'feeders_9_12';

export interface Point2D {
  x: number; // 0.0 to 1.0 or pixel coordinates
  y: number;
}

export interface CornerAnchors {
  topLeft: Point2D;
  topRight: Point2D;
  bottomRight: Point2D;
  bottomLeft: Point2D;
}

export interface RoiItem {
  fieldKey: string;     // Standardized key e.g. 'main.voltage', 'feeder.01.voltage', 'feeder.12.kwh'
  label: string;        // Human readable e.g. 'Main Voltage', 'Feeder 01 Current'
  x: number;            // 0.0 to 1.0 normalized relative to monitor width
  y: number;            // 0.0 to 1.0 normalized relative to monitor height
  width: number;        // 0.0 to 1.0 normalized width
  height: number;       // 0.0 to 1.0 normalized height
  padding?: number;     // Configurable padding percentage (0 to 0.2, default 0.1)
  metricType: MetricType;
  feederIndex: number;  // 0 for Main, 1..12 for Feeders 1 to 12
  unit: 'V' | 'A' | 'kW' | 'Hz' | 'kWh';
  section: SectionType;
}

export interface RoiTemplateModel {
  id: string;
  name: string;
  version: number;
  active: boolean;
  referenceImageUrl?: string;
  referenceWidth: number;
  referenceHeight: number;
  referenceAspectRatio: number;
  fourCornerAnchors: CornerAnchors;
  rois: RoiItem[];      // Exactly 52 ROI rectangles
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export type OcrSource = 'local' | 'gemini' | 'manual';

export interface RoiExtractionResult {
  fieldKey: string;
  label: string;
  value: string | null;
  numericValue: number | null;
  source: OcrSource;
  confidence: number | null; // 0 to 100 for local PaddleOCR, null for Gemini/Manual
  cropPreview?: string;      // Base64 thumbnail URL of cropped ROI
  validationErrors: string[];
  feederIndex: number;       // 0 for Main, 1..12 for Feeders
  metricType: MetricType;
  unit: 'V' | 'A' | 'kW' | 'Hz' | 'kWh';
}

export interface RoiPipelineScanResult {
  templateId: string;
  templateVersion: number;
  extractionTimestamp: string;
  overallAlignmentStatus: 'perfect' | 'warning' | 'manual_fallback';
  alignedImageUrl?: string;
  originalImageUrl?: string;
  fieldResults: Record<string, RoiExtractionResult>;
  summaryStats: {
    totalFields: number;     // 52
    localSuccessCount: number;
    geminiSuccessCount: number;
    failedCount: number;
    averageConfidence: number;
    processingTimeMs: number;
  };
}

// All 52 canonical ROI Field Keys required by system
export const REQUIRED_52_FIELD_KEYS: string[] = [
  // Main Panel (4 fields)
  'main.voltage',
  'main.current',
  'main.kw',
  'main.hz',

  // Feeders 01 to 12 (4 fields each = 48 fields)
  ...Array.from({ length: 12 }, (_, i) => {
    const num = (i + 1).toString().padStart(2, '0');
    return [
      `feeder.${num}.voltage`,
      `feeder.${num}.current`,
      `feeder.${num}.kw`,
      `feeder.${num}.kwh`
    ];
  }).flat()
];

/**
 * Mapping utilities between normalized ROI field keys ('main.voltage', 'feeder.01.voltage')
 * and legacy internal keys ('main_voltage_vab', 'feeder_1_voltage_vab').
 */
export const FieldKeyMapper = {
  // Convert 'main.voltage' -> 'main_voltage_vab', 'feeder.01.voltage' -> 'feeder_1_voltage_vab'
  toLegacyKey(roiKey: string): string {
    if (roiKey === 'main.voltage') return 'main_voltage_vab';
    if (roiKey === 'main.current') return 'main_current_a1';
    if (roiKey === 'main.kw') return 'main_active_power_kw';
    if (roiKey === 'main.hz') return 'main_frequency_hz';

    const match = roiKey.match(/^feeder\.(\d{2})\.(voltage|current|kw|kwh)$/);
    if (match) {
      const feederNum = parseInt(match[1], 10);
      const metric = match[2];
      switch (metric) {
        case 'voltage': return `feeder_${feederNum}_voltage_vab`;
        case 'current': return `feeder_${feederNum}_current_a1`;
        case 'kw': return `feeder_${feederNum}_active_power_kw`;
        case 'kwh': return `feeder_${feederNum}_energy_kwh`;
      }
    }

    return roiKey.replace(/\./g, '_');
  },

  // Convert 'main_voltage_vab' -> 'main.voltage', 'feeder_1_voltage_vab' -> 'feeder.01.voltage'
  fromLegacyKey(legacyKey: string): string {
    if (legacyKey === 'main_voltage_vab') return 'main.voltage';
    if (legacyKey === 'main_current_a1') return 'main.current';
    if (legacyKey === 'main_active_power_kw') return 'main.kw';
    if (legacyKey === 'main_frequency_hz') return 'main.hz';

    const match = legacyKey.match(/^feeder_(\d+)_(voltage_vab|current_a1|active_power_kw|energy_kwh)$/);
    if (match) {
      const feederNum = parseInt(match[1], 10).toString().padStart(2, '0');
      const metricRaw = match[2];
      let metric = 'voltage';
      if (metricRaw === 'current_a1') metric = 'current';
      if (metricRaw === 'active_power_kw') metric = 'kw';
      if (metricRaw === 'energy_kwh') metric = 'kwh';
      return `feeder.${feederNum}.${metric}`;
    }

    return legacyKey;
  },

  // Get human friendly label
  getLabel(fieldKey: string): string {
    if (fieldKey === 'main.voltage') return 'Main Voltage';
    if (fieldKey === 'main.current') return 'Main Current';
    if (fieldKey === 'main.kw') return 'Main Active Power';
    if (fieldKey === 'main.hz') return 'Main Frequency';

    const match = fieldKey.match(/^feeder\.(\d{2})\.(voltage|current|kw|kwh)$/);
    if (match) {
      const feederNum = parseInt(match[1], 10);
      const metric = match[2].toUpperCase();
      return `Feeder ${feederNum} ${metric}`;
    }
    return fieldKey;
  }
};
