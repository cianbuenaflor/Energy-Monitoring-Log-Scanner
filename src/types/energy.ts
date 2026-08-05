/**
 * DOLE ENERGY MONITORING LOG SCANNER
 * Core Type Definitions & Data Structures
 */

export type UserRole = 'supervisor' | 'operator';

export interface UserProfile {
  id: string;
  username: string;
  full_name: string;
  role: UserRole;
  assigned_shift: string; // e.g. 'Shift A (07:00 - 15:00)'
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ShiftConfig {
  id: string;
  name: string; // 'Shift A', 'Shift B', 'Shift C'
  start_time: string; // '07:00'
  end_time: string;   // '15:00'
  description?: string;
  is_active: boolean;
}

// 24 Hourly slots: '0100', '0200', ..., '2400'
export type SlotHour =
  | '0100' | '0200' | '0300' | '0400' | '0500' | '0600'
  | '0700' | '0800' | '0900' | '1000' | '1100' | '1200'
  | '1300' | '1400' | '1500' | '1600' | '1700' | '1800'
  | '1900' | '2000' | '2100' | '2200' | '2300' | '2400';

export type ReadingStatus = 'completed' | 'missed' | 'upcoming' | 'active';

export interface FieldOcrResult {
  field_key: string;            // e.g. 'main_voltage_vab', 'feeder_1_active_power_kw'
  label: string;                // e.g. 'Main Voltage Vab'
  section: 'main' | 'feeders_1_4' | 'feeders_5_8' | 'feeders_9_12';
  equipment: string;            // 'Main', 'Feeder 1', ..., 'Feeder 12'
  param_type: 'voltage_vab' | 'current_a1' | 'active_power_kw' | 'frequency_hz' | 'energy_kwh';
  unit: 'V' | 'A' | 'kW' | 'Hz' | 'kWh';
  value: number | null;
  raw_text: string;
  confidence: number;           // 0 to 100
  manually_corrected: boolean;
  ai_enhanced?: boolean;
  crop_data_url?: string;       // Small crop thumbnail base64
}

export interface MainReadings {
  voltage_vab: FieldOcrResult;
  current_a1: FieldOcrResult;
  active_power_kw: FieldOcrResult;
  frequency_hz: FieldOcrResult;
}

export interface FeederReading {
  feeder_number: number;
  voltage_vab: FieldOcrResult;
  current_a1: FieldOcrResult;
  active_power_kw: FieldOcrResult;
  energy_kwh: FieldOcrResult;
}

export interface OcrDataStructure {
  main: MainReadings;
  feeders: FeederReading[]; // 1 to 12
}

export interface EnergyReadingRecord {
  id: string;
  operational_date: string;     // YYYY-MM-DD
  slot_hour: SlotHour;          // '0800'
  operator_id?: string;
  submitted_by?: string;
  operator_name_snapshot: string;
  shift_snapshot: string;
  status: 'completed' | 'missed';
  source_image_path?: string;
  source_image_url?: string;
  original_ocr_json?: Record<string, any>;
  approved_values_json: Record<string, any>;
  confidence_json?: Record<string, number>;
  corrected_fields_json: string[]; // List of field keys that were manually edited
  submitted_at: string;         // ISO timestamp
  created_at?: string;

  // Phase 10 Audit & Template Persistence Fields
  ocrTemplateId?: string;
  ocrTemplateVersion?: number;
  extractionTimestamp?: string;
  overallAlignmentStatus?: string;
  perFieldSource?: Record<string, 'local' | 'gemini' | 'manual'>;
  perFieldLocalConfidence?: Record<string, number>;
  perFieldValidationErrors?: Record<string, string[]>;
  alignedImageUrl?: string;
}

export interface EnergyReadingValueRow {
  id: string;
  reading_id: string;
  equipment_type: 'main' | 'feeder';
  equipment_number: number;     // 0 for main, 1-12 for feeders
  voltage_vab: number | null;
  current_a1: number | null;
  active_power_kw: number | null;
  energy_kwh: number | null;
  frequency_hz: number | null;
  confidence_json: Record<string, number>;
  manually_corrected_fields: string[];
}

export interface NormalizedCropBox {
  field_key: string;
  label: string;
  x: number;      // 0.0 to 1.0 relative to width
  y: number;      // 0.0 to 1.0 relative to height
  w: number;      // 0.0 to 1.0 relative to width
  h: number;      // 0.0 to 1.0 relative to height
  unit: 'V' | 'A' | 'kW' | 'Hz' | 'kWh';
  section: 'main' | 'feeders_1_4' | 'feeders_5_8' | 'feeders_9_12';
}

export interface OcrTemplate {
  id: string;
  template_name: string;
  reference_width: number;
  reference_height: number;
  reference_image_url?: string;
  monitor_boundary?: { x: number; y: number; w: number; h: number };
  crop_coordinates_json: NormalizedCropBox[];
  is_active: boolean;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface ActivityLog {
  id: string;
  user_id: string;
  user_name: string;
  action: string;
  entity_type: string;
  entity_id?: string;
  processing_method?: 'Local OCR' | 'AI OCR' | 'Manual Entry' | 'System';
  status?: 'Success' | 'Failed';
  metadata?: Record<string, any>;
  created_at: string;
}

export interface CornerPoints {
  topLeft: { x: number; y: number };
  topRight: { x: number; y: number };
  bottomRight: { x: number; y: number };
  bottomLeft: { x: number; y: number };
}

export interface FeederConfig {
  id: string;
  feeder_number: number;
  name: string;
  is_active: boolean;
  display_order: number;
}

export interface SystemSettings {
  storeSourceImages: boolean;
  pythonOcrUrl: string;
  useFallbackOcrWhenUnavailable: boolean;
  requireManualReview: boolean;
  timeFormat?: '12h' | '24h';
  timeboxWindowMinutes?: number;
  theme?: 'dark' | 'light';
  ROI_OCR_ENABLED?: boolean;
  roiOcrComparisonMode?: boolean;
  feeders?: FeederConfig[];
}

export interface BenchmarkResultItem {
  id: string;
  image_name: string;
  total_fields: number;
  correct_fields: number;
  accuracy_percentage: number;
  field_errors: Array<{ field_key: string; expected: string; actual: string }>;
  processing_time_ms: number;
}
