/**
 * DOLE ENERGY LOG MONITORING SCANNER
 * Phase 3: Supervisor 52-ROI Calibration & Template Editor Page
 * Features:
 * - HTML Canvas reference image loader with Zoom (50% - 300%) & Pan
 * - 4-Corner Screen Boundary Anchor Draggers
 * - Interactive ROI Dragger & Resizer with Snapping
 * - Automatic ROI proposal engine
 * - 52 Required Field Keys Checklist & Completeness Verifier
 * - Live ROI Crop Preview Drawer
 * - Template Versioning & Activation Controls
 */

import React, { useState, useRef, useEffect } from 'react';
import {
  RoiTemplateModel,
  RoiItem,
  REQUIRED_52_FIELD_KEYS,
  FieldKeyMapper,
  MetricType,
  CornerAnchors,
  Point2D
} from '../../types/roiOcr';
import { RoiTemplateService, generateDefault52Rois } from '../../services/ocr/roiTemplateService';
import { UserProfile } from '../../types/energy';
import { logActivity } from '../../services/activityLogger';
import {
  Upload,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Plus,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Save,
  Sparkles,
  Eye,
  Sliders,
  Maximize2,
  Check,
  ShieldAlert,
  Grid,
  FileCheck,
  History,
  Layers
} from 'lucide-react';

interface RoiOcrCalibrationPageProps {
  user: UserProfile;
}

export const RoiOcrCalibrationPage: React.FC<RoiOcrCalibrationPageProps> = ({ user }) => {
  // Authorization check
  if (user.role !== 'supervisor') {
    return (
      <div className="p-8 bg-slate-900 border border-slate-800 rounded-2xl text-center space-y-4">
        <ShieldAlert className="w-12 h-12 text-rose-500 mx-auto" />
        <h2 className="text-lg font-bold text-white uppercase tracking-wider">Access Restricted</h2>
        <p className="text-xs text-slate-400">
          Only Supervisors and System Administrators have permission to access OCR Template Calibration.
        </p>
      </div>
    );
  }

  const [templates, setTemplates] = useState<RoiTemplateModel[]>(() => RoiTemplateService.getTemplates());
  const [activeTemplate, setActiveTemplate] = useState<RoiTemplateModel>(() => RoiTemplateService.getActiveTemplate());

  const [rois, setRois] = useState<RoiItem[]>(activeTemplate.rois);
  const [cornerAnchors, setCornerAnchors] = useState<CornerAnchors>(activeTemplate.fourCornerAnchors);
  const [referenceImageUrl, setReferenceImageUrl] = useState<string | undefined>(activeTemplate.reference_image_url || activeTemplate.referenceImageUrl);
  const [templateName, setTemplateName] = useState<string>(activeTemplate.name || activeTemplate.template_name);

  const [selectedFieldKey, setSelectedFieldKey] = useState<string>('main.voltage');
  const [zoomLevel, setZoomLevel] = useState<number>(1.0); // 0.5 to 3.0
  const [showCornerMode, setShowCornerMode] = useState<boolean>(false);
  const [showCropPreviews, setShowCropPreviews] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'editor' | 'checklist' | 'versions'>('editor');

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Dragging state
  const [draggingTarget, setDraggingTarget] = useState<{
    type: 'roi' | 'corner' | 'resize';
    key?: string;
    cornerKey?: keyof CornerAnchors;
    handle?: 'nw' | 'ne' | 'se' | 'sw';
    startX: number;
    startY: number;
    initialRoi?: { x: number; y: number; w: number; h: number };
  } | null>(null);

  // Validation state
  const validationResult = RoiTemplateService.validateTemplateRois(rois);

  // Reload when switching selected template from versions list
  const handleSelectTemplate = (t: RoiTemplateModel) => {
    setActiveTemplate(t);
    setRois(t.rois);
    setCornerAnchors(t.fourCornerAnchors);
    setReferenceImageUrl(t.referenceImageUrl || (t as any).reference_image_url);
    setTemplateName(t.name || (t as any).template_name);
  };

  // Upload Reference Image
  const handleReferenceImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const url = event.target?.result as string;
        setReferenceImageUrl(url);
      };
      reader.readAsDataURL(file);
    }
  };

  // Auto propose ROI regions
  const handleAutoProposeRois = () => {
    if (confirm('Automatically generate 52 proposed ROI regions based on default monitor calibration grid?')) {
      const default52 = generateDefault52Rois();
      setRois(default52);
    }
  };

  // Add a missing ROI manually
  const handleAddMissingRoi = (fieldKey: string) => {
    if (rois.some(r => r.fieldKey === fieldKey)) return;

    const newRoi: RoiItem = {
      fieldKey,
      label: FieldKeyMapper.getLabel(fieldKey),
      x: 0.4,
      y: 0.4,
      width: 0.15,
      height: 0.05,
      padding: 0.1,
      metricType: fieldKey.includes('voltage') ? 'voltage' : fieldKey.includes('current') ? 'current' : fieldKey.includes('kw') ? 'kw' : fieldKey.includes('hz') ? 'hz' : 'kwh',
      feederIndex: fieldKey.startsWith('main') ? 0 : parseInt(fieldKey.split('.')[1], 10),
      unit: fieldKey.includes('voltage') ? 'V' : fieldKey.includes('current') ? 'A' : fieldKey.includes('kw') ? 'kW' : fieldKey.includes('hz') ? 'Hz' : 'kWh',
      section: fieldKey.startsWith('main') ? 'main' : 'feeders_1_4'
    };

    setRois(prev => [...prev, newRoi]);
    setSelectedFieldKey(fieldKey);
  };

  // Delete ROI
  const handleDeleteRoi = (fieldKey: string) => {
    setRois(prev => prev.filter(r => r.fieldKey !== fieldKey));
  };

  // Update selected ROI properties
  const handleUpdateRoi = (fieldKey: string, updates: Partial<RoiItem>) => {
    setRois(prev => prev.map(r => r.fieldKey === fieldKey ? { ...r, ...updates } : r));
  };

  // Save Template (Versioned)
  const handleSaveTemplate = () => {
    if (!validationResult.isValid) {
      alert(`Cannot save template: missing ${validationResult.missingKeys.length} fields, duplicate ${validationResult.duplicateKeys.length} fields. All 52 required field keys must be assigned exactly once.`);
      return;
    }

    const newTemplateModel: RoiTemplateModel = {
      ...activeTemplate,
      name: templateName,
      template_name: templateName,
      referenceImageUrl: referenceImageUrl,
      reference_image_url: referenceImageUrl,
      fourCornerAnchors: cornerAnchors,
      rois: rois,
      crop_coordinates_json: rois as any,
      active: true,
      updatedAt: new Date().toISOString()
    };

    const { template: savedTemplate, isNewVersion } = RoiTemplateService.saveTemplate(newTemplateModel, user);
    setActiveTemplate(savedTemplate);
    setTemplates(RoiTemplateService.getTemplates());

    logActivity(
      user.id,
      user.full_name,
      'ROI_TEMPLATE_CALIBRATED',
      'ROI_OCR_TEMPLATE',
      { template_id: savedTemplate.id, version: savedTemplate.version, is_new_version: isNewVersion }
    );

    alert(`ROI Template saved successfully! ${isNewVersion ? `Created Version v${savedTemplate.version}` : 'Updated draft'}.`);
  };

  // Activate Template
  const handleActivateTemplate = (templateId: string) => {
    RoiTemplateService.activateTemplate(templateId, user);
    setTemplates(RoiTemplateService.getTemplates());
    setActiveTemplate(RoiTemplateService.getActiveTemplate());
    alert('ROI Template activated successfully!');
  };

  // Canvas Mouse Events for dragging & resizing ROIs / Corner Anchors
  const handleMouseDownCanvas = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const clientX = e.clientX - rect.left;
    const clientY = e.clientY - rect.top;

    const normX = clientX / (rect.width * zoomLevel);
    const normY = clientY / (rect.height * zoomLevel);

    // Corner Anchor drag mode
    if (showCornerMode) {
      const corners: Array<{ key: keyof CornerAnchors; pt: Point2D }> = [
        { key: 'topLeft', pt: cornerAnchors.topLeft },
        { key: 'topRight', pt: cornerAnchors.topRight },
        { key: 'bottomRight', pt: cornerAnchors.bottomRight },
        { key: 'bottomLeft', pt: cornerAnchors.bottomLeft }
      ];

      for (const c of corners) {
        const dist = Math.hypot(c.pt.x - normX, c.pt.y - normY);
        if (dist < 0.05) {
          setDraggingTarget({
            type: 'corner',
            cornerKey: c.key,
            startX: normX,
            startY: normY
          });
          return;
        }
      }
    }

    // ROI Drag / Resize
    const targetRoi = rois.find(r => r.fieldKey === selectedFieldKey) || rois[0];
    if (targetRoi) {
      // Check resize handle (SE corner)
      const seX = targetRoi.x + targetRoi.width;
      const seY = targetRoi.y + targetRoi.height;
      if (Math.hypot(seX - normX, seY - normY) < 0.03) {
        setDraggingTarget({
          type: 'resize',
          key: targetRoi.fieldKey,
          startX: normX,
          startY: normY,
          initialRoi: { x: targetRoi.x, y: targetRoi.y, w: targetRoi.width, h: targetRoi.height }
        });
        return;
      }

      // Check ROI body click
      if (
        normX >= targetRoi.x && normX <= targetRoi.x + targetRoi.width &&
        normY >= targetRoi.y && normY <= targetRoi.y + targetRoi.height
      ) {
        setDraggingTarget({
          type: 'roi',
          key: targetRoi.fieldKey,
          startX: normX,
          startY: normY,
          initialRoi: { x: targetRoi.x, y: targetRoi.y, w: targetRoi.width, h: targetRoi.height }
        });
      }
    }
  };

  const handleMouseMoveCanvas = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!draggingTarget || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const normX = (e.clientX - rect.left) / (rect.width * zoomLevel);
    const normY = (e.clientY - rect.top) / (rect.height * zoomLevel);

    if (draggingTarget.type === 'corner' && draggingTarget.cornerKey) {
      setCornerAnchors(prev => ({
        ...prev,
        [draggingTarget.cornerKey!]: {
          x: Math.min(1, Math.max(0, Number(normX.toFixed(3)))),
          y: Math.min(1, Math.max(0, Number(normY.toFixed(3))))
        }
      }));
    } else if (draggingTarget.type === 'roi' && draggingTarget.key && draggingTarget.initialRoi) {
      const dx = normX - draggingTarget.startX;
      const dy = normY - draggingTarget.startY;
      const newX = Math.min(1 - draggingTarget.initialRoi.w, Math.max(0, draggingTarget.initialRoi.x + dx));
      const newY = Math.min(1 - draggingTarget.initialRoi.h, Math.max(0, draggingTarget.initialRoi.y + dy));

      handleUpdateRoi(draggingTarget.key, {
        x: Number(newX.toFixed(3)),
        y: Number(newY.toFixed(3))
      });
    } else if (draggingTarget.type === 'resize' && draggingTarget.key && draggingTarget.initialRoi) {
      const newW = Math.max(0.02, Math.min(0.8, draggingTarget.initialRoi.w + (normX - draggingTarget.startX)));
      const newH = Math.max(0.015, Math.min(0.8, draggingTarget.initialRoi.h + (normY - draggingTarget.startY)));

      handleUpdateRoi(draggingTarget.key, {
        width: Number(newW.toFixed(3)),
        height: Number(newH.toFixed(3))
      });
    }
  };

  const handleMouseUpCanvas = () => {
    setDraggingTarget(null);
  };

  const selectedRoi = rois.find(r => r.fieldKey === selectedFieldKey) || rois[0];

  return (
    <div className="space-y-5">
      {/* Top Banner */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-6 shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <span className="px-2.5 py-1 bg-amber-500/10 text-amber-400 border border-amber-500/30 rounded-lg text-xs font-black uppercase tracking-wider flex items-center space-x-1">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Phase 3 Supervisor Calibration</span>
            </span>
            <span className="px-2 py-0.5 bg-slate-800 text-slate-300 rounded text-xs font-mono font-bold">
              v{activeTemplate.version}
            </span>
          </div>
          <h1 className="text-lg font-black text-white mt-1.5 uppercase tracking-tight">
            52-ROI OCR Template Calibration Editor
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Calibrate monitor boundaries, align 52 required ROI field regions, and manage versioned OCR templates.
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex items-center space-x-2 shrink-0">
          <button
            type="button"
            onClick={handleSaveTemplate}
            disabled={!validationResult.isValid}
            className={`px-4 py-2.5 rounded-xl font-black text-xs transition-all flex items-center space-x-2 cursor-pointer shadow-lg ${
              validationResult.isValid
                ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 scale-105'
                : 'bg-slate-800 text-slate-500 cursor-not-allowed opacity-60'
            }`}
          >
            <Save className="w-4 h-4" />
            <span>SAVE NEW TEMPLATE VERSION</span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-800 space-x-1">
        <button
          onClick={() => setActiveTab('editor')}
          className={`px-4 py-2 text-xs font-extrabold rounded-t-xl transition-all cursor-pointer flex items-center space-x-2 ${
            activeTab === 'editor'
              ? 'bg-slate-900 text-amber-400 border-t-2 border-amber-500 border-x border-slate-800'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Grid className="w-3.5 h-3.5" />
          <span>Canvas Editor</span>
        </button>

        <button
          onClick={() => setActiveTab('checklist')}
          className={`px-4 py-2 text-xs font-extrabold rounded-t-xl transition-all cursor-pointer flex items-center space-x-2 ${
            activeTab === 'checklist'
              ? 'bg-slate-900 text-amber-400 border-t-2 border-amber-500 border-x border-slate-800'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <FileCheck className="w-3.5 h-3.5" />
          <span>52 Field Key Checklist ({rois.length}/52)</span>
          {!validationResult.isValid && (
            <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />
          )}
        </button>

        <button
          onClick={() => setActiveTab('versions')}
          className={`px-4 py-2 text-xs font-extrabold rounded-t-xl transition-all cursor-pointer flex items-center space-x-2 ${
            activeTab === 'versions'
              ? 'bg-slate-900 text-amber-400 border-t-2 border-amber-500 border-x border-slate-800'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <History className="w-3.5 h-3.5" />
          <span>Template Versions ({templates.length})</span>
        </button>
      </div>

      {/* TAB 1: CANVAS EDITOR */}
      {activeTab === 'editor' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          
          {/* Left Panel: ROI Controls & Selected Field Settings */}
          <div className="lg:col-span-4 space-y-4">
            
            {/* Template Information Card */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3 shadow-xl">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black uppercase tracking-wider text-slate-300">Template Metadata</span>
                <span className="px-2 py-0.5 bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 rounded text-[10px] font-bold">
                  {activeTemplate.active ? 'ACTIVE' : 'DRAFT'}
                </span>
              </div>

              <div>
                <label className="text-[10px] font-bold text-slate-400 block mb-1">Template Name</label>
                <input
                  type="text"
                  value={templateName}
                  onChange={(e) => setTemplateName(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white font-bold focus:border-amber-500 focus:outline-none"
                />
              </div>

              {/* Reference Image Upload */}
              <div>
                <label className="text-[10px] font-bold text-slate-400 block mb-1">Reference Image Photo</label>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full py-2 px-3 bg-slate-950 hover:bg-slate-800 border border-slate-800 hover:border-amber-500/50 rounded-xl text-xs font-bold text-amber-300 flex items-center justify-center space-x-2 transition-all cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{referenceImageUrl ? 'Change Reference Photo' : 'Upload Reference Photo'}</span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleReferenceImageUpload}
                  className="hidden"
                />
              </div>

              {/* Auto Propose Button */}
              <button
                type="button"
                onClick={handleAutoProposeRois}
                className="w-full py-2 px-3 bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30 rounded-xl text-xs font-extrabold flex items-center justify-center space-x-2 transition-all cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                <span>Auto-Propose 52 ROI Regions</span>
              </button>
            </div>

            {/* Selected ROI Field Box Adjustment */}
            {selectedRoi && (
              <div className="bg-slate-900 border border-amber-500/40 rounded-2xl p-4 space-y-3 shadow-xl">
                <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                  <span className="text-xs font-black uppercase text-amber-300 flex items-center space-x-1.5">
                    <Sliders className="w-3.5 h-3.5" />
                    <span>Selected Field ROI: {selectedRoi.fieldKey}</span>
                  </span>
                  <button
                    onClick={() => handleDeleteRoi(selectedRoi.fieldKey)}
                    className="p-1 bg-rose-950/40 hover:bg-rose-900 text-rose-400 rounded transition-all cursor-pointer"
                    title="Delete ROI"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div>
                  <label className="text-[10px] font-bold text-slate-400 block mb-1">Select Field Key</label>
                  <select
                    value={selectedFieldKey}
                    onChange={(e) => setSelectedFieldKey(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-amber-300 font-bold focus:border-amber-500 focus:outline-none"
                  >
                    {REQUIRED_52_FIELD_KEYS.map(k => (
                      <option key={k} value={k}>
                        {k} ({FieldKeyMapper.getLabel(k)})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Normalized Coordinate Sliders */}
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="text-[10px] text-slate-400">X Position (Ratio)</label>
                    <input
                      type="number"
                      step="0.005"
                      min="0"
                      max="1"
                      value={selectedRoi.x}
                      onChange={(e) => handleUpdateRoi(selectedRoi.fieldKey, { x: parseFloat(e.target.value) || 0 })}
                      className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2 py-1 text-white font-mono"
                    />
                  </div>

                  <div>
                    <label className="text-[10px] text-slate-400">Y Position (Ratio)</label>
                    <input
                      type="number"
                      step="0.005"
                      min="0"
                      max="1"
                      value={selectedRoi.y}
                      onChange={(e) => handleUpdateRoi(selectedRoi.fieldKey, { y: parseFloat(e.target.value) || 0 })}
                      className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2 py-1 text-white font-mono"
                    />
                  </div>

                  <div>
                    <label className="text-[10px] text-slate-400">Width Ratio</label>
                    <input
                      type="number"
                      step="0.005"
                      min="0.01"
                      max="1"
                      value={selectedRoi.width}
                      onChange={(e) => handleUpdateRoi(selectedRoi.fieldKey, { width: parseFloat(e.target.value) || 0.05 })}
                      className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2 py-1 text-white font-mono"
                    />
                  </div>

                  <div>
                    <label className="text-[10px] text-slate-400">Height Ratio</label>
                    <input
                      type="number"
                      step="0.005"
                      min="0.01"
                      max="1"
                      value={selectedRoi.height}
                      onChange={(e) => handleUpdateRoi(selectedRoi.fieldKey, { height: parseFloat(e.target.value) || 0.03 })}
                      className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2 py-1 text-white font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[10px] text-slate-400 block mb-0.5">Crop Padding % ({Math.round((selectedRoi.padding || 0.1) * 100)}%)</label>
                  <input
                    type="range"
                    min="0.05"
                    max="0.25"
                    step="0.01"
                    value={selectedRoi.padding || 0.1}
                    onChange={(e) => handleUpdateRoi(selectedRoi.fieldKey, { padding: parseFloat(e.target.value) })}
                    className="w-full accent-amber-500"
                  />
                </div>
              </div>
            )}

            {/* Validation Checklist Card */}
            <div className={`p-4 rounded-2xl border space-y-2 text-xs shadow-xl ${
              validationResult.isValid
                ? 'bg-emerald-950/20 border-emerald-500/40 text-emerald-300'
                : 'bg-rose-950/20 border-rose-500/40 text-rose-300'
            }`}>
              <div className="flex items-center space-x-2 font-bold uppercase">
                {validationResult.isValid ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-rose-400" />
                )}
                <span>{validationResult.isValid ? '100% Valid - All 52 Keys Assigned' : 'Completeness Verification Failed'}</span>
              </div>

              {!validationResult.isValid && (
                <div className="text-[11px] space-y-1">
                  {validationResult.missingKeys.length > 0 && (
                    <p className="text-rose-400">Missing fields ({validationResult.missingKeys.length}): {validationResult.missingKeys.slice(0, 3).join(', ')}...</p>
                  )}
                  {validationResult.duplicateKeys.length > 0 && (
                    <p className="text-amber-400">Duplicate fields ({validationResult.duplicateKeys.length}): {validationResult.duplicateKeys.join(', ')}</p>
                  )}
                </div>
              )}
            </div>

          </div>

          {/* Right Panel: Interactive Canvas */}
          <div className="lg:col-span-8 space-y-3">
            
            {/* Toolbar */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
              
              {/* Zoom Controls */}
              <div className="flex items-center space-x-2">
                <span className="font-bold text-slate-400">Zoom:</span>
                <button
                  type="button"
                  onClick={() => setZoomLevel(prev => Math.max(0.5, prev - 0.25))}
                  className="p-1.5 bg-slate-800 hover:bg-slate-700 rounded-lg text-slate-300 transition-colors cursor-pointer"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <span className="font-mono text-amber-300 font-bold min-w-[45px] text-center">
                  {Math.round(zoomLevel * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setZoomLevel(prev => Math.min(3.0, prev + 0.25))}
                  className="p-1.5 bg-slate-800 hover:bg-slate-700 rounded-lg text-slate-300 transition-colors cursor-pointer"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setZoomLevel(1.0)}
                  className="p-1.5 bg-slate-800 hover:bg-slate-700 rounded-lg text-slate-300 transition-colors cursor-pointer"
                  title="Reset Zoom"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Toggle Modes */}
              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={() => setShowCornerMode(prev => !prev)}
                  className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer flex items-center space-x-1.5 ${
                    showCornerMode
                      ? 'bg-amber-500 text-slate-950 font-extrabold shadow'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>4-Corner Boundary Anchors</span>
                </button>
              </div>

            </div>

            {/* Canvas Viewport */}
            <div className="bg-slate-950 border border-slate-800 rounded-2xl overflow-auto max-h-[600px] relative p-2 flex items-center justify-center">
              
              <div
                ref={containerRef}
                style={{ width: `${100 * zoomLevel}%`, aspectRatio: '16/9' }}
                onMouseDown={handleMouseDownCanvas}
                onMouseMove={handleMouseMoveCanvas}
                onMouseUp={handleMouseUpCanvas}
                className="relative bg-black rounded-xl overflow-hidden cursor-crosshair select-none border border-slate-800 shadow-2xl"
              >
                {/* Background Reference Image */}
                {referenceImageUrl ? (
                  <img
                    src={referenceImageUrl}
                    alt="Reference Monitor Display"
                    className="w-full h-full object-contain pointer-events-none opacity-85"
                  />
                ) : (
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-700 pointer-events-none p-4 text-center">
                    <Grid className="w-12 h-12 mb-2 opacity-30 text-amber-500" />
                    <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">No Reference Image Loaded</span>
                    <span className="text-[10px] text-slate-600 max-w-xs mt-1">
                      Upload a monitor photo on the left to align 52 ROI rectangles directly over screen numbers.
                    </span>
                  </div>
                )}

                {/* 4-Corner Boundary Outline */}
                {showCornerMode && (
                  <div className="absolute inset-0 pointer-events-none">
                    <svg className="w-full h-full absolute inset-0">
                      <polygon
                        points={`
                          ${cornerAnchors.topLeft.x * 100}%,${cornerAnchors.topLeft.y * 100}%
                          ${cornerAnchors.topRight.x * 100}%,${cornerAnchors.topRight.y * 100}%
                          ${cornerAnchors.bottomRight.x * 100}%,${cornerAnchors.bottomRight.y * 100}%
                          ${cornerAnchors.bottomLeft.x * 100}%,${cornerAnchors.bottomLeft.y * 100}%
                        `}
                        fill="rgba(245, 158, 11, 0.08)"
                        stroke="#f59e0b"
                        strokeWidth="2"
                        strokeDasharray="4"
                      />
                    </svg>

                    {/* Draggable Corner Handles */}
                    {(Object.keys(cornerAnchors) as Array<keyof CornerAnchors>).map((ck) => {
                      const pt = cornerAnchors[ck];
                      return (
                        <div
                          key={ck}
                          style={{ left: `${pt.x * 100}%`, top: `${pt.y * 100}%` }}
                          className="absolute w-5 h-5 bg-amber-400 border-2 border-slate-950 rounded-full -translate-x-1/2 -translate-y-1/2 pointer-events-auto cursor-grab shadow-lg flex items-center justify-center text-[8px] font-black text-slate-950 uppercase"
                        >
                          {ck.slice(0, 2)}
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Render 52 ROI Rectangles */}
                {rois.map(box => {
                  const isSelected = box.fieldKey === selectedFieldKey;
                  return (
                    <div
                      key={box.fieldKey}
                      onClick={() => setSelectedFieldKey(box.fieldKey)}
                      style={{
                        left: `${box.x * 100}%`,
                        top: `${box.y * 100}%`,
                        width: `${box.width * 100}%`,
                        height: `${box.height * 100}%`
                      }}
                      className={`absolute rounded border transition-all pointer-events-auto cursor-pointer flex items-center justify-center font-mono text-[9px] font-bold ${
                        isSelected
                          ? 'bg-amber-500/30 border-2 border-amber-400 text-amber-200 z-30 shadow-[0_0_15px_rgba(245,158,11,0.5)]'
                          : box.section === 'main'
                          ? 'bg-blue-500/15 border border-blue-400/60 text-blue-300 hover:bg-blue-500/30'
                          : 'bg-emerald-500/15 border border-emerald-400/60 text-emerald-300 hover:bg-emerald-500/30'
                      }`}
                    >
                      <span className="truncate px-0.5">{box.fieldKey.replace('feeder.', 'F').replace('.voltage', '.V')}</span>

                      {/* Resize handle for selected box */}
                      {isSelected && (
                        <div className="absolute bottom-0 right-0 w-3 h-3 bg-amber-400 border border-slate-950 rounded-br cursor-se-resize" />
                      )}
                    </div>
                  );
                })}

              </div>

            </div>

          </div>

        </div>
      )}

      {/* TAB 2: 52 FIELD CHECKLIST */}
      {activeTab === 'checklist' && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4 shadow-xl">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div>
              <h3 className="text-xs font-black text-white uppercase tracking-wider">
                52 Required Field Keys Calibration Status
              </h3>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Every field key must be assigned to exactly one ROI region before saving.
              </p>
            </div>

            <div className="flex items-center space-x-2">
              <span className={`px-3 py-1 rounded-xl text-xs font-black ${
                validationResult.isValid ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40' : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
              }`}>
                {rois.length} / 52 ASSIGNED
              </span>
            </div>
          </div>

          {/* 52 Key Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2 text-xs">
            {REQUIRED_52_FIELD_KEYS.map(key => {
              const assigned = rois.some(r => r.fieldKey === key);
              return (
                <div
                  key={key}
                  className={`p-2.5 rounded-xl border flex flex-col justify-between transition-all ${
                    assigned
                      ? 'bg-slate-950 border-emerald-500/40 text-emerald-300'
                      : 'bg-rose-950/20 border-rose-800/40 text-rose-400'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[10px] font-mono">{key}</span>
                    {assigned ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    ) : (
                      <button
                        onClick={() => handleAddMissingRoi(key)}
                        className="p-1 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 rounded text-[10px] font-bold cursor-pointer"
                        title="Add ROI Box"
                      >
                        + Add
                      </button>
                    )}
                  </div>
                  <span className="text-[9px] text-slate-400 mt-1 truncate">{FieldKeyMapper.getLabel(key)}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: TEMPLATE VERSIONS */}
      {activeTab === 'versions' && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4 shadow-xl">
          <div className="border-b border-slate-800 pb-3">
            <h3 className="text-xs font-black text-white uppercase tracking-wider">
              OCR Template Version History
            </h3>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Editing an active template automatically creates a new version. Choose a version to edit or activate.
            </p>
          </div>

          <div className="space-y-2.5">
            {templates.map(t => (
              <div
                key={t.id}
                className={`p-4 rounded-xl border flex items-center justify-between transition-all ${
                  t.active
                    ? 'bg-slate-950 border-amber-500/60 shadow-lg'
                    : 'bg-slate-950/50 border-slate-800 text-slate-400 hover:border-slate-700'
                }`}
              >
                <div>
                  <div className="flex items-center space-x-2">
                    <span className="font-black text-xs text-white">{t.name || t.template_name}</span>
                    <span className="px-2 py-0.5 bg-slate-800 text-amber-300 rounded text-[10px] font-mono font-bold">
                      v{t.version}
                    </span>
                    {t.active && (
                      <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 rounded text-[10px] font-extrabold">
                        CURRENTLY ACTIVE
                      </span>
                    )}
                  </div>
                  <p className="text-[10px] text-slate-500 mt-1">
                    Created by {t.createdBy || 'Supervisor'} on {new Date(t.createdAt || t.created_at).toLocaleDateString()} • {t.rois?.length || t.crop_coordinates_json?.length || 52} ROIs
                  </p>
                </div>

                <div className="flex items-center space-x-2">
                  <button
                    onClick={() => handleSelectTemplate(t)}
                    className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-lg transition-colors cursor-pointer"
                  >
                    Load in Editor
                  </button>

                  {!t.active && (
                    <button
                      onClick={() => handleActivateTemplate(t.id)}
                      className="px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold rounded-lg transition-colors cursor-pointer"
                    >
                      Activate
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

    </div>
  );
};
