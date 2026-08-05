/**
 * DOLE ENERGY LOG MONITORING SCANNER
 * System Settings Component (Supervisor Only)
 */

import React, { useState } from 'react';
import { SystemSettings } from '../../types/energy';
import { MockDb } from '../../data/mockDb';
import { logActivity } from '../../services/activityLogger';
import {
  Settings,
  Save,
  Clock,
  Timer,
  ShieldCheck,
  UserCheck,
  Plus,
  Trash2,
  MoveUp,
  MoveDown,
  Zap,
  CheckCircle2,
  X
} from 'lucide-react';

export const SystemSettingsView: React.FC = () => {
  const [settings, setSettings] = useState<SystemSettings>(MockDb.getSettings());
  const [feeders, setFeeders] = useState(MockDb.getFeeders());
  const currentUser = MockDb.getCurrentUser();

  // Supervisor Credentials state
  const [supervisorUsername, setSupervisorUsername] = useState(currentUser?.username || 'admin');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [credMessage, setCredMessage] = useState<{ text: string; isError: boolean } | null>(null);

  // Success message toast state
  const [showSaveSuccess, setShowSaveSuccess] = useState(false);
  const saveTimeoutRef = React.useRef<NodeJS.Timeout | null>(null);

  React.useEffect(() => {
    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
    };
  }, []);

  const handleSaveSettings = () => {
    try {
      MockDb.saveSettings({ ...settings, feeders });
      MockDb.saveFeeders(feeders);
      if (currentUser) {
        logActivity(
          currentUser.id,
          currentUser.full_name,
          'SYSTEM_SETTINGS_UPDATED',
          'SYSTEM',
          { timeFormat: settings.timeFormat || '12h', timeboxWindowMinutes: settings.timeboxWindowMinutes ?? 30, theme: settings.theme || 'dark', feeders_count: feeders.length }
        );
      }
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
      setShowSaveSuccess(true);
      saveTimeoutRef.current = setTimeout(() => {
        setShowSaveSuccess(false);
      }, 4000);
    } catch (err) {
      console.error('Error saving system settings:', err);
    }
  };

  const handleAddFeeder = () => {
    const nextNum = feeders.length + 1;
    const newFeeder = {
      id: `feeder_${Date.now()}`,
      feeder_number: nextNum,
      name: `Feeder ${nextNum}`,
      is_active: true,
      display_order: nextNum
    };
    const updated = [...feeders, newFeeder];
    setFeeders(updated);
  };

  const handleUpdateFeederName = (id: string, newName: string) => {
    setFeeders(prev => prev.map(f => f.id === id ? { ...f, name: newName } : f));
  };

  const handleToggleFeederActive = (id: string) => {
    setFeeders(prev => prev.map(f => f.id === id ? { ...f, is_active: !f.is_active } : f));
  };

  const handleDeleteFeeder = (id: string) => {
    if (feeders.length <= 1) {
      alert('At least one feeder must be maintained in system settings.');
      return;
    }
    setFeeders(prev => prev.filter(f => f.id !== id));
  };

  const handleMoveFeeder = (index: number, direction: 'up' | 'down') => {
    if (
      (direction === 'up' && index === 0) ||
      (direction === 'down' && index === feeders.length - 1)
    ) {
      return;
    }

    const updated = [...feeders];
    const targetIdx = direction === 'up' ? index - 1 : index + 1;
    const temp = updated[index];
    updated[index] = updated[targetIdx];
    updated[targetIdx] = temp;

    // update display orders
    updated.forEach((f, idx) => {
      f.display_order = idx + 1;
    });

    setFeeders(updated);
  };

  const handleUpdateCredentials = (e: React.FormEvent) => {
    e.preventDefault();
    setCredMessage(null);

    if (!currentUser) return;

    if (!currentPassword) {
      setCredMessage({ text: 'Current password is required to verify changes.', isError: true });
      return;
    }

    // Verify current password
    const isValidCurrent = MockDb.verifyPassword(currentUser.username, currentPassword);
    if (!isValidCurrent) {
      setCredMessage({ text: 'Incorrect current password. Verification failed.', isError: true });
      return;
    }

    if (newPassword || confirmPassword) {
      if (newPassword.length < 6) {
        setCredMessage({ text: 'New password must be at least 6 characters long.', isError: true });
        return;
      }
      if (newPassword !== confirmPassword) {
        setCredMessage({ text: 'New password and confirmation do not match.', isError: true });
        return;
      }
    }

    // Update profile
    const updatedProfile = {
      ...currentUser,
      username: supervisorUsername.trim().toLowerCase(),
      updated_at: new Date().toISOString()
    };

    MockDb.saveProfile(updatedProfile);
    MockDb.setCurrentUser(updatedProfile);

    // If username changed, migrate password mapping
    if (supervisorUsername.trim().toLowerCase() !== currentUser.username.toLowerCase()) {
      const activePwd = newPassword || currentPassword;
      MockDb.setUserPassword(supervisorUsername.trim().toLowerCase(), activePwd);
    } else if (newPassword) {
      MockDb.setUserPassword(supervisorUsername.trim().toLowerCase(), newPassword);
    }

    logActivity(
      currentUser.id,
      currentUser.full_name,
      'SUPERVISOR_CREDENTIALS_UPDATED',
      'USER',
      { updated_username: supervisorUsername }
    );

    setCredMessage({ text: 'Supervisor credentials updated securely!', isError: false });
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
  };

  return (
    <div className="space-y-6 w-full relative">

      {/* Success Notification Toast */}
      {showSaveSuccess && (
        <div className="fixed top-5 right-4 left-4 sm:left-auto sm:right-6 z-50 flex items-center justify-between space-x-3 bg-emerald-950/95 border border-emerald-500/50 text-emerald-200 px-4 py-3 rounded-xl shadow-2xl backdrop-blur-md transition-all">
          <div className="flex items-center space-x-2.5">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
            <span className="text-xs sm:text-sm font-semibold text-emerald-100">Settings saved successfully.</span>
          </div>
          <button
            type="button"
            onClick={() => setShowSaveSuccess(false)}
            className="text-emerald-400/70 hover:text-emerald-200 p-1 rounded-lg transition-colors cursor-pointer shrink-0"
            title="Dismiss notification"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Top Banner Header */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-3 shadow-xl">
        <div className="flex-1 min-w-0 space-y-1">
          <h2 className="text-xs sm:text-sm font-extrabold text-white tracking-tight uppercase flex items-center space-x-1.5">
            <Settings className="w-4 h-4 text-blue-400 shrink-0" />
            <span>System Settings</span>
          </h2>
          <p className="text-[11px] sm:text-xs text-slate-400">
            Configure global system settings, time formats, plant feeder configurations, and supervisor account credentials.
          </p>
        </div>

        <button
          onClick={handleSaveSettings}
          className="px-4 py-2 bg-[#FAD258] hover:bg-[#e5bc3b] text-slate-950 font-black text-xs rounded-xl shadow transition-all flex items-center space-x-1.5 shrink-0 cursor-pointer"
        >
          <Save className="w-3.5 h-3.5" />
          <span>Save Settings</span>
        </button>
      </div>

      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-4 sm:gap-6">

          {/* Global Time Format Settings */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4 shadow-xl">
            <div className="flex items-center space-x-3">
              <div className="p-2.5 bg-emerald-500/10 text-emerald-400 rounded-xl border border-emerald-500/30">
                <Clock className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-xs font-extrabold text-white uppercase tracking-tight">Global Time Display Format</h3>
                <p className="text-[11px] text-slate-400">Controls time rendering across all logs, tables, and live clocks</p>
              </div>
            </div>

            <div className="p-4 bg-slate-950 rounded-xl border border-slate-800/80 space-y-3 text-xs">
              <div className="space-y-2">
                <label className="flex items-center space-x-2.5 cursor-pointer">
                  <input
                    type="radio"
                    name="timeFormat"
                    value="12h"
                    checked={(settings.timeFormat || '12h') === '12h'}
                    onChange={() => setSettings({ ...settings, timeFormat: '12h' })}
                    className="w-4 h-4 accent-[#FAD258]"
                  />
                  <span className="font-bold text-slate-200">12-Hour Format (e.g., 02:43:17 PM)</span>
                </label>

                <label className="flex items-center space-x-2.5 cursor-pointer">
                  <input
                    type="radio"
                    name="timeFormat"
                    value="24h"
                    checked={settings.timeFormat === '24h'}
                    onChange={() => setSettings({ ...settings, timeFormat: '24h' })}
                    className="w-4 h-4 accent-[#FAD258]"
                  />
                  <span className="font-bold text-slate-200">24-Hour Format (e.g., 14:43:17)</span>
                </label>
              </div>

              <p className="text-[10px] text-slate-400 pt-2 border-t border-slate-800">
                This setting updates the header live clock and activity log timestamps instantly.
              </p>
            </div>
          </div>

          {/* Timebox Recording Window Duration Configuration (Supervisor Only) */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4 shadow-xl">
            <div className="flex items-center space-x-3">
              <div className="p-2.5 bg-blue-500/10 text-blue-400 rounded-xl border border-blue-500/30">
                <Timer className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-xs font-extrabold text-white uppercase tracking-tight">Timebox Recording Window Duration</h3>
                <p className="text-[11px] text-slate-400">Supervisor control: set how much time operators have to log readings per hourly timebox</p>
              </div>
            </div>

            <div className="p-4 bg-slate-950 rounded-xl border border-slate-800/80 space-y-4 text-xs">
              <div>
                <label className="text-slate-300 font-bold block mb-2">Select or Enter Timebox Duration (Minutes):</label>

                {/* Preset Pills */}
                <div className="flex flex-wrap items-center gap-2 mb-3">
                  {[15, 30, 45, 60].map(mins => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => setSettings({ ...settings, timeboxWindowMinutes: mins })}
                      className={`px-3 py-1.5 rounded-xl font-mono text-xs font-bold border transition-all cursor-pointer ${
                        (settings.timeboxWindowMinutes ?? 30) === mins
                          ? 'bg-blue-500 text-slate-950 border-blue-400 shadow-md shadow-blue-500/20 font-black'
                          : 'bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      {mins} Mins {mins === 30 ? '(Default)' : ''}
                    </button>
                  ))}
                </div>

                {/* Direct Number Input */}
                <div className="flex items-center space-x-2 max-w-xs">
                  <input
                    type="number"
                    min="1"
                    max="60"
                    value={settings.timeboxWindowMinutes ?? 30}
                    onChange={(e) => {
                      const val = parseInt(e.target.value, 10);
                      if (!isNaN(val) && val >= 1 && val <= 60) {
                        setSettings({ ...settings, timeboxWindowMinutes: val });
                      }
                    }}
                    className="w-24 bg-slate-900 border border-slate-800 text-blue-400 font-mono font-black rounded-lg p-2 text-sm focus:ring-2 focus:ring-blue-500 text-center"
                  />
                  <span className="text-slate-400 font-bold">Minutes per Hourly Slot</span>
                </div>
              </div>

              <div className="p-3 bg-blue-950/40 border border-blue-500/30 rounded-xl text-[11px] text-blue-200/90 leading-relaxed space-y-1">
                <div className="font-bold text-blue-300 flex items-center space-x-1.5">
                  <Clock className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                  <span>How Timebox Windows Work:</span>
                </div>
                <p>
                  For an active slot (e.g. 0800), operators can scan and log energy data from 08:00 up to{' '}
                  <strong className="text-blue-300 font-mono">{settings.timeboxWindowMinutes ?? 30} minutes</strong> past the hour.
                  Once the {settings.timeboxWindowMinutes ?? 30}-minute window expires, unrecorded timeboxes lock automatically as Missed.
                </p>
              </div>
            </div>
          </div>

          {/* Plant Feeders Dynamic Management Card */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center space-x-3">
                <div className="p-2.5 bg-[#FAD258]/20 text-amber-300 rounded-xl border border-[#FAD258]/40">
                  <Zap className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-xs font-extrabold text-white uppercase tracking-tight">Plant Feeders Dynamic Management</h3>
                  <p className="text-[11px] text-slate-400">Add, rename, delete, or reorder plant electrical feeders dynamically</p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleAddFeeder}
                className="px-3 py-1.5 bg-[#FAD258] hover:bg-[#e5bc3b] text-slate-950 font-black text-xs rounded-xl shadow transition-all flex items-center space-x-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Add New Feeder</span>
              </button>
            </div>

            <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
              {feeders.map((f, index) => (
                <div
                  key={f.id}
                  className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5 p-3 bg-slate-950 border border-slate-800 rounded-xl hover:border-slate-700 transition-colors"
                >
                  <div className="flex items-center space-x-3 w-full sm:w-auto">
                    <span className="font-mono text-xs font-bold text-slate-500 w-6 text-center shrink-0">
                      #{index + 1}
                    </span>
                    <input
                      type="text"
                      value={f.name}
                      onChange={(e) => handleUpdateFeederName(f.id, e.target.value)}
                      className="bg-slate-900 border border-slate-800 text-white text-xs font-semibold rounded-lg px-2.5 py-1.5 focus:ring-2 focus:ring-blue-500 w-full sm:w-64"
                    />
                  </div>

                  <div className="flex items-center space-x-2 shrink-0 self-end sm:self-auto">
                    <button
                      type="button"
                      onClick={() => handleToggleFeederActive(f.id)}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-mono font-bold border cursor-pointer ${
                        f.is_active
                          ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-300'
                          : 'bg-slate-900 border-slate-800 text-slate-500'
                      }`}
                    >
                      {f.is_active ? 'ACTIVE' : 'INACTIVE'}
                    </button>

                    <div className="flex items-center space-x-1 bg-slate-900 p-1 rounded-lg border border-slate-800">
                      <button
                        type="button"
                        disabled={index === 0}
                        onClick={() => handleMoveFeeder(index, 'up')}
                        className="p-1 text-slate-400 hover:text-blue-400 disabled:opacity-30 disabled:hover:text-slate-400 cursor-pointer"
                        title="Move Up"
                      >
                        <MoveUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={index === feeders.length - 1}
                        onClick={() => handleMoveFeeder(index, 'down')}
                        className="p-1 text-slate-400 hover:text-blue-400 disabled:opacity-30 disabled:hover:text-slate-400 cursor-pointer"
                        title="Move Down"
                      >
                        <MoveDown className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDeleteFeeder(f.id)}
                      className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-slate-900 rounded-lg transition-colors cursor-pointer"
                      title="Delete Feeder"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Supervisor Credential Management */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4 shadow-xl">
            <div className="flex items-center space-x-3">
              <div className="p-2.5 bg-[#FAD258]/20 text-amber-300 rounded-xl border border-[#FAD258]/40">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-xs font-extrabold text-white uppercase tracking-tight">Supervisor Credential Management</h3>
                <p className="text-[11px] text-slate-400">Update supervisor account username and access password</p>
              </div>
            </div>

            <form onSubmit={handleUpdateCredentials} className="p-4 bg-slate-950 rounded-xl border border-slate-800/80 space-y-3 text-xs">
              {credMessage && (
                <div className={`p-2.5 rounded-lg text-xs font-bold border ${
                  credMessage.isError ? 'bg-rose-950/40 border-rose-800/60 text-rose-300' : 'bg-emerald-950/40 border-emerald-800/60 text-emerald-300'
                }`}>
                  {credMessage.text}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-400 font-bold block mb-1">Supervisor Username</label>
                  <input
                    type="text"
                    required
                    value={supervisorUsername}
                    onChange={(e) => setSupervisorUsername(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-800 text-slate-100 font-mono rounded-lg p-2 focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="text-slate-400 font-bold block mb-1">Current Password * (Required for verification)</label>
                  <input
                    type="password"
                    required
                    placeholder="••••••••"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-800 text-slate-100 font-mono rounded-lg p-2 focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="text-slate-400 font-bold block mb-1">New Password (Optional)</label>
                  <input
                    type="password"
                    placeholder="Leave blank to keep current password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-800 text-slate-100 font-mono rounded-lg p-2 focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="text-slate-400 font-bold block mb-1">Confirm New Password</label>
                  <input
                    type="password"
                    placeholder="Re-enter new password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-800 text-slate-100 font-mono rounded-lg p-2 focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#FAD258] hover:bg-[#e5bc3b] text-slate-950 font-black text-xs rounded-lg transition-all flex items-center space-x-1.5 cursor-pointer"
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>Update Credentials</span>
                </button>
              </div>
            </form>
          </div>

        </div>
      </div>

    </div>
  );
};

