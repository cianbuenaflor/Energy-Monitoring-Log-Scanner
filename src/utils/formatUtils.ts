/**
 * DOLE ENERGY LOG MONITORING SCANNER
 * Format Utilities for Parameter Display Titles and Measurement Units
 */

/**
 * Ensures standard engineering unit abbreviations are consistently displayed:
 * - Voltage → V
 * - Current → A
 * - Active Power → kW
 * - Energy → kWh
 * - Frequency → Hz
 */
export function formatDisplayUnit(unit?: string, paramType?: string, fieldKey?: string): string {
  const keyOrType = ((paramType || '') + ' ' + (fieldKey || '')).toLowerCase();

  if (keyOrType.includes('voltage') || keyOrType.includes('vab') || keyOrType.includes('vbc') || keyOrType.includes('vca')) return 'V';
  if (keyOrType.includes('current') || keyOrType.includes('a1') || keyOrType.includes('a2') || keyOrType.includes('a3')) return 'A';
  if (keyOrType.includes('kwh') || keyOrType.includes('energy')) return 'kWh';
  if (keyOrType.includes('kw') || keyOrType.includes('active_power') || keyOrType.includes('power')) return 'kW';
  if (keyOrType.includes('frequency') || keyOrType.includes('hz')) return 'Hz';

  if (unit) {
    const u = unit.trim();
    const lower = u.toLowerCase();
    if (lower === 'v' || lower === 'volt' || lower === 'volts' || lower === 'vab') return 'V';
    if (lower === 'a' || lower === 'amp' || lower === 'amps' || lower === 'a1') return 'A';
    if (lower === 'kw' || lower === 'k w' || lower === 'k-w') return 'kW';
    if (lower === 'kwh' || lower === 'k wh' || lower === 'kw-h' || lower === 'kw h') return 'kWh';
    if (lower === 'hz' || lower === 'hertz') return 'Hz';
  }

  return unit || '';
}

export function formatParameterTitle(key: string, customLabel?: string): string {
  if (!key) return customLabel || '';

  // Main Power Keys
  if (key === 'main_voltage_vab') return 'Main Voltage Vab';
  if (key === 'main_current_a1') return 'Main Current A1';
  if (key === 'main_active_power_kw' || key === 'main_active_power') return 'Main Active Power kW';
  if (key === 'main_frequency_hz' || key === 'main_frequency') return 'Main Frequency Hz';

  // Feeder Keys (e.g. feeder_1_voltage_vab, feeder_12_energy_kwh)
  const feederMatch = key.match(/^feeder_(\d+)_(.+)$/);
  if (feederMatch) {
    const feederNum = feederMatch[1];
    const param = feederMatch[2];

    let paramFormatted = param;
    if (param === 'voltage_vab') paramFormatted = 'Voltage Vab';
    else if (param === 'current_a1') paramFormatted = 'Current A1';
    else if (param === 'active_power_kw' || param === 'active_power') paramFormatted = 'Active Power kW';
    else if (param === 'energy_kwh' || param === 'energy') paramFormatted = 'Energy kWh';
    else {
      paramFormatted = param
        .split('_')
        .map(w => {
          const lower = w.toLowerCase();
          if (lower === 'vab') return 'Vab';
          if (lower === 'a1') return 'A1';
          if (lower === 'kw') return 'kW';
          if (lower === 'kwh') return 'kWh';
          if (lower === 'hz') return 'Hz';
          return w.charAt(0).toUpperCase() + w.slice(1);
        })
        .join(' ');
    }

    return `Feeder ${feederNum} ${paramFormatted}`;
  }

  // Fallback for any other keys
  return key
    .split('_')
    .map(w => {
      const lower = w.toLowerCase();
      if (lower === 'vab') return 'Vab';
      if (lower === 'a1') return 'A1';
      if (lower === 'kw') return 'kW';
      if (lower === 'kwh') return 'kWh';
      if (lower === 'hz') return 'Hz';
      return w.charAt(0).toUpperCase() + w.slice(1);
    })
    .join(' ');
}

