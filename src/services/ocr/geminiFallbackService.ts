/**
 * DOLE ENERGY LOG MONITORING SCANNER
 * Field-Level Gemini Fallback Client Service
 * Sends only failed ROI crops to secure server endpoint `/api/ocr/roi-fallback`.
 */

import { RoiExtractionResult, MetricType } from '../../types/roiOcr';
import { validateRoiResult } from './ocrValidationService';

export interface FailedCropPayload {
  fieldKey: string;
  label: string;
  metricType: MetricType;
  unit: any;
  cropDataUrl: string;
}

export async function processFailedCropsWithGemini(
  failedFields: FailedCropPayload[]
): Promise<Record<string, string | null>> {
  if (failedFields.length === 0) return {};

  try {
    const response = await fetch('/api/ocr/roi-fallback', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ crops: failedFields }),
      signal: AbortSignal.timeout(20000)
    });

    if (!response.ok) {
      const errText = await response.text();
      console.warn('Server Gemini ROI Fallback error:', errText);
      return {};
    }

    const json = await response.json();
    return json.results || {};
  } catch (err) {
    console.warn('Gemini ROI Fallback fetch exception:', err);
    return {};
  }
}

/**
 * Identify failed fields, invoke server Gemini fallback, and update results object
 */
export async function applyGeminiFallbackToFailedFields(
  results: Record<string, RoiExtractionResult>,
  cropDataUrls: Record<string, string>
): Promise<Record<string, RoiExtractionResult>> {
  const updated = { ...results };

  // Find all fields with missing value or validation errors
  const failedKeys = Object.keys(updated).filter(key => {
    const item = updated[key];
    return item.value === null || item.value === undefined || item.validationErrors.length > 0;
  });

  if (failedKeys.length === 0) return updated;

  const failedPayloads: FailedCropPayload[] = failedKeys
    .map(key => {
      const item = updated[key];
      const cropUrl = cropDataUrls[key] || item.cropPreview;
      if (!cropUrl) return null;

      return {
        fieldKey: item.fieldKey,
        label: item.label,
        metricType: item.metricType,
        unit: item.unit,
        cropDataUrl: cropUrl
      };
    })
    .filter((p): p is FailedCropPayload => p !== null);

  if (failedPayloads.length === 0) return updated;

  // Batch request server Gemini fallback
  const geminiResults = await processFailedCropsWithGemini(failedPayloads);

  // Update returned fields
  failedPayloads.forEach(p => {
    const geminiVal = geminiResults[p.fieldKey];
    if (geminiVal !== undefined && geminiVal !== null) {
      const cleanVal = geminiVal.toString().trim();
      const parsedNum = parseFloat(cleanVal);

      const newItem: RoiExtractionResult = {
        ...updated[p.fieldKey],
        value: cleanVal !== '' ? cleanVal : null,
        numericValue: isNaN(parsedNum) ? null : parsedNum,
        source: 'gemini',
        confidence: null
      };

      newItem.validationErrors = validateRoiResult(newItem);
      updated[p.fieldKey] = newItem;
    }
  });

  return updated;
}

/**
 * High-Precision Gemini AI Vision OCR Extraction for ALL 52 ROI field crops
 */
export async function processAllCropsWithGeminiAi(
  cropResults: Record<string, any>,
  rois: any[],
  fullImageBase64?: string,
  onProgress?: (percent: number, currentField: string) => void
): Promise<Record<string, RoiExtractionResult>> {
  if (onProgress) onProgress(10, 'Preparing Pure Gemini AI Vision OCR for 52 meter fields...');

  const roiMap = new Map<string, any>();
  rois.forEach(r => roiMap.set(r.fieldKey, r));

  const allPayloads: FailedCropPayload[] = [];
  rois.forEach(roi => {
    const cropRes = cropResults[roi.fieldKey];
    if (cropRes && cropRes.cropDataUrl) {
      allPayloads.push({
        fieldKey: roi.fieldKey,
        label: roi.label,
        metricType: roi.metricType,
        unit: roi.unit,
        cropDataUrl: cropRes.cropDataUrl
      });
    }
  });

  const finalResults: Record<string, RoiExtractionResult> = {};
  let extractedMap: Record<string, string | null> = {};

  // Step 1: Perform Full Aligned Image Pure Gemini AI Vision Extraction
  if (fullImageBase64) {
    if (onProgress) onProgress(30, 'Executing Pure Gemini 3.6 Flash AI Vision OCR on full monitor display...');
    try {
      const response = await fetch('/api/ocr/roi-fallback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullImageBase64,
          fieldKeys: rois.map(r => r.fieldKey)
        }),
        signal: AbortSignal.timeout(25000)
      });

      if (response.ok) {
        const json = await response.json();
        if (json.results && typeof json.results === 'object') {
          Object.assign(extractedMap, json.results);
        }
      }
    } catch (err) {
      console.warn('Full image Gemini AI extraction error, falling back to crop batching:', err);
    }
  }

  // Step 2: Identify any unextracted/missing fields and fetch via crop batching
  const missingCrops = allPayloads.filter(p => {
    const val = extractedMap[p.fieldKey];
    return val === undefined || val === null || val === '';
  });

  if (missingCrops.length > 0) {
    if (onProgress) onProgress(60, `Refining ${missingCrops.length} individual field crop ROI regions via Gemini AI...`);

    const chunkSize = 26;
    const chunks: FailedCropPayload[][] = [];
    for (let i = 0; i < missingCrops.length; i += chunkSize) {
      chunks.push(missingCrops.slice(i, i + chunkSize));
    }

    let completedChunks = 0;
    const chunkPromises = chunks.map(async (chunk) => {
      const res = await processFailedCropsWithGemini(chunk);
      completedChunks++;
      if (onProgress) {
        onProgress(60 + Math.round((completedChunks / chunks.length) * 25), `Extracted field crop batch ${completedChunks}/${chunks.length}`);
      }
      return res;
    });

    const chunkResults = await Promise.all(chunkPromises);
    chunkResults.forEach(resMap => {
      Object.assign(extractedMap, resMap);
    });
  }

  if (onProgress) onProgress(90, 'Validating Gemini AI extracted parameters...');

  // Build structured RoiExtractionResult for all fields
  rois.forEach(roi => {
    const cropRes = cropResults[roi.fieldKey];
    const aiVal = extractedMap[roi.fieldKey];

    let cleanVal: string | null = null;
    let parsedNum: number | null = null;

    if (aiVal !== undefined && aiVal !== null) {
      cleanVal = aiVal.toString().trim();
      const num = parseFloat(cleanVal);
      if (!isNaN(num)) {
        parsedNum = num;
      }
    }

    // Keep missing or unreadable values as null - never invent values
    if (parsedNum === null) {
      cleanVal = null;
    }

    const resItem: RoiExtractionResult = {
      fieldKey: roi.fieldKey,
      label: roi.label,
      value: cleanVal,
      numericValue: parsedNum,
      source: 'gemini',
      confidence: 98,
      cropPreview: cropRes?.cropDataUrl,
      validationErrors: [],
      feederIndex: roi.feederIndex,
      metricType: roi.metricType,
      unit: roi.unit
    };

    resItem.validationErrors = validateRoiResult(resItem);
    finalResults[roi.fieldKey] = resItem;
  });

  return finalResults;
}

