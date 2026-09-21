import React, { useState } from 'react';
import { ShieldCheck, Clock } from 'lucide-react';

interface HeaderProps {
  storageVersion: number;
}

export const Header: React.FC<HeaderProps> = ({ storageVersion }) => {
  const [imgError, setImgError] = useState(false);

  return (
    <header className="bg-gradient-to-r from-amber-700 via-amber-600 to-amber-800 text-white px-4 py-3 shadow-md">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-2.5">
          <div className="w-8 h-8 rounded-lg bg-amber-900/40 border border-amber-300/30 overflow-hidden flex items-center justify-center shrink-0 shadow-inner">
            {!imgError ? (
              <img
                src="/icon.png"
                alt="TTD Logo"
                className="w-full h-full object-contain p-0.5"
                onError={() => setImgError(true)}
              />
            ) : (
              <div className="text-amber-200 text-xs font-bold">TTD</div>
            )}
          </div>
          <div>
            <h1 className="text-base font-bold tracking-tight leading-tight">
              TTD Booking Assistant
            </h1>
            <p className="text-xs text-amber-100/90 font-medium">
              Legitimate Pilgrim & Booking Prep
            </p>
          </div>
        </div>

        <div className="flex flex-col items-end space-y-1">
          <div className="flex items-center space-x-1.5 bg-black/20 px-2 py-0.5 rounded-full border border-white/10 text-[11px] font-medium text-amber-100">
            <Clock className="w-3 h-3 text-amber-300" />
            <span>IST (UTC+5:30)</span>
          </div>
          <div className="flex items-center space-x-1 text-[10px] text-amber-200/80">
            <ShieldCheck className="w-3 h-3 text-emerald-300" />
            <span>Schema v{storageVersion} • Local-First</span>
          </div>
        </div>
      </div>
    </header>
  );
};
