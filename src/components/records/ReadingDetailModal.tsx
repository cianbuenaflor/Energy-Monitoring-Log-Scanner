/**
 * DOLE ENERGY LOG MONITORING SCANNER
 * Reading Detail Inspection & Supervisor Edit Modal
 */

import React, { useState } from 'react';
import { EnergyReadingRecord } from '../../types/energy';
import { X, Save, ShieldCheck } from 'lucide-react';
import { formatParameterTitle } from '../../utils/formatUtils';

interface ReadingDetailModalProps {
  record: EnergyReadingRecord;
  isSupervisor?: boolean;
  onSaveRecord?: (updatedRecord: EnergyReadingRecord) => void;
  onDeleteRecord?: (record: EnergyReadingRecord) => void;
  onClose: () => void;
}

export const ReadingDetailModal: React.FC<ReadingDetailModalProps> = ({
  record,
  isSupervisor = false,
  onSaveRecord,
  onDeleteRecord,
  onClose
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [editedValues, setEditedValues] = useState<Record<string, number>>({
    ...(record.approved_values_json || {})
  });

  const handleFieldChange = (key: string, valStr: string) => {
    const num = parseFloat(valStr);
    setEditedValues(prev => ({
      ...prev,
      [key]: isNaN(num) ? 0 : num
    }));
  };

  const handleSave = () => {
    if (!onSaveRecord) return;
    const updated: EnergyReadingRecord = {
      ...record,
      approved_values_json: editedValues
    };
    onSaveRecord(updated);
  };

  const vals = isEditing ? editedValues : (record.approved_values_json || {});

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-hidden">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-6 max-w-6xl w-full max-h-[92vh] flex flex-col shadow-2xl">

        {/* Modal Header */}
        <div className="shrink-0 flex items-start justify-between border-b border-slate-800 pb-3 sm:pb-4 mb-3 sm:mb-4">
          <div>
            <div className="flex items-center space-x-2 flex-wrap gap-y-1">
              <span className="bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase">
                {record.status}
              </span>
              <span className="text-xs font-mono text-slate-400">Date: {record.operational_date}</span>
              <span className="text-xs font-mono text-blue-400 font-bold">Slot: {record.slot_hour}</span>
            </div>
            <h2 className="text-base sm:text-lg font-extrabold text-white tracking-tight mt-1">
              Electrical Reading Inspection Report
            </h2>
            <div className="text-xs text-slate-400">
              Operator: <strong className="text-white">{record.operator_name_snapshot}</strong> ({record.shift_snapshot}) • Submitted at: {new Date(record.submitted_at).toLocaleString('en-US', { timeZone: 'Asia/Manila' })}
            </div>
            {record.ocrTemplateId && (
              <div className="flex items-center space-x-2 mt-1.5 text-[10px] font-mono">
                <span className="px-2 py-0.5 bg-[#FAD258]/20 text-amber-300 border border-[#FAD258]/40 rounded font-bold">
                  ROI OCR Template v{record.ocrTemplateVersion || 1}
                </span>
                {record.overallAlignmentStatus && (
                  <span className={`px-2 py-0.5 rounded font-bold border ${
                    record.overallAlignmentStatus === 'perfect'
                      ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                      : 'bg-[#FAD258]/20 text-amber-300 border-[#FAD258]/40'
                  }`}>
                    Alignment: {record.overallAlignmentStatus.toUpperCase()}
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center space-x-2 shrink-0">
            <button
              onClick={onClose}
              className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white rounded-lg transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* 52 Values Breakdown Grid */}
        <div className="flex-1 space-y-6 overflow-y-auto pr-1 sm:pr-2">

          {/* Main Section */}
          <div className="space-y-4">
            <div className="border border-[#FAD258]/40 bg-[#161D2B] px-5 py-3 rounded-2xl flex items-center justify-between shadow-lg">
              <span className="text-xs sm:text-sm font-black text-[#FAD258] uppercase tracking-wider">
                MAIN POWER ELECTRICAL VALUES
              </span>
              <span className="text-[11px] sm:text-xs font-mono font-black text-[#FAD258] uppercase tracking-wider">
                4 MAIN PARAMETERS
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 font-mono">
              {[
                { key: 'main_voltage_vab', label: 'VOLTAGE VAB', unit: 'V' },
                { key: 'main_current_a1', label: 'CURRENT A1', unit: 'A' },
                { key: 'main_active_power_kw', label: 'ACTIVE POWER', unit: 'kW' },
                { key: 'main_frequency_hz', label: 'FREQUENCY', unit: 'Hz' }
              ].map(f => (
                <div key={f.key} className="p-4 sm:p-5 bg-[#0B101D] rounded-2xl border border-slate-800 flex flex-col justify-between space-y-3 shadow-md hover:border-slate-700 transition-colors min-w-0">
                  <div className="text-xs font-extrabold text-slate-300 tracking-wider uppercase truncate">{f.label}</div>
                  {isEditing ? (
                    <div className="flex items-center space-x-1">
                      <input
                        type="number"
                        step="any"
                        value={vals[f.key] ?? ''}
                        onChange={(e) => handleFieldChange(f.key, e.target.value)}
                        className="w-full bg-slate-950 border border-[#FAD258] text-[#FAD258] text-lg font-black font-mono rounded-xl px-3 py-1.5 focus:outline-none shadow-sm"
                      />
                      <span className="text-xs font-bold text-slate-400 font-mono">{f.unit}</span>
                    </div>
                  ) : (
                    <div className="flex items-baseline justify-between gap-1.5 min-w-0 overflow-hidden pt-1">
                      <span className="text-2xl sm:text-3xl font-black text-[#FAD258] tracking-tight font-mono break-all truncate">
                        {vals[f.key] !== undefined && vals[f.key] !== null && vals[f.key] !== '' ? vals[f.key] : '-'}
                      </span>
                      <span className="text-xs sm:text-sm font-extrabold text-slate-400 font-mono shrink-0 ml-1">{f.unit}</span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Feeders 1 to 12 Breakdown */}
          <div className="space-y-4 pt-2">
            <div className="border border-[#FAD258]/40 bg-[#161D2B] px-5 py-3 rounded-2xl flex items-center justify-between shadow-lg">
              <span className="text-xs sm:text-sm font-black text-[#FAD258] uppercase tracking-wider">
                FEEDERS ELECTRICAL VALUES
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 font-mono">
              {Array.from({ length: 12 }, (_, i) => i + 1).map(f => (
                <div key={f} className="bg-[#101826] border border-slate-700/80 rounded-2xl overflow-hidden shadow-xl min-w-0">
                  {/* Card Header */}
                  <div className="bg-[#172234] px-4 sm:px-5 py-3 flex items-center justify-between border-b border-slate-700/80">
                    <span className="text-[#FAD258] font-black text-base sm:text-lg tracking-wider uppercase">
                      FEEDER {f}
                    </span>
                    <span className="text-[11px] sm:text-xs text-slate-300 font-mono tracking-wider bg-[#1E2C42] border border-slate-600/80 px-2.5 sm:px-3 py-1 rounded-full font-bold shadow-inner">
                      Vab • A1 • kW • kWh
                    </span>
                  </div>

                  {/* 4 Horizontal Stacked Rows matching reference photo */}
                  <div className="divide-y divide-slate-800/80 font-mono bg-[#0D1424]">
                    {[
                      { key: `feeder_${f}_voltage_vab`, label: 'VOLTAGE', unit: 'V' },
                      { key: `feeder_${f}_current_a1`, label: 'CURRENT', unit: 'A' },
                      { key: `feeder_${f}_active_power_kw`, label: 'ACTIVE POWER', unit: 'kW' },
                      { key: `feeder_${f}_energy_kwh`, label: 'ENERGY', unit: 'kWh' }
                    ].map(item => (
                      <div key={item.key} className="px-4 sm:px-5 py-2.5 sm:py-3 flex items-center justify-between gap-3 sm:gap-4 hover:bg-slate-800/30 transition-colors">
                        <div className="text-xs sm:text-sm font-extrabold text-white tracking-wide uppercase flex items-center space-x-1 shrink-0">
                          <span>{item.label}</span>
                          <span className="text-[#FAD258] font-bold ml-1">({item.unit})</span>
                        </div>

                        {isEditing ? (
                          <div className="flex items-center space-x-1.5 justify-end shrink-0">
                            <input
                              type="number"
                              step="any"
                              value={vals[item.key] ?? ''}
                              onChange={(e) => handleFieldChange(item.key, e.target.value)}
                              className="w-32 sm:w-44 bg-slate-950 border border-[#FAD258] text-[#FAD258] text-base sm:text-lg font-black font-mono rounded-lg px-2.5 py-1 text-right focus:outline-none shadow-inner"
                            />
                            <span className="text-xs sm:text-sm font-bold text-[#FAD258]">{item.unit}</span>
                          </div>
                        ) : (
                          <div className="text-right font-mono font-black text-base sm:text-lg md:text-xl text-[#FAD258] tracking-tight shrink-0 flex items-baseline justify-end space-x-1.5">
                            <span>{vals[item.key] !== undefined && vals[item.key] !== null && vals[item.key] !== '' ? vals[item.key] : '-'}</span>
                            <span className="text-xs sm:text-sm font-bold text-[#FAD258]">{item.unit}</span>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

        </div>

        {/* Modal Footer */}
        <div className="shrink-0 flex justify-between items-center pt-3 mt-3 sm:mt-4 border-t border-slate-800">
          <div>
            {isEditing && (
              <span className="text-xs text-blue-400 font-semibold">
                Supervisor Edit Mode Active — Edit numbers directly in inputs above.
              </span>
            )}
          </div>

          <div className="flex items-center space-x-2">
            {isEditing ? (
              <>
                <button
                  onClick={() => setIsEditing(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs rounded-lg cursor-pointer"
                >
                  Cancel Edit
                </button>
                <button
                  onClick={handleSave}
                  className="px-5 py-2 bg-[#FAD258] hover:bg-[#e5bc3b] text-slate-950 font-black text-xs rounded-lg shadow flex items-center space-x-1.5 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Save Record Corrections</span>
                </button>
              </>
            ) : (
              <button
                onClick={onClose}
                className="px-5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs rounded-lg"
              >
                Close Report
              </button>
            )}
          </div>
        </div>

      </div>
    </div>
  );
};
