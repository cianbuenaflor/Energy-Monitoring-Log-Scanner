/**
 * DOLE ENERGY MONITORING LOG SCANNER
 * Main Application Routing & State Manager
 */

import React, { useState, useEffect } from 'react';
import {
  UserProfile,
  SlotHour,
  EnergyReadingRecord,
  FieldOcrResult,
  CornerPoints
} from './types/energy';
import { MockDb } from './data/mockDb';
import { getManilaOperationalDate, getManilaNow } from './services/timeService';
import { ocrManager } from './services/ocr/ocrManager';
import { logActivity } from './services/activityLogger';
import { CheckCircle2, X } from 'lucide-react';

// Pages & View Components
import { LoginPage } from './pages/LoginPage';
import { Header } from './components/common/Header';
import { Sidebar } from './components/common/Sidebar';
import { DashboardSummary } from './components/dashboard/DashboardSummary';
import { HourlyGrid } from './components/dashboard/HourlyGrid';
import { ImageUploader } from './components/scan/ImageUploader';
import { OcrProgress } from './components/scan/OcrProgress';
import { OcrReviewScreen } from './components/scan/OcrReviewScreen';
import { RecordsPage } from './pages/RecordsPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { OperatorManagement } from './components/supervisor/OperatorManagement';
import { OcrCalibration } from './components/supervisor/OcrCalibration';
import { OcrBenchmarkSuite } from './components/supervisor/OcrBenchmarkSuite';
import { ActivityLogsView } from './components/supervisor/ActivityLogsView';
import { SystemSettingsView } from './components/supervisor/SystemSettingsView';
import { ReadingDetailModal } from './components/records/ReadingDetailModal';
import { TutorialProvider } from './context/TutorialContext';
import { OnboardingTutorialOverlay } from './components/common/OnboardingTutorialOverlay';

export function App() {
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(() => MockDb.getCurrentUser());
  const [currentView, setCurrentView] = useState<string>('dashboard');
  const [operationalDate, setOperationalDate] = useState<string>(getManilaOperationalDate());
  const [manilaNow, setManilaNow] = useState<Date>(getManilaNow());

  // Welcome Toast Notification
  const [welcomeToast, setWelcomeToast] = useState<string | null>(null);

  // Mobile Drawer Sidebar state
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState<boolean>(false);

  // Collapsible Sidebar State (persisted per session)
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(() => {
    return localStorage.getItem('dole_sidebar_collapsed') === 'true';
  });

  const handleToggleSidebar = () => {
    setIsSidebarCollapsed(prev => {
      const next = !prev;
      localStorage.setItem('dole_sidebar_collapsed', String(next));
      return next;
    });
  };

  // Slot Selection & OCR State
  const [selectedSlot, setSelectedSlot] = useState<SlotHour | null>('0800');
  const [scanStep, setScanStep] = useState<'upload' | 'perspective' | 'review'>('upload');
  const [selectedImageSrc, setSelectedImageSrc] = useState<string | null>(null);
  const [ocrProgress, setOcrProgress] = useState<number>(0);
  const [ocrStepText, setOcrStepText] = useState<string>('');
  const [isOcrProcessing, setIsOcrProcessing] = useState<boolean>(false);
  const [ocrFieldResults, setOcrFieldResults] = useState<Record<string, FieldOcrResult> | null>(null);

  // Database records state
  const [readings, setReadings] = useState<EnergyReadingRecord[]>(() => MockDb.getReadings());

  // Reading Detail Inspection Modal state
  const [selectedRecordForDetail, setSelectedRecordForDetail] = useState<EnergyReadingRecord | null>(null);

  // Real-time synchronization effect (Polling + BroadcastChannel + Window Events)
  useEffect(() => {
    const fetchLatestReadings = async () => {
      try {
        const res = await fetch('/api/db/readings');
        if (res.ok) {
          const freshReadings: EnergyReadingRecord[] = await res.json();
          if (Array.isArray(freshReadings)) {
            MockDb.mergeAndSaveReadings(freshReadings);
          }
        }
      } catch (e) {
        console.warn('Sync readings notice:', e);
      } finally {
        const allReadings = MockDb.getReadings();
        setReadings(prev => {
          if (prev.length !== allReadings.length || JSON.stringify(prev) !== JSON.stringify(allReadings)) {
            return allReadings;
          }
          return prev;
        });
      }
    };

    const fetchLatestSettings = async () => {
      try {
        const res = await fetch('/api/db/settings');
        if (res.ok) {
          const freshSettings = await res.json();
          if (freshSettings && typeof freshSettings === 'object' && typeof freshSettings.timeboxWindowMinutes === 'number') {
            const current = MockDb.getSettings();
            if (JSON.stringify(current) !== JSON.stringify(freshSettings)) {
              localStorage.setItem('dole_energy_settings_v2', JSON.stringify(freshSettings));
            }
          }
        }
      } catch (e) {
        console.warn('Sync settings notice:', e);
      }
    };

    // 1. Fetch on mount / sync
    MockDb.syncFromServer().then(() => {
      fetchLatestReadings();
      fetchLatestSettings();
    });

    // 2. Poll server every 2 seconds for real-time synchronization across accounts
    const syncInterval = setInterval(() => {
      fetchLatestReadings();
      fetchLatestSettings();
    }, 2000);

    // 3. Multi-tab BroadcastChannel listener for instant same-browser updates
    let channel: BroadcastChannel | null = null;
    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      channel = new BroadcastChannel('dole_energy_realtime_sync');
      channel.onmessage = () => {
        fetchLatestReadings();
        fetchLatestSettings();
      };
    }

    // 4. Custom Event listener for intra-app state triggers
    const handleCustomSyncEvent = () => {
      fetchLatestReadings();
      fetchLatestSettings();
    };
    window.addEventListener('dole_energy_realtime_event', handleCustomSyncEvent);

    return () => {
      clearInterval(syncInterval);
      if (channel) channel.close();
      window.removeEventListener('dole_energy_realtime_event', handleCustomSyncEvent);
    };
  }, []);

  // Live timer tick for countdowns
  useEffect(() => {
    const timer = setInterval(() => {
      setManilaNow(getManilaNow());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Auto dismiss welcome toast
  useEffect(() => {
    if (welcomeToast) {
      const toastTimer = setTimeout(() => {
        setWelcomeToast(null);
      }, 5000);
      return () => clearTimeout(toastTimer);
    }
  }, [welcomeToast]);

  const refreshReadings = () => {
    setReadings(MockDb.getReadings());
  };

  const handleLogin = (user: UserProfile) => {
    MockDb.setCurrentUser(user);
    setCurrentUser(user);
    setCurrentView('dashboard');

    const msg = user.role === 'supervisor'
      ? 'Signed in successfully! Welcome, Plant Supervisor!'
      : `Signed in successfully! Welcome, ${user.full_name}!`;
    setWelcomeToast(msg);
  };

  const handleLogout = () => {
    if (currentUser) {
      logActivity(currentUser.id, currentUser.full_name, 'USER_LOGOUT', 'AUTH');
    }
    MockDb.setCurrentUser(null);
    setCurrentUser(null);
  };

  // Slot clicked on Dashboard Grid
  const handleSelectSlot = (slot: SlotHour) => {
    // Check if slot has ALREADY BEEN RECORDED for this operational date
    const existingRecord = readings.find(
      r => r.operational_date === operationalDate && r.slot_hour === slot && r.status === 'completed'
    );

    if (existingRecord) {
      // Slot is already completed/recorded
      setSelectedRecordForDetail(existingRecord);
      return;
    }

    if (currentUser?.role === 'supervisor') {
      alert(`As a Supervisor, you can inspect recorded time entries. No submission exists for slot ${slot} on ${operationalDate} yet.`);
      return;
    }

    setSelectedSlot(slot);
    setScanStep('upload');
    setSelectedImageSrc(null);
    setOcrFieldResults(null);
    setCurrentView('scan');
  };

  // Default calibrated corners from system template
  const DEFAULT_CALIBRATED_CORNERS: CornerPoints = {
    topLeft: { x: 0, y: 0 },
    topRight: { x: 100, y: 0 },
    bottomRight: { x: 100, y: 100 },
    bottomLeft: { x: 0, y: 100 }
  };

  const [isAiFallbackUsed, setIsAiFallbackUsed] = useState(false);

  // Confirm perspective corners & execute 52-field extraction
  const handleConfirmPerspective = async (overrideImageSrc?: string, corners: CornerPoints = DEFAULT_CALIBRATED_CORNERS) => {
    const imgSrc = overrideImageSrc || selectedImageSrc;
    if (!imgSrc) return;

    setIsOcrProcessing(true);
    setOcrProgress(10);
    setOcrStepText('Reading document...');

    try {
      const activeTemplate = MockDb.getActiveTemplate();

      const { fieldResults, isAiFallbackUsed: aiUsed } = await ocrManager.processMonitorImage(
        imgSrc,
        activeTemplate,
        corners,
        (progress, step) => {
          setOcrProgress(progress);
          setOcrStepText(step);
        }
      );

      setOcrFieldResults(fieldResults);
      setIsAiFallbackUsed(aiUsed);
      setScanStep('review');
    } catch (e) {
      console.error('OCR Extraction error', e);
      alert('OCR extraction encountered an error. Please try again or inspect image clarity.');
    } finally {
      setIsOcrProcessing(false);
    }
  };

  // Image file selected or captured via live guided camera
  const handleImageSelected = (fileOrSrc: File | string) => {
    if (typeof fileOrSrc === 'string') {
      setSelectedImageSrc(fileOrSrc);
      handleConfirmPerspective(fileOrSrc);
    } else {
      const reader = new FileReader();
      reader.onload = (e) => {
        const srcStr = e.target?.result as string;
        setSelectedImageSrc(srcStr);
        handleConfirmPerspective(srcStr);
      };
      reader.readAsDataURL(fileOrSrc);
    }
  };

  // Final Submit Handler
  const handleSaveReading = async (
    approvedValues: Record<string, number>,
    correctedFields: string[],
    processingMethod: 'Local OCR' | 'AI OCR' | 'Manual Entry' = 'Local OCR'
  ) => {
    if (!currentUser || !selectedSlot) return;

    const newRecord: EnergyReadingRecord = {
      id: `rec_${Date.now()}`,
      operational_date: operationalDate,
      slot_hour: selectedSlot,
      status: 'completed',
      submitted_by: currentUser.id,
      operator_name_snapshot: currentUser.full_name,
      shift_snapshot: currentUser.assigned_shift,
      source_image_url: selectedImageSrc || undefined,
      approved_values_json: approvedValues,
      corrected_fields_json: correctedFields,
      submitted_at: new Date().toISOString()
    };

    // 1. Immediate optimistic update of React state for instantaneous Dashboard update
    setReadings(prev => {
      const filtered = prev.filter(r => !(r.operational_date === newRecord.operational_date && r.slot_hour === newRecord.slot_hour));
      return [newRecord, ...filtered];
    });

    // 2. Persist in DB / LocalStorage asynchronously
    await MockDb.saveReading(newRecord);

    logActivity(
      currentUser.id,
      currentUser.full_name,
      'READING_SUBMITTED',
      'ENERGY_READING',
      {
        slot: selectedSlot,
        date: operationalDate,
        correctedCount: correctedFields.length
      },
      processingMethod,
      'Success'
    );

    // 3. User feedback via toast notification
    setWelcomeToast(`Slot ${selectedSlot} successfully recorded & locked for ${operationalDate}!`);
    setTimeout(() => {
      setWelcomeToast(null);
    }, 5000);

    // 4. Return to dashboard
    setCurrentView('dashboard');
  };

  if (!currentUser) {
    return <LoginPage onLoginSuccess={handleLogin} />;
  }

  // Get completed slots for selected date
  const completedSlots = new Set<SlotHour>();
  readings.forEach(r => {
    if (r.operational_date === operationalDate && r.status === 'completed') {
      completedSlots.add(r.slot_hour);
    }
  });

  return (
    <TutorialProvider
      userRole={currentUser.role}
      currentView={currentView}
      onNavigate={setCurrentView}
    >
      <div className="h-screen max-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans overflow-hidden relative">

        {/* Welcome Toast Notification */}
        {welcomeToast && (
          <div className="fixed top-4 right-4 z-50 bg-slate-900 border border-emerald-500/40 text-emerald-200 px-4 py-3 rounded-2xl shadow-2xl flex items-center space-x-3 animate-in fade-in slide-in-from-top-4">
            <div className="p-1.5 bg-emerald-500/20 rounded-xl text-emerald-400">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div className="text-xs font-bold font-sans pr-2">
              {welcomeToast}
            </div>
            <button
              onClick={() => setWelcomeToast(null)}
              className="p-1 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Top Navigation Bar */}
        <Header
          user={currentUser}
          onLogout={handleLogout}
          onOpenActiveSlot={handleSelectSlot}
          onToggleMobileSidebar={() => setIsMobileSidebarOpen(prev => !prev)}
        />

        <div className="flex-1 flex min-h-0 overflow-hidden relative">

          {/* Sidebar Navigation */}
          <Sidebar
            currentView={currentView}
            onNavigate={setCurrentView}
            userRole={currentUser.role}
            isCollapsed={isSidebarCollapsed}
            onToggleCollapse={handleToggleSidebar}
            isMobileOpen={isMobileSidebarOpen}
            onCloseMobile={() => setIsMobileSidebarOpen(false)}
          />

          {/* Main Content Area */}
          <main className="flex-1 overflow-y-auto p-3 sm:p-5 md:p-6 space-y-6 w-full max-w-full">

            {/* DASHBOARD VIEW */}
            {currentView === 'dashboard' && (
              <div className="space-y-6">
                <DashboardSummary
                  operationalDate={operationalDate}
                  onDateChange={setOperationalDate}
                  user={currentUser}
                  readings={readings}
                />

                <HourlyGrid
                  operationalDate={operationalDate}
                  completedSlots={completedSlots}
                  readings={readings}
                  onSelectSlot={handleSelectSlot}
                  manilaNow={manilaNow}
                />
              </div>
            )}

            {/* SCAN / CAMERA WORKFLOW VIEW */}
            {currentView === 'scan' && (
              <div className="space-y-6">
                
                {scanStep === 'upload' && (
                  <ImageUploader
                    onImageSelected={handleImageSelected}
                    selectedImageSrc={selectedImageSrc || undefined}
                    onResetImage={() => setSelectedImageSrc(null)}
                  />
                )}

                {scanStep === 'review' && selectedSlot && ocrFieldResults && (
                  <OcrReviewScreen
                    slot={selectedSlot}
                    operationalDate={operationalDate}
                    user={currentUser}
                    monitorImageSrc={selectedImageSrc || ''}
                    fieldResults={ocrFieldResults}
                    isAiFallbackUsed={isAiFallbackUsed}
                    onSaveReading={handleSaveReading}
                    onCancel={() => setCurrentView('dashboard')}
                  />
                )}

                {/* OCR Loading Overlay */}
                {isOcrProcessing && (
                  <OcrProgress
                    progress={ocrProgress}
                    currentStep={ocrStepText}
                  />
                )}
              </div>
            )}

            {/* SUBMITTED RECORDS LOG VIEW */}
            {currentView === 'records' && (
              <RecordsPage user={currentUser} readings={readings} />
            )}

            {/* GRAPHIC ANALYTICS VIEW */}
            {currentView === 'analytics' && (
              <AnalyticsPage user={currentUser} readings={readings} />
            )}

            {/* SUPERVISOR: OPERATOR MANAGEMENT */}
            {currentView === 'supervisor_operators' && currentUser.role === 'supervisor' && (
              <OperatorManagement currentUser={currentUser} shifts={MockDb.getShifts()} />
            )}

            {/* SUPERVISOR: AUDIT ACTIVITY LOGS */}
            {currentView === 'supervisor_logs' && currentUser.role === 'supervisor' && (
              <ActivityLogsView />
            )}

            {/* SUPERVISOR: SYSTEM SETTINGS */}
            {currentView === 'supervisor_settings' && currentUser.role === 'supervisor' && (
              <SystemSettingsView />
            )}

          </main>
        </div>

        {/* Reading Detail Inspection Modal */}
        {selectedRecordForDetail && (
          <ReadingDetailModal
            record={selectedRecordForDetail}
            isSupervisor={currentUser.role === 'supervisor'}
            onSaveRecord={(updated) => {
              MockDb.saveReading(updated);
              setSelectedRecordForDetail(null);
              refreshReadings();
            }}
            onDeleteRecord={(toDelete) => {
              if (confirm('Are you sure you want to delete this recorded reading?')) {
                MockDb.deleteReading(toDelete.id);
                setSelectedRecordForDetail(null);
                refreshReadings();
              }
            }}
            onClose={() => setSelectedRecordForDetail(null)}
          />
        )}

        {/* Interactive Onboarding Tutorial Overlay */}
        <OnboardingTutorialOverlay />

      </div>
    </TutorialProvider>
  );
}
export default App;
