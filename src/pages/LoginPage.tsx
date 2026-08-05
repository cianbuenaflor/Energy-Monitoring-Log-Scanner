/**
 * DOLE ENERGY MONITORING LOG SCANNER
 * Secure Authentication & Login Page
 */

import React, { useState } from 'react';
import { UserProfile, UserRole } from '../types/energy';
import { MockDb } from '../data/mockDb';
import { logActivity } from '../services/activityLogger';
import { ShieldCheck, User, Lock, ArrowRight, Zap, Eye, EyeOff, ShieldAlert } from 'lucide-react';
import { ElectricLogo } from '../components/common/ElectricLogo';

interface LoginPageProps {
  onLoginSuccess: (user: UserProfile) => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onLoginSuccess }) => {
  const [selectedRole, setSelectedRole] = useState<UserRole>('operator');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedUsername = username.trim();
    if (!trimmedUsername) {
      setError('Please enter your username.');
      return;
    }

    if (!password) {
      setError('Please enter your account password.');
      return;
    }

    // 1. Fetch profile
    const profile = MockDb.getProfileByUsername(trimmedUsername);
    if (!profile || !profile.is_active) {
      setError('Invalid username or account is inactive. Please check your credentials.');
      return;
    }

    // 2. Validate role selection
    if (profile.role !== selectedRole) {
      setError(`Role mismatch: Account "${profile.username}" is configured as a ${profile.role.toUpperCase()}. Please select the correct role above.`);
      return;
    }

    // 3. Validate password
    const isPasswordValid = MockDb.verifyPassword(trimmedUsername, password);
    if (!isPasswordValid) {
      setError('Incorrect password. Access denied.');
      return;
    }

    // 4. Log login activity
    logActivity(
      profile.id,
      profile.full_name,
      'USER_LOGIN',
      'AUTH',
      { role: profile.role, username: profile.username },
      'System',
      'Success'
    );

    onLoginSuccess(profile);
  };

  return (
    <div className="min-h-screen w-full bg-slate-950 flex flex-col items-center justify-center p-4 relative overflow-hidden">
      {/* Background Glow Accents */}
      <div className="absolute -top-40 -left-40 w-96 h-96 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-40 -right-40 w-96 h-96 bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />

      <div className="w-full max-w-md bg-slate-900/95 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl backdrop-blur-xl relative z-10 space-y-6">
        
        {/* Header Branding */}
        <div className="text-center space-y-2">
          <div className="flex justify-center mb-3">
            <ElectricLogo size="lg" />
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight uppercase">
            ENERGY MONITORING LOG SCANNER
          </h1>
          <p className="text-xs text-slate-400">
            Digital Power Metering & OCR Logging Monitoring Portal
          </p>
        </div>

        {/* Role Selection Option (Above Credentials) */}
        <div className="space-y-2">
          <label className="text-[11px] font-extrabold text-slate-300 uppercase tracking-wider block text-center">
            Select Portal Access Role
          </label>
          <div className="grid grid-cols-2 gap-2 p-1.5 bg-slate-950 border border-slate-800 rounded-2xl">
            <button
              type="button"
              onClick={() => {
                setSelectedRole('operator');
                setError(null);
              }}
              className={`py-2.5 px-3 rounded-xl text-xs font-black uppercase transition-all flex items-center justify-center space-x-2 cursor-pointer ${
                selectedRole === 'operator'
                  ? 'bg-[#1D61F2] text-white shadow-lg shadow-[#1D61F2]/30 ring-1 ring-blue-400'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
              }`}
            >
              <User className="w-4 h-4 shrink-0" />
              <span>Operator</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setSelectedRole('supervisor');
                setError(null);
              }}
              className={`py-2.5 px-3 rounded-xl text-xs font-black uppercase transition-all flex items-center justify-center space-x-2 cursor-pointer ${
                selectedRole === 'supervisor'
                  ? 'bg-amber-500 text-slate-950 shadow-lg shadow-amber-500/30 ring-1 ring-amber-400'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
              }`}
            >
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>Supervisor</span>
            </button>
          </div>
        </div>

        {error && (
          <div className="p-3.5 bg-rose-950/80 border border-rose-500/50 rounded-2xl text-rose-300 text-xs font-bold text-left flex items-start space-x-2.5 animate-in fade-in">
            <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <span className="leading-snug">{error}</span>
          </div>
        )}

        {/* Secure Credentials Form */}
        <form onSubmit={handleLoginSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold text-slate-300 uppercase tracking-wider block">
              Username
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                placeholder={selectedRole === 'supervisor' ? 'e.g. admin or supervisor' : 'e.g. operator1, operator2'}
                className={`w-full bg-slate-950 border border-slate-800 rounded-xl pl-10 pr-4 py-2.5 text-xs text-white placeholder-slate-600 focus:outline-none transition-colors ${
                  selectedRole === 'supervisor' ? 'focus:border-[#FAD258]' : 'focus:border-[#1D61F2]'
                }`}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-[11px] font-bold text-slate-300 uppercase tracking-wider block">
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                placeholder="Enter password"
                className={`w-full bg-slate-950 border border-slate-800 rounded-xl pl-10 pr-10 py-2.5 text-xs text-white placeholder-slate-600 focus:outline-none transition-colors ${
                  selectedRole === 'supervisor' ? 'focus:border-[#FAD258]' : 'focus:border-[#1D61F2]'
                }`}
              />
              <button
                type="button"
                onClick={() => setShowPassword(prev => !prev)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 p-1 cursor-pointer"
                title={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            className={`w-full py-3.5 font-black text-xs uppercase tracking-wider rounded-xl shadow-xl transition-all flex items-center justify-center space-x-2 cursor-pointer active:scale-[0.98] ${
              selectedRole === 'supervisor'
                ? 'bg-[#FAD258] hover:bg-[#e5bc3b] text-slate-950 shadow-amber-500/20'
                : 'bg-[#1D61F2] hover:bg-[#1652D6] text-white shadow-[#1D61F2]/30'
            }`}
          >
            <span>Sign In as {selectedRole.toUpperCase()}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        {/* Security Footer Note */}
        <div className="border-t border-slate-800/80 pt-4 text-center">
          <div className="text-[10px] text-slate-500 font-mono flex items-center justify-center space-x-1">
            <Lock className="w-3 h-3 text-slate-600" />
            <span>Encrypted Session • Privacy Protected</span>
          </div>
        </div>

      </div>
    </div>
  );
};

