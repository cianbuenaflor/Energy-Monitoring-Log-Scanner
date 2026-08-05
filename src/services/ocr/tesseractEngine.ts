/**
 * DOLE ENERGY LOG MONITORING SCANNER
 * Browser Tesseract.js OCR Engine Integration
 */

import { CropImageItem, OcrEngineResponse } from './ocrTypes';
import Tesseract from 'tesseract.js';

let workerPromise: Promise<Tesseract.Worker> | null = null;

export async function getTesseractWorker(): Promise<Tesseract.Worker> {
  if (!workerPromise) {
    workerPromise = (async () => {
      const worker = await Tesseract.createWorker('eng');
      return worker;
    })().catch(err => {
      workerPromise = null;
      throw err;
    });
  }
  return workerPromise;
}

export function preloadTesseractEngine(): void {
  getTesseractWorker().catch(e => console.warn('Tesseract preload notice:', e));
}

export async function processSinglePassTesseract(
  imageSource: HTMLCanvasElement | string
): Promise<import('./spatialRoiMapper').DetectedTextItem[]> {
  const detectedBlocks: import('./spatialRoiMapper').DetectedTextItem[] = [];
  try {
    const worker = await getTesseractWorker();
    const ret = await worker.recognize(imageSource);

    const dataAny = ret.data as any;
    if (dataAny && Array.isArray(dataAny.words)) {
      dataAny.words.forEach((w: any) => {
        if (w.text && w.bbox) {
          detectedBlocks.push({
            text: w.text.trim(),
            confidence: w.confidence || 85,
            bbox: {
              x0: w.bbox.x0,
              y0: w.bbox.y0,
              x1: w.bbox.x1,
              y1: w.bbox.y1
            }
          });
        }
      });
    } else if (ret.data && ret.data.text) {
      const text = ret.data.text.trim();
      if (text) {
        detectedBlocks.push({
          text,
          confidence: ret.data.confidence || 85,
          bbox: { x0: 0, y0: 0, x1: 100, y1: 100 }
        });
      }
    }
  } catch (err) {
    console.warn('Single-pass Tesseract OCR error:', err);
  }
  return detectedBlocks;
}

export async function processWithTesseract(

  crops: CropImageItem[],
  onProgress?: (progress: number, currentField: string) => void
): Promise<OcrEngineResponse> {
  const results: Record<string, { raw_text: string; confidence: number }> = {};
  const total = crops.length;

  try {
    const worker = await getTesseractWorker();

    for (let i = 0; i < crops.length; i++) {
      const crop = crops[i];
      if (onProgress && (i % 2 === 0 || i === total - 1)) {
        onProgress(Math.round(((i + 1) / total) * 100), `OCR field ${i + 1}/${total}: ${crop.field_key}`);
      }

      try {
        const ret = await worker.recognize(crop.data_url);
        results[crop.field_key] = {
          raw_text: ret.data.text.trim(),
          confidence: ret.data.confidence || 85
        };
      } catch (e) {
        results[crop.field_key] = { raw_text: '', confidence: 0 };
      }
    }
  } catch (err) {
    console.warn('Tesseract worker error during batch process, returning empty results', err);
  }

  return { results, engine_used: 'Tesseract.js' };
}

