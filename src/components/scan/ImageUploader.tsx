/**
 * DOLE ENERGY LOG MONITORING SCANNER
 * Image Upload & System Camera Component
 * Features:
 * - Native system camera integration
 * - File upload (JPG, PNG, WebP)
 * - Automatic OCR processing
 */

import React, { useRef, useState, useEffect } from 'react';
import { Camera, Upload, RefreshCw, RotateCw, CheckCircle2, Scan, Sparkles, Clipboard } from 'lucide-react';
import { preloadTesseractEngine } from '../../services/ocr/tesseractEngine';

interface ImageUploaderProps {
  onImageSelected: (imageFile: File | string) => void;
  selectedImageSrc?: string;
  onResetImage?: () => void;
}

export const ImageUploader: React.FC<ImageUploaderProps> = ({
  onImageSelected,
  selectedImageSrc,
  onResetImage
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const [rotationAngle, setRotationAngle] = useState(0);

  // Pre-warm Tesseract engine in background when uploader loads
  useEffect(() => {
    preloadTesseractEngine();
  }, []);

  // Global Clipboard Paste (Ctrl+V) Event Listener
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      if (!e.clipboardData) return;
      const items = e.clipboardData.items;
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.indexOf('image') !== -1) {
          const file = items[i].getAsFile();
          if (file) {
            onImageSelected(file);
            e.preventDefault();
            break;
          }
        }
      }
    };

    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [onImageSelected]);

  const handleReadClipboard = async () => {
    try {
      if (navigator.clipboard && navigator.clipboard.read) {
        const clipboardItems = await navigator.clipboard.read();
        for (const item of clipboardItems) {
          const imageType = item.types.find(t => t.startsWith('image/'));
          if (imageType) {
            const blob = await item.getType(imageType);
            const file = new File([blob], 'pasted_screenshot.png', { type: imageType });
            onImageSelected(file);
            return;
          }
        }
        alert('No image found in clipboard. Please take a screenshot or copy an image (Ctrl+C / Snipping Tool), then press Ctrl+V or click here.');
      } else {
        alert('Please press Ctrl + V on your keyboard to paste your screenshot directly.');
      }
    } catch (err) {
      alert('Press Ctrl + V on your keyboard to paste the copied screenshot directly.');
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onImageSelected(file);
    }
  };

  const handleRotate = () => {
    setRotationAngle((prev) => (prev + 90) % 360);
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4 shadow-xl">
      
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-800/80 pb-3">
        <div>
          <h3 className="text-xs font-extrabold text-white tracking-tight uppercase flex items-center space-x-2">
            <Scan className="w-4 h-4 text-blue-400" />
            <span>Power Monitor Camera Scanner</span>
          </h3>
          <p className="text-[11px] text-slate-400">
            Capture, upload, or paste (Ctrl+V) a monitor display photo for automatic OCR processing.
          </p>
        </div>

        {selectedImageSrc && (
          <div className="flex items-center space-x-2 shrink-0">
            <button
              onClick={handleRotate}
              className="p-1.5 px-2.5 text-slate-300 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors text-xs font-semibold flex items-center space-x-1 cursor-pointer"
              title="Rotate Image"
            >
              <RotateCw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Rotate</span>
            </button>
            <button
              onClick={onResetImage}
              className="p-1.5 px-2.5 text-rose-400 bg-rose-950/30 hover:bg-rose-900/40 rounded-lg border border-rose-800/40 transition-colors text-xs font-semibold flex items-center space-x-1 cursor-pointer"
              title="Replace Image"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Replace</span>
            </button>
          </div>
        )}
      </div>

      {!selectedImageSrc ? (
        
        /* Options: System Camera, File Upload, and Paste Screenshot */
        <div className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            
            {/* System Native Camera Option */}
            <button
              type="button"
              onClick={() => cameraInputRef.current?.click()}
              className="group relative h-36 rounded-xl border-2 border-dashed border-[#FAD258] bg-gradient-to-b from-[#FAD258]/20 to-slate-950/80 hover:bg-[#FAD258]/30 transition-all flex flex-col items-center justify-center p-4 text-center cursor-pointer shadow-lg"
            >
              <div className="w-11 h-11 rounded-xl bg-[#FAD258]/20 border border-[#FAD258]/50 text-amber-300 flex items-center justify-center mb-2 group-hover:scale-110 transition-transform shrink-0">
                <Camera className="w-5 h-5" />
              </div>
              <span className="text-xs font-black text-amber-300">Launch Camera</span>
              <span className="text-[10px] text-amber-300/80 mt-1">Take photo with camera</span>
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleFileChange}
                className="hidden"
              />
            </button>

            {/* File Upload Option */}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="group relative h-36 rounded-xl border-2 border-dashed border-slate-700 bg-slate-950/50 hover:bg-slate-800/40 transition-all flex flex-col items-center justify-center p-4 text-center cursor-pointer"
            >
              <div className="w-11 h-11 rounded-xl bg-slate-800 text-slate-300 flex items-center justify-center mb-2 group-hover:scale-105 transition-transform shrink-0">
                <Upload className="w-5 h-5 text-blue-400" />
              </div>
              <span className="text-xs font-bold text-slate-200">Browse Image File</span>
              <span className="text-[10px] text-slate-400 mt-1">JPG, PNG, WebP format</span>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/jpg,image/png,image/webp"
                onChange={handleFileChange}
                className="hidden"
              />
            </button>

            {/* Paste Clipboard Screenshot Option (Ctrl + V) */}
            <button
              type="button"
              onClick={handleReadClipboard}
              className="group relative h-36 rounded-xl border-2 border-dashed border-emerald-500/60 bg-emerald-950/20 hover:bg-emerald-900/30 transition-all flex flex-col items-center justify-center p-4 text-center cursor-pointer shadow-md"
            >
              <div className="w-11 h-11 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 flex items-center justify-center mb-2 group-hover:scale-110 transition-transform shrink-0">
                <Clipboard className="w-5 h-5" />
              </div>
              <span className="text-xs font-black text-emerald-300">Paste Screenshot</span>
              <span className="text-[10px] text-emerald-400/80 mt-1">Click here or press <strong className="font-mono bg-emerald-950 px-1 py-0.5 rounded border border-emerald-500/30">Ctrl + V</strong></span>
            </button>

          </div>

          {/* Guidance Tip */}
          <div className="p-3 bg-slate-950 rounded-xl border border-slate-800/80 text-[11px] text-slate-400 flex items-center space-x-3">
            <div className="p-2 bg-[#FAD258]/20 rounded-lg text-amber-300 border border-[#FAD258]/40 shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <p className="font-bold text-slate-200">Automatic Monitor Perspective Alignment</p>
              <p className="text-[10px] text-slate-400">
                Directly screenshot your monitor screen, press <strong className="text-emerald-400">Ctrl + V</strong> anywhere to paste, and the system automatically calibrates and extracts values.
              </p>
            </div>
          </div>
        </div>

      ) : (

        /* Image Preview after selection */
        <div className="relative rounded-2xl overflow-hidden bg-black border border-slate-800 flex items-center justify-center min-h-[280px] max-h-[420px]">
          <img
            src={selectedImageSrc}
            alt="Power Metering Monitor Capture"
            className="max-h-[400px] w-auto object-contain transition-transform duration-300"
            style={{ transform: `rotate(${rotationAngle}deg)` }}
          />
          <div className="absolute top-3 left-3 bg-slate-900/90 backdrop-blur-md px-3 py-1.5 rounded-xl border border-slate-700 text-xs font-bold text-emerald-400 flex items-center space-x-1.5 shadow-xl">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span>Monitor Photo Captured & Calibrated</span>
          </div>
        </div>

      )}

    </div>
  );
};
