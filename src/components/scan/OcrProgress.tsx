/**
 * DOLE ENERGY LOG MONITORING SCANNER
 * OCR Processing Loader Component
 */

import React from 'react';
import { Loader2, Sparkles, Cpu } from 'lucide-react';

interface OcrProgressProps {
  progress: number;
  currentStep: string;
}

export const OcrProgress: React.FC<OcrProgressProps> = ({ progress, currentStep }) => {
  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 text-center space-y-6 shadow-2xl animate-in zoom-in-95">
        
        <div className="relative inline-flex items-center justify-center">
          <div className="w-20 h-20 rounded-full border-4 border-[#FAD258]/30 border-t-[#FAD258] animate-spin" />
          <div className="absolute inset-0 flex items-center justify-center text-amber-400">
            <Cpu className="w-8 h-8 animate-pulse" />
          </div>
        </div>

        <div className="space-y-2">
          <h3 className="text-lg font-black text-white uppercase tracking-tight flex items-center justify-center space-x-2">
            <Sparkles className="w-5 h-5 text-amber-400" />
            <span>Processing OCR Extraction</span>
          </h3>
          <p className="text-xs text-slate-400 font-mono">
            {currentStep || 'Extracting 52 meter values from template ROI boxes...'}
          </p>
        </div>

        {/* Progress Bar */}
        <div className="space-y-1.5">
          <div className="w-full bg-slate-950 h-3 rounded-full overflow-hidden border border-slate-800 p-0.5">
            <div
              className="bg-gradient-to-r from-[#FAD258]/60 to-[#FAD258] h-full rounded-full transition-all duration-300"
              style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[10px] font-mono text-slate-500">
            <span>ROI Box Scanner</span>
            <span className="font-bold text-blue-400">{Math.round(progress)}%</span>
          </div>
        </div>

      </div>
    </div>
  );
};
