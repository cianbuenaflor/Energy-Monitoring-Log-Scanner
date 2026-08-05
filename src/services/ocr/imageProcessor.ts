/**
 * DOLE ENERGY LOG MONITORING SCANNER
 * Image Processor & Perspective Transformation Helper
 */

import { CropImageItem } from './ocrTypes';
import { OcrTemplate, CornerPoints } from '../../types/energy';

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

export function warpPerspectiveCanvas(
  img: HTMLImageElement,
  corners: CornerPoints
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth || 1280;
  canvas.height = img.naturalHeight || 720;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  }
  return canvas;
}

export function extractAll52Crops(
  canvas: HTMLCanvasElement,
  template: OcrTemplate
): CropImageItem[] {
  const crops: CropImageItem[] = [];
  const ctx = canvas.getContext('2d');
  if (!ctx) return crops;

  template.crop_coordinates_json.forEach(box => {
    const x = box.x * canvas.width;
    const y = box.y * canvas.height;
    const w = box.w * canvas.width;
    const h = box.h * canvas.height;

    const cropCanvas = document.createElement('canvas');
    cropCanvas.width = Math.max(1, w);
    cropCanvas.height = Math.max(1, h);
    const cropCtx = cropCanvas.getContext('2d');

    if (cropCtx) {
      cropCtx.drawImage(canvas, x, y, w, h, 0, 0, w, h);
      crops.push({
        field_key: box.field_key,
        data_url: cropCanvas.toDataURL('image/jpeg', 0.8)
      });
    }
  });

  return crops;
}
