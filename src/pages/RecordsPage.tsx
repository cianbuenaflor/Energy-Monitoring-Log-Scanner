/**
 * DOLE ENERGY LOG MONITORING SCANNER
 * Submitted Records Log & Hierarchical Archive
 */

import React, { useState } from 'react';
import { UserProfile, EnergyReadingRecord } from '../types/energy';
import { SLOT_HOURS } from '../services/timeService';
import { MockDb } from '../data/mockDb';
import { exportReadingsToExcel } from '../services/excelExport';
import { exportReadingsToPdf } from '../services/pdfExport';
import { ReadingDetailModal } from '../components/records/ReadingDetailModal';
import { ConfirmModal } from '../components/common/ConfirmModal';
import {
  FileText,
  Download,
  Eye,
  Trash2,
  Image as ImageIcon,
  X,
  Folder,
  Calendar,
  ChevronRight,
  ArrowLeft,
  Search,
  Database,
  CheckCircle2,
  Clock
} from 'lucide-react';
import { logActivity } from '../services/activityLogger';

interface RecordsPageProps {
  user: UserProfile;
  readings?: EnergyReadingRecord[];
}

export const RecordsPage: React.FC<RecordsPageProps> = ({ user, readings: propReadings }) => {
  const [dbReadings, setDbReadings] = useState<EnergyReadingRecord[]>(MockDb.getReadings());
  
  // View Mode: 'table' (Master Table) or 'folder' (Hierarchical Folders)
  const [viewMode, setViewMode] = useState<'table' | 'folder'>('table');

  // Hierarchical Archive State: Year -> Month -> Date
  const [selectedYear, setSelectedYear] = useState<string | null>(null);
  const [selectedMonth, setSelectedMonth] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>('ALL');

  // Filters inside Compiled Date View
  const [selectedShift, setSelectedShift] = useState('ALL');
  const [selectedSlot, setSelectedSlot] = useState('ALL');
  const [searchFilter, setSearchFilter] = useState('');

  // Modals state
  const [inspectedRecord, setInspectedRecord] = useState<EnergyReadingRecord | null>(null);
  const [recordToDelete, setRecordToDelete] = useState<EnergyReadingRecord | null>(null);
  const [viewingImageRecord, setViewingImageRecord] = useState<EnergyReadingRecord | null>(null);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);

  const isSupervisor = user.role === 'supervisor';

  const refreshReadings = () => {
    setDbReadings(MockDb.getReadings());
  };

  React.useEffect(() => {
    const handleSync = () => refreshReadings();
    window.addEventListener('dole_energy_realtime_event', handleSync);
    return () => window.removeEventListener('dole_energy_realtime_event', handleSync);
  }, []);

  const handleDeleteRecord = () => {
    if (recordToDelete) {
      MockDb.deleteReading(recordToDelete.id);
      logActivity(
        user.id,
        user.full_name,
        'RECORD_DELETED',
        'ENERGY_READING',
        { slot: recordToDelete.slot_hour, date: recordToDelete.operational_date }
      );
      setRecordToDelete(null);
      refreshReadings();
    }
  };

  // Requirement 1: Common Ecosystem — Records from ALL operators are visible across all accounts
  const rawReadings = propReadings || dbReadings;

  // Helper to sort readings in descending order (most recently recorded first)
  const sortReadingsDesc = (records: EnergyReadingRecord[]) => {
    return [...records].sort((a, b) => {
      const timeA = a.submitted_at ? new Date(a.submitted_at).getTime() : 0;
      const timeB = b.submitted_at ? new Date(b.submitted_at).getTime() : 0;
      if (timeA && timeB && timeA !== timeB) {
        return timeB - timeA;
      }
      const dateComp = (b.operational_date || '').localeCompare(a.operational_date || '');
      if (dateComp !== 0) return dateComp;
      return (b.slot_hour || '').localeCompare(a.slot_hour || '');
    });
  };

  const allReadings = sortReadingsDesc(rawReadings);

  // Extract list of all distinct operational dates in DB sorted descending
  const allAvailableDates = Array.from<string>(
    new Set(allReadings.map(r => r.operational_date))
  ).sort().reverse();

  // Extract list of distinct Years present in database
  const availableYears = Array.from<string>(
    new Set(allReadings.map(r => r.operational_date.slice(0, 4)))
  ).sort().reverse();

  // If no year selected yet and we have data, auto-default to current year or let user pick year/month
  const currentNavYear = selectedYear || (availableYears.length > 0 ? availableYears[0] : new Date().getFullYear().toString());

  // Extract Months for selected year
  const availableMonths = Array.from<string>(
    new Set(
      allReadings
        .filter(r => r.operational_date.startsWith(currentNavYear))
        .map(r => r.operational_date.slice(0, 7)) // YYYY-MM
    )
  ).sort().reverse();

  // Extract Dates for selected month
  const currentNavMonth = selectedMonth;
  const availableDates = currentNavMonth
    ? Array.from<string>(
        new Set(
          allReadings
            .filter(r => r.operational_date.startsWith(currentNavMonth))
            .map(r => r.operational_date) // YYYY-MM-DD
        )
      ).sort().reverse()
    : [];

  // Filtered readings for currently selected date view (or general search)
  const dateReadings = sortReadingsDesc(
    allReadings.filter(r => {
      if (selectedDate && selectedDate !== 'ALL' && r.operational_date !== selectedDate) return false;
      if (searchFilter && !r.operational_date.includes(searchFilter) && !r.operator_name_snapshot.toLowerCase().includes(searchFilter.toLowerCase())) return false;
      if (selectedShift !== 'ALL' && r.shift_snapshot !== selectedShift) return false;
      if (selectedSlot !== 'ALL' && r.slot_hour !== selectedSlot) return false;
      return true;
    })
  );

  const handleExcelExport = async () => {
    if (!isSupervisor) {
      alert('Excel export is restricted to Supervisors.');
      return;
    }

    try {
      const recordsToExport = (selectedDate && selectedDate !== 'ALL') ? dateReadings : allReadings;
      await exportReadingsToExcel(
        recordsToExport,
        `DOLE_Energy_Log_${(selectedDate && selectedDate !== 'ALL') ? selectedDate : 'All_Records'}_${new Date().toISOString().slice(0, 10)}.xlsx`,
        (selectedDate && selectedDate !== 'ALL') ? selectedDate : undefined
      );

      logActivity(
        user.id,
        user.full_name,
        'EXCEL_EXPORT_GENERATED',
        'EXPORT',
        { count: recordsToExport.length }
      );
    } catch (e) {
      console.error('Excel export error', e);
      alert('Failed to generate Excel file');
    }
  };

  const handlePdfExport = async () => {
    const targetDate = (selectedDate && selectedDate !== 'ALL') ? selectedDate : (allAvailableDates[0] || new Date().toISOString().slice(0, 10));

    if (isGeneratingPdf) return;

    try {
      setIsGeneratingPdf(true);
      await exportReadingsToPdf(
        allReadings,
        targetDate,
        `DOLE_Substation_Distribution_Log_${targetDate}.pdf`
      );

      logActivity(
        user.id,
        user.full_name,
        'PDF_EXPORT_GENERATED',
        'EXPORT',
        { date: targetDate }
      );
    } catch (e) {
      console.error('PDF export error', e);
      alert('Failed to generate PDF report');
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const handleSaveUpdatedRecord = (updatedRecord: EnergyReadingRecord) => {
    MockDb.saveReading(updatedRecord);
    logActivity(
      user.id,
      user.full_name,
      'RECORD_CORRECTED',
      'ENERGY_READING',
      { slot: updatedRecord.slot_hour, date: updatedRecord.operational_date }
    );
    alert(`Record for Slot ${updatedRecord.slot_hour} updated successfully.`);
    setInspectedRecord(null);
    refreshReadings();
  };

  const formatMonthName = (yearMonthStr: string) => {
    const [year, month] = yearMonthStr.split('-');
    const dateObj = new Date(parseInt(year), parseInt(month) - 1, 1);
    return dateObj.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  };

  const formatDateDisplay = (dateStr: string) => {
    if (!dateStr || dateStr === 'ALL') return 'All Historical Operational Dates';
    const [year, month, day] = dateStr.split('-');
    const dateObj = new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
    return dateObj.toLocaleDateString('en-US', { weekday: 'short', month: 'long', day: 'numeric', year: 'numeric' });
  };

  return (
    <div className="space-y-5">

      {/* Top Header Banner */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-3 shadow-xl">
        <div>
          <h2 className="text-xs sm:text-sm font-extrabold text-white tracking-tight uppercase flex items-center space-x-2">
            <Database className="w-4 h-4 text-amber-400 shrink-0" />
            <span>Shared Energy Database & Historical Records Archive</span>
          </h2>
          <p className="text-[11px] sm:text-xs text-slate-400 mt-0.5">
            Common ecosystem repository across all operator shifts. Historical records are preserved permanently across all operational dates.
          </p>
        </div>

        <div className="flex items-center space-x-2 shrink-0 flex-wrap">
          {/* View Mode Toggle */}
          <div className="flex items-center p-1 bg-slate-950 border border-slate-800 rounded-xl text-xs font-bold font-mono">
            <button
              onClick={() => setViewMode('table')}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-amber-500 text-slate-950 font-black shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Master Log Table ({allReadings.length})
            </button>
            <button
              onClick={() => setViewMode('folder')}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                viewMode === 'folder'
                  ? 'bg-amber-500 text-slate-950 font-black shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Folder Archive
            </button>
          </div>
        </div>
      </div>

      {/* Breadcrumb / Mode Bar */}
      {viewMode === 'folder' && (
        <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-3 flex items-center justify-between flex-wrap gap-2 text-xs font-mono">
          <div className="flex items-center space-x-2 flex-wrap">
            <button
              onClick={() => {
                setSelectedYear(null);
                setSelectedMonth(null);
              }}
              className="text-amber-400 hover:underline font-bold flex items-center space-x-1 cursor-pointer"
            >
              <Folder className="w-3.5 h-3.5" />
              <span>Database Archive</span>
            </button>

            {currentNavYear && (
              <>
                <ChevronRight className="w-3.5 h-3.5 text-slate-600" />
                <button
                  onClick={() => {
                    setSelectedYear(currentNavYear);
                    setSelectedMonth(null);
                  }}
                  className={`font-bold hover:underline cursor-pointer ${selectedMonth ? 'text-slate-300' : 'text-amber-300 font-black'}`}
                >
                  Year {currentNavYear}
                </button>
              </>
            )}

            {selectedMonth && (
              <>
                <ChevronRight className="w-3.5 h-3.5 text-slate-600" />
                <button
                  onClick={() => {
                    // Stay in month
                  }}
                  className="font-bold text-amber-300 font-black"
                >
                  {formatMonthName(selectedMonth)}
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* FOLDER ARCHIVE VIEW MODE */}
      {viewMode === 'folder' && (
        <div className="space-y-6">

          {/* Years Selector Bar */}
          {availableYears.length > 1 && (
            <div className="flex items-center space-x-2 overflow-x-auto pb-1">
              <span className="text-xs text-slate-400 font-bold uppercase mr-1">Select Year:</span>
              {availableYears.map(yr => (
                <button
                  key={yr}
                  onClick={() => {
                    setSelectedYear(yr);
                    setSelectedMonth(null);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                    currentNavYear === yr
                      ? 'bg-amber-500 text-slate-950 shadow-md'
                      : 'bg-slate-900 border border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  Year {yr}
                </button>
              ))}
            </div>
          )}

          {/* Month Boxes */}
          {!selectedMonth && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-extrabold text-white uppercase tracking-wider flex items-center space-x-2">
                  <Folder className="w-4 h-4 text-amber-400" />
                  <span>Monthly Record Folders — Year {currentNavYear}</span>
                </h3>
                <span className="text-[10px] font-mono text-slate-400">{availableMonths.length} Active Months</span>
              </div>

              {availableMonths.length === 0 ? (
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center text-slate-500 text-xs">
                  No submitted energy records found for Year {currentNavYear}.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {availableMonths.map(monthStr => {
                    const monthReadings = allReadings.filter(r => r.operational_date.startsWith(monthStr));
                    const uniqueDaysCount = new Set(monthReadings.map(r => r.operational_date)).size;

                    return (
                      <button
                        key={monthStr}
                        onClick={() => setSelectedMonth(monthStr)}
                        className="bg-slate-900 hover:bg-slate-800/80 border border-slate-800 hover:border-amber-500/50 rounded-2xl p-4 text-left transition-all group shadow-lg cursor-pointer space-y-3"
                      >
                        <div className="flex items-center justify-between">
                          <div className="p-2.5 bg-amber-500/10 text-amber-400 rounded-xl border border-amber-500/30 group-hover:scale-105 transition-transform">
                            <Folder className="w-5 h-5" />
                          </div>
                          <span className="text-[10px] font-mono font-bold bg-slate-950 px-2 py-1 rounded-lg border border-slate-800 text-slate-400 group-hover:text-amber-400">
                            Open Month Folder →
                          </span>
                        </div>

                        <div>
                          <h4 className="text-sm font-extrabold text-white tracking-tight">
                            {formatMonthName(monthStr)}
                          </h4>
                          <div className="flex items-center space-x-3 text-[11px] text-slate-400 mt-1">
                            <span><strong className="text-amber-400">{uniqueDaysCount}</strong> Operational Days</span>
                            <span>•</span>
                            <span><strong className="text-emerald-400">{monthReadings.length}</strong> Hourly Records</span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Day Boxes */}
          {selectedMonth && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-extrabold text-white uppercase tracking-wider flex items-center space-x-2">
                  <Calendar className="w-4 h-4 text-emerald-400" />
                  <span>Daily Recorded Folders — {formatMonthName(selectedMonth)}</span>
                </h3>
                <span className="text-[10px] font-mono text-slate-400">{availableDates.length} Recorded Days</span>
              </div>

              {availableDates.length === 0 ? (
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center text-slate-500 text-xs">
                  No operational records found in {formatMonthName(selectedMonth)}.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {availableDates.map(dateStr => {
                    const dateRecords = allReadings.filter(r => r.operational_date === dateStr);
                    const completedSlots = dateRecords.filter(r => r.status === 'completed').length;

                    return (
                      <button
                        key={dateStr}
                        onClick={() => {
                          setSelectedDate(dateStr);
                          setViewMode('table');
                        }}
                        className="bg-slate-900 hover:bg-slate-800/80 border border-slate-800 hover:border-emerald-500/50 rounded-2xl p-4 text-left transition-all group shadow-lg cursor-pointer space-y-3"
                      >
                        <div className="flex items-center justify-between">
                          <div className="p-2.5 bg-emerald-500/10 text-emerald-400 rounded-xl border border-emerald-500/30 group-hover:scale-105 transition-transform">
                            <Calendar className="w-5 h-5" />
                          </div>
                          <span className="text-[10px] font-mono font-extrabold bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded-md border border-emerald-500/30">
                            {completedSlots} / 24 Slots Logged
                          </span>
                        </div>

                        <div>
                          <h4 className="text-sm font-extrabold font-mono text-white tracking-tight">
                            {dateStr}
                          </h4>
                          <p className="text-[11px] text-slate-400 mt-0.5">
                            {formatDateDisplay(dateStr)}
                          </p>
                        </div>

                        <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-[10px] text-slate-400">
                          <span>Click to view compiled table</span>
                          <ChevronRight className="w-4 h-4 text-emerald-400 group-hover:translate-x-1 transition-transform" />
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

        </div>
      )}

      {/* MASTER LOG TABLE VIEW MODE */}
      {viewMode === 'table' && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4 shadow-xl">
          
          {/* Active Date & Export Header */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-800 pb-3">
            <div>
              <div className="flex items-center space-x-2">
                <span className="text-xs font-mono font-extrabold text-amber-400 bg-amber-500/10 px-2.5 py-0.5 rounded-lg border border-amber-500/20">
                  {selectedDate === 'ALL' ? 'ALL DATES' : selectedDate}
                </span>
                <span className="text-xs text-slate-300 font-bold">{formatDateDisplay(selectedDate)}</span>
              </div>
              <p className="text-[11px] text-slate-400 mt-1">
                Showing {dateReadings.length} of {allReadings.length} total submitted energy reading records across all operational shifts.
              </p>
            </div>

            <div className="flex items-center space-x-2 shrink-0 flex-wrap">
              {isSupervisor && (
                <button
                  onClick={handlePdfExport}
                  disabled={isGeneratingPdf}
                  className="px-3.5 py-1.5 bg-gradient-to-r from-red-600 to-amber-600 hover:from-red-500 hover:to-amber-500 disabled:opacity-50 text-white font-extrabold text-xs rounded-xl shadow transition-all flex items-center space-x-1.5 cursor-pointer disabled:cursor-not-allowed"
                  title="Export Official A3 Landscape PDF Report"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>{isGeneratingPdf ? 'Generating PDF...' : 'Export PDF (.pdf)'}</span>
                </button>
              )}
              {isSupervisor && (
                <button
                  onClick={handleExcelExport}
                  className="px-3.5 py-1.5 bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500 text-slate-950 font-extrabold text-xs rounded-xl shadow transition-all flex items-center space-x-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export Excel (.xlsx)</span>
                </button>
              )}
            </div>
          </div>

          {/* Filter Bar inside Table View */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 bg-slate-950 p-3 rounded-xl border border-slate-800">
            <div>
              <label className="text-[10px] font-bold text-slate-400 block mb-1 uppercase">Filter Operational Date</label>
              <select
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="w-full bg-slate-900 border border-slate-800 text-amber-300 font-mono text-xs rounded-lg px-2.5 py-1.5 focus:ring-2 focus:ring-amber-500"
              >
                <option value="ALL">ALL DATES ({allReadings.length} Records)</option>
                {allAvailableDates.map(d => {
                  const cnt = allReadings.filter(r => r.operational_date === d).length;
                  return (
                    <option key={d} value={d}>{d} ({cnt} records)</option>
                  );
                })}
              </select>
            </div>

            <div>
              <label className="text-[10px] font-bold text-slate-400 block mb-1 uppercase">Filter by Shift</label>
              <select
                value={selectedShift}
                onChange={(e) => setSelectedShift(e.target.value)}
                className="w-full bg-slate-900 border border-slate-800 text-white text-xs rounded-lg px-2.5 py-1.5 focus:ring-2 focus:ring-amber-500"
              >
                <option value="ALL">All Shifts</option>
                <option value="Morning">Morning Shift</option>
                <option value="Night">Night Shift</option>
              </select>
            </div>

            <div>
              <label className="text-[10px] font-bold text-slate-400 block mb-1 uppercase">Filter by Slot Hour</label>
              <select
                value={selectedSlot}
                onChange={(e) => setSelectedSlot(e.target.value)}
                className="w-full bg-slate-900 border border-slate-800 text-white text-xs font-mono rounded-lg px-2.5 py-1.5 focus:ring-2 focus:ring-amber-500"
              >
                <option value="ALL">All 24 Slots</option>
                {SLOT_HOURS.map(s => (
                  <option key={s} value={s}>Slot {s}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-[10px] font-bold text-slate-400 block mb-1 uppercase">Search Operator / Date</label>
              <div className="relative">
                <input
                  type="text"
                  placeholder="Search operator or date..."
                  value={searchFilter}
                  onChange={(e) => setSearchFilter(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 text-white text-xs rounded-lg pl-8 pr-2.5 py-1.5 focus:ring-2 focus:ring-amber-500"
                />
                <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2" />
              </div>
            </div>
          </div>

          {/* Compiled Readings Table */}
          <div className="overflow-x-auto pt-1">
            <table className="w-full text-left text-sm text-slate-200">
              <thead className="bg-slate-950/90 text-slate-400 font-mono text-xs uppercase tracking-wider border-b border-slate-800">
                <tr>
                  <th className="py-3 px-4">Photo Proof</th>
                  <th className="py-3 px-4">Operational Date</th>
                  <th className="py-3 px-4">Slot Hour</th>
                  <th className="py-3 px-4">Operator Name</th>
                  <th className="py-3 px-4">Shift</th>
                  <th className="py-3 px-4">Main Active Power</th>
                  <th className="py-3 px-4">Submitted At</th>
                  <th className="py-3 px-4 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 font-sans text-sm sm:text-base leading-snug">
                {dateReadings.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 px-4 text-center text-slate-500 font-medium text-sm">
                      No submitted energy readings recorded matching the applied filters.
                    </td>
                  </tr>
                ) : (
                  dateReadings.map(r => (
                    <tr key={r.id} className="hover:bg-slate-800/50 transition-colors">
                      <td className="py-3 px-4">
                        {r.source_image_url ? (
                          <button
                            onClick={() => setViewingImageRecord(r)}
                            className="w-11 h-11 rounded-lg overflow-hidden border border-slate-700 hover:border-amber-500 transition-all cursor-pointer relative group shrink-0"
                            title="Click to view captured screen photo"
                          >
                            <img
                              src={r.source_image_url}
                              alt={`Photo for Slot ${r.slot_hour}`}
                              className="w-full h-full object-cover group-hover:scale-110 transition-transform"
                            />
                            <div className="absolute inset-0 bg-black/30 group-hover:bg-black/0 transition-colors flex items-center justify-center">
                              <ImageIcon className="w-4 h-4 text-white drop-shadow opacity-80 group-hover:opacity-100" />
                            </div>
                          </button>
                        ) : (
                          <div className="w-11 h-11 rounded-lg bg-slate-950 border border-slate-800/80 flex items-center justify-center text-slate-500 text-xs font-semibold">
                            No Photo
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 font-mono font-black text-[#FAD258] text-sm sm:text-base">{r.operational_date}</td>
                      <td className="py-3.5 px-4 font-mono font-black text-white text-sm sm:text-base">{r.slot_hour}</td>
                      <td className="py-3.5 px-4 font-bold text-white text-sm sm:text-base">{r.operator_name_snapshot}</td>
                      <td className="py-3.5 px-4 text-slate-300 font-medium text-sm sm:text-base">{r.shift_snapshot}</td>
                      <td className="py-3.5 px-4 font-mono font-black text-emerald-400 text-sm sm:text-base">
                        {r.approved_values_json?.main_active_power_kw ?? '-'} kW
                      </td>
                      <td className="py-3.5 px-4 font-mono font-bold text-white text-xs sm:text-sm">
                        {new Date(r.submitted_at).toLocaleTimeString('en-US', { timeZone: 'Asia/Manila' })}
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <div className="flex items-center justify-center space-x-2">
                          <button
                            onClick={() => setInspectedRecord(r)}
                            className="px-3 py-1.5 bg-[#1B273A] hover:bg-[#25354E] text-[#FAD258] font-black text-xs sm:text-sm rounded-lg border border-slate-700/80 transition-colors inline-flex items-center space-x-1.5 cursor-pointer shadow-sm"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>View</span>
                          </button>

                          {isSupervisor && (
                            <button
                              onClick={() => setRecordToDelete(r)}
                              className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                              title="Delete Record"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

        </div>
      )}

      {/* Inspect / Edit Detail Modal */}
      {inspectedRecord && (
        <ReadingDetailModal
          record={inspectedRecord}
          isSupervisor={isSupervisor}
          onSaveRecord={handleSaveUpdatedRecord}
          onClose={() => setInspectedRecord(null)}
        />
      )}

      {/* Full-size Image Preview Modal */}
      {viewingImageRecord && viewingImageRecord.source_image_url && (
        <div className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-4xl w-full p-4 space-y-3 relative shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-sm font-extrabold text-white uppercase flex items-center space-x-2">
                  <ImageIcon className="w-4 h-4 text-amber-400" />
                  <span>Captured Screen Photo Proof — Slot {viewingImageRecord.slot_hour}</span>
                </h3>
                <p className="text-xs text-slate-400">
                  Date: {viewingImageRecord.operational_date} • Submitted by {viewingImageRecord.operator_name_snapshot} ({viewingImageRecord.shift_snapshot})
                </p>
              </div>
              <button
                onClick={() => setViewingImageRecord(null)}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex justify-center bg-slate-950 rounded-xl p-2 max-h-[75vh] overflow-hidden">
              <img
                src={viewingImageRecord.source_image_url}
                alt="Captured screen photo proof"
                className="max-h-[70vh] object-contain rounded-lg border border-slate-800"
              />
            </div>
          </div>
        </div>
      )}

      {/* Confirm Record Delete Modal */}
      <ConfirmModal
        isOpen={!!recordToDelete}
        title="Delete Submitted Energy Record"
        message={`Are you sure you want to delete the record for Slot ${recordToDelete?.slot_hour} on ${recordToDelete?.operational_date}? This action cannot be undone.`}
        confirmLabel="Delete Record"
        cancelLabel="Cancel"
        isDanger={true}
        onConfirm={handleDeleteRecord}
        onCancel={() => setRecordToDelete(null)}
      />

    </div>
  );
};
