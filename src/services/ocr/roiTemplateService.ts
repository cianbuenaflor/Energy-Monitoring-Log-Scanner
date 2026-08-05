/**
 * DOLE ENERGY LOG MONITORING SCANNER
 * ROI Template Storage & Management Service
 * Versioning rules: Editing an active template creates a new version instead of overwriting active.
 */

import {
  RoiTemplateModel,
  RoiItem,
  REQUIRED_52_FIELD_KEYS,
  FieldKeyMapper,
  MetricType,
  SectionType
} from '../../types/roiOcr';
import { UserProfile } from '../../types/energy';

const STORAGE_KEY = 'dole_energy_roi_templates_v3';

/**
 * Generate default seed 52 ROIs with valid default coordinates
 */
export function generateDefault52Rois(): RoiItem[] {
  const rois: RoiItem[] = [];

  // 1. Main Panel (4 fields)
  rois.push(
    {
      fieldKey: 'main.voltage',
      label: 'Main Voltage',
      x: 0.08,
      y: 0.12,
      width: 0.18,
      height: 0.08,
      padding: 0.1,
      metricType: 'voltage',
      feederIndex: 0,
      unit: 'V',
      section: 'main'
    },
    {
      fieldKey: 'main.current',
      label: 'Main Current',
      x: 0.31,
      y: 0.12,
      width: 0.18,
      height: 0.08,
      padding: 0.1,
      metricType: 'current',
      feederIndex: 0,
      unit: 'A',
      section: 'main'
    },
    {
      fieldKey: 'main.kw',
      label: 'Main Active Power',
      x: 0.54,
      y: 0.12,
      width: 0.18,
      height: 0.08,
      padding: 0.1,
      metricType: 'kw',
      feederIndex: 0,
      unit: 'kW',
      section: 'main'
    },
    {
      fieldKey: 'main.hz',
      label: 'Main Frequency',
      x: 0.77,
      y: 0.12,
      width: 0.15,
      height: 0.08,
      padding: 0.1,
      metricType: 'hz',
      feederIndex: 0,
      unit: 'Hz',
      section: 'main'
    }
  );

  // 2. Feeders 1 to 12 (4 fields each = 48 fields)
  // Structured in 3 rows of 4 feeders each
  // Feeders 1..4: Y around 0.28..0.48
  // Feeders 5..8: Y around 0.52..0.72
  // Feeders 9..12: Y around 0.75..0.95
  for (let f = 1; f <= 12; f++) {
    const numStr = f.toString().padStart(2, '0');
    const colIndex = (f - 1) % 4; // 0, 1, 2, 3
    const rowIndex = Math.floor((f - 1) / 4); // 0, 1, 2

    const section: SectionType =
      rowIndex === 0 ? 'feeders_1_4' : rowIndex === 1 ? 'feeders_5_8' : 'feeders_9_12';

    const colWidth = 0.22;
    const startX = 0.04 + colIndex * 0.235;
    const startY = 0.28 + rowIndex * 0.22;

    const metrics: Array<{ keySuffix: 'voltage' | 'current' | 'kw' | 'kwh'; label: string; unit: 'V' | 'A' | 'kW' | 'kWh'; type: MetricType }> = [
      { keySuffix: 'voltage', label: `Feeder ${f} Voltage`, unit: 'V', type: 'voltage' },
      { keySuffix: 'current', label: `Feeder ${f} Current`, unit: 'A', type: 'current' },
      { keySuffix: 'kw', label: `Feeder ${f} Active Power`, unit: 'kW', type: 'kw' },
      { keySuffix: 'kwh', label: `Feeder ${f} Energy`, unit: 'kWh', type: 'kwh' }
    ];

    metrics.forEach((m, mIdx) => {
      rois.push({
        fieldKey: `feeder.${numStr}.${m.keySuffix}`,
        label: m.label,
        x: Number((startX + 0.01).toFixed(3)),
        y: Number((startY + mIdx * 0.045).toFixed(3)),
        width: Number((colWidth - 0.02).toFixed(3)),
        height: 0.038,
        padding: 0.1,
        metricType: m.type,
        feederIndex: f,
        unit: m.unit,
        section
      });
    });
  }

  return rois;
}

export const DEFAULT_ROI_TEMPLATE: RoiTemplateModel = {
  id: 'template_default_v1',
  name: 'Standard Power Monitor 52-ROI Template',
  version: 1,
  active: true,
  referenceWidth: 1920,
  referenceHeight: 1080,
  referenceAspectRatio: 16 / 9,
  fourCornerAnchors: {
    topLeft: { x: 0.02, y: 0.02 },
    topRight: { x: 0.98, y: 0.02 },
    bottomRight: { x: 0.98, y: 0.98 },
    bottomLeft: { x: 0.02, y: 0.98 }
  },
  rois: generateDefault52Rois(),
  createdBy: 'System Administrator',
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString()
};

export const RoiTemplateService = {
  getTemplates(): RoiTemplateModel[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify([DEFAULT_ROI_TEMPLATE]));
        return [DEFAULT_ROI_TEMPLATE];
      }
      const list = JSON.parse(raw);
      if (!Array.isArray(list) || list.length === 0) {
        return [DEFAULT_ROI_TEMPLATE];
      }
      return list;
    } catch {
      return [DEFAULT_ROI_TEMPLATE];
    }
  },

  getActiveTemplate(): RoiTemplateModel {
    const templates = this.getTemplates();
    return templates.find(t => t.active) || templates[0] || DEFAULT_ROI_TEMPLATE;
  },

  getTemplateById(id: string): RoiTemplateModel | undefined {
    return this.getTemplates().find(t => t.id === id);
  },

  /**
   * Validate that all 52 required field keys are assigned exactly once
   */
  validateTemplateRois(rois: RoiItem[]): { isValid: boolean; missingKeys: string[]; duplicateKeys: string[] } {
    const keyCounts = new Map<string, number>();
    rois.forEach(r => {
      keyCounts.set(r.fieldKey, (keyCounts.get(r.fieldKey) || 0) + 1);
    });

    const missingKeys: string[] = [];
    const duplicateKeys: string[] = [];

    REQUIRED_52_FIELD_KEYS.forEach(reqKey => {
      const count = keyCounts.get(reqKey) || 0;
      if (count === 0) missingKeys.push(reqKey);
      if (count > 1) duplicateKeys.push(reqKey);
    });

    // Check if any rois have unrecognized keys
    keyCounts.forEach((count, key) => {
      if (!REQUIRED_52_FIELD_KEYS.includes(key) && count > 1 && !duplicateKeys.includes(key)) {
        duplicateKeys.push(key);
      }
    });

    return {
      isValid: missingKeys.length === 0 && duplicateKeys.length === 0 && rois.length === 52,
      missingKeys,
      duplicateKeys
    };
  },

  /**
   * Save template.
   * Rule: When an active template is edited after activation, create a new version instead of silently overwriting.
   */
  saveTemplate(template: RoiTemplateModel, user: UserProfile): { template: RoiTemplateModel; isNewVersion: boolean } {
    const templates = this.getTemplates();
    const existing = templates.find(t => t.id === template.id);

    let finalTemplate: RoiTemplateModel = { ...template };
    let isNewVersion = false;

    if (existing && existing.active) {
      // Create new version
      const nextVersion = existing.version + 1;
      finalTemplate = {
        ...template,
        id: `template_v${nextVersion}_${Date.now()}`,
        version: nextVersion,
        name: `${template.name.replace(/\(v\d+\)/, '').trim()} (v${nextVersion})`,
        active: true,
        createdBy: user.full_name || 'Supervisor',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      // Deactivate older templates if this new one is active
      templates.forEach(t => {
        t.active = false;
      });
      templates.unshift(finalTemplate);
      isNewVersion = true;
    } else if (existing) {
      // Overwrite non-active draft template
      finalTemplate.updatedAt = new Date().toISOString();
      const idx = templates.findIndex(t => t.id === template.id);
      templates[idx] = finalTemplate;
    } else {
      // Brand new template
      finalTemplate.createdAt = new Date().toISOString();
      finalTemplate.updatedAt = new Date().toISOString();
      templates.unshift(finalTemplate);
    }

    localStorage.setItem(STORAGE_KEY, JSON.stringify(templates));

    // Sync to server
    fetch('/api/db/roi-templates', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(finalTemplate)
    }).catch(e => console.warn('Server ROI template sync error:', e));

    return { template: finalTemplate, isNewVersion };
  },

  activateTemplate(templateId: string, user: UserProfile): void {
    const templates = this.getTemplates();
    templates.forEach(t => {
      t.active = (t.id === templateId);
      if (t.id === templateId) {
        t.updatedAt = new Date().toISOString();
      }
    });
    localStorage.setItem(STORAGE_KEY, JSON.stringify(templates));

    fetch(`/api/db/roi-templates/activate/${templateId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ activatedBy: user.full_name })
    }).catch(e => console.warn('Server ROI template activation error:', e));
  }
};
