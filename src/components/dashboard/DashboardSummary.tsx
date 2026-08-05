/**
 * DOLE ENERGY LOG MONITORING SCANNER
 * Dashboard Summary Widgets & Activity / Missed Logs
 */

import React from 'react';
import {
  Calendar,
  CheckCircle2,
  XCircle,
  Clock,
  Lock,
  LayoutDashboard
} from 'lucide-react';
import { UserProfile, EnergyReadingRecord, SlotHour } from '../../types/energy';
import { SLOT_HOURS, getSlotStatus, getManilaNow, getManilaOperationalDate } from '../../services/timeService';

interface DashboardSummaryProps {
  operationalDate: string;
  onDateChange?: (newDate: string) => void;
  user: UserProfile;
  readings: EnergyReadingRecord[];
}

export const DashboardSummary: React.FC<DashboardSummaryProps> = ({
  operationalDate,
  user,
  readings
}) => {
  const manilaNow = getManilaNow();
  const currentDateStr = getManilaOperationalDate();

  // Calculate metrics for current operational date
  const completedSlots = new Set<SlotHour>();
  readings.forEach(r => {
    if (r.operational_date === currentDateStr && r.status === 'completed') {
      completedSlots.add(r.slot_hour);
    }
  });

  let completedCount = completedSlots.size;
  let missedCount = 0;
  let upcomingCount = 0;

  SLOT_HOURS.forEach(slot => {
    const statusInfo = getSlotStatus(slot, currentDateStr, completedSlots, manilaNow);
    if (statusInfo.status === 'missed') {
      missedCount++;
    } else if (statusInfo.status === 'upcoming') {
      upcomingCount++;
    }
  });

  return (
    <div className="space-y-4">

      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-900 border border-slate-800 p-4 rounded-2xl shadow-lg">
        <div className="flex items-center space-x-3">
          <div className="p-2.5 bg-[#FAD258]/20 text-[#FAD258] rounded-xl border border-[#FAD258]/40">
            <LayoutDashboard className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xs sm:text-sm font-extrabold text-white uppercase tracking-tight">
              Operational Monitoring Dashboard
            </h1>
            <p className="text-[11px] text-slate-400">
              Hourly power logging grid, operational slot status, and real-time verification
            </p>
          </div>
        </div>
      </div>

      {/* Top Controls & KPI Cards */}
      <div data-tutorial="dashboard-summary" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">

        {/* Operational Date Display Card (Current Date Only) */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col justify-between h-full space-y-2.5 shadow-sm">
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 flex items-center space-x-1.5">
            <Calendar className="w-4 h-4 text-[#FAD258]" />
            <span>OPERATIONAL DATE</span>
          </div>

          <div className="flex-1 flex flex-col justify-center items-center my-0.5 w-full">
            <div className="w-full bg-slate-950 border border-slate-800 text-[#FAD258] font-mono text-base font-black rounded-xl px-3 py-2 text-center shadow-inner">
              {currentDateStr}
            </div>
          </div>
        </div>

        {/* KPI: Completed Slots */}
        <div className="bg-emerald-950/30 border border-emerald-800/40 rounded-xl p-3.5 flex items-center justify-between">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-400/90 mb-0.5">COMPLETED SLOTS</div>
            <div className="text-xl sm:text-2xl font-black font-mono text-emerald-300">
              {completedCount} <span className="text-xs font-normal text-emerald-500">/ 24</span>
            </div>
            <div className="text-[10px] text-emerald-400/70 mt-0.5">
              Verified & Locked
            </div>
          </div>
          <div className="p-2.5 bg-emerald-500/10 text-emerald-400 rounded-xl border border-emerald-500/20 shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        {/* KPI: Missed Slots */}
        <div className="bg-rose-950/30 border border-rose-800/40 rounded-xl p-3.5 flex items-center justify-between">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-rose-400/90 mb-0.5">MISSED SLOTS</div>
            <div className="text-xl sm:text-2xl font-black font-mono text-rose-300">
              {missedCount} <span className="text-xs font-normal text-rose-500">/ 24</span>
            </div>
            <div className="text-[10px] text-rose-400/70 mt-0.5">
              Window Expired (Unrecoverable)
            </div>
          </div>
          <div className="p-2.5 bg-rose-500/10 text-rose-400 rounded-xl border border-rose-500/20 shrink-0">
            <XCircle className="w-5 h-5" />
          </div>
        </div>

        {/* KPI: Upcoming Slots */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5 flex items-center justify-between">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-0.5">PENDING / UPCOMING</div>
            <div className="text-xl sm:text-2xl font-black font-mono text-slate-200">
              {upcomingCount} <span className="text-xs font-normal text-slate-500">/ 24</span>
            </div>
            <div className="text-[10px] text-slate-400 mt-0.5">
              Awaiting Time Slot
            </div>
          </div>
          <div className="p-2.5 bg-slate-800/50 text-slate-400 rounded-xl border border-slate-700/50 shrink-0">
            <Clock className="w-5 h-5" />
          </div>
        </div>

      </div>

    </div>
  );
};
