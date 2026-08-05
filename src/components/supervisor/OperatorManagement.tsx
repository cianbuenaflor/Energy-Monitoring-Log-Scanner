/**
 * DOLE ENERGY LOG MONITORING SCANNER
 * Operator Account Management Component (Supervisor Only)
 */

import React, { useState } from 'react';
import { UserProfile, ShiftConfig } from '../../types/energy';
import { MockDb } from '../../data/mockDb';
import {
  UserPlus,
  Shield,
  User,
  Key,
  CheckCircle,
  XCircle,
  Search,
  Edit3,
  Trash2,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Filter,
  Power,
  AlertCircle
} from 'lucide-react';
import { logActivity } from '../../services/activityLogger';

interface OperatorManagementProps {
  currentUser: UserProfile;
  shifts?: ShiftConfig[];
}

type SortField = 'full_name' | 'username' | 'assigned_shift' | 'is_active';
type SortDirection = 'asc' | 'desc';

export const OperatorManagement: React.FC<OperatorManagementProps> = ({
  currentUser
}) => {
  const [profiles, setProfiles] = useState<UserProfile[]>(MockDb.getProfiles());

  // Search & Filter State
  const [searchQuery, setSearchQuery] = useState('');
  const [shiftFilter, setShiftFilter] = useState<'ALL' | 'Morning' | 'Night'>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'active' | 'inactive'>('ALL');

  // Sort State
  const [sortField, setSortField] = useState<SortField>('full_name');
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');

  // Modals & Dialogs State
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState<UserProfile | null>(null);
  const [showResetModal, setShowResetModal] = useState<UserProfile | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<UserProfile | null>(null);

  // Notification Banner
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Form States
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [assignedShift, setAssignedShift] = useState('Morning');

  const [editFullName, setEditFullName] = useState('');
  const [editUsername, setEditUsername] = useState('');
  const [editAssignedShift, setEditAssignedShift] = useState('Morning');

  const [resetPasswordInput, setResetPasswordInput] = useState('');

  const refreshProfiles = () => {
    setProfiles(MockDb.getProfiles());
  };

  const showBanner = (type: 'success' | 'error', message: string) => {
    setNotification({ type, message });
    setTimeout(() => {
      setNotification(null);
    }, 5000);
  };

  // Toggle or change sorting
  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection(prev => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  // Create Operator Account
  const handleCreateUser = (e: React.FormEvent) => {
    e.preventDefault();
    setNotification(null);

    const cleanUsername = username.trim().toLowerCase();
    const cleanName = fullName.trim();

    if (!cleanName || !cleanUsername || !password) {
      showBanner('error', 'Please fill in all required fields.');
      return;
    }

    if (MockDb.getProfileByUsername(cleanUsername)) {
      showBanner('error', `Username "@${cleanUsername}" is already in use.`);
      return;
    }

    try {
      const newProfile: UserProfile = {
        id: `user_${Date.now()}`,
        username: cleanUsername,
        full_name: cleanName,
        role: 'operator',
        assigned_shift: assignedShift,
        is_active: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };

      MockDb.saveProfile(newProfile);
      MockDb.setUserPassword(cleanUsername, password);

      logActivity(
        currentUser.id,
        currentUser.full_name,
        'OPERATOR_CREATED',
        'USER',
        { new_username: cleanUsername, shift: assignedShift }
      );

      setShowCreateModal(false);
      setFullName('');
      setUsername('');
      setPassword('');
      refreshProfiles();
      showBanner('success', `Operator account created for "${cleanName}" (@${cleanUsername}) successfully!`);
    } catch (err: any) {
      showBanner('error', err?.message || 'Failed to create operator account.');
    }
  };

  // Open Edit Modal
  const openEditModal = (p: UserProfile) => {
    setShowEditModal(p);
    setEditFullName(p.full_name);
    setEditUsername(p.username);
    setEditAssignedShift(p.assigned_shift);
  };

  // Submit Edit
  const handleEditUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (!showEditModal) return;

    const cleanUsername = editUsername.trim().toLowerCase();
    const cleanName = editFullName.trim();

    if (!cleanName || !cleanUsername) {
      showBanner('error', 'Name and Username cannot be empty.');
      return;
    }

    // Check collision if username changed
    if (cleanUsername !== showEditModal.username.toLowerCase()) {
      if (MockDb.getProfileByUsername(cleanUsername)) {
        showBanner('error', `Username "@${cleanUsername}" is already taken.`);
        return;
      }
    }

    try {
      const updatedProfile: UserProfile = {
        ...showEditModal,
        full_name: cleanName,
        username: cleanUsername,
        assigned_shift: editAssignedShift,
        updated_at: new Date().toISOString()
      };

      MockDb.saveProfile(updatedProfile);

      // Preserve password under new username if changed
      if (cleanUsername !== showEditModal.username.toLowerCase()) {
        const pwds = MockDb.getPasswords();
        const existingPwd = pwds[showEditModal.username.toLowerCase()] || 'password123';
        MockDb.setUserPassword(cleanUsername, existingPwd);
      }

      logActivity(
        currentUser.id,
        currentUser.full_name,
        'OPERATOR_UPDATED',
        'USER',
        { username: cleanUsername, shift: editAssignedShift }
      );

      setShowEditModal(null);
      refreshProfiles();
      showBanner('success', `Operator profile for "${cleanName}" updated successfully.`);
    } catch (err: any) {
      showBanner('error', err?.message || 'Failed to update operator profile.');
    }
  };

  // Confirm and Execute Delete Operator
  const confirmDeleteUser = () => {
    if (!deleteTarget) return;

    if (deleteTarget.role === 'supervisor') {
      showBanner('error', 'The Supervisor administrator account cannot be deleted.');
      setDeleteTarget(null);
      return;
    }

    try {
      MockDb.deleteProfile(deleteTarget.id);

      logActivity(
        currentUser.id,
        currentUser.full_name,
        'OPERATOR_DELETED',
        'USER',
        { username: deleteTarget.username, name: deleteTarget.full_name }
      );

      const deletedName = deleteTarget.full_name;
      const deletedUsername = deleteTarget.username;

      setDeleteTarget(null);
      refreshProfiles();
      showBanner('success', `Operator "${deletedName}" (@${deletedUsername}) has been permanently deleted.`);
    } catch (err: any) {
      showBanner('error', err?.message || `Failed to delete operator ${deleteTarget.full_name}.`);
      setDeleteTarget(null);
    }
  };

  // Toggle Active/Inactive Status
  const handleToggleActive = (profile: UserProfile) => {
    try {
      const updated = { ...profile, is_active: !profile.is_active };
      MockDb.saveProfile(updated);

      logActivity(
        currentUser.id,
        currentUser.full_name,
        profile.is_active ? 'OPERATOR_DEACTIVATED' : 'OPERATOR_ACTIVATED',
        'USER',
        { username: profile.username }
      );

      refreshProfiles();
      showBanner(
        'success',
        `Account for "${profile.full_name}" is now ${updated.is_active ? 'Active' : 'Deactivated'}.`
      );
    } catch (err: any) {
      showBanner('error', 'Failed to update status.');
    }
  };

  // Reset Password
  const handleResetPassword = (e: React.FormEvent) => {
    e.preventDefault();
    if (!showResetModal || !resetPasswordInput) return;

    try {
      MockDb.setUserPassword(showResetModal.username, resetPasswordInput);

      logActivity(
        currentUser.id,
        currentUser.full_name,
        'PASSWORD_RESET',
        'USER',
        { username: showResetModal.username }
      );

      showBanner('success', `Password for "${showResetModal.full_name}" has been updated.`);
      setShowResetModal(null);
      setResetPasswordInput('');
    } catch (err: any) {
      showBanner('error', 'Failed to reset password.');
    }
  };

  // Filter & Sort Processing (Only display Operator accounts)
  const filteredProfiles = profiles.filter(p => {
    // Exclude supervisor role from Operator Setup page view
    if (p.role === 'supervisor') return false;

    // Search query
    const matchSearch =
      p.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.username.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.assigned_shift.toLowerCase().includes(searchQuery.toLowerCase());

    if (!matchSearch) return false;

    // Shift filter
    if (shiftFilter !== 'ALL' && p.assigned_shift !== shiftFilter) return false;

    // Status filter
    if (statusFilter === 'active' && !p.is_active) return false;
    if (statusFilter === 'inactive' && p.is_active) return false;

    return true;
  });

  const sortedProfiles = [...filteredProfiles].sort((a, b) => {
    let aVal: any = a[sortField];
    let bVal: any = b[sortField];

    if (typeof aVal === 'string') {
      aVal = aVal.toLowerCase();
      bVal = bVal.toLowerCase();
    }

    if (aVal < bVal) return sortDirection === 'asc' ? -1 : 1;
    if (aVal > bVal) return sortDirection === 'asc' ? 1 : -1;
    return 0;
  });

  // Render Sort Icon
  const renderSortHeader = (field: SortField, label: string) => {
    const isActive = sortField === field;
    return (
      <button
        type="button"
        onClick={() => handleSort(field)}
        className="flex items-center space-x-1.5 hover:text-white transition-colors uppercase font-mono text-[10px] tracking-wider text-left"
      >
        <span>{label}</span>
        {isActive ? (
          sortDirection === 'asc' ? (
            <ArrowUp className="w-3 h-3 text-blue-400" />
          ) : (
            <ArrowDown className="w-3 h-3 text-blue-400" />
          )
        ) : (
          <ArrowUpDown className="w-3 h-3 text-slate-600 group-hover:text-slate-400" />
        )}
      </button>
    );
  };

  return (
    <div className="w-full space-y-5">

      {/* Top Banner Header */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-xl">
        <div className="space-y-1">
          <div className="flex items-center space-x-2">
            <span className="p-1.5 bg-[#FAD258]/20 border border-[#FAD258]/40 rounded-lg text-blue-400">
              <Shield className="w-5 h-5" />
            </span>
            <h2 className="text-sm sm:text-base font-extrabold text-white tracking-tight uppercase">
              User & Operator Account Management
            </h2>
          </div>
          <p className="text-xs text-slate-400 pl-8">
            Create, update, reset passwords, or manage active status for Dole Philippines plant operators.
          </p>
        </div>

        <button
          onClick={() => setShowCreateModal(true)}
          className="px-4 py-2.5 bg-[#FAD258] hover:bg-[#e5bc3b] text-slate-950 font-black text-xs rounded-xl shadow-lg shadow-[#FAD258]/20 transition-all flex items-center space-x-2 shrink-0 cursor-pointer"
        >
          <UserPlus className="w-4 h-4" />
          <span>Create New Operator</span>
        </button>
      </div>

      {/* Notification Banner */}
      {notification && (
        <div
          className={`p-4 rounded-xl border flex items-center justify-between text-xs font-semibold shadow-lg animate-in fade-in ${
            notification.type === 'success'
              ? 'bg-emerald-950/60 border-emerald-800/80 text-emerald-200'
              : 'bg-rose-950/60 border-rose-800/80 text-rose-200'
          }`}
        >
          <div className="flex items-center space-x-2.5">
            {notification.type === 'success' ? (
              <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            )}
            <span>{notification.message}</span>
          </div>
          <button
            onClick={() => setNotification(null)}
            className="text-slate-400 hover:text-white text-xs font-mono ml-4"
          >
            ✕
          </button>
        </div>
      )}

      {/* Search, Filter & Table Container (90-95% available width usage) */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-6 space-y-4 shadow-xl">

        {/* Filter Controls Bar */}
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 bg-slate-950/80 p-3 rounded-xl border border-slate-800">
          
          {/* Search Input */}
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search operators by name or username..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-slate-900 border border-slate-800 text-slate-100 text-xs rounded-lg pl-9 pr-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 font-sans"
            />
          </div>

          {/* Shift and Status Dropdown Filters */}
          <div className="flex items-center space-x-2 sm:space-x-3 overflow-x-auto">
            <div className="flex items-center space-x-1.5 shrink-0">
              <Filter className="w-3.5 h-3.5 text-slate-500" />
              <span className="text-[11px] font-bold text-slate-400">Shift:</span>
              <select
                value={shiftFilter}
                onChange={(e) => setShiftFilter(e.target.value as any)}
                className="bg-slate-900 border border-slate-800 text-slate-200 text-xs rounded-lg px-2.5 py-1.5 focus:ring-2 focus:ring-blue-500 font-medium"
              >
                <option value="ALL">All Shifts</option>
                <option value="Morning">Morning</option>
                <option value="Night">Night</option>
              </select>
            </div>

            <div className="flex items-center space-x-1.5 shrink-0">
              <span className="text-[11px] font-bold text-slate-400">Status:</span>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as any)}
                className="bg-slate-900 border border-slate-800 text-slate-200 text-xs rounded-lg px-2.5 py-1.5 focus:ring-2 focus:ring-blue-500 font-medium"
              >
                <option value="ALL">All Statuses</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>

            <div className="text-xs font-mono text-slate-400 shrink-0 border-l border-slate-800 pl-3">
              Total: <strong className="text-blue-400">{sortedProfiles.length}</strong>
            </div>
          </div>
        </div>

        {/* User Management Table */}
        <div className="overflow-x-auto border border-slate-800/80 rounded-xl">
          <table className="w-full text-left text-xs text-slate-300 border-collapse">
            <thead className="bg-slate-950 text-slate-400 font-mono text-[10px] uppercase border-b border-slate-800">
              <tr>
                <th className="py-3.5 px-4 sm:px-5">{renderSortHeader('full_name', 'Full Name')}</th>
                <th className="py-3.5 px-4">{renderSortHeader('username', 'Username')}</th>
                <th className="py-3.5 px-4">Account Role</th>
                <th className="py-3.5 px-4">{renderSortHeader('assigned_shift', 'Shift')}</th>
                <th className="py-3.5 px-4">{renderSortHeader('is_active', 'Status')}</th>
                <th className="py-3.5 px-4 sm:px-5 text-center min-w-[340px]">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-sans">
              {sortedProfiles.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 px-4 text-center text-slate-500 font-medium">
                    No operator accounts match the search and filter criteria.
                  </td>
                </tr>
              ) : (
                sortedProfiles.map(p => (
                  <tr key={p.id} className="hover:bg-slate-800/40 transition-colors align-middle">
                    
                    {/* Full Name */}
                    <td className="py-3.5 px-4 sm:px-5 font-extrabold text-white whitespace-nowrap text-xs sm:text-sm">
                      {p.full_name}
                    </td>

                    {/* Username */}
                    <td className="py-3.5 px-4 font-mono text-blue-300 font-bold whitespace-nowrap">
                      @{p.username}
                    </td>

                    {/* Account Role */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className={`px-2 py-0.5 rounded-md font-mono font-bold text-[10px] ${
                        p.role === 'supervisor'
                          ? 'bg-[#FAD258]/20 text-amber-300 border border-[#FAD258]/40'
                          : 'bg-blue-500/20 text-blue-300 border border-blue-500/40'
                      }`}>
                        {p.role === 'supervisor' ? 'SUPERVISOR (ADMIN)' : 'OPERATOR'}
                      </span>
                    </td>

                    {/* Assigned Shift */}
                    <td className="py-3.5 px-4 font-semibold text-slate-200 whitespace-nowrap">
                      {p.assigned_shift} Shift
                    </td>

                    {/* Active Status */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {p.is_active ? (
                        <span className="inline-flex items-center space-x-1.5 text-emerald-400 text-xs font-extrabold bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                          <CheckCircle className="w-3.5 h-3.5" />
                          <span>Active</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center space-x-1.5 text-rose-400 text-xs font-extrabold bg-rose-500/10 px-2 py-0.5 rounded border border-rose-500/20">
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Inactive</span>
                        </span>
                      )}
                    </td>

                    {/* Action Buttons - Single Horizontal Line */}
                    <td className="py-3.5 px-4 sm:px-5 text-right whitespace-nowrap min-w-[340px]">
                      <div className="flex items-center justify-end space-x-1.5">
                        
                        {/* Password Reset */}
                        <button
                          onClick={() => setShowResetModal(p)}
                          className="h-8 px-2.5 bg-slate-800 hover:bg-[#FAD258]/20 text-slate-300 hover:text-amber-300 border border-slate-700 hover:border-[#FAD258]/40 rounded-lg text-xs font-bold transition-all inline-flex items-center space-x-1 shrink-0 cursor-pointer"
                          title="Reset Account Password"
                        >
                          <Key className="w-3.5 h-3.5 text-blue-400" />
                          <span>Password</span>
                        </button>

                        {/* Edit Operator */}
                        {p.role === 'operator' && (
                          <button
                            onClick={() => openEditModal(p)}
                            className="h-8 px-2.5 bg-slate-800 hover:bg-blue-500/20 text-slate-300 hover:text-blue-300 border border-slate-700 hover:border-blue-500/40 rounded-lg text-xs font-bold transition-all inline-flex items-center space-x-1 shrink-0"
                            title="Edit Operator Details"
                          >
                            <Edit3 className="w-3.5 h-3.5 text-blue-400" />
                            <span>Edit</span>
                          </button>
                        )}

                        {/* Activate / Deactivate Toggle */}
                        {p.role === 'operator' && (
                          <button
                            onClick={() => handleToggleActive(p)}
                            className={`h-8 px-2.5 rounded-lg text-xs font-bold transition-all inline-flex items-center space-x-1 shrink-0 border ${
                              p.is_active
                                ? 'bg-slate-800 hover:bg-rose-950/60 text-slate-300 hover:text-rose-300 border-slate-700 hover:border-rose-800'
                                : 'bg-emerald-950/40 hover:bg-emerald-900/60 text-emerald-300 border-emerald-800/60'
                            }`}
                            title={p.is_active ? 'Deactivate Account' : 'Activate Account'}
                          >
                            <Power className="w-3.5 h-3.5" />
                            <span>{p.is_active ? 'Deactivate' : 'Activate'}</span>
                          </button>
                        )}

                        {/* Delete Operator */}
                        {p.role === 'operator' && (
                          <button
                            onClick={() => setDeleteTarget(p)}
                            className="h-8 px-2.5 bg-rose-950/40 hover:bg-rose-600 text-rose-300 hover:text-white border border-rose-800/60 hover:border-rose-500 rounded-lg text-xs font-extrabold transition-all inline-flex items-center space-x-1 shrink-0 shadow-sm"
                            title="Delete Operator Account"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Delete</span>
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

      {/* Delete Operator Confirmation Dialog */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 max-w-md w-full space-y-4 shadow-2xl animate-in fade-in">
            <div className="flex items-center space-x-3 text-rose-400">
              <div className="p-2.5 bg-rose-500/10 border border-rose-500/30 rounded-xl">
                <Trash2 className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-white">Delete Operator?</h3>
                <p className="text-xs text-rose-300 font-mono">Irreversible Action</p>
              </div>
            </div>

            <div className="text-xs text-slate-300 space-y-2 bg-slate-950/60 p-4 rounded-xl border border-slate-800">
              <p>
                Are you sure you want to delete <strong className="text-white font-extrabold">{deleteTarget.full_name}</strong> (<span className="text-blue-300 font-mono font-bold">@{deleteTarget.username}</span>)?
              </p>
              <p className="text-slate-400 font-medium">This action cannot be undone.</p>
            </div>

            <div className="flex justify-end space-x-2.5 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold rounded-xl transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDeleteUser}
                className="px-5 py-2 bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold rounded-xl shadow-lg shadow-rose-600/30 transition-all flex items-center space-x-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete Operator</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create Operator Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 max-w-md w-full space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-sm font-extrabold text-white uppercase tracking-tight flex items-center space-x-2">
                <UserPlus className="w-4 h-4 text-blue-400" />
                <span>Create Operator Account</span>
              </h3>
              <button
                onClick={() => setShowCreateModal(false)}
                className="text-slate-400 hover:text-white text-xs font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateUser} className="space-y-3.5 text-xs">
              <div>
                <label className="text-slate-400 font-bold block mb-1">Operator Full Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Engr. Roberto Tan"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 text-white rounded-xl p-2.5 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-slate-400 font-bold block mb-1">Username *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. operator4"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 text-white rounded-xl p-2.5 font-mono focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-slate-400 font-bold block mb-1">Password *</label>
                <input
                  type="password"
                  required
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 text-white rounded-xl p-2.5 font-mono focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-slate-400 font-bold block mb-1">Assigned Shift *</label>
                <select
                  value={assignedShift}
                  onChange={(e) => setAssignedShift(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 text-white rounded-xl p-2.5 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                >
                  <option value="Morning">Morning Shift</option>
                  <option value="Night">Night Shift</option>
                </select>
              </div>

              <div className="flex justify-end space-x-2 pt-4 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#FAD258] hover:bg-[#e5bc3b] text-slate-950 font-black rounded-xl shadow cursor-pointer"
                >
                  Create Account
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Operator Modal */}
      {showEditModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 max-w-md w-full space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-sm font-extrabold text-white uppercase tracking-tight flex items-center space-x-2">
                <Edit3 className="w-4 h-4 text-blue-400" />
                <span>Edit Operator Account</span>
              </h3>
              <button
                onClick={() => setShowEditModal(null)}
                className="text-slate-400 hover:text-white text-xs font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleEditUser} className="space-y-3.5 text-xs">
              <div>
                <label className="text-slate-400 font-bold block mb-1">Operator Full Name *</label>
                <input
                  type="text"
                  required
                  value={editFullName}
                  onChange={(e) => setEditFullName(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 text-white rounded-xl p-2.5 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-slate-400 font-bold block mb-1">Username *</label>
                <input
                  type="text"
                  required
                  value={editUsername}
                  onChange={(e) => setEditUsername(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 text-white rounded-xl p-2.5 font-mono focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-slate-400 font-bold block mb-1">Assigned Shift *</label>
                <select
                  value={editAssignedShift}
                  onChange={(e) => setEditAssignedShift(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 text-white rounded-xl p-2.5 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                >
                  <option value="Morning">Morning Shift</option>
                  <option value="Night">Night Shift</option>
                </select>
              </div>

              <div className="flex justify-end space-x-2 pt-4 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowEditModal(null)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#FAD258] hover:bg-[#e5bc3b] text-slate-950 font-black rounded-xl shadow cursor-pointer"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reset Password Modal */}
      {showResetModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 max-w-sm w-full space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-sm font-extrabold text-white uppercase tracking-tight flex items-center space-x-2">
                <Key className="w-4 h-4 text-blue-400" />
                <span>Reset Account Password</span>
              </h3>
              <button
                onClick={() => setShowResetModal(null)}
                className="text-slate-400 hover:text-white text-xs font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-slate-400">
              Setting new password for <strong className="text-white">{showResetModal.full_name}</strong> (@{showResetModal.username}).
            </p>

            <form onSubmit={handleResetPassword} className="space-y-3.5 text-xs">
              <div>
                <label className="text-slate-400 font-bold block mb-1">New Password *</label>
                <input
                  type="password"
                  required
                  placeholder="••••••••"
                  value={resetPasswordInput}
                  onChange={(e) => setResetPasswordInput(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 text-white rounded-xl p-2.5 font-mono focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end space-x-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowResetModal(null)}
                  className="px-4 py-2 bg-slate-800 text-slate-300 font-bold rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#FAD258] hover:bg-[#e5bc3b] text-slate-950 font-black rounded-xl shadow cursor-pointer"
                >
                  Save New Password
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
