/**
 * DOLE ENERGY LOG MONITORING SCANNER
 * OCR Template Calibration & 52-Field Crop Box Visual Editor
 */

import React, { useState, useRef } from 'react';
import { OcrTemplate, NormalizedCropBox, UserProfile } from '../../types/energy';
import { DEFAULT_TEMPLATE } from '../../data/defaultTemplate';
import { MockDb } from '../../data/mockDb';
import { Sliders, Save, RotateCcw, CheckCircle, Eye, Sparkles, Upload, Image as ImageIcon, Trash2, Camera, Layers, Grid } from 'lucide-react';
import { logActivity } from '../../services/activityLogger';
import { RoiOcrCalibrationPage } from './RoiOcrCalibrationPage';

interface OcrCalibrationProps {
  user: UserProfile;
}

export const OcrCalibration: React.FC<OcrCalibrationProps> = ({ user }) => {
  const [editorMode, setEditorMode] = useState<'roi_template' | 'classic'>('roi_template');
  const [template, setTemplate] = useState<OcrTemplate>(MockDb.getActiveTemplate());
  const [selectedFieldKey, setSelectedFieldKey] = useState<string>('main_voltage_vab');
  const refFileInputRef = useRef<HTMLInputElement>(null);

  const selectedBox = template.crop_coordinates_json.find(c => c.field_key === selectedFieldKey) || template.crop_coordinates_json[0];

  const handleReferenceImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const resultUrl = event.target?.result as string;
        const img = new Image();
        img.onload = () => {
          setTemplate(prev => ({
            ...prev,
            reference_image_url: resultUrl,
            reference_width: img.naturalWidth || 1920,
            reference_height: img.naturalHeight || 1080,
            updated_at: new Date().toISOString()
          }));
        };
        img.src = resultUrl;
      };
      reader.readAsDataURL(file);
    }
  };

  const handleRemoveReferenceImage = () => {
    setTemplate(prev => ({
      ...prev,
      reference_image_url: undefined,
      updated_at: new Date().toISOString()
    }));
  };

  const handleUpdateBox = (fieldKey: string, updates: Partial<NormalizedCropBox>) => {
    setTemplate(prev => ({
      ...prev,
      updated_at: new Date().toISOString(),
      crop_coordinates_json: prev.crop_coordinates_json.map(c =>
        c.field_key === fieldKey ? { ...c, ...updates } : c
      )
    }));
  };

  const handleSaveTemplate = () => {
    MockDb.saveTemplate(template);
    MockDb.setActiveTemplate(template.id);

    logActivity(
      user.id,
      user.full_name,
      'OCR_TEMPLATE_UPDATED',
      'OCR_TEMPLATE',
      { template_name: template.template_name, has_reference_image: !!template.reference_image_url }
    );

    alert('OCR Crop Template & Calibration Reference saved and activated successfully! Future camera scans will use this guiding frame.');
  };

  const handleResetDefault = () => {
    setTemplate(DEFAULT_TEMPLATE);
    MockDb.saveTemplate(DEFAULT_TEMPLATE);
    MockDb.setActiveTemplate(DEFAULT_TEMPLATE.id);
    alert('OCR Crop Template reset to default DOLE standard.');
  };

  return (
    <div className="space-y-4 sm:space-y-5 w-full">

      {/* Mode Switcher */}
      <div className="flex items-center justify-between bg-slate-900 border border-slate-800 rounded-xl p-2">
        <div className="flex items-center space-x-2">
          <button
            type="button"
            onClick={() => setEditorMode('roi_template')}
            className={`px-4 py-2 rounded-lg font-extrabold text-xs transition-all flex items-center space-x-2 cursor-pointer ${
              editorMode === 'roi_template'
                ? 'bg-amber-500 text-slate-950 shadow'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Grid className="w-4 h-4" />
            <span>Phase 3 Supervisor 52-ROI Template Calibration</span>
          </button>

          <button
            type="button"
            onClick={() => setEditorMode('classic')}
            className={`px-4 py-2 rounded-lg font-bold text-xs transition-all flex items-center space-x-2 cursor-pointer ${
              editorMode === 'classic'
                ? 'bg-amber-500 text-slate-950 shadow'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>Classic Crop Box Editor</span>
          </button>
        </div>
      </div>

      {editorMode === 'roi_template' ? (
        <RoiOcrCalibrationPage user={user} />
      ) : (
        <>
          {/* Top Banner & Action Toolbar */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 shadow-xl">
        <div className="space-y-1 flex-1 min-w-0">
          <h2 className="text-sm sm:text-base font-extrabold text-white tracking-tight uppercase flex items-center space-x-2">
            <Sliders className="w-4.5 h-4.5 text-amber-400 shrink-0" />
            <span>OCR Crop Calibration & Template Configurator</span>
          </h2>
          <p className="text-xs text-slate-400 leading-snug">
            Calibrate normalized (0..1) crop box positions for all 52 required energy fields on the Power Metering Monitor template.
          </p>
        </div>

        {/* Action Buttons Toolbar - Reflows below title when width is constrained */}
        <div className="flex items-center flex-wrap gap-2.5 shrink-0 w-full lg:w-auto justify-start lg:justify-end border-t lg:border-t-0 border-slate-800/80 pt-3 lg:pt-0">
          <button
            type="button"
            onClick={handleResetDefault}
            className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs rounded-xl transition-all flex items-center space-x-1.5 cursor-pointer shadow-sm"
          >
            <RotateCcw className="w-3.5 h-3.5 text-slate-400" />
            <span>Reset to Default</span>
          </button>
          <button
            type="button"
            onClick={handleSaveTemplate}
            className="px-4.5 py-2.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-extrabold text-xs rounded-xl shadow-lg transition-all flex items-center space-x-1.5 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>Save & Activate Template</span>
          </button>
        </div>
      </div>

      {/* Main Workspace Layout - Reflows canvas to 100% width on <xl screens to prevent squishing when sidebar is expanded */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 sm:gap-5 items-start">

        {/* Control Panel: Field Selection & Precision Adjustments */}
        <div className="xl:col-span-4 bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3.5 shadow-xl order-2 xl:order-1">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
            <h3 className="text-xs font-extrabold text-white uppercase tracking-wider flex items-center space-x-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              <span>Field Calibration Controls</span>
            </h3>
            <span className="text-[10px] font-mono text-slate-400">
              {template.crop_coordinates_json.length} Fields Total
            </span>
          </div>

          {/* Reference Image Upload Section */}
          <div className="p-3.5 bg-slate-950 rounded-xl border border-slate-800 space-y-2.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-bold text-white uppercase tracking-tight flex items-center space-x-1.5 text-[11px]">
                <ImageIcon className="w-3.5 h-3.5 text-amber-400" />
                <span>Reference Image Calibration</span>
              </span>
              {template.reference_image_url && (
                <span className="px-2 py-0.5 bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 rounded text-[10px] font-bold">
                  Image Loaded
                </span>
              )}
            </div>

            <p className="text-[11px] text-slate-400 leading-tight">
              Upload a perfectly aligned reference photo of the Power Metering Monitor. The saved monitor boundary and relative crop regions generate the live camera guiding frame.
            </p>

            <div className="flex items-center space-x-2 pt-1">
              <button
                type="button"
                onClick={() => refFileInputRef.current?.click()}
                className="flex-1 py-2 px-3 bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 font-bold border border-amber-500/30 rounded-lg transition-all text-xs flex items-center justify-center space-x-1.5 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5 text-amber-400" />
                <span>{template.reference_image_url ? 'Replace Reference Photo' : 'Upload Reference Image'}</span>
              </button>

              {template.reference_image_url && (
                <button
                  type="button"
                  onClick={handleRemoveReferenceImage}
                  className="p-2 bg-slate-900 hover:bg-rose-950/40 text-slate-400 hover:text-rose-400 border border-slate-800 hover:border-rose-800/50 rounded-lg transition-all cursor-pointer"
                  title="Remove Reference Image"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}

              <input
                ref={refFileInputRef}
                type="file"
                accept="image/jpeg,image/jpg,image/png,image/webp"
                onChange={handleReferenceImageUpload}
                className="hidden"
              />
            </div>
          </div>

          <div>
            <label className="text-[11px] font-bold text-slate-400 block mb-1">Select Field to Adjust</label>
            <select
              value={selectedFieldKey}
              onChange={(e) => setSelectedFieldKey(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 text-amber-300 font-bold text-xs rounded-xl p-2.5 focus:ring-2 focus:ring-amber-500 shadow-inner"
            >
              {template.crop_coordinates_json.map(c => (
                <option key={c.field_key} value={c.field_key}>
                  {c.label} ({c.unit})
                </option>
              ))}
            </select>
          </div>

          {selectedBox && (
            <div className="space-y-3 p-3.5 bg-slate-950 rounded-xl border border-slate-800 text-xs">
              <div className="font-extrabold text-white flex items-center justify-between border-b border-slate-800/80 pb-2">
                <span className="truncate pr-2">{selectedBox.label}</span>
                <span className="font-mono text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded text-[11px] shrink-0">{selectedBox.unit}</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-2 gap-2.5 font-mono text-[11px]">
                <div>
                  <label className="text-slate-400 block mb-1 text-[10px]">X Position (0..1)</label>
                  <input
                    type="number"
                    step="0.005"
                    min="0"
                    max="1"
                    value={selectedBox.x}
                    onChange={(e) => handleUpdateBox(selectedBox.field_key, { x: parseFloat(e.target.value) || 0 })}
                    className="w-full bg-slate-900 border border-slate-800 text-white rounded-lg p-1.5 focus:border-amber-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="text-slate-400 block mb-1 text-[10px]">Y Position (0..1)</label>
                  <input
                    type="number"
                    step="0.005"
                    min="0"
                    max="1"
                    value={selectedBox.y}
                    onChange={(e) => handleUpdateBox(selectedBox.field_key, { y: parseFloat(e.target.value) || 0 })}
                    className="w-full bg-slate-900 border border-slate-800 text-white rounded-lg p-1.5 focus:border-amber-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="text-slate-400 block mb-1 text-[10px]">Width (0..1)</label>
                  <input
                    type="number"
                    step="0.005"
                    min="0.01"
                    max="0.5"
                    value={selectedBox.w}
                    onChange={(e) => handleUpdateBox(selectedBox.field_key, { w: parseFloat(e.target.value) || 0.01 })}
                    className="w-full bg-slate-900 border border-slate-800 text-white rounded-lg p-1.5 focus:border-amber-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="text-slate-400 block mb-1 text-[10px]">Height (0..1)</label>
                  <input
                    type="number"
                    step="0.005"
                    min="0.01"
                    max="0.5"
                    value={selectedBox.h}
                    onChange={(e) => handleUpdateBox(selectedBox.field_key, { h: parseFloat(e.target.value) || 0.01 })}
                    className="w-full bg-slate-900 border border-slate-800 text-white rounded-lg p-1.5 focus:border-amber-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>
          )}

          <div className="p-3 bg-slate-950/80 rounded-xl border border-slate-800/80 text-[11px] text-slate-400 space-y-1">
            <div className="font-bold text-amber-400 flex items-center justify-between">
              <span>Template Metadata</span>
              <CheckCircle className="w-3.5 h-3.5 text-emerald-400" />
            </div>
            <p>Reference: <strong className="text-slate-200">{template.reference_width}x{template.reference_height} px</strong></p>
            <p>Active Status: <strong className="text-emerald-400">Current DOLE Standard</strong></p>
          </div>
        </div>

        {/* Primary Workspace: Visual Canvas with 52 Crop Box Overlays (Given Priority Layout) */}
        <div className="xl:col-span-8 bg-slate-900 border border-slate-800 rounded-2xl p-3.5 sm:p-4 space-y-3 shadow-xl order-1 xl:order-2 w-full">
          <div className="flex items-center justify-between text-xs font-bold text-slate-300 border-b border-slate-800 pb-2">
            <div className="flex items-center space-x-2">
              <Eye className="w-4 h-4 text-amber-400" />
              <span>52 Crop Region Overlay Calibration Canvas</span>
            </div>
            <div className="flex items-center space-x-3 text-[10px] font-mono">
              <span className="flex items-center space-x-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-amber-400 inline-block" />
                <span className="text-amber-300">Selected</span>
              </span>
              <span className="flex items-center space-x-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-amber-500/40 inline-block" />
                <span className="text-slate-400">Main Meter</span>
              </span>
              <span className="flex items-center space-x-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-blue-500/40 inline-block" />
                <span className="text-slate-400">Feeders 1-6</span>
              </span>
            </div>
          </div>

          <div className="relative rounded-xl overflow-hidden bg-slate-950 border-2 border-slate-700/80 w-full">
            {/* Monitor Layout Aspect Ratio Representation */}
            <div className="w-full bg-slate-950 p-2 sm:p-4 aspect-video relative min-h-[380px] sm:min-h-[460px] md:min-h-[520px]">
              
              {/* Background Reference Image if loaded */}
              {template.reference_image_url ? (
                <img
                  src={template.reference_image_url}
                  alt="Reference Monitor Calibration"
                  className="absolute inset-0 w-full h-full object-contain opacity-75 pointer-events-none"
                />
              ) : (
                <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-700 pointer-events-none p-4 text-center">
                  <Camera className="w-12 h-12 mb-2 opacity-30 text-amber-500" />
                  <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">No Reference Image Loaded</span>
                  <span className="text-[10px] text-slate-600 max-w-xs mt-0.5">Upload a reference photo on the left to align crop boxes over real monitor screen</span>
                </div>
              )}

              {/* Outer Monitor Guiding Perimeter Outline */}
              <div className="absolute inset-2 sm:inset-4 border-2 border-dashed border-amber-500/30 rounded-lg pointer-events-none z-0" />
              
              {/* Render 52 crop boxes as absolute overlay divs */}
              {template.crop_coordinates_json.map(box => {
                const isSelected = box.field_key === selectedFieldKey;
                return (
                  <div
                    key={box.field_key}
                    onClick={() => setSelectedFieldKey(box.field_key)}
                    style={{
                      left: `${box.x * 100}%`,
                      top: `${box.y * 100}%`,
                      width: `${box.w * 100}%`,
                      height: `${box.h * 100}%`,
                    }}
                    className={`absolute rounded cursor-pointer transition-all flex items-center justify-center font-mono text-[9px] sm:text-[10px] font-bold select-none ${
                      isSelected
                        ? 'bg-amber-400/50 border-2 border-amber-300 ring-2 ring-amber-400 text-slate-950 z-30 scale-105 shadow-xl'
                        : box.section === 'main'
                        ? 'bg-amber-500/15 border border-amber-500/70 text-amber-300 hover:border-amber-300 hover:bg-amber-500/30 z-10'
                        : 'bg-blue-500/15 border border-blue-500/70 text-blue-300 hover:border-blue-300 hover:bg-blue-500/30 z-10'
                    }`}
                    title={`${box.label} (${box.unit})`}
                  >
                    <span className="truncate px-0.5">{box.label.replace('Feeder ', 'F').replace('Voltage ', '').replace('Current ', '')}</span>
                  </div>
                );
              })}

            </div>
          </div>
        </div>

      </div>

        </>
      )}

    </div>
  );
};
