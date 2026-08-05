/**
 * DOLE ENERGY MONITORING LOG SCANNER
 * Guided Interactive Tutorial Step Dataset (Covers All App Features)
 */

import { TutorialStep } from '../types/tutorial';

export const TUTORIAL_STEPS: TutorialStep[] = [
  {
    id: 'welcome',
    title: 'Welcome to DOLE Energy Monitoring Log Scanner!',
    description: 'This application automates plant power telemetry monitoring, 24-hour slot tracking, 52-field OCR log sheet scanning, and supervisor compliance auditing.',
    position: 'center',
    badge: 'Overview',
    actionHint: 'Click Next to explore every feature step-by-step.',
    previewType: 'welcome'
  },
  {
    id: 'live-clock',
    title: '1. Live Manila Shift Clock & Date Keeper',
    description: 'Monitors the official Manila operational date and real-time clock. Hourly logging timeboxes (0100-2400) automatically sync with this time keeper.',
    target: 'live-clock',
    targetView: 'dashboard',
    position: 'bottom',
    badge: 'Shift Time',
    previewType: 'clock'
  },
  {
    id: 'dashboard-summary',
    title: '2. Operational Dashboard & Shift KPIs',
    description: 'Provides instant visibility into Completed (green), Missed (red), and Pending (slate) hourly logging slots for the current operational shift.',
    target: 'dashboard-summary',
    targetView: 'dashboard',
    position: 'bottom',
    badge: 'KPI Status',
    previewType: 'kpi'
  },
  {
    id: 'hourly-grid',
    title: '3. 24-Hour Operational Logging Grid',
    description: 'Displays all 24 hourly slot boxes (0100 to 2400). Click any open slot (Blue) to capture log sheet photos or view locked entries.',
    target: 'hourly-grid',
    targetView: 'dashboard',
    position: 'top',
    badge: 'Logging Grid',
    previewType: 'grid'
  },
  {
    id: 'nav-scan',
    title: '4. Image Capture & 52-Field OCR Scanner',
    description: 'Upload physical log sheet monitor photos. The intelligent OCR engine automatically extracts readings for 52 feeder channels with perspective crop & AI fallback.',
    target: 'nav-scan',
    targetView: 'scan',
    position: 'right',
    badge: 'OCR Workflow',
    previewType: 'scan'
  },
  {
    id: 'nav-records',
    title: '5. Shared Records Database & Export Center',
    description: 'Access the central database of all submitted energy logs. Filter by date/shift, inspect 52 feeder fields, and export official reports to PDF or Excel.',
    target: 'nav-records',
    targetView: 'records',
    position: 'right',
    badge: 'Data Archive',
    previewType: 'records'
  },
  {
    id: 'nav-analytics',
    title: '6. Visual Analytics & Power Demand Trends',
    description: 'Analyze power consumption curves, compare feeder usage across shifts, and identify peak load windows using interactive graphs.',
    target: 'nav-analytics',
    targetView: 'analytics',
    position: 'right',
    badge: 'Visual Insights',
    previewType: 'analytics'
  },
  {
    id: 'nav-supervisor-operators',
    title: '7. Operator Roster & Account Management',
    description: 'Supervisors can manage plant operators, create new user profiles, assign shift schedules (Morning/Night), and toggle account authorization.',
    target: 'nav-supervisor_operators',
    targetView: 'supervisor_operators',
    roles: ['supervisor'],
    position: 'right',
    badge: 'Supervisor Tool',
    previewType: 'operators'
  },
  {
    id: 'nav-supervisor-logs',
    title: '8. Immutable Audit Trail & Activity Logs',
    description: 'Tracks every user action including authentication events, reading submissions, field corrections, and system changes with timestamped audit logs.',
    target: 'nav-supervisor_logs',
    targetView: 'supervisor_logs',
    roles: ['supervisor'],
    position: 'right',
    badge: 'Audit & Compliance',
    previewType: 'logs'
  },
  {
    id: 'nav-supervisor-settings',
    title: '9. System Configuration & Timebox Settings',
    description: 'Configure system grace period windows (10-30 mins), 12h/24h time display formats, feeder tag names, and supervisor security credentials.',
    target: 'nav-supervisor_settings',
    targetView: 'supervisor_settings',
    roles: ['supervisor'],
    position: 'right',
    badge: 'System Admin',
    previewType: 'settings'
  },
  {
    id: 'help-tour-btn',
    title: '10. Replay Guided Tutorial Anytime',
    description: 'You have completed the full tour! Click this "Guide" button in the top header whenever you want to replay the interactive tutorial.',
    target: 'help-tour-btn',
    targetView: 'dashboard',
    position: 'bottom',
    badge: 'Pro Tip',
    previewType: 'welcome'
  }
];
