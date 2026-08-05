/**
 * DOLE ENERGY LOG MONITORING SCANNER
 * OCR Types & Interfaces
 */

export interface CropImageItem {
  field_key: string;
  label?: string;
  section?: 'main' | 'feeders_1_4' | 'feeders_5_8' | 'feeders_9_12';
  unit?: 'V' | 'A' | 'kW' | 'Hz' | 'kWh';
  data_url: string;
}

export interface OcrEngineResponse {
  results: Record<string, { raw_text: string; confidence: number }>;
  field_results?: Record<string, { raw_text: string; confidence: number }>;
  engine_used: string;
}
