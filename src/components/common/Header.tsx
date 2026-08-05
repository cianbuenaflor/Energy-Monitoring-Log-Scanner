/**
 * DOLE ENERGY MONITORING LOG SCANNER
 * App Header Component
 */

import React, { useState, useEffect } from 'react';
import { Zap, Clock, User, LogOut, Shield, Menu, HelpCircle } from 'lucide-react';
import { UserProfile, SlotHour } from '../../types/energy';
import { MockDb } from '../../data/mockDb';
import { ConfirmModal } from './ConfirmModal';
import { ElectricLogo } from './ElectricLogo';
import { useTutorial } from '../../context/TutorialContext';
import {
  getManilaNow,
  formatManilaDate,
  formatManilaTime
} from '../../services/timeService';

interface HeaderProps {
  user: UserProfile;
  onLogout: () => void;
  onOpenActiveSlot?: (slot: SlotHour) => void;
  onToggleMobileSidebar?: () => void;
}

export const Header: React.FC<HeaderProps> = ({ user, onLogout, onOpenActiveSlot, onToggleMobileSidebar }) => {
  const [now, setNow] = useState<Date>(getManilaNow());
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [timeFormat, setTimeFormat] = useState<'12h' | '24h'>(
    MockDb.getSettings().timeFormat || '12h'
  );

  let resetTutorial: (() => void) | undefined;
  try {
    const tutorial = useTutorial();
    resetTutorial = tutorial.resetTutorial;
  } catch (e) {
    // Graceful fallback if rendered outside provider
  }

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(getManilaNow());
      const currentFormat = MockDb.getSettings().timeFormat || '12h';
      if (currentFormat !== timeFormat) {
        setTimeFormat(currentFormat);
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [timeFormat]);

  const handleConfirmLogout = () => {
    setShowLogoutConfirm(false);
    onLogout();
  };

  return (
    <header className="bg-slate-900 border-b border-slate-800 text-white sticky top-0 z-30 shadow-md">
      <div className="max-w-7xl mx-auto px-3 sm:px-5 lg:px-6">
        <div className="flex items-center justify-between h-16 sm:h-20 gap-2">

          {/* Left: Mobile Toggle & Branding */}
          <div className="flex items-center space-x-2 sm:space-x-3 shrink-0">
            {onToggleMobileSidebar && (
              <button
                onClick={onToggleMobileSidebar}
                className="md:hidden p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700/80 transition-colors cursor-pointer"
                title="Toggle Menu Drawer"
                aria-label="Open Navigation Menu"
              >
                <Menu className="w-5 h-5 text-[#FAD258]" />
              </button>
            )}

            <ElectricLogo size="md" />
            <h1 className="hidden sm:block text-xs sm:text-sm md:text-base font-black tracking-tight text-white leading-none uppercase">
              ENERGY MONITORING LOG SCANNER
            </h1>
          </div>

          {/* Center: Prominent Enlarged Live Clock & Date */}
          <div
            data-tutorial="live-clock"
            className="flex items-center space-x-3 bg-slate-950/80 px-3.5 sm:px-5 py-1.5 rounded-2xl border border-[#FAD258]/40 shadow-inner"
          >
            <div className="flex items-center space-x-2.5 text-slate-300">
              <Clock className="w-5 h-5 text-emerald-400 shrink-0 animate-pulse" />
              <div className="flex flex-col text-center sm:text-left">
                <span className="font-bold text-xs sm:text-sm leading-tight text-slate-200">{formatManilaDate(now)}</span>
                <span className="font-mono text-emerald-400 font-black text-sm sm:text-lg leading-tight tracking-wider">
                  {formatManilaTime(now, timeFormat)}
                </span>
              </div>
            </div>
          </div>

          {/* Right: User Profile, Tour Guide & Logout */}
          <div className="flex items-center space-x-2.5 shrink-0">
            {resetTutorial && (
              <button
                data-tutorial="help-tour-btn"
                onClick={resetTutorial}
                className="flex items-center space-x-1.5 px-2.5 py-1.5 rounded-xl bg-slate-800/80 hover:bg-slate-800 text-[#FAD258] border border-[#FAD258]/30 hover:border-[#FAD258] transition-all cursor-pointer text-xs font-bold shadow-sm"
                title="Start Guided Tutorial"
              >
                <HelpCircle className="w-4 h-4 text-[#FAD258]" />
                <span className="hidden sm:inline font-extrabold uppercase tracking-tight text-[11px]">Guide</span>
              </button>
            )}

            <div data-tutorial="user-profile" className="text-right hidden sm:block">
              <div className="text-xs font-bold text-slate-200 flex items-center justify-end space-x-1">
                {user.role === 'supervisor' ? (
                  <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-bold bg-[#FAD258]/20 text-[#FAD258] border border-[#FAD258]/40 mr-1">
                    <Shield className="w-2.5 h-2.5 mr-0.5" /> SUPERVISOR
                  </span>
                ) : (
                  <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-bold bg-[#FAD258]/20 text-[#FAD258] border border-[#FAD258]/40 mr-1">
                    <User className="w-2.5 h-2.5 mr-0.5" /> OPERATOR
                  </span>
                )}
                <span>{user.full_name}</span>
              </div>
              {user.role !== 'supervisor' && (
                <div className="text-[10px] text-slate-400 font-mono">
                  Shift: <span className="text-slate-200 font-semibold">{user.assigned_shift}</span>
                </div>
              )}
            </div>

            <button
              onClick={() => setShowLogoutConfirm(true)}
              className="p-2 text-slate-400 hover:text-rose-400 hover:bg-slate-800 rounded-xl transition-colors cursor-pointer border border-transparent hover:border-slate-700"
              title="Sign Out"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>

        </div>
      </div>

      {/* Sign-Out Confirmation Dialog */}
      {showLogoutConfirm && (
        <ConfirmModal
          isOpen={showLogoutConfirm}
          title="Sign Out Confirmation"
          message={`Are you sure you want to sign out, ${user.full_name}? Any unsaved scanner changes will be lost.`}
          confirmLabel="Sign Out"
          cancelLabel="Cancel"
          isDanger={true}
          onConfirm={handleConfirmLogout}
          onCancel={() => setShowLogoutConfirm(false)}
        />
      )}
    </header>
  );
};
