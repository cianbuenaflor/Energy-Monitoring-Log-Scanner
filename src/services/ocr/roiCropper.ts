/**
 * DOLE ENERGY LOG MONITORING SCANNER
 * ROI Cropper Utility
 * Crops all 52 ROIs from aligned monitor image, applies 10-15% padding,
 * upscales 2.5x, and enhances grayscale contrast for digital meter displays.
 */

import { RoiItem } from '../../types/roiOcr';

export interface CropResult {
  fieldKey: string;
  label: string;
  cropCanvas: HTMLCanvasElement;
  cropDataUrl: string;
  originalX: number;
  originalY: number;
  originalWidth: number;
  originalHeight: number;
}

/**
 * Enhance single crop canvas with grayscale conversion and contrast normalization
 */
function enhanceCropContrast(ctx: CanvasRenderingContext2D, width: number, height: number): void {
  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;

  // 1. Calculate min and max luminance for histogram stretching
  let minLum = 255;
  let maxLum = 0;

  for (let i = 0; i < data.length; i += 4) {
    // Fast integer grayscale luminance
    const lum = (299 * data[i] + 587 * data[i + 1] + 114 * data[i + 2]) >> 10;
    data[i] = lum;
    if (lum < minLum) minLum = lum;
    if (lum > maxLum) maxLum = lum;
  }

  // 2. Pre-computed 256-entry Lookup Table (LUT) for histogram stretch & contrast curve
  const range = maxLum - minLum || 1;
  const lut = new Uint8Array(256);
  for (let l = 0; l < 256; l++) {
    let stretched = Math.round(((l - minLum) / range) * 255);
    if (stretched < 80) stretched = Math.max(0, stretched - 15);
    else if (stretched > 170) stretched = Math.min(255, stretched + 15);
    lut[l] = stretched;
  }

  // 3. Apply lookup table in single pass
  for (let i = 0; i < data.length; i += 4) {
    const val = lut[data[i]];
    data[i] = val;     // R
    data[i + 1] = val; // G
    data[i + 2] = val; // B
  }

  ctx.putImageData(imageData, 0, 0);
}

/**
 * Crop all 52 ROIs individually from aligned canvas with padding and upscaling
 */
export function cropAllRois(
  alignedCanvas: HTMLCanvasElement,
  rois: RoiItem[],
  upscaleFactor = 2.5
): Record<string, CropResult> {
  const imgWidth = alignedCanvas.width;
  const imgHeight = alignedCanvas.height;

  const results: Record<string, CropResult> = {};

  rois.forEach(roi => {
    const padPct = roi.padding !== undefined ? roi.padding : 0.12; // 12% padding default

    // Calculate unpadded pixel coordinates
    const unpaddedX = roi.x * imgWidth;
    const unpaddedY = roi.y * imgHeight;
    const unpaddedW = roi.width * imgWidth;
    const unpaddedH = roi.height * imgHeight;

    // Add padding around crop box
    const padX = unpaddedW * padPct;
    const padY = unpaddedH * padPct;

    // Clamp coordinates to image boundaries (0 to width/height)
    const cropX = Math.max(0, Math.floor(unpaddedX - padX));
    const cropY = Math.max(0, Math.floor(unpaddedY - padY));
    const cropRight = Math.min(imgWidth, Math.ceil(unpaddedX + unpaddedW + padX));
    const cropBottom = Math.min(imgHeight, Math.ceil(unpaddedY + unpaddedH + padY));

    const cropW = Math.max(10, cropRight - cropX);
    const cropH = Math.max(10, cropBottom - cropY);

    // Target upscaled dimensions
    const targetW = Math.round(cropW * upscaleFactor);
    const targetH = Math.round(cropH * upscaleFactor);

    // Create offscreen canvas for this field's crop
    const cropCanvas = document.createElement('canvas');
    cropCanvas.width = targetW;
    cropCanvas.height = targetH;
    const ctx = cropCanvas.getContext('2d', { willReadFrequently: true });

    if (ctx) {
      // High quality image smoothing
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      // Draw upscaled crop
      ctx.drawImage(
        alignedCanvas,
        cropX,
        cropY,
        cropW,
        cropH,
        0,
        0,
        targetW,
        targetH
      );

      // Apply grayscale & contrast enhancement for digital power meter displays
      enhanceCropContrast(ctx, targetW, targetH);
    }

    const cropDataUrl = cropCanvas.toDataURL('image/jpeg', 0.80);

    results[roi.fieldKey] = {
      fieldKey: roi.fieldKey,
      label: roi.label,
      cropCanvas,
      cropDataUrl,
      originalX: cropX,
      originalY: cropY,
      originalWidth: cropW,
      originalHeight: cropH
    };
  });

  return results;
}
