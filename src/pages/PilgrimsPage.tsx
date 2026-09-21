import React, { useState } from 'react';
import { Pilgrim, BookingGeneralDetails } from '@/types';
import { PilgrimCard } from '@/features/pilgrims/components/PilgrimCard';
import { BookingGeneralDetailsCard } from '@/features/pilgrims/components/BookingGeneralDetailsCard';
import { Users, UserPlus, Search, CheckSquare, XSquare, CheckCircle2 } from 'lucide-react';

interface PilgrimsPageProps {
  pilgrims: Pilgrim[];
  selectedPilgrimIds: Set<string>;
  generalDetails?: BookingGeneralDetails;
  onUpdateGeneralDetails?: (details: BookingGeneralDetails) => Promise<void> | void;
  onToggleSelect: (id: string) => void;
  onSelectAll: (visibleIds: string[]) => void;
  onClearSelection: () => void;
  onOpenAddPilgrim: () => void;
  onViewPilgrim: (pilgrim: Pilgrim) => void;
  onEditPilgrim: (pilgrim: Pilgrim) => void;
  onDeletePilgrim: (id: string) => void;
}

export const PilgrimsPage: React.FC<PilgrimsPageProps> = ({
  pilgrims,
  selectedPilgrimIds,
  generalDetails = {},
  onUpdateGeneralDetails,
  onToggleSelect,
  onSelectAll,
  onClearSelection,
  onOpenAddPilgrim,
  onViewPilgrim,
  onEditPilgrim,
  onDeletePilgrim,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [idTypeFilter, setIdTypeFilter] = useState<'all' | 'aadhaar' | 'passport'>('all');

  // Filter logic
  const filteredPilgrims = pilgrims.filter((p) => {
    // 1. Status filter
    if (statusFilter === 'active' && !p.isActive) return false;
    if (statusFilter === 'inactive' && p.isActive) return false;

    // 2. ID type filter
    if (idTypeFilter !== 'all' && p.idType !== idTypeFilter) return false;

    // 3. Search query (matches name, idType, or raw ID number)
    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;

    const nameMatch = p.fullName.toLowerCase().includes(q);
    const idTypeMatch = p.idType.toLowerCase().includes(q);
    const idNumberMatch = p.idNumber.toLowerCase().includes(q);

    return nameMatch || idTypeMatch || idNumberMatch;
  });

  const visibleIds = filteredPilgrims.map((p) => p.id);
  const selectedCount = selectedPilgrimIds.size;
  const isAllVisibleSelected =
    visibleIds.length > 0 && visibleIds.every((id) => selectedPilgrimIds.has(id));

  return (
    <div className="p-4 space-y-3">
      {/* Top Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-bold text-slate-900">Pilgrim Profiles</h2>
          <p className="text-[11px] text-slate-500">
            {pilgrims.length} {pilgrims.length === 1 ? 'profile' : 'profiles'} saved • No artificial limit
          </p>
        </div>

        <button
          onClick={onOpenAddPilgrim}
          className="inline-flex items-center space-x-1.5 bg-amber-600 hover:bg-amber-700 text-white px-3 py-1.5 rounded-lg text-xs font-semibold shadow-xs transition-colors"
        >
          <UserPlus className="w-3.5 h-3.5" />
          <span>Add Pilgrim</span>
        </button>
      </div>

      {/* Booking-Level General Details (For Seva / E-DIP) */}
      {onUpdateGeneralDetails && (
        <BookingGeneralDetailsCard
          generalDetails={generalDetails}
          onSave={onUpdateGeneralDetails}
        />
      )}

      {/* Multi-Selection Control Bar */}
      {pilgrims.length > 0 && (
        <div className="bg-amber-50/90 border border-amber-200/80 rounded-xl p-2.5 flex items-center justify-between shadow-xs">
          <div className="flex items-center space-x-2">
            <span className="text-xs font-bold text-amber-950">
              {selectedCount} selected
            </span>

            {/* Preparation Indicator for upcoming booking requirements (e.g. 6 persons) */}
            {selectedCount === 6 ? (
              <span className="inline-flex items-center space-x-1 text-[10px] font-semibold text-emerald-800 bg-emerald-100/90 px-1.5 py-0.2 rounded border border-emerald-300">
                <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                <span>6 / 6 Ready</span>
              </span>
            ) : selectedCount > 0 ? (
              <span className="text-[10px] font-medium text-amber-800/80">
                ({selectedCount} / 6 target)
              </span>
            ) : null}
          </div>

          <div className="flex items-center space-x-1.5 text-xs">
            <button
              onClick={() => onSelectAll(visibleIds)}
              className="inline-flex items-center space-x-1 px-2 py-1 rounded bg-white hover:bg-amber-100/60 text-amber-900 border border-amber-200/80 font-medium transition-colors"
              title="Select all currently visible pilgrims"
            >
              <CheckSquare className="w-3 h-3 text-amber-700" />
              <span>{isAllVisibleSelected ? 'Selected All' : 'Select All'}</span>
            </button>

            {selectedCount > 0 && (
              <button
                onClick={onClearSelection}
                className="inline-flex items-center space-x-1 px-2 py-1 rounded bg-white hover:bg-rose-50 text-slate-700 hover:text-rose-700 border border-slate-200 font-medium transition-colors"
                title="Clear all selections"
              >
                <XSquare className="w-3 h-3 text-rose-500" />
                <span>Clear</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Search and Filters Bar */}
      {pilgrims.length > 0 && (
        <div className="space-y-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
            <input
              type="text"
              placeholder="Search by name, ID type (Aadhaar/Passport), or number..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-900 placeholder:text-slate-400 focus:outline-hidden focus:border-amber-500 focus:ring-1 focus:ring-amber-200 transition-all"
            />
          </div>

          <div className="flex items-center space-x-2 text-xs">
            {/* Status Filter */}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="flex-1 px-2 py-1 bg-white border border-slate-200 rounded-md text-slate-700 focus:outline-hidden focus:border-amber-500"
            >
              <option value="all">All Status</option>
              <option value="active">Active Only</option>
              <option value="inactive">Inactive Only</option>
            </select>

            {/* ID Proof Type Filter */}
            <select
              value={idTypeFilter}
              onChange={(e) => setIdTypeFilter(e.target.value as any)}
              className="flex-1 px-2 py-1 bg-white border border-slate-200 rounded-md text-slate-700 focus:outline-hidden focus:border-amber-500"
            >
              <option value="all">All ID Types</option>
              <option value="aadhaar">Aadhaar Card</option>
              <option value="passport">Passport</option>
            </select>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      {pilgrims.length === 0 ? (
        <div className="bg-white rounded-xl border border-dashed border-slate-300 p-8 text-center space-y-3">
          <div className="w-12 h-12 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center mx-auto border border-amber-200">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-900">No pilgrims added yet</h3>
            <p className="text-xs text-slate-500 mt-1 max-w-xs mx-auto">
              Add your pilgrim profiles to quickly prepare future bookings. Easily store 10, 20, or 50+
              profiles.
            </p>
          </div>
          <button
            onClick={onOpenAddPilgrim}
            className="inline-flex items-center space-x-1.5 bg-amber-600 hover:bg-amber-700 text-white px-4 py-2 rounded-lg text-xs font-semibold shadow-xs transition-colors"
          >
            <UserPlus className="w-4 h-4" />
            <span>Add First Pilgrim</span>
          </button>
        </div>
      ) : filteredPilgrims.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-6 text-center text-xs text-slate-500">
          No pilgrims match your search or filter criteria.
        </div>
      ) : (
        <div className="space-y-2">
          {filteredPilgrims.map((pilgrim) => (
            <PilgrimCard
              key={pilgrim.id}
              pilgrim={pilgrim}
              isSelected={selectedPilgrimIds.has(pilgrim.id)}
              onToggleSelect={onToggleSelect}
              onView={onViewPilgrim}
              onEdit={onEditPilgrim}
              onDelete={onDeletePilgrim}
            />
          ))}
        </div>
      )}
    </div>
  );
};
