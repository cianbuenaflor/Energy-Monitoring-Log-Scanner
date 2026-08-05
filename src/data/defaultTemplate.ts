/**
 * DOLE ENERGY LOG MONITORING SCANNER
 * Default 52-Field OCR Grid Template Definition
 */

import { OcrTemplate, NormalizedCropBox } from '../types/energy';

const generateDefaultCropBoxes = (): NormalizedCropBox[] => {
  const boxes: NormalizedCropBox[] = [];

  // 1. Main Parameters (4 fields)
  boxes.push(
    { field_key: 'main_voltage_vab', label: 'Main Voltage Vab', section: 'main', x: 0.1, y: 0.15, w: 0.18, h: 0.08, unit: 'V' },
    { field_key: 'main_current_a1', label: 'Main Current A1', section: 'main', x: 0.3, y: 0.15, w: 0.18, h: 0.08, unit: 'A' },
    { field_key: 'main_active_power_kw', label: 'Main Active Power', section: 'main', x: 0.5, y: 0.15, w: 0.18, h: 0.08, unit: 'kW' },
    { field_key: 'main_frequency_hz', label: 'Main Frequency', section: 'main', x: 0.7, y: 0.15, w: 0.18, h: 0.08, unit: 'Hz' }
  );

  // 2. Feeders 1 to 12 (4 fields each = 48 fields)
  for (let feeder = 1; feeder <= 12; feeder++) {
    const section = feeder <= 4 ? 'feeders_1_4' : feeder <= 8 ? 'feeders_5_8' : 'feeders_9_12';
    const row = Math.floor((feeder - 1) / 4);
    const col = (feeder - 1) % 4;

    const startX = 0.05 + col * 0.23;
    const startY = 0.32 + row * 0.22;

    boxes.push(
      { field_key: `feeder_${feeder}_voltage_vab`, label: `Feeder ${feeder} Voltage`, section, x: startX, y: startY, w: 0.2, h: 0.04, unit: 'V' },
      { field_key: `feeder_${feeder}_current_a1`, label: `Feeder ${feeder} Current`, section, x: startX, y: startY + 0.045, w: 0.2, h: 0.04, unit: 'A' },
      { field_key: `feeder_${feeder}_active_power_kw`, label: `Feeder ${feeder} Power`, section, x: startX, y: startY + 0.09, w: 0.2, h: 0.04, unit: 'kW' },
      { field_key: `feeder_${feeder}_energy_kwh`, label: `Feeder ${feeder} Energy`, section, x: startX, y: startY + 0.135, w: 0.2, h: 0.04, unit: 'kWh' }
    );
  }

  return boxes;
};

export const DEFAULT_TEMPLATE: OcrTemplate = {
  id: 'template_default_52_v1',
  template_name: 'DOLE Main Metering Panel 52-Field Standard Template',
  reference_width: 1920,
  reference_height: 1080,
  reference_image_url: '/sample_template_monitor.jpg',
  monitor_boundary: { x: 5, y: 5, w: 90, h: 90 },
  crop_coordinates_json: generateDefaultCropBoxes(),
  is_active: true,
  created_by: 'system_admin',
  created_at: '2026-07-01T00:00:00.000Z',
  updated_at: '2026-07-01T00:00:00.000Z'
};
