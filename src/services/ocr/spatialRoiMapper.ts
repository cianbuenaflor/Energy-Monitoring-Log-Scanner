/**
 * DOLE ENERGY LOG MONITORING SCANNER
 * Spatial Bounding Box ROI Mapper for Single-Pass OCR
 * Matches full-image detected text bounding boxes to template ROIs using spatial coordinates.
 */

import { RoiItem, RoiExtractionResult } from '../../types/roiOcr';
import { extractFirstNumericExpression } from './localOcrService';
import { validateRoiResult } from './ocrValidationService';

export interface BoundingBox {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface DetectedTextItem {
  text: string;
  confidence: number;
  bbox: BoundingBox;
}

/**
 * Maps detected text blocks from a single-pass full image OCR scan
 * to the configured normalized ROIs based on spatial bounding box center points.
 */
export function mapDetectedBlocksToRois(
  detectedBlocks: DetectedTextItem[],
  rois: RoiItem[],
  imageWidth: number,
  imageHeight: number,
  cropPreviews?: Record<string, string>
): Record<string, RoiExtractionResult> {
  const results: Record<string, RoiExtractionResult> = {};

  // Initialize all ROIs with default missing state
  rois.forEach(roi => {
    results[roi.fieldKey] = {
      fieldKey: roi.fieldKey,
      label: roi.label,
      value: null,
      numericValue: null,
      source: 'local',
      confidence: 0,
      cropPreview: cropPreviews?.[roi.fieldKey] || '',
      validationErrors: [],
      feederIndex: roi.feederIndex,
      metricType: roi.metricType,
      unit: roi.unit
    };
  });

  // For each detected block, match with ROI containing its center point
  detectedBlocks.forEach(block => {
    const numericStr = extractFirstNumericExpression(block.text);
    if (!numericStr) return; // Skip non-numeric labels

    const cx = ((block.bbox.x0 + block.bbox.x1) / 2) / imageWidth;
    const cy = ((block.bbox.y0 + block.bbox.y1) / 2) / imageHeight;

    const matchingRoi = rois.find(roi => {
      const margin = 0.02; // 2% buffer for boundary tolerance
      const minX = Math.max(0, roi.x - margin);
      const maxX = Math.min(1, roi.x + roi.width + margin);
      const minY = Math.max(0, roi.y - margin);
      const maxY = Math.min(1, roi.y + roi.height + margin);

      return cx >= minX && cx <= maxX && cy >= minY && cy <= maxY;
    });

    if (matchingRoi) {
      const existing = results[matchingRoi.fieldKey];
      if (!existing.value || block.confidence > (existing.confidence || 0)) {
        const parsed = parseFloat(numericStr);
        existing.value = numericStr;
        existing.numericValue = isNaN(parsed) ? null : parsed;
        existing.confidence = Math.round(block.confidence);
      }
    }
  });

  // Run validation checks on all fields
  Object.values(results).forEach(item => {
    item.validationErrors = validateRoiResult(item);
  });

  return results;
}
