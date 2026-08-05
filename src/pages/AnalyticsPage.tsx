/**
 * DOLE ENERGY LOG MONITORING SCANNER
 * Comprehensive Analytics, Energy Trends & PDF Reporting Module
 */

import React, { useState } from 'react';
import { UserProfile, EnergyReadingRecord, SlotHour } from '../types/energy';
import { MockDb } from '../data/mockDb';
import { SLOT_HOURS, getManilaOperationalDate } from '../services/timeService';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, LineChart, Line
} from 'recharts';
import {
  BarChart3, Zap, Activity, TrendingUp, Calendar, Download,
  Sliders, Cpu, FileCheck, Layers, Gauge, RefreshCw, Printer
} from 'lucide-react';
import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';

interface AnalyticsPageProps {
  user: UserProfile;
  readings?: EnergyReadingRecord[];
}

export const AnalyticsPage: React.FC<AnalyticsPageProps> = ({ user, readings: propReadings }) => {
  const isSupervisor = user.role === 'supervisor';
  const [dbReadings, setDbReadings] = useState<EnergyReadingRecord[]>(MockDb.getReadings());
  const feeders = MockDb.getFeeders();

  React.useEffect(() => {
    const handleSync = () => setDbReadings(MockDb.getReadings());
    window.addEventListener('dole_energy_realtime_event', handleSync);
    return () => window.removeEventListener('dole_energy_realtime_event', handleSync);
  }, []);

  const readings = propReadings || dbReadings;

  // Distinct dates in DB
  const availableDates = Array.from(
    new Set(readings.map(r => r.operational_date))
  ).sort().reverse();

  const [selectedDate, setSelectedDate] = useState<string>('');

  React.useEffect(() => {
    if (availableDates.length > 0) {
      if (!selectedDate || !availableDates.includes(selectedDate)) {
        setSelectedDate(availableDates[0]);
      }
    } else {
      setSelectedDate(getManilaOperationalDate());
    }
  }, [availableDates, selectedDate]);

  // Target panel: 'main' or 'feeder'
  const [targetPanel, setTargetPanel] = useState<'main' | 'feeder'>('main');

  // Feeder selection: 'all' or specific feeder ID 'feeder_1', 'feeder_2', etc.
  const [selectedFeederNum, setSelectedFeederNum] = useState<number>(1);

  // Parameter selection
  // Main params: 'main_voltage_vab', 'main_current_a1', 'main_active_power_kw', 'main_frequency_hz'
  const [mainParam, setMainParam] = useState<'main_voltage_vab' | 'main_current_a1' | 'main_active_power_kw' | 'main_frequency_hz'>('main_active_power_kw');

  // Feeder params: 'voltage_vab', 'current_a1', 'active_power_kw', 'energy_kwh'
  const [feederParam, setFeederParam] = useState<'voltage_vab' | 'current_a1' | 'active_power_kw' | 'energy_kwh'>('active_power_kw');

  // Chart type: 'area' | 'line' | 'bar'
  const [chartType, setChartType] = useState<'area' | 'line' | 'bar'>('area');

  // PDF generation state
  const [isExportingPdf, setIsExportingPdf] = useState<boolean>(false);

  // Get active parameter details
  const getParamConfig = () => {
    if (targetPanel === 'main') {
      switch (mainParam) {
        case 'main_voltage_vab':
          return { key: 'main_voltage_vab', label: 'Main Busbar Voltage (Vab)', unit: 'V', color: '#3b82f6', bgGrad: '#3b82f6' };
        case 'main_current_a1':
          return { key: 'main_current_a1', label: 'Main Total Amperes (A1)', unit: 'A', color: '#a855f7', bgGrad: '#a855f7' };
        case 'main_active_power_kw':
          return { key: 'main_active_power_kw', label: 'Main Active Power (kW)', unit: 'kW', color: '#f59e0b', bgGrad: '#f59e0b' };
        case 'main_frequency_hz':
          return { key: 'main_frequency_hz', label: 'Grid Frequency (Hz)', unit: 'Hz', color: '#10b981', bgGrad: '#10b981' };
      }
    } else {
      const feederObj = feeders.find(f => f.feeder_number === selectedFeederNum) || { name: `Feeder ${selectedFeederNum}` };
      const prefix = `feeder_${selectedFeederNum}_`;
      switch (feederParam) {
        case 'voltage_vab':
          return { key: `${prefix}voltage_vab`, label: `${feederObj.name} Voltage (Vab)`, unit: 'V', color: '#3b82f6', bgGrad: '#3b82f6' };
        case 'current_a1':
          return { key: `${prefix}current_a1`, label: `${feederObj.name} Amperes (A1)`, unit: 'A', color: '#a855f7', bgGrad: '#a855f7' };
        case 'active_power_kw':
          return { key: `${prefix}active_power_kw`, label: `${feederObj.name} Active Power (kW)`, unit: 'kW', color: '#f59e0b', bgGrad: '#f59e0b' };
        case 'energy_kwh':
          return { key: `${prefix}energy_kwh`, label: `${feederObj.name} Energy (kWh)`, unit: 'kWh', color: '#10b981', bgGrad: '#10b981' };
      }
    }
  };

  const paramConfig = getParamConfig();

  // Filter readings for selected date
  const dateReadings = readings.filter(r => r.operational_date === selectedDate && (r.status === 'completed' || !r.status));

  // Map 24 hourly slots
  const hourlyChartData = SLOT_HOURS.map(slot => {
    const record = dateReadings.find(r => r.slot_hour === slot);
    let val: number | null = null;

    if (record && record.approved_values_json) {
      const raw = record.approved_values_json[paramConfig.key];
      if (raw !== undefined && raw !== null && !isNaN(Number(raw))) {
        val = Number(raw);
      }
    }

    return {
      slot,
      value: val,
      operator: record?.operator_name_snapshot || 'N/A',
      submittedAt: record?.submitted_at || null
    };
  });

  // Calculate Summary KPI Stats
  const validValues = hourlyChartData.map(d => d.value).filter((v): v is number => v !== null);
  const avgVal = validValues.length > 0 ? (validValues.reduce((a, b) => a + b, 0) / validValues.length).toFixed(1) : '0.0';
  const maxVal = validValues.length > 0 ? Math.max(...validValues).toFixed(1) : '0.0';
  const minVal = validValues.length > 0 ? Math.min(...validValues).toFixed(1) : '0.0';

  // Feeder Distribution Data across all active feeders
  const feederComparisonData = feeders.map(f => {
    const key = `feeder_${f.feeder_number}_${feederParam}`;
    let total = 0;
    let count = 0;
    dateReadings.forEach(r => {
      if (r.approved_values_json && r.approved_values_json[key] !== undefined) {
        total += Number(r.approved_values_json[key]) || 0;
        count++;
      }
    });

    return {
      name: f.name,
      feederNum: f.feeder_number,
      value: count > 0 ? parseFloat((total / count).toFixed(1)) : 0
    };
  });

  // Export PDF Report Function
  const handleExportPdfReport = async () => {
    const element = document.getElementById('analytics-report-container');
    if (!element) return;

    setIsExportingPdf(true);
    try {
      // Capture crisp high-DPI image of report view
      const imgData = await toPng(element, {
        quality: 0.95,
        backgroundColor: '#020617', // slate-950 background
        pixelRatio: 2,
        cacheBust: true,
      });

      const img = new Image();
      img.src = imgData;
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = reject;
      });

      const pdf = new jsPDF('p', 'mm', 'a4');
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const pdfHeight = (img.height * pdfWidth) / img.width;

      if (pdfHeight <= pageHeight) {
        pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
      } else {
        let heightLeft = pdfHeight;
        let position = 0;

        pdf.addImage(imgData, 'PNG', 0, position, pdfWidth, pdfHeight);
        heightLeft -= pageHeight;

        while (heightLeft > 0) {
          position -= pageHeight;
          pdf.addPage();
          pdf.addImage(imgData, 'PNG', 0, position, pdfWidth, pdfHeight);
          heightLeft -= pageHeight;
        }
      }

      const fileName = `DOLE_Energy_Report_${targetPanel.toUpperCase()}_${selectedDate}.pdf`;
      pdf.save(fileName);
    } catch (err) {
      console.error('PDF Export Error:', err);
      alert('Failed to generate PDF report. Please try again.');
    } finally {
      setIsExportingPdf(false);
    }
  };

  return (
    <div className="space-y-6">
      
      {/* Top Header & Export Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-900 border border-slate-800 p-4 sm:p-5 rounded-3xl shadow-xl">
        <div>
          <div className="flex items-center space-x-2 text-amber-400 font-extrabold text-xs uppercase tracking-wider mb-0.5">
            <Zap className="w-4 h-4" />
            <span>Power Metering Analytics</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight uppercase flex items-center space-x-2">
            <span>Energy Analytics & Graphing Portal</span>
          </h1>
          <p className="text-xs text-slate-400">
            Comprehensive parameter trend curves, sub-feeder load distribution, and automated PDF report generation.
          </p>
        </div>

        {isSupervisor && (
          <button
            type="button"
            disabled={isExportingPdf}
            onClick={handleExportPdfReport}
            className="px-4 py-2.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-black text-xs uppercase tracking-wider rounded-xl shadow-lg transition-all flex items-center justify-center space-x-2 cursor-pointer disabled:opacity-50 shrink-0"
          >
            {isExportingPdf ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>Generating PDF...</span>
              </>
            ) : (
              <>
                <Download className="w-4 h-4" />
                <span>Export PDF Report</span>
              </>
            )}
          </button>
        )}
      </div>

      {/* Control Panel: Dedicated Parameter Selection */}
      <div className="bg-slate-900/90 border border-slate-800 p-5 rounded-3xl shadow-xl space-y-5">
        <div className="flex flex-wrap items-center justify-between border-b border-slate-800 pb-3 gap-3">
          <div className="flex items-center space-x-2">
            <Sliders className="w-5 h-5 text-amber-400" />
            <h2 className="text-sm font-black text-white uppercase tracking-tight">Graph Parameter & Meter Controls</h2>
          </div>

          {/* Date Selector */}
          <div className="flex items-center space-x-2">
            <Calendar className="w-4 h-4 text-slate-400" />
            <span className="text-xs font-bold text-slate-300">Operational Date:</span>
            <select
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="bg-slate-950 border border-slate-800 text-white text-xs font-mono font-bold rounded-xl px-3 py-1.5 focus:ring-2 focus:ring-amber-500"
            >
              {availableDates.map(d => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Row 1: Panel Switcher (Main vs Feeders) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <label className="text-[11px] font-extrabold text-slate-300 uppercase tracking-wider block">
              1. Select Metering Panel Target
            </label>
            <div className="grid grid-cols-2 gap-2 p-1 bg-slate-950 border border-slate-800 rounded-2xl">
              <button
                type="button"
                onClick={() => setTargetPanel('main')}
                className={`py-2 px-3 rounded-xl text-xs font-black uppercase transition-all flex items-center justify-center space-x-2 cursor-pointer ${
                  targetPanel === 'main'
                    ? 'bg-amber-500 text-slate-950 shadow-md'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Cpu className="w-4 h-4" />
                <span>Main Panel</span>
              </button>

              <button
                type="button"
                onClick={() => setTargetPanel('feeder')}
                className={`py-2 px-3 rounded-xl text-xs font-black uppercase transition-all flex items-center justify-center space-x-2 cursor-pointer ${
                  targetPanel === 'feeder'
                    ? 'bg-amber-500 text-slate-950 shadow-md'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Layers className="w-4 h-4" />
                <span>FEEDERS</span>
              </button>
            </div>
          </div>

          {/* Feeder Sub-Selector (If Feeder panel is active) */}
          {targetPanel === 'feeder' ? (
            <div className="space-y-2">
              <label className="text-[11px] font-extrabold text-slate-300 uppercase tracking-wider block">
                2. Select Plant Feeder Sub-panel
              </label>
              <select
                value={selectedFeederNum}
                onChange={(e) => setSelectedFeederNum(Number(e.target.value))}
                className="w-full bg-slate-950 border border-slate-800 text-amber-300 text-xs font-extrabold rounded-2xl px-4 py-2.5 focus:ring-2 focus:ring-amber-500"
              >
                {feeders.map(f => (
                  <option key={f.id} value={f.feeder_number}>
                    Feeder #{f.feeder_number} - {f.name} {f.is_active ? '' : '(Inactive)'}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="space-y-2">
              <label className="text-[11px] font-extrabold text-slate-300 uppercase tracking-wider block">
                2. Main Panel Target
              </label>
              <div className="p-2.5 bg-slate-950 border border-slate-800 rounded-2xl text-xs font-bold text-amber-300 flex items-center space-x-2">
                <Gauge className="w-4 h-4 text-amber-400" />
                <span>Main Power Incomer Busbar Metering System</span>
              </div>
            </div>
          )}
        </div>

        {/* Row 2: Parameter Controls Selector */}
        <div className="space-y-2">
          <label className="text-[11px] font-extrabold text-slate-300 uppercase tracking-wider block">
            3. Select Electrical Parameter to Display
          </label>

          {targetPanel === 'main' ? (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <button
                type="button"
                onClick={() => setMainParam('main_voltage_vab')}
                className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer ${
                  mainParam === 'main_voltage_vab'
                    ? 'bg-blue-600/30 border-blue-500 text-blue-300 font-extrabold shadow-lg'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                <div className="text-[10px] uppercase">Voltage</div>
                <div className="text-xs font-black">Vab (Volts)</div>
              </button>

              <button
                type="button"
                onClick={() => setMainParam('main_current_a1')}
                className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer ${
                  mainParam === 'main_current_a1'
                    ? 'bg-purple-600/30 border-purple-500 text-purple-300 font-extrabold shadow-lg'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                <div className="text-[10px] uppercase">Current</div>
                <div className="text-xs font-black">A1 (Amperes)</div>
              </button>

              <button
                type="button"
                onClick={() => setMainParam('main_active_power_kw')}
                className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer ${
                  mainParam === 'main_active_power_kw'
                    ? 'bg-amber-600/30 border-amber-500 text-amber-300 font-extrabold shadow-lg'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                <div className="text-[10px] uppercase">Active Power</div>
                <div className="text-xs font-black">kW (Kilowatts)</div>
              </button>

              <button
                type="button"
                onClick={() => setMainParam('main_frequency_hz')}
                className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer ${
                  mainParam === 'main_frequency_hz'
                    ? 'bg-emerald-600/30 border-emerald-500 text-emerald-300 font-extrabold shadow-lg'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                <div className="text-[10px] uppercase">Frequency</div>
                <div className="text-xs font-black">Hz (Hertz)</div>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <button
                type="button"
                onClick={() => setFeederParam('voltage_vab')}
                className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer ${
                  feederParam === 'voltage_vab'
                    ? 'bg-blue-600/30 border-blue-500 text-blue-300 font-extrabold shadow-lg'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                <div className="text-[10px] uppercase">Voltage</div>
                <div className="text-xs font-black">Vab (Volts)</div>
              </button>

              <button
                type="button"
                onClick={() => setFeederParam('current_a1')}
                className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer ${
                  feederParam === 'current_a1'
                    ? 'bg-purple-600/30 border-purple-500 text-purple-300 font-extrabold shadow-lg'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                <div className="text-[10px] uppercase">Current</div>
                <div className="text-xs font-black">A1 (Amperes)</div>
              </button>

              <button
                type="button"
                onClick={() => setFeederParam('active_power_kw')}
                className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer ${
                  feederParam === 'active_power_kw'
                    ? 'bg-amber-600/30 border-amber-500 text-amber-300 font-extrabold shadow-lg'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                <div className="text-[10px] uppercase">Active Power</div>
                <div className="text-xs font-black">kW (Kilowatts)</div>
              </button>

              <button
                type="button"
                onClick={() => setFeederParam('energy_kwh')}
                className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer ${
                  feederParam === 'energy_kwh'
                    ? 'bg-emerald-600/30 border-emerald-500 text-emerald-300 font-extrabold shadow-lg'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                <div className="text-[10px] uppercase">Energy</div>
                <div className="text-xs font-black">kWh (Kilowatt-hours)</div>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* REPORT CONTAINER FOR PDF CAPTURE */}
      <div id="analytics-report-container" className="space-y-6 bg-slate-950 p-2 rounded-3xl">

        {/* Report Header Banner */}
        <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <div className="text-[10px] font-mono text-slate-400 uppercase">
              DOLE Energy Monitor • Official Report Snapshot
            </div>
            <div className="text-sm font-black text-white uppercase">
              {paramConfig.label} Curve — {selectedDate}
            </div>
          </div>

          <div className="text-right text-[10px] font-mono text-slate-400">
            <div>Generated by: <strong className="text-amber-400">{user.full_name}</strong> ({user.role})</div>
            <div>Date: {new Date().toLocaleDateString('en-US')}</div>
          </div>
        </div>

        {/* KPI Statistics Overview Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl space-y-1">
            <div className="text-[10px] uppercase font-bold text-slate-400">Average Parameter</div>
            <div className="text-2xl font-black font-mono text-amber-400">
              {avgVal} <span className="text-xs font-normal text-slate-300">{paramConfig.unit}</span>
            </div>
            <div className="text-[9.5px] text-slate-500">Hourly mean for {selectedDate}</div>
          </div>

          <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl space-y-1">
            <div className="text-[10px] uppercase font-bold text-slate-400">Peak Recorded Value</div>
            <div className="text-2xl font-black font-mono text-emerald-400">
              {maxVal} <span className="text-xs font-normal text-slate-300">{paramConfig.unit}</span>
            </div>
            <div className="text-[9.5px] text-slate-500">Maximum value detected</div>
          </div>

          <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl space-y-1">
            <div className="text-[10px] uppercase font-bold text-slate-400">Minimum Recorded Value</div>
            <div className="text-2xl font-black font-mono text-blue-400">
              {minVal} <span className="text-xs font-normal text-slate-300">{paramConfig.unit}</span>
            </div>
            <div className="text-[9.5px] text-slate-500">Lowest value detected</div>
          </div>

          <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl space-y-1">
            <div className="text-[10px] uppercase font-bold text-slate-400">Recorded Slots</div>
            <div className="text-2xl font-black font-mono text-purple-400">
              {dateReadings.length} / 24
            </div>
            <div className="text-[9.5px] text-slate-500">Completed time entries</div>
          </div>
        </div>

        {/* Main 24-Hour Hourly Trend Chart */}
        <div className="bg-slate-900 border border-slate-800 p-5 rounded-3xl space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-xs font-extrabold text-white uppercase tracking-wider">
                24-Hour Operational Curve: {paramConfig.label}
              </h3>
              <p className="text-[11px] text-slate-400">Hourly readings from slot 0100 to 2400 for operational date {selectedDate}</p>
            </div>

            {/* Chart Type Selector */}
            <div className="flex items-center space-x-1 bg-slate-950 p-1 rounded-xl border border-slate-800">
              <button
                type="button"
                onClick={() => setChartType('area')}
                className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold cursor-pointer ${
                  chartType === 'area' ? 'bg-amber-500 text-slate-950' : 'text-slate-400'
                }`}
              >
                AREA
              </button>
              <button
                type="button"
                onClick={() => setChartType('line')}
                className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold cursor-pointer ${
                  chartType === 'line' ? 'bg-amber-500 text-slate-950' : 'text-slate-400'
                }`}
              >
                LINE
              </button>
              <button
                type="button"
                onClick={() => setChartType('bar')}
                className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold cursor-pointer ${
                  chartType === 'bar' ? 'bg-amber-500 text-slate-950' : 'text-slate-400'
                }`}
              >
                BAR
              </button>
            </div>
          </div>

          <div className="h-72 w-full pt-2">
            {dateReadings.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                {chartType === 'area' ? (
                  <AreaChart data={hourlyChartData}>
                    <defs>
                      <linearGradient id="paramGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={paramConfig.color} stopOpacity={0.4}/>
                        <stop offset="95%" stopColor={paramConfig.color} stopOpacity={0.0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="slot" stroke="#64748b" tick={{ fontSize: 10, fill: '#94a3b8' }} />
                    <YAxis stroke="#64748b" tick={{ fontSize: 10, fill: '#94a3b8' }} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '0.75rem', fontSize: '12px' }}
                      formatter={(val: any) => [`${val} ${paramConfig.unit}`, paramConfig.label]}
                    />
                    <Area type="monotone" dataKey="value" stroke={paramConfig.color} strokeWidth={2.5} fillOpacity={1} fill="url(#paramGrad)" name={paramConfig.label} connectNulls />
                  </AreaChart>
                ) : chartType === 'line' ? (
                  <LineChart data={hourlyChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="slot" stroke="#64748b" tick={{ fontSize: 10, fill: '#94a3b8' }} />
                    <YAxis stroke="#64748b" tick={{ fontSize: 10, fill: '#94a3b8' }} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '0.75rem', fontSize: '12px' }}
                      formatter={(val: any) => [`${val} ${paramConfig.unit}`, paramConfig.label]}
                    />
                    <Line type="monotone" dataKey="value" stroke={paramConfig.color} strokeWidth={3} dot={{ r: 4, fill: paramConfig.color }} connectNulls />
                  </LineChart>
                ) : (
                  <BarChart data={hourlyChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="slot" stroke="#64748b" tick={{ fontSize: 10, fill: '#94a3b8' }} />
                    <YAxis stroke="#64748b" tick={{ fontSize: 10, fill: '#94a3b8' }} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '0.75rem', fontSize: '12px' }}
                      formatter={(val: any) => [`${val} ${paramConfig.unit}`, paramConfig.label]}
                    />
                    <Bar dataKey="value" fill={paramConfig.color} radius={[6, 6, 0, 0]} name={paramConfig.label} />
                  </BarChart>
                )}
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-slate-500 font-mono">
                No recorded readings for {selectedDate}. Select another date above.
              </div>
            )}
          </div>
        </div>

        {/* Feeder Distribution Bar Chart (When parameter applies to feeders) */}
        {targetPanel === 'feeder' && (
          <div className="bg-slate-900 border border-slate-800 p-5 rounded-3xl space-y-4">
            <h3 className="text-xs font-extrabold text-white uppercase tracking-wider">
              12 Feeder Load Distribution Comparison ({feederParam.toUpperCase()}) — {selectedDate}
            </h3>

            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={feederComparisonData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="name" stroke="#64748b" tick={{ fontSize: 10, fill: '#94a3b8' }} />
                  <YAxis stroke="#64748b" tick={{ fontSize: 10, fill: '#94a3b8' }} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '0.75rem', fontSize: '12px' }}
                    formatter={(val: any) => [`${val} ${paramConfig.unit}`, 'Average Value']}
                  />
                  <Bar dataKey="value" fill="#10b981" radius={[6, 6, 0, 0]} name="Feeder Mean" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};

