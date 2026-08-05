/**
 * DOLE ENERGY LOG MONITORING SCANNER
 * OCR Field Validation Service
 * Validates numeric expressions, bounds, decimals, and confidence thresholds.
 */

import { RoiExtractionResult, MetricType } from '../../types/roiOcr';

export interface ValidationRuleConfig {
  minConfidence: number; // default 70
  ranges: Record<MetricType, { min: number; max: number }>;
}

export const DEFAULT_VALIDATION_CONFIG: ValidationRuleConfig = {
  minConfidence: 70,
  ranges: {
    voltage: { min: 80, max: 600 },
    current: { min: 0, max: 2500 },
    kw: { min: -500, max: 6000 },
    hz: { min: 45, max: 65 },
    kwh: { min: 0, max: 99999999 }
  }
};

export function validateRoiResult(
  result: RoiExtractionResult,
  config: ValidationRuleConfig = DEFAULT_VALIDATION_CONFIG
): string[] {
  const errors: string[] = [];

  // 1. Missing value check
  if (result.value === null || result.value === undefined || result.value.trim() === '') {
    errors.push('Missing numeric value');
    return errors;
  }

  const strVal = result.value.trim();

  // 2. Numeric format regex check
  const numRegex = /^[-+]?\d+(\.\d+)?$/;
  if (!numRegex.test(strVal)) {
    errors.push('Invalid numeric format');
  }

  const num = parseFloat(strVal);
  if (isNaN(num)) {
    errors.push('Unparseable numeric value');
    return errors;
  }

  // 3. Confidence threshold check (only for local OCR)
  if (result.source === 'local' && result.confidence !== null) {
    if (result.confidence < config.minConfidence) {
      errors.push(`Low OCR confidence (${result.confidence}% < ${config.minConfidence}%)`);
    }
  }

  // 4. Metric Range Bounds Check
  const range = config.ranges[result.metricType];
  if (range) {
    if (num < range.min || num > range.max) {
      errors.push(`Out of plausible range (${num} ${result.unit}, expected ${range.min} to ${range.max})`);
    }
  }

  // 5. Decimal Place Precision check (max 3 decimal places)
  if (strVal.includes('.')) {
    const decimalParts = strVal.split('.')[1];
    if (decimalParts && decimalParts.length > 3) {
      errors.push('Excessive decimal precision (> 3 decimal places)');
    }
  }

  // 6. Suspicious missing decimal for voltage/frequency (e.g. 2304 V instead of 230.4 V, or 600 Hz instead of 60.0 Hz)
  if (result.metricType === 'hz' && num > 100) {
    errors.push('Possible missing decimal point in Frequency (e.g., 600 instead of 60.0)');
  }
  if (result.metricType === 'voltage' && num > 1000) {
    errors.push('Possible missing decimal point in Voltage');
  }

  return errors;
}
