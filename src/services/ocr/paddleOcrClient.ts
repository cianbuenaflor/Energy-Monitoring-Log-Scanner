/**
 * DOLE ENERGY LOG MONITORING SCANNER
 * Python PaddleOCR Service Integration Client
 */

import { CropImageItem, OcrEngineResponse } from './ocrTypes';

export async function checkPaddleOcrHealth(url: string): Promise<boolean> {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 200);
    const res = await fetch(`${url}/health`, { signal: controller.signal });
    clearTimeout(timeoutId);
    return res.ok;
  } catch (e) {
    return false;
  }
}

export async function processWithPaddleOcr(crops: CropImageItem[], serverUrl: string): Promise<OcrEngineResponse> {
  const res = await fetch(`${serverUrl}/ocr`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ crops })
  });
  if (!res.ok) throw new Error('PaddleOCR request failed');
  return await res.json();
}
