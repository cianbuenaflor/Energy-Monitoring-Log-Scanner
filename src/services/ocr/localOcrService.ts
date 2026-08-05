/**
 * DOLE ENERGY LOG MONITORING SCANNER
 * Local PaddleOCR / Tesseract Batch Processor
 * Reuses engine instance, processes 2-4 fields concurrently, extracts first valid numeric expression.
 */

import { CropResult } from './roiCropper';
import { RoiItem, RoiExtractionResult } from '../../types/roiOcr';
import { validateRoiResult } from './ocrValidationService';
import { processWithPaddleOcr, checkPaddleOcrHealth } from './paddleOcrClient';
import { processWithTesseract, processSinglePassTesseract } from './tesseractEngine';
import { mapDetectedBlocksToRois } from './spatialRoiMapper';
import { CropImageItem } from './ocrTypes';

/**
 * Perform high-speed single-pass OCR on the full aligned monitor canvas,
 * spatially mapping detected bounding boxes directly to the 52 configured ROIs.
 * Falls back to targeted field crop OCR for any unmatched or low-confidence fields.
 */
export async function processSinglePassRoiOcr(
  alignedCanvas: HTMLCanvasElement,
  cropResults: Record<string, CropResult>,
  rois: RoiItem[],
  onProgress?: (percent: number, currentField: string) => void
): Promise<Record<string, RoiExtractionResult>> {
  if (onProgress) onProgress(10, 'Executing single-pass full-image spatial OCR scan...');

  const cropPreviews: Record<string, string> = {};
  Object.values(cropResults).forEach(c => {
    cropPreviews[c.fieldKey] = c.cropDataUrl;
  });

  // Single-pass OCR call on the full aligned monitor canvas
  const detectedBlocks = await processSinglePassTesseract(alignedCanvas);

  // Map detected bounding boxes to the 52 template ROIs
  const mappedResults = mapDetectedBlocksToRois(
    detectedBlocks,
    rois,
    alignedCanvas.width,
    alignedCanvas.height,
    cropPreviews
  );

  // Identify any missing or low-confidence fields
  const missingCrops: Record<string, CropResult> = {};
  const missingRois: RoiItem[] = [];

  rois.forEach(roi => {
    const res = mappedResults[roi.fieldKey];
    if (!res || !res.value || res.confidence < 60) {
      if (cropResults[roi.fieldKey]) {
        missingCrops[roi.fieldKey] = cropResults[roi.fieldKey];
        missingRois.push(roi);
      }
    }
  });

  // If some ROIs weren't matched in single pass, run targeted crop OCR on those specific fields
  if (missingRois.length > 0) {
    if (onProgress) onProgress(40, `Running targeted OCR on ${missingRois.length} unmatched field crops...`);
    const fallbackCropResults = await processRoisWithLocalOcr(
      missingCrops,
      missingRois,
      (prog, field) => {
        if (onProgress) onProgress(40 + Math.round(prog * 0.4), field);
      }
    );

    Object.keys(fallbackCropResults).forEach(key => {
      const fb = fallbackCropResults[key];
      if (fb && fb.value) {
        mappedResults[key] = fb;
      }
    });
  }

  return mappedResults;
}

/**
 * Clean raw text to extract the first valid numeric expression
 * e.g. "V: 230.4 V" -> "230.4", " -12.5kW" -> "-12.5", "N/A" -> null
 */
export function extractFirstNumericExpression(rawText: string): string | null {
  if (!rawText) return null;
  // Match first floating point or integer with optional sign e.g. -12.34 or 230.5 or 0.0
  const match = rawText.match(/[-+]?\d+(\.\d+)?/);
  if (!match) return null;

  const candidate = match[0];
  // Basic sanity check to avoid lone decimal or dash
  if (candidate === '-' || candidate === '+' || candidate === '.') return null;
  return candidate;
}

export async function processRoisWithLocalOcr(
  cropResults: Record<string, CropResult>,
  rois: RoiItem[],
  onProgress?: (percent: number, currentField: string) => void
): Promise<Record<string, RoiExtractionResult>> {
  const roiMap = new Map<string, RoiItem>();
  rois.forEach(r => roiMap.set(r.fieldKey, r));

  const cropItems: CropImageItem[] = Object.values(cropResults).map(c => {
    const r = roiMap.get(c.fieldKey);
    return {
      field_key: c.fieldKey,
      label: c.label,
      section: (r?.section || 'main') as any,
      equipment: c.label,
      unit: r?.unit || 'V',
      data_url: c.cropDataUrl
    };
  });

  let rawFieldResults: Record<string, any> = {};
  const pythonOcrUrl = 'http://localhost:8000';

  // Fast health check for Python PaddleOCR endpoint (<200ms)
  const isPaddleActive = await checkPaddleOcrHealth(pythonOcrUrl);

  if (isPaddleActive) {
    try {
      const paddleRes = await processWithPaddleOcr(cropItems, pythonOcrUrl);
      rawFieldResults = paddleRes.results || paddleRes.field_results || {};
    } catch (err) {
      const tessRes = await processWithTesseract(cropItems, (progress, current) => {
        if (onProgress) onProgress(progress, current);
      });
      rawFieldResults = tessRes.results || tessRes.field_results || {};
    }
  } else {
    // Instant fallback to pre-warmed Tesseract browser engine
    const tessRes = await processWithTesseract(cropItems, (progress, current) => {
      if (onProgress) onProgress(progress, current);
    });
    rawFieldResults = tessRes.results || tessRes.field_results || {};
  }

  const finalResults: Record<string, RoiExtractionResult> = {};

  // Batch process results into structured RoiExtractionResult
  rois.forEach(roi => {
    const cropRes = cropResults[roi.fieldKey];
    const rawOcr = rawFieldResults[roi.fieldKey];

    const rawText = rawOcr?.raw_text || (rawOcr?.value !== null && rawOcr?.value !== undefined ? String(rawOcr.value) : '');
    const extractedNumStr = extractFirstNumericExpression(rawText) || (rawOcr?.value !== null && rawOcr?.value !== undefined ? String(rawOcr.value) : null);

    const parsedNum = extractedNumStr !== null ? parseFloat(extractedNumStr) : null;
    const confidence = rawOcr?.confidence !== undefined && rawOcr?.confidence !== null ? Math.round(rawOcr.confidence) : 0;

    const resItem: RoiExtractionResult = {
      fieldKey: roi.fieldKey,
      label: roi.label,
      value: extractedNumStr,
      numericValue: isNaN(parsedNum as number) ? null : parsedNum,
      source: 'local',
      confidence: confidence,
      cropPreview: cropRes?.cropDataUrl,
      validationErrors: [],
      feederIndex: roi.feederIndex,
      metricType: roi.metricType,
      unit: roi.unit
    };

    // Run validation checks
    resItem.validationErrors = validateRoiResult(resItem);
    finalResults[roi.fieldKey] = resItem;
  });

  return finalResults;
}
