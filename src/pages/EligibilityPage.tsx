import React, { useState } from 'react';
import {
  Pilgrim,
  BookingGeneralDetails,
  BookingHistoryEntry,
  BookingHistoryFormData,
  TTD_SERVICE_RULES,
} from '@/types';
import {
  evaluateOverallPilgrimEligibility,
} from '@/services/eligibilityService';
import { formatIdType, maskIdNumber } from '@/utils/validators';
import { PilgrimEligibilityModal } from '@/features/eligibility/components/PilgrimEligibilityModal';
import { BookingAccountCard } from '@/features/eligibility/components/BookingAccountCard';
import {
  ShieldCheck,
  Search,
  Users,
  Sparkles,
  ArrowRight,
  Calendar,
} from 'lucide-react';

interface EligibilityPageProps {
  pilgrims: Pilgrim[];
  bookingHistory: BookingHistoryEntry[];
  accountDetails?: BookingGeneralDetails;
  onSaveAccountDetails: (details: Partial<BookingGeneralDetails>) => Promise<void>;
  onSaveHistory: (data: BookingHistoryFormData, id?: string) => Promise<void>;
  onDeleteHistory: (id: string) => Promise<void>;
  onNavigateToPilgrims?: () => void;
}

type FilterType = 'all' | 'eligible' | 'cooldown' | 'missing' | 'account';

export const EligibilityPage: React.FC<EligibilityPageProps> = ({
  pilgrims,
  bookingHistory,
  accountDetails,
  onSaveAccountDetails,
  onSaveHistory,
  onDeleteHistory,
  onNavigateToPilgrims,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<FilterType>('all');
  const [viewingPilgrim, setViewingPilgrim] = useState<Pilgrim | null>(null);

  // Evaluate each pilgrim's overall eligibility
  const pilgrimEvaluations = pilgrims.map((p) => {
    const evalResult = evaluateOverallPilgrimEligibility(
      p,
      TTD_SERVICE_RULES,
      bookingHistory,
      accountDetails
    );
    return {
      pilgrim: p,
      evaluation: evalResult,
    };
  });

  // Calculate summary counts
  const totalCount = pilgrims.length;
  const cooldownCount = pilgrimEvaluations.filter(
    (item) => item.evaluation.overallStatusCode === 'COOLDOWN_ACTIVE'
  ).length;
  const eligibleCount = pilgrimEvaluations.filter(
    (item) => item.evaluation.overallStatusCode === 'ELIGIBLE_LOCAL'
  ).length;
  const missingCount = pilgrimEvaluations.filter(
    (item) => item.evaluation.overallStatusCode === 'HISTORY_MISSING'
  ).length;

  // Filter list
  const filteredPilgrims = pilgrimEvaluations.filter((item) => {
    // 1. Search Query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const matchName = item.pilgrim.fullName.toLowerCase().includes(q);
      const matchId = item.pilgrim.idNumber.toLowerCase().includes(q);
      if (!matchName && !matchId) return false;
    }

    // 2. Status Filter
    if (activeFilter === 'eligible') {
      return item.evaluation.overallStatusCode === 'ELIGIBLE_LOCAL';
    }
    if (activeFilter === 'cooldown') {
      return item.evaluation.overallStatusCode === 'COOLDOWN_ACTIVE';
    }
    if (activeFilter === 'missing') {
      return item.evaluation.overallStatusCode === 'HISTORY_MISSING';
    }
    if (activeFilter === 'account') {
      return item.evaluation.overallStatusCode === 'ACCOUNT_CHECK_REQUIRED';
    }
    return true; // 'all'
  });

  return (
    <div className="p-3.5 space-y-3.5 text-xs">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-bold text-slate-800 flex items-center space-x-1.5">
            <ShieldCheck className="w-4 h-4 text-amber-600" />
            <span>Eligibility & Seva History</span>
          </h2>
          <p className="text-[11px] text-slate-500">
            Advisory cooldown calculations based on locally recorded bookings
          </p>
        </div>
      </div>

      {/* Booking Account Identity Section */}
      <BookingAccountCard
        accountDetails={accountDetails}
        history={bookingHistory}
        onSaveAccountDetails={onSaveAccountDetails}
        onSaveHistory={onSaveHistory}
      />

      {/* Advisory Banner */}
      <div className="bg-amber-50/70 border border-amber-200/80 rounded-xl p-2.5 text-[11px] text-amber-900 flex items-start space-x-2">
        <Sparkles className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" />
        <div className="leading-relaxed">
          <span className="font-semibold">Local Cooldown Calculation: </span>
          Evaluates seva intervals per pilgrim and account from recorded bookings. Does not guarantee official TTD portal state.
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div className="space-y-2">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search saved pilgrims..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 bg-white focus:outline-none focus:ring-1 focus:ring-amber-500 text-xs placeholder:text-slate-400"
          />
        </div>

        {/* Filter Chips */}
        <div className="flex items-center space-x-1 overflow-x-auto pb-0.5 scrollbar-none text-[11px]">
          <button
            type="button"
            onClick={() => setActiveFilter('all')}
            className={`px-2.5 py-1 rounded-full border font-semibold whitespace-nowrap cursor-pointer transition-colors ${
              activeFilter === 'all'
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
            }`}
          >
            All ({totalCount})
          </button>
          <button
            type="button"
            onClick={() => setActiveFilter('eligible')}
            className={`px-2.5 py-1 rounded-full border font-semibold whitespace-nowrap cursor-pointer transition-colors ${
              activeFilter === 'eligible'
                ? 'bg-emerald-700 text-white border-emerald-700'
                : 'bg-white text-emerald-800 border-emerald-200 hover:bg-emerald-50'
            }`}
          >
            Eligible ({eligibleCount})
          </button>
          <button
            type="button"
            onClick={() => setActiveFilter('cooldown')}
            className={`px-2.5 py-1 rounded-full border font-semibold whitespace-nowrap cursor-pointer transition-colors ${
              activeFilter === 'cooldown'
                ? 'bg-rose-700 text-white border-rose-700'
                : 'bg-white text-rose-800 border-rose-200 hover:bg-rose-50'
            }`}
          >
            Cooldown Active ({cooldownCount})
          </button>
          <button
            type="button"
            onClick={() => setActiveFilter('missing')}
            className={`px-2.5 py-1 rounded-full border font-semibold whitespace-nowrap cursor-pointer transition-colors ${
              activeFilter === 'missing'
                ? 'bg-amber-700 text-white border-amber-700'
                : 'bg-white text-amber-800 border-amber-200 hover:bg-amber-50'
            }`}
          >
            History Missing ({missingCount})
          </button>
        </div>
      </div>

      {/* Pilgrim List Section */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-[11px] text-slate-500 font-medium px-1">
          <span>{filteredPilgrims.length} Devotee(s)</span>
          {onNavigateToPilgrims && (
            <button
              type="button"
              onClick={onNavigateToPilgrims}
              className="text-amber-700 hover:text-amber-900 flex items-center space-x-0.5 cursor-pointer font-semibold"
            >
              <span>Manage Profiles</span>
              <ArrowRight className="w-2.5 h-2.5" />
            </button>
          )}
        </div>

        {filteredPilgrims.length === 0 ? (
          <div className="p-6 bg-slate-50 rounded-xl border border-dashed border-slate-300 text-center space-y-1.5">
            <Users className="w-6 h-6 text-slate-400 mx-auto" />
            <div className="text-slate-700 font-semibold text-xs">No pilgrims match the filter</div>
            <p className="text-[11px] text-slate-500">
              Try adjusting your search query or switching back to the "All" tab.
            </p>
          </div>
        ) : (
          filteredPilgrims.map(({ pilgrim, evaluation }) => {
            const maskedId = maskIdNumber(pilgrim.idNumber, pilgrim.idType);
            const devoteeHistoryCount = bookingHistory.filter((h) => h.pilgrimId === pilgrim.id).length;

            return (
              <div
                key={pilgrim.id}
                className="bg-white rounded-xl border border-slate-200 p-3 shadow-xs space-y-2.5 hover:border-amber-300 transition-colors"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-bold text-slate-900 text-xs">{pilgrim.fullName}</h3>
                    <div className="text-[11px] text-slate-500 mt-0.5 space-x-1.5">
                      <span>{pilgrim.age} yrs</span>
                      <span>•</span>
                      <span className="capitalize">{pilgrim.gender}</span>
                      <span>•</span>
                      <span>{formatIdType(pilgrim.idType)}: {maskedId}</span>
                    </div>
                  </div>

                  <span
                    className={`px-2.5 py-1 rounded-full text-[10.5px] border font-semibold ${evaluation.badgeStyle}`}
                  >
                    {evaluation.overallStatusLabel}
                  </span>
                </div>

                <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
                  <span className="text-slate-500 flex items-center space-x-1">
                    <Calendar className="w-3 h-3 text-slate-400" />
                    <span>{devoteeHistoryCount} recorded booking(s)</span>
                  </span>

                  <button
                    type="button"
                    onClick={() => setViewingPilgrim(pilgrim)}
                    className="px-2.5 py-1 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200/80 rounded-md font-bold text-[11px] transition-colors cursor-pointer flex items-center space-x-1"
                  >
                    <span>View Eligibility</span>
                    <ArrowRight className="w-2.5 h-2.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Pilgrim Eligibility & History Details Modal */}
      {viewingPilgrim && (
        <PilgrimEligibilityModal
          isOpen={Boolean(viewingPilgrim)}
          pilgrim={viewingPilgrim}
          history={bookingHistory}
          accountDetails={accountDetails}
          onClose={() => setViewingPilgrim(null)}
          onSaveHistory={onSaveHistory}
          onDeleteHistory={onDeleteHistory}
        />
      )}
    </div>
  );
};
