import React from 'react';
import { TTDService, ReleaseRule, PilgrimGroup, TTDPageStatus } from '@/types';
import { calculateBookingMonth, calculateCountdown, calculateNextReleaseDate } from '@/utils/dateTime';
import {
  Users,
  Calendar,
  ArrowRight,
  UserPlus,
  Clock,
  CheckCircle2,
  AlertCircle,
  Zap,
  RefreshCw,
  ShieldCheck,
  Loader2,
  ExternalLink,
  ClipboardCheck,
} from 'lucide-react';
import { ActiveTab } from '@/components/layout/Navigation';

interface DashboardPageProps {
  pilgrimCount: number;
  groupsCount: number;
  selectedCount: number;
  selectedGroup?: PilgrimGroup | null;
  pageStatus: TTDPageStatus | null;
  isCheckingPage?: boolean;
  onCheckPageStatus?: () => void;
  isFilling?: boolean;
  onFillSelected?: () => void;
  onOpenPasteAssistant?: () => void;
  isOpeningPasteAssistant?: boolean;
  services: TTDService[];
  releaseRules: ReleaseRule[];
  onNavigate: (tab: ActiveTab) => void;
  onOpenAddPilgrim: () => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  pilgrimCount,
  groupsCount,
  selectedCount,
  selectedGroup,
  pageStatus,
  isCheckingPage = false,
  onCheckPageStatus,
  isFilling = false,
  onFillSelected,
  onOpenPasteAssistant,
  isOpeningPasteAssistant = false,
  services,
  releaseRules,
  onNavigate,
  onOpenAddPilgrim,
}) => {
  // Find ₹300 SED release rule for quick countdown preview
  const sedService = services.find((s) => s.id === 'srv_sed_300') || services[0];
  const sedRule = releaseRules.find((r) => r.serviceId === sedService?.id) || releaseRules[0];

  let nextSedReleaseDate: Date | null = null;
  let countdownFormatted = 'Calculating...';
  let targetBookingMonth = '3 Months Ahead';
  let formattedReleaseDate = '';

  if (sedRule) {
    nextSedReleaseDate = calculateNextReleaseDate(sedRule.releaseDay, sedRule.releaseTime);
    const countdown = calculateCountdown(nextSedReleaseDate);
    countdownFormatted = countdown.formatted;
    const bookingMonth = calculateBookingMonth(new Date(), sedRule.bookingMonthOffset);
    targetBookingMonth = bookingMonth.formatted;

    if (nextSedReleaseDate) {
      const day = nextSedReleaseDate.getDate();
      const month = nextSedReleaseDate.toLocaleDateString('en-US', { month: 'short' });
      const year = nextSedReleaseDate.getFullYear();
      formattedReleaseDate = `${day} ${month} ${year} • ${sedRule.releaseTime || '10:00'} IST`;
    }
  }

  // TTD Form and Row metrics
  const isTTDDomain = Boolean(pageStatus?.isTTDDomain);
  const isFormDetected = Boolean(pageStatus?.formDetected);
  const availableRows = pageStatus?.availableRows || 0;

  // Primary Autofill Button State & Label Evaluation
  const isRowExceeded = availableRows > 0 && selectedCount > availableRows;
  const canAutofill = isFormDetected && selectedCount > 0 && !isRowExceeded && !isFilling;

  const getAutofillButtonLabel = () => {
    if (isFilling) {
      return 'Filling Details into TTD...';
    }
    if (selectedCount === 0) {
      return 'Select Pilgrims to Fill';
    }
    if (!isTTDDomain) {
      return 'Open TTD Pilgrim Details Form';
    }
    if (!isFormDetected) {
      return 'Waiting for Pilgrim Details Form';
    }
    if (isRowExceeded) {
      return `Selection Exceeds TTD Form (${selectedCount} > ${availableRows} Rows)`;
    }
    if (selectedGroup) {
      return `⚡ Fill ${selectedGroup.name} (${selectedCount} Devotees)`;
    }
    return `⚡ Fill Selected Details (${selectedCount} Devotees)`;
  };

  return (
    <div className="p-3.5 space-y-3">
      {/* Metrics Row: Pilgrims & Groups Summary */}
      <div className="grid grid-cols-2 gap-2.5">
        {/* Pilgrims Card */}
        <div
          onClick={() => onNavigate('pilgrims')}
          className="bg-white p-3 rounded-xl border border-slate-200 shadow-xs hover:border-amber-300 hover:shadow-sm cursor-pointer transition-all group flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-semibold">Pilgrims</span>
              <Users className="w-4 h-4 text-amber-600 group-hover:scale-110 transition-transform" />
            </div>
            <div className="mt-1.5 flex items-baseline space-x-1.5">
              <span className="text-2xl font-bold text-slate-900">{pilgrimCount}</span>
              <span className="text-[11px] text-slate-500">saved</span>
            </div>
          </div>
          <div className="mt-2 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
            <span className="font-medium text-amber-800 flex items-center space-x-1">
              <CheckCircle2 className="w-3 h-3 text-amber-600 shrink-0" />
              <span>{selectedCount} selected</span>
            </span>
            <span className="text-slate-400 group-hover:text-amber-700 flex items-center text-[10px]">
              Manage <ArrowRight className="w-2.5 h-2.5 ml-0.5" />
            </span>
          </div>
        </div>

        {/* Groups Card */}
        <div
          onClick={() => onNavigate('groups')}
          className="bg-white p-3 rounded-xl border border-slate-200 shadow-xs hover:border-amber-300 hover:shadow-sm cursor-pointer transition-all group flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-semibold">Groups</span>
              <Users className="w-4 h-4 text-amber-600 group-hover:scale-110 transition-transform" />
            </div>
            <div className="mt-1.5 flex items-baseline space-x-1.5">
              <span className="text-2xl font-bold text-slate-900">{groupsCount}</span>
              <span className="text-[11px] text-slate-500">configured</span>
            </div>
          </div>
          <div className="mt-2 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
            <span className="text-slate-500 text-[10.5px]">1-click batch selection</span>
            <span className="text-slate-400 group-hover:text-amber-700 flex items-center text-[10px]">
              View <ArrowRight className="w-2.5 h-2.5 ml-0.5" />
            </span>
          </div>
        </div>
      </div>

      {/* TTD Portal Status Card */}
      <div className="bg-white rounded-xl border border-slate-200 p-3 shadow-xs space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-1.5">
            <span className="text-xs font-semibold text-slate-800">TTD Portal Status</span>
          </div>
          <div className="flex items-center space-x-2">
            {isFormDetected ? (
              <span className="bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-semibold px-2 py-0.5 rounded-full flex items-center space-x-1">
                <CheckCircle2 className="w-3 h-3" />
                <span>Form Detected</span>
              </span>
            ) : isTTDDomain ? (
              <span className="bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-semibold px-2 py-0.5 rounded-full flex items-center space-x-1">
                <Clock className="w-3 h-3 text-amber-600" />
                <span>Active Portal</span>
              </span>
            ) : (
              <span className="bg-slate-100 text-slate-600 border border-slate-200 text-[10px] font-semibold px-2 py-0.5 rounded-full">
                Not Active
              </span>
            )}

            {onCheckPageStatus && (
              <button
                onClick={onCheckPageStatus}
                title="Recheck active tab"
                disabled={isCheckingPage}
                className="p-1 rounded hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors"
              >
                <RefreshCw className={`w-3 h-3 ${isCheckingPage ? 'animate-spin text-amber-600' : ''}`} />
              </button>
            )}
          </div>
        </div>

        <div className="text-xs text-slate-600">
          {isFormDetected ? (
            <div className="flex items-center justify-between bg-emerald-50/60 rounded-lg p-2 border border-emerald-100">
              <div className="flex items-center space-x-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <div>
                  <div className="font-semibold text-emerald-950">Pilgrim Details Form Ready</div>
                  <div className="text-[11px] text-emerald-700">
                    {availableRows} row(s) detected • 5 fields verified per devotee
                  </div>
                </div>
              </div>
            </div>
          ) : isTTDDomain ? (
            <div className="flex items-center space-x-2 bg-amber-50/60 rounded-lg p-2 border border-amber-100">
              <Clock className="w-4 h-4 text-amber-600 shrink-0" />
              <div>
                <div className="font-semibold text-amber-950">TTD Website Active</div>
                <div className="text-[11px] text-amber-800">
                  Navigate to the Pilgrim Details booking form to fill.
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-2 bg-slate-50 rounded-lg p-2.5 border border-slate-200/70">
              <div className="flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 text-slate-400 shrink-0" />
                <div>
                  <div className="font-semibold text-slate-700">TTD Portal Inactive</div>
                  <div className="text-[11px] text-slate-500">
                    Open official TTD booking portal in Chrome to enable autofill.
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (typeof chrome !== 'undefined' && chrome.tabs?.create) {
                    chrome.tabs.create({ url: 'https://ttdevasthanams.ap.gov.in/home/dashboard' });
                  } else {
                    window.open('https://ttdevasthanams.ap.gov.in/home/dashboard', '_blank');
                  }
                }}
                className="w-full py-1.5 px-3 rounded-lg text-xs font-semibold bg-amber-600 hover:bg-amber-700 text-white flex items-center justify-center space-x-1.5 transition-colors cursor-pointer shadow-xs active:scale-[0.99]"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Open TTD Website</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Ready for Autofill / Primary Action Card */}
      <div className="bg-white rounded-xl border border-slate-200 p-3 shadow-xs space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-1.5 text-xs font-semibold text-slate-800">
            <Zap className="w-3.5 h-3.5 text-amber-600" />
            <span>Ready for Autofill</span>
          </div>
          {selectedGroup ? (
            <span className="bg-amber-100 text-amber-900 border border-amber-300 text-[10.5px] font-semibold px-2 py-0.5 rounded-full">
              Group: {selectedGroup.name}
            </span>
          ) : selectedCount > 0 ? (
            <span className="bg-amber-100 text-amber-900 border border-amber-300 text-[10.5px] font-semibold px-2 py-0.5 rounded-full">
              {selectedCount} Devotee(s) Selected
            </span>
          ) : (
            <span className="text-[10.5px] text-slate-400 font-medium">No pilgrims selected</span>
          )}
        </div>

        {/* Primary Open Paste Assistant Button */}
        {onOpenPasteAssistant && (
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              onOpenPasteAssistant();
            }}
            disabled={isOpeningPasteAssistant}
            className="w-full py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center space-x-2 shadow-xs bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer active:scale-[0.99] disabled:opacity-50"
          >
            {isOpeningPasteAssistant ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-white" />
            ) : (
              <ClipboardCheck className="w-3.5 h-3.5 text-emerald-200" />
            )}
            <span>Open Paste Assistant (Floating Overlay)</span>
          </button>
        )}

        {/* Primary Autofill Action Button */}
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            if (canAutofill) onFillSelected?.();
          }}
          disabled={!canAutofill}
          className={`w-full py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center space-x-2 shadow-xs ${
            canAutofill
              ? 'bg-amber-600 hover:bg-amber-700 text-white cursor-pointer active:scale-[0.99]'
              : 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed'
          }`}
        >
          {isFilling ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-white" />
          ) : (
            <Zap className={`w-3.5 h-3.5 ${canAutofill ? 'text-amber-200' : 'text-slate-400'}`} />
          )}
          <span>{getAutofillButtonLabel()}</span>
        </button>

        {/* Helper Navigation Links */}
        <div className="flex items-center justify-between text-[11px] pt-1">
          {selectedCount > 0 ? (
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('autofill');
              }}
              className="text-amber-700 hover:text-amber-900 font-medium flex items-center space-x-1"
            >
              <span>Review order / Assisted Fill</span>
              <ArrowRight className="w-2.5 h-2.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('pilgrims');
              }}
              className="text-amber-700 hover:text-amber-900 font-medium flex items-center space-x-1"
            >
              <span>Select devotees for booking</span>
              <ArrowRight className="w-2.5 h-2.5" />
            </button>
          )}

          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              onOpenAddPilgrim();
            }}
            className="text-slate-500 hover:text-slate-800 font-medium flex items-center space-x-1"
          >
            <UserPlus className="w-3 h-3" />
            <span>Add New Pilgrim</span>
          </button>
        </div>
      </div>

      {/* Next Quota Release Card */}
      <div
        onClick={() => onNavigate('releases')}
        className="bg-white rounded-xl border border-slate-200 p-3 shadow-xs hover:border-amber-300 hover:shadow-sm cursor-pointer transition-all group space-y-2"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-1.5 text-xs font-semibold text-slate-800">
            <Calendar className="w-3.5 h-3.5 text-amber-600" />
            <span>Next Quota Release</span>
          </div>
          <span className="text-[11px] font-semibold text-amber-700 group-hover:text-amber-900 flex items-center space-x-0.5">
            <span>View All</span>
            <ArrowRight className="w-3 h-3" />
          </span>
        </div>

        <div className="flex items-center justify-between bg-slate-50 rounded-lg p-2.5 border border-slate-200/80">
          <div>
            <div className="text-xs font-bold text-slate-900">
              {sedService ? sedService.name : '₹300 Special Entry Darshan'}
            </div>
            <div className="text-[10.5px] text-slate-500 mt-0.5">
              {formattedReleaseDate || '24th of every month @ 10:00 AM IST'}
            </div>
          </div>
          <div className="flex flex-col items-end">
            <span className="bg-emerald-100 text-emerald-900 font-mono text-[11px] font-bold px-2 py-0.5 rounded-md border border-emerald-200 flex items-center space-x-1">
              <Clock className="w-3 h-3 text-emerald-700" />
              <span>{countdownFormatted}</span>
            </span>
            <span className="text-[10px] text-slate-400 mt-1">Quota: {targetBookingMonth}</span>
          </div>
        </div>
      </div>

      {/* Legitimate Assistant Protocol Notice */}
      <div className="bg-slate-100/90 border border-slate-200 rounded-lg px-2.5 py-2 flex items-center space-x-2 text-[10.5px] text-slate-500">
        <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
        <span>
          Legitimate Devotee Assistant Protocol: Fill-only helper for official TTD portal. Devotee reviews all details and executes payment.
        </span>
      </div>
    </div>
  );
};
