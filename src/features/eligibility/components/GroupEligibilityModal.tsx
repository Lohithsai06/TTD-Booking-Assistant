import React from 'react';
import { Pilgrim, PilgrimGroup, BookingGeneralDetails, BookingHistoryEntry, TTD_SERVICE_RULES } from '@/types';
import { evaluateGroupEligibility } from '@/services/eligibilityService';
import { Users, X } from 'lucide-react';

interface GroupEligibilityModalProps {
  isOpen: boolean;
  group: PilgrimGroup | null;
  pilgrims: Pilgrim[];
  history: BookingHistoryEntry[];
  accountDetails?: BookingGeneralDetails;
  onClose: () => void;
}

export const GroupEligibilityModal: React.FC<GroupEligibilityModalProps> = ({
  isOpen,
  group,
  pilgrims,
  history,
  accountDetails,
  onClose,
}) => {
  if (!isOpen || !group) return null;

  // Resolve group members in stored order
  const memberMap = new Map(pilgrims.map((p) => [p.id, p]));
  const groupMembers = group.pilgrimIds
    .map((id) => memberMap.get(id))
    .filter((p): p is Pilgrim => Boolean(p));

  const summary = evaluateGroupEligibility(
    groupMembers,
    TTD_SERVICE_RULES,
    history,
    accountDetails
  );

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-3">
      <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-sm overflow-hidden animate-in fade-in zoom-in-95 duration-150 text-xs flex flex-col max-h-[85vh]">
        {/* Header */}
        <div className="px-4 py-3 bg-amber-600 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center space-x-2">
            <Users className="w-4 h-4" />
            <div>
              <h3 className="font-bold text-xs">Group Eligibility Summary</h3>
              <p className="text-[10.5px] text-amber-100">{group.name} ({groupMembers.length} Devotees)</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-amber-100 hover:text-white hover:bg-amber-700 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 overflow-y-auto space-y-3.5 flex-1">
          {/* Summary Metrics Grid */}
          <div className="grid grid-cols-2 gap-2 text-[11px]">
            <div className="p-2 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between">
              <span className="text-slate-500 font-medium">Total Members:</span>
              <span className="font-bold text-slate-800 text-xs">{summary.totalMembers}</span>
            </div>
            <div className="p-2 bg-emerald-50/60 border border-emerald-200 rounded-lg flex items-center justify-between">
              <span className="text-emerald-800 font-medium">Eligible:</span>
              <span className="font-bold text-emerald-900 text-xs">{summary.eligibleCount}</span>
            </div>
            <div className="p-2 bg-rose-50/60 border border-rose-200 rounded-lg flex items-center justify-between">
              <span className="text-rose-800 font-medium">Cooldown Active:</span>
              <span className="font-bold text-rose-900 text-xs">{summary.cooldownActiveCount}</span>
            </div>
            <div className="p-2 bg-amber-50/60 border border-amber-200 rounded-lg flex items-center justify-between">
              <span className="text-amber-800 font-medium">History Missing:</span>
              <span className="font-bold text-amber-900 text-xs">{summary.historyMissingCount}</span>
            </div>
          </div>

          {/* Member List with Status Badges */}
          <div className="space-y-1.5">
            <h4 className="font-bold text-slate-800 text-[11px] mb-1">
              Member Breakdown (In Stored Order)
            </h4>
            {summary.memberSummaries.map((m, index) => (
              <div
                key={m.pilgrimId}
                className="p-2.5 rounded-lg border border-slate-200 bg-white flex items-center justify-between"
              >
                <div className="flex items-center space-x-2">
                  <span className="w-5 h-5 rounded-full bg-slate-100 text-slate-600 font-mono text-[10px] flex items-center justify-center font-bold">
                    {index + 1}
                  </span>
                  <span className="font-semibold text-slate-900 text-xs">{m.pilgrimName}</span>
                </div>
                <div className="flex flex-col items-end space-y-0.5">
                  <span className={`px-2 py-0.5 rounded text-[10px] border font-medium ${m.badgeStyle}`}>
                    {m.statusLabel}
                  </span>
                </div>
              </div>
            ))}
          </div>

          {/* Advisory Notice */}
          <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-[10.5px] text-slate-500 leading-relaxed">
            <span className="font-semibold text-slate-700">Advisory: </span>
            This summary is calculated from locally recorded history. Missing history will not prevent autofill on the official portal.
          </div>
        </div>

        {/* Footer */}
        <div className="px-4 py-2 bg-slate-50 border-t border-slate-200 flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1 bg-white border border-slate-300 hover:bg-slate-100 rounded text-slate-700 font-medium cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
