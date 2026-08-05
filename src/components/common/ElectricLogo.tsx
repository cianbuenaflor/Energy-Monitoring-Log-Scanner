import React from 'react';
import { Zap } from 'lucide-react';

interface ElectricLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showText?: boolean;
  className?: string;
}

export const ElectricLogo: React.FC<ElectricLogoProps> = ({
  size = 'md',
  showText = false,
  className = '',
}) => {
  const sizeClasses = {
    sm: {
      container: 'w-8 h-8 rounded-lg',
      icon: 'w-4 h-4',
      title: 'text-xs',
      subtitle: 'text-[9px]',
    },
    md: {
      container: 'w-10 h-10 sm:w-11 sm:h-11 rounded-xl',
      icon: 'w-5.5 h-5.5 sm:w-6 sm:h-6',
      title: 'text-sm',
      subtitle: 'text-[10px]',
    },
    lg: {
      container: 'w-16 h-16 sm:w-20 sm:h-20 rounded-2xl',
      icon: 'w-9 h-9 sm:w-11 sm:h-11',
      title: 'text-lg sm:text-xl',
      subtitle: 'text-xs',
    },
  }[size];

  return (
    <div className={`flex items-center space-x-2.5 ${className}`}>
      <div
        className={`${sizeClasses.container} bg-gradient-to-br from-amber-500/20 via-slate-900 to-amber-600/10 border border-amber-400/50 flex items-center justify-center shadow-md shadow-amber-500/10 relative overflow-hidden shrink-0`}
      >
        <div className="absolute inset-0 bg-amber-400/10 blur-sm pointer-events-none" />
        <Zap className={`${sizeClasses.icon} text-[#FAD258] fill-[#FAD258]/30 drop-shadow-[0_0_8px_rgba(250,210,88,0.6)] relative z-10`} />
      </div>

      {showText && (
        <div className="flex flex-col">
          <span className={`font-black tracking-wider text-[#FAD258] uppercase ${sizeClasses.title}`}>
            ENERGY MONITORING LOG
          </span>
          <span className={`text-slate-400 font-medium ${sizeClasses.subtitle}`}>
            Power Log Portal
          </span>
        </div>
      )}
    </div>
  );
};
