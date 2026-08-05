/**
 * DOLE ENERGY MONITORING LOG SCANNER
 * Onboarding Tutorial Spotlight Overlay & Tooltip Card
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useTutorial } from '../../context/TutorialContext';
import { TargetBounds, TooltipPosition } from '../../types/tutorial';
import {
  ChevronLeft,
  ChevronRight,
  X,
  Sparkles,
  CheckCircle2,
  HelpCircle,
  Zap,
  Clock,
  BarChart3,
  Camera,
  Grid,
  FileText,
  Users,
  ShieldCheck,
  Settings,
  Cpu,
  Layers,
  Activity
} from 'lucide-react';

export const OnboardingTutorialOverlay: React.FC = () => {
  const {
    isActive,
    currentStep,
    currentStepIndex,
    totalSteps,
    nextStep,
    prevStep,
    skipTutorial,
    finishTutorial,
    goToStep
  } = useTutorial();

  const [targetBounds, setTargetBounds] = useState<TargetBounds | null>(null);
  const [popoverStyle, setPopoverStyle] = useState<React.CSSProperties>({});
  const popoverRef = useRef<HTMLDivElement>(null);

  // Measure and locate target DOM element
  const updateTargetBounds = useCallback(() => {
    if (!currentStep || !currentStep.target || currentStep.target === 'center') {
      setTargetBounds(null);
      return;
    }

    // Attempt to locate target using data-tutorial attribute or element ID
    const element =
      document.querySelector(`[data-tutorial="${currentStep.target}"]`) ||
      document.getElementById(currentStep.target);

    if (element) {
      const rect = element.getBoundingClientRect();
      
      // Auto-scroll element into view if partially off-screen
      if (
        rect.top < 0 ||
        rect.bottom > window.innerHeight ||
        rect.left < 0 ||
        rect.right > window.innerWidth
      ) {
        element.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
      }

      setTargetBounds({
        top: rect.top,
        left: rect.left,
        width: rect.width,
        height: rect.height,
        right: rect.right,
        bottom: rect.bottom
      });
    } else {
      setTargetBounds(null);
    }
  }, [currentStep]);

  // Update position on change, scroll, or window resize
  useEffect(() => {
    if (!isActive) return;

    // Retry finding element with rAF in case of view transition delays
    let animationFrameId: number;
    const locate = () => {
      updateTargetBounds();
      animationFrameId = requestAnimationFrame(locate);
    };

    animationFrameId = requestAnimationFrame(locate);

    window.addEventListener('resize', updateTargetBounds);
    window.addEventListener('scroll', updateTargetBounds, true);

    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener('resize', updateTargetBounds);
      window.removeEventListener('scroll', updateTargetBounds, true);
    };
  }, [isActive, currentStep, updateTargetBounds]);

  // Calculate Popover Position relative to target bounds & viewport
  useEffect(() => {
    if (!isActive || !currentStep) return;

    const isMobile = window.innerWidth < 640;
    const popoverWidth = isMobile ? Math.min(window.innerWidth - 32, 360) : 380;
    const popoverHeight = 340; // Height adjusted to accommodate visual photo preview banner
    const padding = 12;

    if (!targetBounds || currentStep.position === 'center' || !currentStep.target) {
      // Center modal placement
      setPopoverStyle({
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
        position: 'fixed',
        width: `${popoverWidth}px`,
        maxWidth: '90vw'
      });
      return;
    }

    let top = 0;
    let left = 0;
    const position = currentStep.position || 'bottom';

    if (isMobile) {
      // Mobile fallback: position near top or bottom depending on element location
      if (targetBounds.top > window.innerHeight / 2) {
        top = Math.max(16, targetBounds.top - popoverHeight - 16);
      } else {
        top = Math.min(window.innerHeight - popoverHeight - 16, targetBounds.bottom + 16);
      }
      left = (window.innerWidth - popoverWidth) / 2;
    } else {
      // Desktop collision-aware positioning
      switch (position) {
        case 'top':
          top = targetBounds.top - popoverHeight - padding;
          left = targetBounds.left + targetBounds.width / 2 - popoverWidth / 2;
          break;

        case 'bottom':
          top = targetBounds.bottom + padding;
          left = targetBounds.left + targetBounds.width / 2 - popoverWidth / 2;
          break;

        case 'left':
          top = targetBounds.top + targetBounds.height / 2 - popoverHeight / 2;
          left = targetBounds.left - popoverWidth - padding;
          break;

        case 'right':
          top = targetBounds.top + targetBounds.height / 2 - popoverHeight / 2;
          left = targetBounds.right + padding;
          break;

        default:
          top = targetBounds.bottom + padding;
          left = targetBounds.left;
          break;
      }

      // Viewport Collision Checks & Constraining
      if (left < 16) left = 16;
      if (left + popoverWidth > window.innerWidth - 16) {
        left = window.innerWidth - popoverWidth - 16;
      }

      if (top < 16) {
        // Fallback to below element
        top = Math.min(targetBounds.bottom + padding, window.innerHeight - popoverHeight - 16);
      } else if (top + popoverHeight > window.innerHeight - 16) {
        // Fallback to above element
        top = Math.max(16, targetBounds.top - popoverHeight - padding);
      }
    }

    setPopoverStyle({
      top: `${top}px`,
      left: `${left}px`,
      position: 'fixed',
      width: `${popoverWidth}px`,
      zIndex: 9999
    });
  }, [isActive, currentStep, targetBounds]);

  if (!isActive || !currentStep) return null;

  const isLastStep = currentStepIndex === totalSteps - 1;
  const isFirstStep = currentStepIndex === 0;

  // Render SVG Cutout Mask
  const renderSpotlightMask = () => {
    if (!targetBounds) return null;

    const pad = 8;
    const cutoutX = targetBounds.left - pad;
    const cutoutY = targetBounds.top - pad;
    const cutoutW = targetBounds.width + pad * 2;
    const cutoutH = targetBounds.height + pad * 2;
    const rx = 12;

    return (
      <svg
        className="fixed inset-0 w-full h-full pointer-events-none z-50 transition-all duration-300 ease-out"
        style={{ width: '100vw', height: '100vh' }}
      >
        <defs>
          <mask id="tutorial-spotlight-mask">
            {/* White background fills screen */}
            <rect x="0" y="0" width="100%" height="100%" fill="white" />
            {/* Black rectangle cuts out spotlight hole */}
            <rect
              x={cutoutX}
              y={cutoutY}
              width={cutoutW}
              height={cutoutH}
              rx={rx}
              ry={rx}
              fill="black"
            />
          </mask>
        </defs>

        {/* Semi-transparent dark overlay covering entire screen with cutout */}
        <rect
          x="0"
          y="0"
          width="100%"
          height="100%"
          fill="rgba(3, 7, 18, 0.82)"
          mask="url(#tutorial-spotlight-mask)"
        />

        {/* Highlight Ring around Cutout */}
        <rect
          x={cutoutX}
          y={cutoutY}
          width={cutoutW}
          height={cutoutH}
          rx={rx}
          ry={rx}
          fill="none"
          stroke="#FAD258"
          strokeWidth="2"
          className="animate-pulse"
        />
      </svg>
    );
  };

  const renderStepIllustration = (type?: string) => {
    switch (type) {
      case 'welcome':
        return (
          <div className="w-full h-24 bg-gradient-to-br from-slate-950 via-slate-900 to-amber-950/40 rounded-xl border border-[#FAD258]/30 p-3 flex items-center justify-between overflow-hidden relative shadow-inner">
            <div className="space-y-1 z-10">
              <div className="flex items-center space-x-1.5 text-[#FAD258]">
                <Cpu className="w-4 h-4 animate-pulse" />
                <span className="text-[10px] font-mono font-extrabold uppercase tracking-widest">DOLE Telemetry V2</span>
              </div>
              <p className="text-xs font-black text-white">Plant Energy Monitor</p>
              <div className="flex items-center space-x-1.5 text-[9px] text-emerald-400 font-mono">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping inline-block" />
                <span>24/24 Feeders Online</span>
              </div>
            </div>
            <div className="w-24 h-18 bg-slate-900/90 rounded-lg border border-slate-700/80 p-2 text-[8px] font-mono space-y-0.5 text-slate-300 z-10 shrink-0">
              <div className="text-[#FAD258] font-bold">FEEDER #01</div>
              <div>Volt: 480.2 V</div>
              <div>Curr: 124.5 A</div>
              <div className="text-emerald-400 font-bold">kW: 103.4</div>
            </div>
            <div className="absolute -right-4 -bottom-4 w-28 h-28 bg-[#FAD258]/10 rounded-full blur-xl pointer-events-none" />
          </div>
        );

      case 'clock':
        return (
          <div className="w-full h-24 bg-slate-950 rounded-xl border border-emerald-500/30 p-2.5 flex items-center justify-around overflow-hidden relative">
            <div className="flex flex-col items-center">
              <div className="p-1.5 bg-emerald-500/20 text-emerald-400 rounded-xl mb-1">
                <Clock className="w-4 h-4 animate-spin" style={{ animationDuration: '8s' }} />
              </div>
              <span className="text-[9px] font-mono text-slate-400 uppercase">Manila Time</span>
              <span className="text-xs font-black text-emerald-400 font-mono">14:00:00 PST</span>
            </div>
            <div className="h-10 w-px bg-slate-800" />
            <div className="flex flex-col items-center">
              <span className="text-[9px] font-mono text-[#FAD258] uppercase">Active Slot</span>
              <span className="text-xs font-black text-white font-mono bg-slate-900 px-2 py-0.5 rounded border border-[#FAD258]/40 mt-0.5">
                1400 (2 PM)
              </span>
              <span className="text-[8px] text-emerald-400 font-bold mt-0.5">Timebox Open</span>
            </div>
          </div>
        );

      case 'kpi':
        return (
          <div className="w-full h-24 bg-slate-950 rounded-xl border border-slate-800 p-2 grid grid-cols-3 gap-2">
            <div className="bg-emerald-950/40 border border-emerald-500/30 rounded-lg p-1.5 flex flex-col justify-center items-center text-center">
              <span className="text-[8px] font-bold text-emerald-400 uppercase tracking-wider">Completed</span>
              <span className="text-sm font-extrabold text-white font-mono">18</span>
              <span className="text-[7px] text-emerald-300">Slots Logged</span>
            </div>
            <div className="bg-rose-950/40 border border-rose-500/30 rounded-lg p-1.5 flex flex-col justify-center items-center text-center">
              <span className="text-[8px] font-bold text-rose-400 uppercase tracking-wider">Missed</span>
              <span className="text-sm font-extrabold text-white font-mono">01</span>
              <span className="text-[7px] text-rose-300">Overdue</span>
            </div>
            <div className="bg-slate-900 border border-slate-700 rounded-lg p-1.5 flex flex-col justify-center items-center text-center">
              <span className="text-[8px] font-bold text-slate-400 uppercase tracking-wider">Pending</span>
              <span className="text-sm font-extrabold text-white font-mono">05</span>
              <span className="text-[7px] text-slate-400">Upcoming</span>
            </div>
          </div>
        );

      case 'grid':
        return (
          <div className="w-full h-24 bg-slate-950 rounded-xl border border-slate-800 p-2 flex flex-col justify-between">
            <div className="flex items-center justify-between text-[9px] font-mono text-slate-400 border-b border-slate-800 pb-1">
              <span>0100 - 2400 LOGGING MATRIX</span>
              <span className="text-[#FAD258] font-bold">24 HOURLY SLOTS</span>
            </div>
            <div className="grid grid-cols-6 gap-1">
              {['0800', '0900', '1000', '1100', '1200', '1300'].map((slot, i) => (
                <div
                  key={slot}
                  className={`py-1 rounded text-center text-[8px] font-mono font-bold border ${
                    i < 4
                      ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-400'
                      : i === 4
                      ? 'bg-sky-950/80 border-sky-400 text-sky-300 animate-pulse'
                      : 'bg-slate-900 border-slate-800 text-slate-500'
                  }`}
                >
                  {slot}
                </div>
              ))}
            </div>
          </div>
        );

      case 'scan':
        return (
          <div className="w-full h-24 bg-slate-950 rounded-xl border border-sky-500/30 p-2 flex items-center justify-between relative overflow-hidden">
            <div className="flex items-center space-x-2 z-10">
              <div className="p-2 bg-sky-500/20 text-sky-400 rounded-xl border border-sky-500/40">
                <Camera className="w-4 h-4" />
              </div>
              <div className="space-y-0.5">
                <span className="text-xs font-black text-white">52-Field OCR Scanner</span>
                <p className="text-[9px] text-slate-400">Perspective Crop & AI Fallback</p>
                <div className="inline-flex items-center px-1.5 py-0.5 rounded text-[8px] font-bold bg-sky-900/60 text-sky-300 border border-sky-500/30">
                  Accuracy: 99.4%
                </div>
              </div>
            </div>
            <div className="w-16 h-16 bg-slate-900 rounded-lg border-2 border-dashed border-emerald-400/80 flex flex-col items-center justify-center p-1 text-[7px] font-mono text-emerald-400 z-10">
              <div className="w-full h-0.5 bg-emerald-400 animate-pulse mb-1" />
              <span>SCANNING</span>
              <span>52 FIELDS</span>
            </div>
          </div>
        );

      case 'records':
        return (
          <div className="w-full h-24 bg-slate-950 rounded-xl border border-slate-800 p-2 flex flex-col justify-between">
            <div className="flex items-center justify-between text-[9px] text-slate-300 font-bold border-b border-slate-800 pb-1">
              <div className="flex items-center space-x-1">
                <FileText className="w-3.5 h-3.5 text-[#FAD258]" />
                <span>Central Log Archive</span>
              </div>
              <div className="flex items-center space-x-1">
                <span className="px-1.5 py-0.5 rounded bg-emerald-950 text-emerald-400 text-[8px] border border-emerald-500/30">PDF</span>
                <span className="px-1.5 py-0.5 rounded bg-emerald-950 text-emerald-400 text-[8px] border border-emerald-500/30">Excel</span>
              </div>
            </div>
            <div className="space-y-1 text-[8px] font-mono text-slate-300">
              <div className="flex justify-between p-1 bg-slate-900 rounded border border-slate-800">
                <span>2026-08-02 | Slot 0800</span>
                <span className="text-emerald-400 font-bold">VERIFIED</span>
              </div>
              <div className="flex justify-between p-1 bg-slate-900 rounded border border-slate-800">
                <span>2026-08-02 | Slot 0900</span>
                <span className="text-emerald-400 font-bold">VERIFIED</span>
              </div>
            </div>
          </div>
        );

      case 'analytics':
        return (
          <div className="w-full h-24 bg-slate-950 rounded-xl border border-indigo-500/30 p-2 flex flex-col justify-between">
            <div className="flex items-center justify-between text-[9px] font-bold text-slate-300">
              <div className="flex items-center space-x-1 text-indigo-400">
                <BarChart3 className="w-3.5 h-3.5" />
                <span>Power Demand Curve (kW)</span>
              </div>
              <span className="text-[8px] font-mono text-emerald-400">Peak: 1,420 kW</span>
            </div>
            <div className="w-full h-12 flex items-end justify-between gap-1 px-1">
              {[40, 65, 80, 55, 90, 75, 100, 85, 60].map((val, idx) => (
                <div key={idx} className="flex-1 bg-slate-900 rounded-t relative overflow-hidden h-full flex items-end">
                  <div
                    style={{ height: `${val}%` }}
                    className="w-full bg-gradient-to-t from-indigo-600 to-[#FAD258] rounded-t transition-all"
                  />
                </div>
              ))}
            </div>
          </div>
        );

      case 'operators':
        return (
          <div className="w-full h-24 bg-slate-950 rounded-xl border border-slate-800 p-2 flex flex-col justify-between">
            <div className="flex items-center justify-between text-[9px] font-bold text-slate-300">
              <div className="flex items-center space-x-1 text-amber-400">
                <Users className="w-3.5 h-3.5" />
                <span>Shift Operator Roster</span>
              </div>
              <span className="text-[7px] bg-amber-500/20 text-amber-300 px-1 py-0.5 rounded border border-amber-500/30">Supervisor Only</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <div className="p-1 bg-slate-900 rounded border border-slate-800 flex items-center space-x-1.5">
                <div className="w-4 h-4 rounded-full bg-emerald-500/20 text-emerald-400 text-[8px] font-bold flex items-center justify-center">JD</div>
                <div className="text-[8px] leading-tight">
                  <div className="font-bold text-white">Juan Dela Cruz</div>
                  <div className="text-[7px] text-emerald-400">Morning Shift</div>
                </div>
              </div>
              <div className="p-1 bg-slate-900 rounded border border-slate-800 flex items-center space-x-1.5">
                <div className="w-4 h-4 rounded-full bg-amber-500/20 text-amber-400 text-[8px] font-bold flex items-center justify-center">AS</div>
                <div className="text-[8px] leading-tight">
                  <div className="font-bold text-white">Alex Santos</div>
                  <div className="text-[7px] text-amber-400">Night Shift</div>
                </div>
              </div>
            </div>
          </div>
        );

      case 'logs':
        return (
          <div className="w-full h-24 bg-slate-950 rounded-xl border border-slate-800 p-2 flex flex-col justify-between">
            <div className="flex items-center justify-between text-[9px] font-bold text-slate-300">
              <div className="flex items-center space-x-1 text-emerald-400">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Immutable Security Audit Log</span>
              </div>
              <span className="text-[8px] font-mono text-slate-400">Real-Time Sync</span>
            </div>
            <div className="space-y-1 text-[8px] font-mono">
              <div className="p-1 bg-slate-900 rounded border border-slate-800 text-slate-300 flex justify-between">
                <span>[14:05] OPERATOR_LOGIN</span>
                <span className="text-emerald-400">AUTH OK</span>
              </div>
              <div className="p-1 bg-slate-900 rounded border border-slate-800 text-slate-300 flex justify-between">
                <span>[14:10] READING_SUBMITTED #0800</span>
                <span className="text-sky-400">OCR LOGGED</span>
              </div>
            </div>
          </div>
        );

      case 'settings':
        return (
          <div className="w-full h-24 bg-slate-950 rounded-xl border border-slate-800 p-2 flex flex-col justify-between">
            <div className="flex items-center justify-between text-[9px] font-bold text-slate-300">
              <div className="flex items-center space-x-1 text-[#FAD258]">
                <Settings className="w-3.5 h-3.5" />
                <span>Timebox & System Config</span>
              </div>
              <span className="text-[8px] text-emerald-400 font-mono">Synced</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5 text-[8px]">
              <div className="p-1 bg-slate-900 rounded border border-slate-800">
                <div className="text-slate-400">Grace Window:</div>
                <div className="font-bold text-white">15 Minutes</div>
              </div>
              <div className="p-1 bg-slate-900 rounded border border-slate-800">
                <div className="text-slate-400">Clock Format:</div>
                <div className="font-bold text-[#FAD258]">12-Hour / 24-Hour</div>
              </div>
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="relative z-50">
      {/* 1. Backdrop Overlay */}
      {targetBounds ? (
        renderSpotlightMask()
      ) : (
        <div className="fixed inset-0 bg-slate-950/85 backdrop-blur-sm z-50 transition-opacity duration-300" />
      )}

      {/* 2. Interactive Tooltip Popover Box */}
      <div
        ref={popoverRef}
        style={popoverStyle}
        className="z-[10000] bg-slate-900 border-2 border-[#FAD258]/60 text-white rounded-2xl shadow-2xl p-5 flex flex-col space-y-4 animate-in fade-in zoom-in-95 duration-200"
      >
        {/* Header Row */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center space-x-2">
            <div className="p-1.5 bg-[#FAD258]/20 text-[#FAD258] rounded-lg border border-[#FAD258]/40 shrink-0">
              <Zap className="w-4 h-4" />
            </div>
            <div>
              {currentStep.badge && (
                <span className="inline-block px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-[#FAD258]/20 text-[#FAD258] border border-[#FAD258]/30 mb-0.5">
                  {currentStep.badge}
                </span>
              )}
              <h3 className="text-sm font-extrabold text-white tracking-tight leading-snug">
                {currentStep.title}
              </h3>
            </div>
          </div>

          <button
            onClick={skipTutorial}
            className="p-1 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors cursor-pointer shrink-0"
            title="Skip Tutorial"
            aria-label="Skip Tutorial"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Visual Preview Illustration Banner */}
        {renderStepIllustration(currentStep.previewType)}

        {/* Content Body */}
        <div className="text-xs text-slate-300 leading-relaxed font-sans space-y-2">
          <p>{currentStep.description}</p>
          {currentStep.actionHint && (
            <div className="p-2 bg-slate-950/80 rounded-xl border border-slate-800 text-[11px] text-[#FAD258] font-mono flex items-center space-x-1.5">
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>{currentStep.actionHint}</span>
            </div>
          )}
        </div>

        {/* Step Indicators & Action Controls */}
        <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between gap-2">
          {/* Step Dots & Count */}
          <div className="flex items-center space-x-2">
            <span className="text-[11px] font-mono font-bold text-slate-400">
              {currentStepIndex + 1} / {totalSteps}
            </span>
            <div className="flex items-center space-x-1">
              {Array.from({ length: totalSteps }).map((_, idx) => (
                <button
                  key={idx}
                  onClick={() => goToStep(idx)}
                  className={`h-1.5 rounded-full transition-all cursor-pointer ${
                    idx === currentStepIndex
                      ? 'w-5 bg-[#FAD258]'
                      : idx < currentStepIndex
                      ? 'w-1.5 bg-emerald-500'
                      : 'w-1.5 bg-slate-700 hover:bg-slate-600'
                  }`}
                  title={`Go to Step ${idx + 1}`}
                />
              ))}
            </div>
          </div>

          {/* Navigation Buttons */}
          <div className="flex items-center space-x-2 shrink-0">
            {!isFirstStep && (
              <button
                onClick={prevStep}
                className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold transition-colors cursor-pointer flex items-center space-x-1"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
            )}

            {isLastStep ? (
              <button
                onClick={finishTutorial}
                className="px-4 py-1.5 rounded-xl bg-[#FAD258] hover:bg-[#FBDC79] text-slate-950 text-xs font-extrabold shadow-md shadow-[#FAD258]/20 transition-all cursor-pointer flex items-center space-x-1"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Finish</span>
              </button>
            ) : (
              <button
                onClick={nextStep}
                className="px-4 py-1.5 rounded-xl bg-[#FAD258] hover:bg-[#FBDC79] text-slate-950 text-xs font-extrabold shadow-md shadow-[#FAD258]/20 transition-all cursor-pointer flex items-center space-x-1"
              >
                <span>Next</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
