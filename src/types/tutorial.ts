/**
 * DOLE ENERGY MONITORING LOG SCANNER
 * Onboarding Tutorial Data Types & Interfaces
 */

export type TooltipPosition = 'top' | 'bottom' | 'left' | 'right' | 'center';

export interface TutorialStep {
  id: string;
  title: string;
  description: string;
  /**
   * Selector attribute value, matched against [data-tutorial="target"]
   * If 'center' or undefined, renders as a modal centered on the screen.
   */
  target?: string;
  /**
   * Preferred tooltip position relative to target element
   */
  position?: TooltipPosition;
  /**
   * Target view required for this step. If specified, the app will switch to this view.
   */
  targetView?: string;
  /**
   * User roles allowed to see this step (default: ['operator', 'supervisor'])
   */
  roles?: ('operator' | 'supervisor')[];
  /**
   * Optional action hint text (e.g. "Click Next to proceed" or "Try clicking an open slot")
   */
  actionHint?: string;
  /**
   * Optional badge label (e.g. "Core Feature", "Supervisor Tool")
   */
  badge?: string;
  /**
   * Preview illustration type for visual step feedback
   */
  previewType?: 'welcome' | 'clock' | 'kpi' | 'grid' | 'scan' | 'records' | 'analytics' | 'operators' | 'logs' | 'settings';
}

export interface TutorialState {
  currentStepIndex: number;
  isActive: boolean;
  isCompleted: boolean;
  hasSeenTutorial: boolean;
}

export interface TargetBounds {
  top: number;
  left: number;
  width: number;
  height: number;
  right: number;
  bottom: number;
}
