import React, { useState } from 'react';
import {
  Pilgrim,
  PilgrimGroup,
  TTDPageStatus,
  AutofillResult,
  BookingHistoryEntry,
  BookingGeneralDetails,
  TTD_SERVICE_RULES,
} from '@/types';
import { evaluateOverallPilgrimEligibility } from '@/services/eligibilityService';
import { GroupEligibilityModal } from '@/features/eligibility/components/GroupEligibilityModal';
import {
  Users,
  UserPlus,
  Search,
  Edit3,
  Trash2,
  CheckCircle2,
  UserCheck,
  Plus,
  X,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  AlertCircle,
  Zap,
  RefreshCw,
  Info,
  ShieldCheck,
} from 'lucide-react';
import { formatIdType, maskIdNumber } from '@/utils/validators';

interface GroupsPageProps {
  groups: PilgrimGroup[];
  pilgrims: Pilgrim[];
  selectedPilgrimIds: Set<string>;
  selectedGroupId: string | null;
  pageStatus?: TTDPageStatus | null;
  isCheckingPage?: boolean;
  onCheckPageStatus?: () => void;
  isFilling?: boolean;
  fillingGroupId?: string | null;
  groupFillResult?: { groupId: string; result: AutofillResult } | null;
  bookingHistory?: BookingHistoryEntry[];
  accountDetails?: BookingGeneralDetails;
  onAddGroupToTTD: (groupId: string) => Promise<AutofillResult | null>;
  onSelectGroup: (group: PilgrimGroup) => void;
  onDeselectGroup: () => void;
  onOpenCreateGroup: () => void;
  onEditGroup: (group: PilgrimGroup) => void;
  onDeleteGroup: (id: string) => void;
  onAddPilgrimsToGroup: (groupId: string, pilgrimIds: string[]) => Promise<void>;
  onRemovePilgrimFromGroup: (groupId: string, pilgrimId: string) => Promise<void>;
}

export const GroupsPage: React.FC<GroupsPageProps> = ({
  groups,
  pilgrims,
  selectedPilgrimIds,
  selectedGroupId,
  pageStatus,
  isCheckingPage,
  onCheckPageStatus,
  isFilling = false,
  fillingGroupId,
  groupFillResult,
  bookingHistory = [],
  accountDetails,
  onAddGroupToTTD,
  onSelectGroup,
  onDeselectGroup,
  onOpenCreateGroup,
  onEditGroup,
  onDeleteGroup,
  onAddPilgrimsToGroup,
  onRemovePilgrimFromGroup,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedGroupId, setExpandedGroupId] = useState<string | null>(null);
  const [addingToGroup, setAddingToGroup] = useState<PilgrimGroup | null>(null);
  const [selectedToAdd, setSelectedToAdd] = useState<Set<string>>(new Set());
  const [deleteConfirmGroup, setDeleteConfirmGroup] = useState<PilgrimGroup | null>(null);
  const [eligibilityGroup, setEligibilityGroup] = useState<PilgrimGroup | null>(null);

  // Map of pilgrims for fast safe lookup
  const pilgrimMap = new Map(pilgrims.map((p) => [p.id, p]));

  const filteredGroups = groups.filter((g) => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;
    const nameMatch = g.name.toLowerCase().includes(q);
    const descMatch = g.description?.toLowerCase().includes(q);
    return nameMatch || descMatch;
  });

  const toggleExpand = (groupId: string) => {
    setExpandedGroupId((prev) => (prev === groupId ? null : groupId));
  };

  const handleOpenAddPilgrims = (group: PilgrimGroup) => {
    setAddingToGroup(group);
    setSelectedToAdd(new Set());
  };

  const handleConfirmAddPilgrims = async () => {
    if (!addingToGroup || selectedToAdd.size === 0) return;
    try {
      await onAddPilgrimsToGroup(addingToGroup.id, Array.from(selectedToAdd));
      setAddingToGroup(null);
      setSelectedToAdd(new Set());
    } catch (err) {
      console.error('Failed to add pilgrims to group:', err);
    }
  };

  const toggleSelectToAdd = (id: string) => {
    setSelectedToAdd((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  return (
    <div className="p-4 space-y-3">
      {/* Top Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-bold text-slate-900">Pilgrim Groups</h2>
          <p className="text-[11px] text-slate-500">
            {groups.length} {groups.length === 1 ? 'group' : 'groups'} configured • 1-click booking selection & autofill
          </p>
        </div>

        <button
          onClick={onOpenCreateGroup}
          className="inline-flex items-center space-x-1.5 bg-amber-600 hover:bg-amber-700 text-white px-3 py-1.5 rounded-lg text-xs font-semibold shadow-xs transition-colors cursor-pointer"
        >
          <UserPlus className="w-3.5 h-3.5" />
          <span>+ Create Group</span>
        </button>
      </div>

      {/* Live TTD Portal Status Strip (Chapter 5) */}
      <div
        className={`p-2.5 rounded-lg border text-[11px] flex items-center justify-between transition-all ${
          pageStatus?.isTTDDomain
            ? 'bg-amber-50/70 border-amber-200 text-amber-950'
            : 'bg-slate-100 border-slate-200 text-slate-700'
        }`}
      >
        <div className="flex items-center space-x-2">
          {pageStatus?.isTTDDomain ? (
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          ) : (
            <Info className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          )}
          <span className="font-medium">
            {pageStatus?.isTTDDomain
              ? pageStatus.formDetected
                ? `Official TTD Portal Active • ${pageStatus.availableRows || 0} Slots Available`
                : 'Official TTD Portal Active • Waiting for Pilgrim Form'
              : 'Not on TTD Portal (Open official booking tab to autofill)'}
          </span>
        </div>
        {onCheckPageStatus && (
          <button
            onClick={onCheckPageStatus}
            disabled={isCheckingPage}
            className="text-[10px] flex items-center space-x-1 px-2 py-0.5 rounded border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 disabled:opacity-50 cursor-pointer"
            title="Recheck active browser tab"
          >
            <RefreshCw className={`w-2.5 h-2.5 ${isCheckingPage ? 'animate-spin text-amber-600' : ''}`} />
            <span>{isCheckingPage ? 'Checking...' : 'Recheck'}</span>
          </button>
        )}
      </div>

      {/* Search Input */}
      {groups.length > 0 && (
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
          <input
            type="text"
            placeholder="Search groups by name or description..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-900 placeholder:text-slate-400 focus:outline-hidden focus:border-amber-500 focus:ring-1 focus:ring-amber-200 transition-all"
          />
        </div>
      )}

      {/* Group List / Empty States */}
      {groups.length === 0 ? (
        <div className="bg-white rounded-xl border border-dashed border-slate-300 p-8 text-center space-y-3">
          <div className="w-12 h-12 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center mx-auto border border-amber-200">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-900">No groups yet</h3>
            <p className="text-xs text-slate-500 mt-1 max-w-xs mx-auto">
              Create a group to fill multiple pilgrims with one click directly into the TTD form.
            </p>
          </div>
          <button
            onClick={onOpenCreateGroup}
            className="inline-flex items-center space-x-1.5 bg-amber-600 hover:bg-amber-700 text-white px-4 py-2 rounded-lg text-xs font-semibold shadow-xs transition-colors cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>Create First Group</span>
          </button>
        </div>
      ) : filteredGroups.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-6 text-center text-xs text-slate-500">
          No groups match your search "{searchQuery}".
        </div>
      ) : (
        <div className="space-y-3">
          {filteredGroups.map((group) => {
            // Resolve members in deterministic order
            const resolvedMembers: Pilgrim[] = [];
            const missingIds: string[] = [];

            for (const id of group.pilgrimIds) {
              const pilgrim = pilgrimMap.get(id);
              if (pilgrim) {
                resolvedMembers.push(pilgrim);
              } else {
                missingIds.push(id);
              }
            }

            const isCurrentGroupSelected = selectedGroupId === group.id;

            const isExpanded = expandedGroupId === group.id;

            // Chapter 5: Pre-fill validation states for direct autofill
            const isGroupEmpty = resolvedMembers.length === 0;
            const hasMissing = missingIds.length > 0;
            const isDomainReady = Boolean(pageStatus?.isTTDDomain);
            const isFormReady = Boolean(pageStatus?.formDetected && (pageStatus?.availableRows || 0) > 0);
            const isCountExceeded = Boolean(
              pageStatus &&
                pageStatus.availableRows > 0 &&
                resolvedMembers.length > pageStatus.availableRows
            );
            const isThisGroupFilling = isFilling && fillingGroupId === group.id;
            const canFill =
              !isGroupEmpty &&
              !hasMissing &&
              isDomainReady &&
              isFormReady &&
              !isCountExceeded &&
              !isFilling;

            return (
              <div
                key={group.id}
                className={`bg-white rounded-xl border transition-all shadow-xs ${
                  isCurrentGroupSelected
                    ? 'border-amber-400 ring-1 ring-amber-300 bg-amber-50/20'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                {/* Group Info Header */}
                <div className="p-3.5 space-y-2.5">
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="flex items-center space-x-2">
                        <h3 className="font-bold text-slate-900 text-xs">{group.name}</h3>
                        <span className="text-[10px] font-semibold text-amber-900 bg-amber-100/70 px-1.5 py-0.2 rounded border border-amber-200">
                          {resolvedMembers.length} {resolvedMembers.length === 1 ? 'pilgrim' : 'pilgrims'}
                        </span>
                        <button
                          type="button"
                          onClick={() => setEligibilityGroup(group)}
                          className="inline-flex items-center space-x-1 text-[10px] font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100 px-2 py-0.5 rounded border border-amber-200 transition-colors cursor-pointer"
                          title="View Eligibility for this group"
                        >
                          <ShieldCheck className="w-2.5 h-2.5" />
                          <span>View Eligibility</span>
                        </button>
                        {isCurrentGroupSelected && (
                          <span className="text-[10px] font-semibold text-emerald-800 bg-emerald-100 px-1.5 py-0.2 rounded border border-emerald-200 flex items-center space-x-0.5">
                            <CheckCircle2 className="w-2.5 h-2.5" />
                            <span>Active Group</span>
                          </span>
                        )}
                      </div>
                      {group.description && (
                        <p className="text-[11px] text-slate-500 mt-0.5">{group.description}</p>
                      )}
                    </div>

                    {/* Actions: Edit & Delete */}
                    <div className="flex items-center space-x-1">
                      <button
                        onClick={() => onEditGroup(group)}
                        className="text-slate-400 hover:text-amber-700 p-1 rounded hover:bg-amber-50 transition-colors cursor-pointer"
                        title="Edit Group"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => setDeleteConfirmGroup(group)}
                        className="text-slate-400 hover:text-rose-600 p-1 rounded hover:bg-rose-50 transition-colors cursor-pointer"
                        title="Delete Group"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Missing Pilgrim Profiles Warning (Section 14 & 30) */}
                  {missingIds.length > 0 && (
                    <div className="p-2 rounded bg-amber-50 border border-amber-200 text-amber-800 text-[11px] flex items-center justify-between">
                      <div className="flex items-center space-x-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                        <span>
                          {group.name} contains {missingIds.length} missing profile(s) (deleted).
                        </span>
                      </div>
                      <button
                        onClick={async () => {
                          for (const mId of missingIds) {
                            await onRemovePilgrimFromGroup(group.id, mId);
                          }
                        }}
                        className="text-[10px] text-amber-900 underline hover:text-amber-950 font-medium cursor-pointer"
                      >
                        Clean up
                      </button>
                    </div>
                  )}

                  {/* Inline Fill Result Notification (Chapter 5) */}
                  {groupFillResult && groupFillResult.groupId === group.id && (
                    <div
                      className={`p-2.5 rounded-lg border text-[11px] space-y-1 animate-fadeIn ${
                        groupFillResult.result.success
                          ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                          : 'bg-rose-50 border-rose-300 text-rose-950'
                      }`}
                    >
                      <div className="flex items-center space-x-1.5 font-semibold">
                        {groupFillResult.result.success ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        ) : (
                          <AlertCircle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                        )}
                        <span>
                          {groupFillResult.result.statusMessage || groupFillResult.result.message}
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-600">
                        Filled:{' '}
                        {groupFillResult.result.filledPilgrims ??
                          groupFillResult.result.filledCount}{' '}
                        / {resolvedMembers.length} pilgrims • Fields:{' '}
                        {groupFillResult.result.fieldsFilled} /{' '}
                        {groupFillResult.result.totalFieldsExpected}
                      </div>
                    </div>
                  )}

                  {/* Summary Member Pills & Details Toggle */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-600 font-medium">Group Members:</span>
                      <button
                        onClick={() => toggleExpand(group.id)}
                        className="text-amber-700 hover:text-amber-800 font-medium flex items-center space-x-0.5 cursor-pointer text-[10px]"
                      >
                        <span>{isExpanded ? 'Hide Details' : 'View / Manage Members'}</span>
                        {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                      </button>
                    </div>

                    {resolvedMembers.length > 0 ? (
                      <div className="flex flex-wrap gap-1">
                        {resolvedMembers.map((member, idx) => {
                          const isSelected = isCurrentGroupSelected && selectedPilgrimIds.has(member.id);
                          return (
                            <span
                              key={member.id}
                              className={`inline-flex items-center space-x-1 text-[10px] px-2 py-0.5 rounded-full border transition-colors ${
                                isSelected
                                  ? 'bg-amber-100/80 text-amber-950 border-amber-300 font-semibold'
                                  : 'bg-slate-100 text-slate-700 border-slate-200'
                              }`}
                            >
                              <span className="text-[9px] text-slate-500 font-mono">#{idx + 1}</span>
                              {isSelected && <CheckCircle2 className="w-2.5 h-2.5 text-amber-700" />}
                              <span>{member.fullName}</span>
                            </span>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-[11px] text-slate-400 italic">No pilgrims in this group yet.</p>
                    )}
                  </div>

                  {/* Expanded Detailed Members View (Section 7, 8, 9) */}
                  {isExpanded && (
                    <div className="pt-2 border-t border-slate-100 space-y-2">
                      <div className="flex items-center justify-between text-[11px] text-slate-600 font-semibold">
                        <span>Members (Fill Order):</span>
                        <button
                          onClick={() => handleOpenAddPilgrims(group)}
                          className="inline-flex items-center space-x-1 text-amber-700 hover:text-amber-800 bg-amber-50 hover:bg-amber-100 px-2 py-0.5 rounded text-[10px] font-semibold transition-colors cursor-pointer border border-amber-200"
                        >
                          <Plus className="w-2.5 h-2.5" />
                          <span>Add Pilgrims</span>
                        </button>
                      </div>

                      {resolvedMembers.length === 0 ? (
                        <div className="text-center p-3 bg-slate-50 rounded border border-dashed border-slate-200 text-slate-400 text-[11px]">
                          No pilgrims assigned yet. Click "Add Pilgrims" to assign saved profiles.
                        </div>
                      ) : (
                        <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                          {resolvedMembers.map((member, idx) => {
                            const memberEval = evaluateOverallPilgrimEligibility(
                              member,
                              TTD_SERVICE_RULES,
                              bookingHistory,
                              accountDetails
                            );

                            return (
                              <div
                                key={member.id}
                                className="p-2 rounded bg-slate-50 border border-slate-200 flex items-center justify-between text-xs"
                              >
                                <div className="flex items-center space-x-2 min-w-0 flex-1">
                                  <span className="w-4 h-4 rounded-full bg-amber-100 text-amber-900 font-bold text-[9px] flex items-center justify-center shrink-0">
                                    {idx + 1}
                                  </span>
                                  <div className="min-w-0">
                                    <div className="font-semibold text-slate-900 text-[11px] truncate">
                                      {member.fullName}
                                    </div>
                                    <div className="text-[10px] text-slate-500">
                                      {member.age} yrs • <span className="capitalize">{member.gender}</span> • {formatIdType(member.idType)} ({maskIdNumber(member.idNumber, member.idType)})
                                    </div>
                                  </div>
                                </div>
                                <div className="flex items-center space-x-1.5 shrink-0 ml-2">
                                  <span className={`px-1.5 py-0.5 rounded text-[9.5px] border font-medium ${memberEval.badgeStyle}`}>
                                    {memberEval.overallStatusLabel}
                                  </span>
                                  <button
                                    onClick={async () => {
                                      await onRemovePilgrimFromGroup(group.id, member.id);
                                    }}
                                    className="text-slate-400 hover:text-rose-600 p-1 rounded hover:bg-rose-50 transition-colors cursor-pointer"
                                    title={`Remove ${member.fullName} from group (profile remains saved)`}
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Group Card Actions: Only active group shows "Fill This Group" */}
                  {isCurrentGroupSelected ? (
                    <div className="pt-2 border-t border-slate-100 space-y-2">
                      {/* Primary Direct Autofill Button (Only for Active Group) */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          onAddGroupToTTD(group.id);
                        }}
                        disabled={!canFill}
                        className="w-full py-2 px-3 bg-amber-600 hover:bg-amber-700 active:bg-amber-800 disabled:bg-slate-200 disabled:text-slate-400 text-white rounded-lg font-semibold text-xs shadow-xs flex items-center justify-center space-x-1.5 transition-all cursor-pointer disabled:cursor-not-allowed"
                      >
                        {isThisGroupFilling ? (
                          <>
                            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                            <span>Filling {group.name} into TTD...</span>
                          </>
                        ) : (
                          <>
                            <Zap className="w-3.5 h-3.5" />
                            <span>
                              Fill This Group ({resolvedMembers.length} Devotee{resolvedMembers.length === 1 ? '' : 's'})
                            </span>
                          </>
                        )}
                      </button>

                      {/* Explanatory hint when direct fill is disabled */}
                      {!canFill && (
                        <div className="text-[10px] text-center text-slate-500 font-medium">
                          {isGroupEmpty
                            ? 'Add pilgrims to this group before filling'
                            : hasMissing
                            ? `Contains ${missingIds.length} missing profile(s). Update group before filling.`
                            : isCountExceeded
                            ? `Cannot fill: ${resolvedMembers.length} pilgrims in group, but only ${pageStatus?.availableRows} slots in TTD form`
                            : !isDomainReady
                            ? 'Open official TTD booking portal in active tab to enable direct fill'
                            : !isFormReady
                            ? 'TTD Pilgrim Details form not detected on active tab'
                            : isFilling
                            ? 'Autofill currently in progress...'
                            : ''}
                        </div>
                      )}

                      {/* Active Status Row with Deselect Action */}
                      <div className="pt-1 flex items-center justify-between">
                        <span className="text-[10px] text-emerald-700 font-medium flex items-center space-x-1">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                          <span>Group selection active</span>
                        </span>
                        <button
                          onClick={onDeselectGroup}
                          className="inline-flex items-center space-x-1 px-2.5 py-1 rounded text-[11px] font-medium transition-colors cursor-pointer bg-emerald-100 text-emerald-900 border border-emerald-300 hover:bg-emerald-200/70"
                          title="Deselect active group"
                        >
                          <UserCheck className="w-3 h-3" />
                          <span>Group Selected</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    /* Inactive Group Action: Clean "Select Group" button, no Fill button */
                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                      <span className="text-[10px] text-slate-400">
                        Select to review or fill
                      </span>
                      <button
                        onClick={() => onSelectGroup(group)}
                        disabled={resolvedMembers.length === 0}
                        className="inline-flex items-center space-x-1 px-3 py-1.5 rounded text-[11px] font-medium transition-colors cursor-pointer text-slate-700 hover:text-slate-900 hover:bg-slate-100 border border-slate-200 disabled:opacity-50 disabled:cursor-not-allowed"
                        title={resolvedMembers.length === 0 ? 'Cannot select an empty group' : 'Select this group'}
                      >
                        <UserCheck className="w-3 h-3" />
                        <span>Select Group</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add Pilgrims to Group Modal (Section 8) */}
      {addingToGroup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-slate-900/60 backdrop-blur-xs animate-fadeIn">
          <div className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-md max-h-[85vh] flex flex-col overflow-hidden">
            <div className="px-4 py-3 bg-amber-50/90 border-b border-amber-200/70 flex items-center justify-between">
              <div className="flex items-center space-x-2 text-amber-950 font-semibold text-sm">
                <Users className="w-4 h-4 text-amber-700" />
                <span>Add Pilgrims to {addingToGroup.name}</span>
              </div>
              <button
                onClick={() => setAddingToGroup(null)}
                className="text-slate-400 hover:text-slate-700 p-1 rounded hover:bg-amber-100/50 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-3 flex-1 overflow-y-auto text-xs">
              <p className="text-slate-600 text-[11px]">
                Select existing saved pilgrims to add into <strong>{addingToGroup.name}</strong>.
                Profiles already in this group are not listed.
              </p>

              {(() => {
                const availablePilgrims = pilgrims.filter(
                  (p) => !addingToGroup.pilgrimIds.includes(p.id)
                );

                if (availablePilgrims.length === 0) {
                  return (
                    <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg text-center text-slate-500 text-[11px]">
                      All saved pilgrims are already members of this group.
                    </div>
                  );
                }

                return (
                  <div className="border border-slate-200 rounded-lg divide-y divide-slate-100 max-h-56 overflow-y-auto bg-slate-50/50">
                    {availablePilgrims.map((pilgrim) => {
                      const isChecked = selectedToAdd.has(pilgrim.id);
                      return (
                        <label
                          key={pilgrim.id}
                          className="flex items-center space-x-2.5 p-2.5 hover:bg-amber-50/60 cursor-pointer transition-colors"
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggleSelectToAdd(pilgrim.id)}
                            className="rounded border-slate-300 text-amber-600 focus:ring-amber-500"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="font-semibold text-slate-900 text-xs">
                              {pilgrim.fullName}
                            </div>
                            <div className="text-[10px] text-slate-500">
                              {pilgrim.age} yrs • <span className="capitalize">{pilgrim.gender}</span> • {formatIdType(pilgrim.idType)} ({maskIdNumber(pilgrim.idType, pilgrim.idNumber)})
                            </div>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                );
              })()}
            </div>

            <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-end space-x-2">
              <button
                type="button"
                onClick={() => setAddingToGroup(null)}
                className="px-3 py-1.5 rounded-md border border-slate-300 text-slate-700 font-medium hover:bg-slate-100 transition-colors text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmAddPilgrims}
                disabled={selectedToAdd.size === 0}
                className="px-4 py-1.5 rounded-md bg-amber-600 hover:bg-amber-700 text-white font-semibold shadow-xs transition-colors disabled:opacity-50 text-xs cursor-pointer"
              >
                Add Selected ({selectedToAdd.size})
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal (Section 11) */}
      {deleteConfirmGroup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-slate-900/60 backdrop-blur-xs animate-fadeIn">
          <div className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-sm overflow-hidden p-4 space-y-3">
            <div className="flex items-start space-x-3">
              <div className="w-8 h-8 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                <AlertCircle className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h4 className="text-sm font-bold text-slate-900">
                  Delete "{deleteConfirmGroup.name}"?
                </h4>
                <p className="text-xs text-slate-500">
                  This will remove the group but will not delete the saved pilgrims.
                </p>
              </div>
            </div>

            <div className="pt-2 flex items-center justify-end space-x-2">
              <button
                onClick={() => setDeleteConfirmGroup(null)}
                className="px-3 py-1.5 rounded-md border border-slate-300 text-slate-700 font-medium hover:bg-slate-100 transition-colors text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  onDeleteGroup(deleteConfirmGroup.id);
                  setDeleteConfirmGroup(null);
                }}
                className="px-3.5 py-1.5 rounded-md bg-rose-600 hover:bg-rose-700 text-white font-semibold shadow-xs transition-colors text-xs cursor-pointer"
              >
                Delete Group
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Group Eligibility Modal */}
      {eligibilityGroup && (
        <GroupEligibilityModal
          isOpen={Boolean(eligibilityGroup)}
          group={eligibilityGroup}
          pilgrims={pilgrims}
          history={bookingHistory}
          accountDetails={accountDetails}
          onClose={() => setEligibilityGroup(null)}
        />
      )}
    </div>
  );
};
