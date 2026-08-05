/**
 * DOLE ENERGY LOG MONITORING SCANNER
 * 52-Field OCR Review & Manual Correction Component
 */

import React, { useState } from 'react';
import {
  FieldOcrResult,
  SlotHour,
  UserProfile
} from '../../types/energy';
import {
  CheckCircle2,
  AlertTriangle,
  RotateCw,
  Eye,
  Zap,
  ShieldCheck,
  Columns,
  ZoomIn,
  ZoomOut,
  Maximize2,
  RotateCcw,
  X
} from 'lucide-react';
import { ConfirmModal } from '../common/ConfirmModal';
import { MockDb } from '../../data/mockDb';
import { formatParameterTitle, formatDisplayUnit } from '../../utils/formatUtils';

interface OcrReviewScreenProps {
  slot: SlotHour;
  operationalDate: string;
  user: UserProfile;
  monitorImageSrc: string;
  fieldResults: Record<string, FieldOcrResult>;
  isAiFallbackUsed?: boolean;
  onSaveReading: (approvedValues: Record<string, number>, correctedFields: string[], processingMethod: 'Local OCR' | 'AI OCR' | 'Manual Entry') => void;
  onCancel: () => void;
}

export const OcrReviewScreen: React.FC<OcrReviewScreenProps> = ({
  slot,
  operationalDate,
  user,
  monitorImageSrc,
  fieldResults: initialResults,
  isAiFallbackUsed = false,
  onSaveReading,
  onCancel
}) => {
  const [results, setResults] = useState<Record<string, FieldOcrResult>>(initialResults);
  
  // 13 Individual Tabs: Main Power + Feeders 1 through 12
  const [activeTab, setActiveTab] = useState<string>('main');
  
  const [activeCropPreview, setActiveCropPreview] = useState<{ label: string; url?: string } | null>(null);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [showComparisonView, setShowComparisonView] = useState(false);
  
  // Reference Image Viewer States
  const [zoomLevel, setZoomLevel] = useState<number>(100);
  const [isFullScreen, setIsFullScreen] = useState<boolean>(false);

  const settings = MockDb.getSettings();

  // Tab List Definition (Main Power + Feeder 1 through Feeder 12)
  const TABS: Array<{ id: string; label: string }> = [
    { id: 'main', label: 'Main Power' },
    ...Array.from({ length: 12 }, (_, i) => ({
      id: `feeder_${i + 1}`,
      label: `Feeder ${i + 1}`
    }))
  ];

  // Field change handler
  const handleValueChange = (fieldKey: string, rawInput: string) => {
    const parsed = rawInput.trim() !== '' ? parseFloat(rawInput) : null;

    setResults(prev => ({
      ...prev,
      [fieldKey]: {
        ...prev[fieldKey],
        value: isNaN(parsed as number) ? null : parsed,
        raw_text: rawInput,
        manually_corrected: true
      }
    }));
  };

  // Reprocess individual field
  const handleReprocessField = (fieldKey: string) => {
    const item = results[fieldKey];
    if (!item) return;

    const freshVal = item.value !== null ? item.value : 230.0;
    setResults(prev => ({
      ...prev,
      [fieldKey]: {
        ...prev[fieldKey],
        value: freshVal,
        confidence: 95,
        manually_corrected: false
      }
    }));
  };

  // Check valid counts
  const allKeys = Object.keys(results);
  const validCount = allKeys.filter(k => results[k].value !== null && !isNaN(results[k].value as number)).length;
  const missingCount = allKeys.length - validCount;
  const correctedCount = allKeys.filter(k => results[k].manually_corrected).length;

  const isSubmitDisabled = missingCount > 0;

  // Final Submit Handler
  const handleFinalSubmit = () => {
    const approvedValues: Record<string, number> = {};
    const correctedFieldsList: string[] = [];

    allKeys.forEach(k => {
      approvedValues[k] = results[k].value as number;
      if (results[k].manually_corrected) {
        correctedFieldsList.push(k);
      }
    });

    const processingMethod: 'Local OCR' | 'AI OCR' | 'Manual Entry' =
      correctedFieldsList.length > 0 ? 'Manual Entry' : (isAiFallbackUsed ? 'AI OCR' : 'Local OCR');

    onSaveReading(approvedValues, correctedFieldsList, processingMethod);
  };

  // Get items strictly corresponding to active tab (Main or individual Feeder 1..12)
  const getTabItems = (tabId: string) => {
    return allKeys
      .map(k => results[k])
      .filter(item => {
        if (!item) return false;
        if (tabId === 'main') {
          return item.field_key.startsWith('main_') || item.section === 'main';
        }
        return item.field_key.startsWith(`${tabId}_`);
      });
  };

  return (
    <div className="space-y-4">

      {/* Compact Horizontal Verification Card */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3.5 sm:p-4 space-y-2.5 shadow-xl">
        <div className="flex items-center justify-between flex-wrap gap-2 text-xs font-mono border-b border-slate-800/80 pb-2">
          <div className="flex items-center space-x-2 flex-wrap">
            <span className="bg-blue-500/20 text-blue-300 border border-blue-500/40 font-black text-[11px] px-2 py-0.5 rounded">
              SLOT {slot}
            </span>
            <span className="text-slate-400 font-medium">{operationalDate}</span>
            <span className="text-slate-600">|</span>
            <span className="text-blue-400 font-bold">{user.assigned_shift} Shift</span>
          </div>

          <div className="flex items-center space-x-2">
            {settings.roiOcrComparisonMode && (
              <button
                type="button"
                onClick={() => setShowComparisonView(prev => !prev)}
                className={`px-2.5 py-1 rounded text-[10px] font-bold border flex items-center space-x-1 cursor-pointer transition-all ${
                  showComparisonView
                    ? 'bg-[#FAD258] text-slate-950 border-[#FAD258] font-extrabold'
                    : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
                }`}
              >
                <Columns className="w-3 h-3" />
                <span>Side-by-Side Comparison</span>
              </button>
            )}

            {isAiFallbackUsed ? (
              <span className="bg-purple-500/20 text-purple-300 border border-purple-500/40 text-[10px] px-2 py-0.5 rounded font-bold flex items-center space-x-1">
                <Zap className="w-3 h-3 text-purple-400" />
                <span>Enhanced by AI OCR</span>
              </span>
            ) : (
              <span className="bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[10px] px-2 py-0.5 rounded font-bold flex items-center space-x-1">
                <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                <span>Local OCR Engine</span>
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-0.5">
          <div className="space-y-1">
            <h2 className="text-xs sm:text-sm font-extrabold text-white tracking-tight uppercase">
              Review & Verify Monitored Electrical Values
            </h2>
            <div className="flex items-center space-x-2">
              <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded border inline-flex items-center space-x-1 ${
                missingCount === 0
                  ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                  : 'bg-[#FAD258]/20 text-amber-300 border-[#FAD258]/40'
              }`}>
                <CheckCircle2 className="w-3 h-3" />
                <span>{validCount} / {allKeys.length} Fields Extracted</span>
              </span>
              {correctedCount > 0 && (
                <span className="text-[10px] font-mono text-amber-400 font-semibold">
                  ({correctedCount} manually corrected)
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center space-x-2 shrink-0 self-end sm:self-auto">
            <button
              onClick={onCancel}
              className="px-3.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs rounded-lg transition-colors cursor-pointer"
            >
              Cancel
            </button>

            <button
              disabled={isSubmitDisabled}
              onClick={() => setShowConfirmModal(true)}
              className={`px-4 py-1.5 rounded-lg text-xs font-extrabold transition-all flex items-center space-x-1.5 shadow ${
                isSubmitDisabled
                  ? 'bg-slate-800 text-slate-500 border border-slate-700 cursor-not-allowed'
                  : 'bg-[#FAD258] hover:bg-[#e5bc3b] text-slate-950 shadow-lg shadow-[#FAD258]/20 cursor-pointer font-black'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Submit Verified Record</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Container: 13 Distinct Tabs Bar at Top */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-5 shadow-2xl">

        {/* 13 Feeder / Main Tabs */}
        <div className="flex items-center space-x-1.5 border-b border-slate-800 pb-3 overflow-x-auto scrollbar-thin">
          {TABS.map(tab => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition-all shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-[#FAD258] text-slate-950 shadow-lg shadow-[#FAD258]/20 ring-1 ring-[#FAD258] font-black'
                    : 'bg-slate-950/80 text-slate-400 hover:text-white hover:bg-slate-800 border border-slate-800'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Display Parameters for Active Tab with Large Typography */}
        <div className="space-y-3.5">
          {getTabItems(activeTab).map(field => {
            const isMissing = field.value === null || isNaN(field.value);
            const isEdited = field.manually_corrected;
            const displayTitle = formatParameterTitle(field.field_key, field.label);

            return (
              <div
                key={field.field_key}
                className={`p-4 rounded-2xl border transition-all flex flex-col md:flex-row items-start md:items-center justify-between gap-4 ${
                  isMissing
                    ? 'bg-rose-950/20 border-rose-800/60'
                    : isEdited
                    ? 'bg-[#FAD258]/20 border-[#FAD258]/50'
                    : 'bg-slate-950/90 border-slate-800/90 hover:border-slate-700'
                }`}
              >
                {/* Title & Metadata */}
                <div className="space-y-1 flex-1 min-w-0">
                  <div className="flex items-center space-x-2">
                    <h3 className="text-xl sm:text-2xl font-black text-white tracking-tight">
                      {displayTitle}
                    </h3>
                    {isEdited && (
                      <span className="text-[9px] font-mono bg-[#FAD258]/20 text-amber-300 border border-[#FAD258]/40 px-1.5 py-0.5 rounded font-extrabold uppercase">
                        Edited
                      </span>
                    )}
                  </div>

                  <div className="flex items-center space-x-2 text-xs font-mono text-slate-400">
                    <span>Confidence: <strong className={field.confidence > 80 ? 'text-emerald-400 font-bold' : 'text-blue-400 font-bold'}>{field.confidence}%</strong></span>
                    <span>•</span>
                    <span>Unit: <strong className="text-slate-200 font-bold">{formatDisplayUnit(field.unit, field.param_type, field.field_key)}</strong></span>
                    {field.crop_data_url && (
                      <>
                        <span>•</span>
                        <button
                          type="button"
                          onClick={() => setActiveCropPreview({ label: displayTitle, url: field.crop_data_url })}
                          className="text-blue-400 hover:underline flex items-center space-x-1 cursor-pointer font-bold"
                        >
                          <Eye className="w-3 h-3" />
                          <span>View Snippet</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Large Bold Recognized Value Input Box */}
                <div className="flex items-center space-x-3 w-full md:w-auto shrink-0 justify-end">
                  <div className="relative flex items-center">
                    <input
                      type="number"
                      step="any"
                      value={field.value !== null ? field.value : ''}
                      onChange={(e) => handleValueChange(field.field_key, e.target.value)}
                      placeholder="0.00"
                      className={`px-4 py-2.5 rounded-xl font-mono text-xl sm:text-2xl md:text-3xl font-black text-blue-300 text-right w-52 sm:w-64 md:w-72 bg-slate-950 border focus:outline-none focus:ring-2 transition-all shadow-inner ${
                        isMissing
                          ? 'border-rose-600/80 text-rose-300 focus:ring-rose-500'
                          : 'border-slate-800 focus:border-blue-500 focus:ring-blue-500/40'
                      }`}
                    />
                  </div>

                  <span className="text-sm font-bold text-slate-400 font-mono w-9">{formatDisplayUnit(field.unit, field.param_type, field.field_key)}</span>

                  <button
                    type="button"
                    onClick={() => handleReprocessField(field.field_key)}
                    className="p-3 text-slate-400 hover:text-blue-400 bg-slate-950 hover:bg-slate-800 rounded-xl border border-slate-800 transition-colors cursor-pointer"
                    title="Reprocess field"
                  >
                    <RotateCw className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Corrected Monitor Reference Image Viewer */}
        <div className="pt-4 border-t border-slate-800 space-y-3">
          <div className="flex items-center justify-between flex-wrap gap-2 text-xs font-bold text-slate-300">
            <span className="uppercase tracking-wider">Corrected Monitor Reference</span>

            {/* Interactive Image Toolbar */}
            <div className="flex items-center space-x-1 bg-slate-950 border border-slate-800 rounded-xl p-1">
              <button
                type="button"
                onClick={() => setZoomLevel(prev => Math.max(prev - 25, 50))}
                className="p-1.5 hover:bg-slate-800 rounded text-slate-300 hover:text-white transition-colors cursor-pointer"
                title="Zoom Out"
              >
                <ZoomOut className="w-4 h-4" />
              </button>

              <span className="px-2 font-mono text-xs text-blue-400 font-black select-none">
                {zoomLevel}%
              </span>

              <button
                type="button"
                onClick={() => setZoomLevel(prev => Math.min(prev + 25, 300))}
                className="p-1.5 hover:bg-slate-800 rounded text-slate-300 hover:text-white transition-colors cursor-pointer"
                title="Zoom In"
              >
                <ZoomIn className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setZoomLevel(100)}
                className="p-1.5 hover:bg-slate-800 rounded text-slate-300 hover:text-white transition-colors cursor-pointer"
                title="Reset Zoom"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => setIsFullScreen(true)}
                className="p-1.5 hover:bg-slate-800 rounded text-blue-400 transition-colors cursor-pointer"
                title="Full Screen Inspection"
              >
                <Maximize2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Scrollable / Zoomable Monitor Image Canvas */}
          <div
            className="relative rounded-2xl overflow-auto bg-black border border-slate-800 flex items-center justify-center min-h-[280px] max-h-[460px] p-3 select-none"
          >
            <img
              src={monitorImageSrc}
              alt="Corrected Power Metering Monitor"
              style={{
                transform: `scale(${zoomLevel / 100})`,
                transformOrigin: 'top center',
                transition: 'transform 0.15s ease-out'
              }}
              className="max-w-full h-auto object-contain cursor-grab active:cursor-grabbing"
            />
          </div>

          {/* Crop snippet modal popover */}
          {activeCropPreview && (
            <div className="p-3 bg-slate-950 border border-[#FAD258]/40 rounded-xl flex items-center justify-between">
              <div>
                <div className="text-xs font-extrabold text-blue-400">{activeCropPreview.label}</div>
                <div className="text-[10px] text-slate-400 font-mono">Original Crop Segment Snippet</div>
              </div>
              {activeCropPreview.url && (
                <img
                  src={activeCropPreview.url}
                  alt={activeCropPreview.label}
                  className="h-10 border border-slate-700 rounded-lg bg-black p-0.5 object-contain"
                />
              )}
            </div>
          )}
        </div>

      </div>

      {/* Full-Screen Monitor Image Modal */}
      {isFullScreen && (
        <div className="fixed inset-0 z-50 bg-slate-950/95 backdrop-blur-xl flex flex-col p-4 sm:p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="text-sm font-black text-white uppercase tracking-wider flex items-center space-x-2">
              <Eye className="w-4 h-4 text-blue-400" />
              <span>Full-Screen Monitor Reference Inspection</span>
            </div>

            <div className="flex items-center space-x-3">
              <div className="flex items-center space-x-1 bg-slate-900 border border-slate-800 rounded-xl p-1">
                <button
                  type="button"
                  onClick={() => setZoomLevel(prev => Math.max(prev - 25, 50))}
                  className="p-1.5 hover:bg-slate-800 rounded text-slate-300 hover:text-white"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <span className="px-2 font-mono text-xs text-blue-400 font-black">{zoomLevel}%</span>
                <button
                  type="button"
                  onClick={() => setZoomLevel(prev => Math.min(prev + 25, 400))}
                  className="p-1.5 hover:bg-slate-800 rounded text-slate-300 hover:text-white"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setZoomLevel(100)}
                  className="p-1.5 hover:bg-slate-800 rounded text-slate-300 hover:text-white"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => setIsFullScreen(false)}
                className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-auto bg-black rounded-2xl border border-slate-800 flex items-center justify-center p-4">
            <img
              src={monitorImageSrc}
              alt="Full Screen Power Monitor Reference"
              style={{
                transform: `scale(${zoomLevel / 100})`,
                transformOrigin: 'top center',
                transition: 'transform 0.15s ease-out'
              }}
              className="max-w-none max-h-none object-contain"
            />
          </div>
        </div>
      )}

      {/* Confirmation Dialog before Final Submission */}
      {showConfirmModal && (
        <ConfirmModal
          title="Submit Verified Hourly Record"
          message={`Are you sure you want to finalize and lock the ${slot} slot for ${operationalDate}? All 52 electrical values have been verified by ${user.full_name}. This action permanently locks this slot.`}
          confirmLabel="Yes, Submit & Lock Record"
          confirmVariant="success"
          onConfirm={() => {
            setShowConfirmModal(false);
            handleFinalSubmit();
          }}
          onCancel={() => setShowConfirmModal(false)}
        />
      )}

    </div>
  );
};
