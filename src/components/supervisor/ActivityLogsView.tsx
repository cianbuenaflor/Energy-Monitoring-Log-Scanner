/**
 * DOLE ENERGY LOG MONITORING SCANNER
 * Activity Audit Logs Component
 */

import React, { useState } from 'react';
import { ActivityLog } from '../../types/energy';
import { MockDb } from '../../data/mockDb';
import { formatFullTimestamp } from '../../services/timeService';
import { History, Search, User, Trash2 } from 'lucide-react';
import { ConfirmModal } from '../common/ConfirmModal';

export const ActivityLogsView: React.FC = () => {
  const [logs, setLogs] = useState<ActivityLog[]>(() => MockDb.getActivityLogs());
  const [search, setSearch] = useState('');
  const [logToDelete, setLogToDelete] = useState<ActivityLog | null>(null);
  const timeFormat = MockDb.getSettings().timeFormat || '12h';

  const refreshLogs = () => {
    setLogs(MockDb.getActivityLogs());
  };

  React.useEffect(() => {
    const handleSync = () => refreshLogs();
    window.addEventListener('dole_energy_realtime_event', handleSync);
    return () => window.removeEventListener('dole_energy_realtime_event', handleSync);
  }, []);

  const handleDeleteLog = () => {
    if (logToDelete) {
      MockDb.deleteActivityLog(logToDelete.id);
      setLogToDelete(null);
      refreshLogs();
    }
  };

  const filteredLogs = logs
    .filter(l =>
      l.user_name.toLowerCase().includes(search.toLowerCase()) ||
      l.action.toLowerCase().includes(search.toLowerCase()) ||
      l.entity_type.toLowerCase().includes(search.toLowerCase())
    )
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  return (
    <div className="space-y-4">

      {/* Top Banner */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 sm:p-5 flex items-center justify-between">
        <div>
          <h2 className="text-xs font-extrabold text-white tracking-tight uppercase flex items-center space-x-1.5">
            <History className="w-4 h-4 text-amber-400" />
            <span>System Activity Audit Logs</span>
          </h2>
          <p className="text-[11px] text-slate-400 mt-0.5">
            Audit trailing of all operator logins, reading submissions, manual corrections, user management, and OCR template changes.
          </p>
        </div>
      </div>

      {/* Logs Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2.5" />
          <input
            type="text"
            placeholder="Search activity logs..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-slate-950 border border-slate-800 text-slate-200 text-xs rounded-lg pl-8 pr-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-amber-500"
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-300">
            <thead className="bg-slate-950 text-slate-400 font-mono text-[10px] uppercase border-b border-slate-800">
              <tr>
                <th className="py-2.5 px-3">Date & Time</th>
                <th className="py-2.5 px-3">User</th>
                <th className="py-2.5 px-3">Action</th>
                <th className="py-2.5 px-3">Processing Method</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3">Metadata / Details</th>
                <th className="py-2.5 px-3 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-sans">
              {filteredLogs.map(l => {
                const method = l.processing_method || 'System';
                const status = l.status || 'Success';

                return (
                  <tr key={l.id} className="hover:bg-slate-800/40">
                    <td className="py-2.5 px-3 font-mono text-slate-300 text-[11px] whitespace-nowrap">
                      {formatFullTimestamp(l.created_at, timeFormat)}
                    </td>
                    <td className="py-2.5 px-3 font-bold text-white flex items-center space-x-1.5">
                      <User className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      <span>{l.user_name}</span>
                    </td>
                    <td className="py-2.5 px-3 font-mono">
                      <span className="px-1.5 py-0.5 rounded bg-slate-800 text-amber-300 font-bold text-[9px]">
                        {l.action}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-mono">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        method === 'AI OCR' ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30' :
                        method === 'Manual Entry' ? 'bg-blue-500/20 text-blue-300 border border-blue-500/30' :
                        method === 'Local OCR' ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' :
                        'bg-slate-800 text-slate-400'
                      }`}>
                        {method}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-mono">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        status === 'Success' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'
                      }`}>
                        {status}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[11px] text-slate-400">
                      {JSON.stringify(l.metadata || {})}
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <button
                        onClick={() => setLogToDelete(l)}
                        className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                        title="Delete Activity Log"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <ConfirmModal
        isOpen={!!logToDelete}
        title="Delete Activity Log"
        message={`Are you sure you want to delete this activity log (${logToDelete?.action} by ${logToDelete?.user_name})? This action cannot be undone.`}
        confirmLabel="Delete Log"
        cancelLabel="Cancel"
        isDanger={true}
        onConfirm={handleDeleteLog}
        onCancel={() => setLogToDelete(null)}
      />

    </div>
  );
};
