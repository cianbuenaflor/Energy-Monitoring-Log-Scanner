/**
 * DOLE ENERGY MONITORING LOG SCANNER
 * Navigation Sidebar Component
 */

import React from 'react';
import { UserRole } from '../../types/energy';
import { ElectricLogo } from './ElectricLogo';
import {
  LayoutDashboard,
  Camera,
  FileSpreadsheet,
  BarChart3,
  Users,
  Sliders,
  TestTube,
  History,
  Settings,
  ChevronLeft,
  ChevronRight,
  X,
  Zap
} from 'lucide-react';

interface SidebarProps {
  currentView: string;
  onNavigate: (view: string) => void;
  userRole: UserRole;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentView,
  onNavigate,
  userRole,
  isCollapsed,
  onToggleCollapse,
  isMobileOpen,
  onCloseMobile
}) => {
  const handleNavClick = (view: string) => {
    onNavigate(view);
    onCloseMobile();
  };

  const navItems = [
    {
      id: 'dashboard',
      label: 'Operational Grid',
      icon: <LayoutDashboard className="w-5 h-5" />,
      roles: ['operator', 'supervisor']
    },
    {
      id: 'records',
      label: 'Submitted Records',
      icon: <FileSpreadsheet className="w-5 h-5" />,
      roles: ['operator', 'supervisor']
    },
    {
      id: 'analytics',
      label: 'Analytics & Trends',
      icon: <BarChart3 className="w-5 h-5" />,
      roles: ['operator', 'supervisor']
    },
    // Supervisor Section
    {
      id: 'supervisor_operators',
      label: 'Operator Accounts',
      icon: <Users className="w-5 h-5" />,
      roles: ['supervisor']
    },
    {
      id: 'supervisor_logs',
      label: 'Audit Activity Logs',
      icon: <History className="w-5 h-5" />,
      roles: ['supervisor']
    },
    {
      id: 'supervisor_settings',
      label: 'System Settings',
      icon: <Settings className="w-5 h-5" />,
      roles: ['supervisor']
    }
  ];

  const visibleItems = navItems.filter(item => item.roles.includes(userRole));

  return (
    <>
      {/* Mobile Backdrop */}
      {isMobileOpen && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-40 lg:hidden"
        />
      )}

      <aside
        className={`fixed lg:static top-0 bottom-0 left-0 z-50 bg-slate-900 border-r border-slate-800 flex flex-col justify-between transition-all duration-300 ${
          isMobileOpen ? 'translate-x-0 w-64' : '-translate-x-full lg:translate-x-0'
        } ${isCollapsed ? 'lg:w-20' : 'lg:w-64'}`}
      >
        <div className="p-4 space-y-6">
          {/* Mobile Close Header */}
          <div className="flex items-center justify-between lg:hidden pb-3 border-b border-slate-800">
            <div className="flex items-center space-x-2 text-[#3B82F6] font-extrabold text-sm">
              <ElectricLogo size="sm" />
              <span>Energy Log Portal</span>
            </div>
            <button
              onClick={onCloseMobile}
              className="p-1 text-slate-400 hover:text-white rounded-lg cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Navigation Links */}
          <nav className="space-y-1.5">
            {visibleItems.map(item => {
              const isActive = currentView === item.id;
              const dataTutorialKey = `nav-${item.id}`;

              return (
                <button
                  key={item.id}
                  data-tutorial={dataTutorialKey}
                  onClick={() => handleNavClick(item.id)}
                  title={isCollapsed ? item.label : undefined}
                  className={`w-full flex items-center space-x-3 px-3.5 py-2.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                    isActive
                      ? 'bg-[#FAD258] text-slate-950 shadow-lg shadow-[#FAD258]/20 border border-[#FAD258]'
                      : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                  }`}
                >
                  <span className={`shrink-0 ${isActive ? 'text-slate-950' : 'text-slate-400'}`}>
                    {item.icon}
                  </span>
                  {(!isCollapsed || isMobileOpen) && (
                    <span className="truncate tracking-tight">{item.label}</span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Collapse Toggle Footer (Desktop) */}
        <div className="p-3 border-t border-slate-800 hidden lg:block">
          <button
            onClick={onToggleCollapse}
            className="w-full flex items-center justify-center p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            {isCollapsed ? <ChevronRight className="w-5 h-5" /> : <ChevronLeft className="w-5 h-5" />}
          </button>
        </div>
      </aside>
    </>
  );
};
