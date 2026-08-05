/**
 * DOLE ENERGY LOG MONITORING SCANNER
 * Reusable Confirmation Dialog Modal
 */

import React from 'react';
import { AlertCircle, Check, X } from 'lucide-react';

interface ConfirmModalProps {
  isOpen?: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  confirmVariant?: 'primary' | 'success' | 'danger';
  isDanger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  isOpen = true,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  confirmVariant = 'primary',
  isDanger,
  onConfirm,
  onCancel
}) => {
  if (!isOpen) return null;

  const variant = isDanger ? 'danger' : confirmVariant;

  const getButtonStyle = () => {
    switch (variant) {
      case 'success':
        return 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 cursor-pointer';
      case 'danger':
        return 'bg-rose-600 hover:bg-rose-500 text-white cursor-pointer';
      case 'primary':
      default:
        return 'bg-[#FAD258] hover:bg-[#e5bc3b] text-slate-950 font-black cursor-pointer';
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 max-w-md w-full space-y-5 shadow-2xl animate-in fade-in zoom-in duration-200">
        <div className="flex items-start space-x-3">
          <div className="p-3 bg-[#FAD258]/20 text-blue-400 rounded-2xl border border-[#FAD258]/40 shrink-0">
            <AlertCircle className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-base font-extrabold text-white tracking-tight">{title}</h3>
            <p className="text-xs text-slate-400 mt-1 leading-relaxed">{message}</p>
          </div>
        </div>

        <div className="flex items-center justify-end space-x-3 pt-3 border-t border-slate-800">
          <button
            onClick={onCancel}
            className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs rounded-xl transition-colors"
          >
            {cancelLabel}
          </button>

          <button
            onClick={onConfirm}
            className={`px-5 py-2 font-extrabold text-xs rounded-xl transition-all shadow-md ${getButtonStyle()}`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
