/**
 * DOLE ENERGY LOG MONITORING SCANNER
 * 24 Hourly Grid Component (0100 .. 2400)
 */

import React from 'react';
import { SlotHour, EnergyReadingRecord } from '../../types/energy';
import { SLOT_HOURS, getSlotStatus, getManilaNow } from '../../services/timeService';
import { SlotBox } from './SlotBox';

interface HourlyGridProps {
  operationalDate: string;
  completedSlots: Set<SlotHour>;
  readings?: EnergyReadingRecord[];
  onSelectSlot: (slot: SlotHour) => void;
  manilaNow?: Date;
}

export const HourlyGrid: React.FC<HourlyGridProps> = ({
  operationalDate,
  completedSlots,
  readings = [],
  onSelectSlot,
  manilaNow = getManilaNow()
}) => {
  // Create quick lookup for completed readings on this operational date
  const readingsMap = new Map<SlotHour, EnergyReadingRecord>();
  readings.forEach(r => {
    if (r.operational_date === operationalDate && r.status === 'completed') {
      readingsMap.set(r.slot_hour, r);
    }
  });

  return (
    <div data-tutorial="hourly-grid" className="space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-extrabold text-white tracking-tight uppercase">24-Hour Operational Logging Grid</h2>
          <p className="text-xs text-slate-400">
            Select an open slot (Blue) to record energy readings. Recorded slots (Green) display submission timestamps and operator snapshots in real-time.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5">
        {SLOT_HOURS.map(slot => {
          const statusInfo = getSlotStatus(slot, operationalDate, completedSlots, manilaNow);
          const record = readingsMap.get(slot);

          return (
            <SlotBox
              key={slot}
              slot={slot}
              status={statusInfo.status}
              isClickable={statusInfo.isClickable}
              minutesLeft={statusInfo.minutesLeft}
              secondsLeft={statusInfo.secondsLeft}
              completedAt={record?.submitted_at}
              submittedBy={record?.operator_name_snapshot}
              onClick={() => onSelectSlot(slot)}
            />
          );
        })}
      </div>
    </div>
  );
};
