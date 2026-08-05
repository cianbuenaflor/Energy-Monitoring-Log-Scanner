/**
 * DOLE ENERGY LOG MONITORING SCANNER
 * Hourly Slot Box Component (0100 .. 2400)
 */

import React from 'react';
import { CheckCircle2, XCircle, Clock, Lock, ArrowRight } from 'lucide-react';
import { SlotHour, ReadingStatus } from '../../types/energy';
import { formatCountdown } from '../../services/timeService';

interface SlotBoxProps {
  slot: SlotHour;
  status: ReadingStatus;
  isClickable: boolean;
  minutesLeft?: number;
  secondsLeft?: number;
  completedAt?: string;
  submittedBy?: string;
  onClick: () => void;
}

export const SlotBox: React.FC<SlotBoxProps> = ({
  slot,
  status,
  isClickable,
  minutesLeft = 0,
  secondsLeft = 0,
  completedAt,
  submittedBy,
  onClick
}) => {
  // Color & layout styles according to specification
  const getStyles = () => {
    switch (status) {
      case 'active':
        return {
          bg: 'bg-[#0B173B] border-2 border-[#2563EB] ring-1 ring-[#FAD258] hover:bg-[#0E1F4B] shadow-xl shadow-blue-950/50',
          badgeBg: 'bg-blue-500/20 text-blue-300 border-blue-500/40',
          titleColor: 'text-white',
          statusText: 'SLOT OPEN (CLICK TO SCAN)',
          statusColor: 'text-[#3B82F6] font-bold',
          icon: <Clock className="w-4 h-4 text-[#3B82F6]" />
        };
      case 'completed':
        return {
          bg: 'bg-emerald-950/60 border-emerald-500/80 text-emerald-200 shadow-lg shadow-emerald-950/50',
          badgeBg: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
          titleColor: 'text-emerald-300 font-extrabold',
          statusText: 'RECORDED - COMPLETED',
          statusColor: 'text-emerald-400 font-black',
          icon: <CheckCircle2 className="w-5 h-5 text-emerald-400" />
        };
      case 'missed':
        return {
          bg: 'bg-rose-950/30 border-rose-800/50 text-rose-300/80 opacity-90',
          badgeBg: 'bg-rose-500/20 text-rose-400 border-rose-500/30',
          titleColor: 'text-rose-200/90',
          statusText: 'MISSED & LOCKED',
          statusColor: 'text-rose-400 font-semibold',
          icon: <XCircle className="w-5 h-5 text-rose-400" />
        };
      case 'upcoming':
      default:
        return {
          bg: 'bg-slate-900/60 border-slate-800 text-slate-500 opacity-60',
          badgeBg: 'bg-slate-800 text-slate-400 border-slate-700',
          titleColor: 'text-slate-400',
          statusText: 'UPCOMING',
          statusColor: 'text-slate-500',
          icon: <Lock className="w-4 h-4 text-slate-600" />
        };
    }
  };

  const style = getStyles();

  // If slot is completed/recorded, allow clicking to inspect for both supervisor and operator
  const canClick = isClickable || status === 'completed';

  return (
    <button
      disabled={!canClick}
      onClick={canClick ? onClick : undefined}
      className={`relative w-full rounded-2xl p-3.5 transition-all text-left flex flex-col justify-between min-h-[120px] ${style.bg} ${
        canClick ? 'cursor-pointer hover:shadow-lg' : 'cursor-not-allowed'
      }`}
    >
      {/* Top row: Slot Hour + Icon */}
      <div className="flex items-center justify-between w-full">
        <div>
          <span className="text-[10px] font-mono text-slate-400 block uppercase font-semibold tracking-wider">TIME ENTRY</span>
          <span className={`text-xl font-black font-mono tracking-tight ${style.titleColor}`}>
            {slot}
          </span>
        </div>
        <div className="p-2 rounded-xl bg-[#081024] border border-blue-900/60 shrink-0 flex items-center justify-center shadow-inner">
          {style.icon}
        </div>
      </div>

      {/* Middle: Active Countdown Timer */}
      {status === 'active' && (
        <div className="my-2 bg-[#11234A] border border-[#1E60D5] rounded-full px-3 py-1 flex items-center justify-between shadow-sm">
          <span className="text-[9.5px] uppercase font-mono font-bold text-[#8EA1C0] tracking-wide">OPEN WINDOW</span>
          <span className="text-xs font-mono font-extrabold text-[#FAD258] tracking-wider">
            {formatCountdown(minutesLeft, secondsLeft)}
          </span>
        </div>
      )}

      {/* Completed Recorded Details Banner */}
      {status === 'completed' && (
        <div className="my-1 space-y-0.5 text-[9.5px] bg-slate-950/80 p-1.5 rounded-lg border border-emerald-500/30">
          {completedAt && (
            <div className="flex items-center justify-between font-mono text-emerald-300">
              <span className="text-slate-400 font-sans text-[8.5px]">Recorded at:</span>
              <span className="font-bold">{new Date(completedAt).toLocaleTimeString('en-US', { timeZone: 'Asia/Manila', hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
            </div>
          )}
          {submittedBy && (
            <div className="truncate text-slate-300">
              <span className="text-slate-400 text-[8.5px]">By: </span>
              <strong className="text-emerald-300">{submittedBy}</strong>
            </div>
          )}
        </div>
      )}

      {/* Bottom: Status label */}
      <div className="mt-1 flex items-center justify-between w-full">
        <span className={`max-w-[125px] text-[9.5px] uppercase font-bold tracking-wide leading-tight ${style.statusColor}`}>
          {style.statusText}
        </span>

        {isClickable && (
          <div className="flex items-center space-x-1 text-xs font-black text-[#FAD258] shrink-0">
            <span>SCAN</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </div>
        )}

        {status === 'completed' && (
          <span className="text-[8.5px] font-bold text-emerald-400/90 hover:underline">
            View Record →
          </span>
        )}
      </div>
    </button>
  );
};
