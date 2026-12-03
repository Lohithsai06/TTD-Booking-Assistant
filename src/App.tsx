import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { storageService } from '@/storage/storageService';
import {
  Pilgrim,
  PilgrimFormData,
  PilgrimGroup,
  PilgrimGroupFormData,
  TTDService,
  ReleaseRule,
  TTDPageStatus,
  AutofillResult,
  BookingGeneralDetails,
  BookingHistoryEntry,
  BookingHistoryFormData,
} from '@/types';
import { getTTDActivePageStatus, executeTTDAutofill, openQuickCopyOnTTD } from '@/services/ttdClient';
import { ensureContentScript } from '@/services/ensureContentScript';
import { Header } from '@/components/layout/Header';
import { Navigation, ActiveTab } from '@/components/layout/Navigation';
import { DashboardPage } from '@/pages/DashboardPage';
import { PilgrimsPage } from '@/pages/PilgrimsPage';
import { GroupsPage } from '@/pages/GroupsPage';
import { ReleasesPage } from '@/pages/ReleasesPage';
import { EligibilityPage } from '@/pages/EligibilityPage';
import { AutofillPage } from '@/pages/AutofillPage';
import { AddPilgrimModal } from '@/features/pilgrims/components/AddPilgrimModal';
import { ViewPilgrimModal } from '@/features/pilgrims/components/ViewPilgrimModal';
import { GroupModal } from '@/features/groups/components/GroupModal';
import { CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [isLoading, setIsLoading] = useState(true);
  const [storageVersion, setStorageVersion] = useState(1);
  const [pilgrims, setPilgrims] = useState<Pilgrim[]>([]);
  const [groups, setGroups] = useState<PilgrimGroup[]>([]);
  const [services, setServices] = useState<TTDService[]>([]);
  const [releaseRules, setReleaseRules] = useState<ReleaseRule[]>([]);
  const [bookingHistory, setBookingHistory] = useState<BookingHistoryEntry[]>([]);
  const [generalDetails, setGeneralDetails] = useState<BookingGeneralDetails>({
    email: '',
    mobileNumber: '',
    city: '',
    state: '',
    country: '',
    pincode: '',
  });

  // Multi-Pilgrim Selection State (Ordered array preserving deterministic row order)
  const [selectedPilgrimIds, setSelectedPilgrimIds] = useState<string[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);

  // Derived set for O(1) membership lookups in cards and buttons
  const selectedPilgrimSet = useMemo(() => new Set(selectedPilgrimIds), [selectedPilgrimIds]);

  // Modals state
  const [isAddPilgrimOpen, setIsAddPilgrimOpen] = useState(false);
  const [editingPilgrim, setEditingPilgrim] = useState<Pilgrim | null>(null);
  const [viewingPilgrim, setViewingPilgrim] = useState<Pilgrim | null>(null);

  const [isGroupModalOpen, setIsGroupModalOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState<PilgrimGroup | null>(null);

  // Active TTD Tab & Form Detection Status (Shared across Groups and Autofill tabs)
  const [pageStatus, setPageStatus] = useState<TTDPageStatus | null>(null);
  const [isCheckingPage, setIsCheckingPage] = useState(false);
  const [isFilling, setIsFilling] = useState(false);
  const [fillingGroupId, setFillingGroupId] = useState<string | null>(null);
  const [groupFillResult, setGroupFillResult] = useState<{
    groupId: string;
    result: AutofillResult;
  } | null>(null);
  const [isOpeningPasteAssistant, setIsOpeningPasteAssistant] = useState(false);

  // Toast state
  const [toastMessage, setToastMessage] = useState<{
    text: string;
    type: 'success' | 'error';
  } | null>(null);

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setToastMessage({ text, type });
    setTimeout(() => setToastMessage(null), 3500);
  };

  const checkActivePage = useCallback(async () => {
    setIsCheckingPage(true);
    try {
      const status = await getTTDActivePageStatus();
      setPageStatus(status);
    } catch (err) {
      console.error('[App] Error checking TTD active page:', err);
    } finally {
      setIsCheckingPage(false);
    }
  }, []);

  useEffect(() => {
    checkActivePage();
  }, [checkActivePage]);

  const loadData = useCallback(async () => {
    try {
      setIsLoading(true);
      const data = await storageService.initialize();
      setStorageVersion(data.version);
      setPilgrims([...(data.pilgrims || [])]);
      setGroups([...(data.groups || [])]);
      setServices([...(data.services || [])]);
      setReleaseRules([...(data.releaseRules || [])]);
      setBookingHistory([...(data.bookingHistory || [])]);
      setSelectedPilgrimIds(data.selectedPilgrimIds || []);
      setGeneralDetails(data.generalDetails || {
        email: '',
        mobileNumber: '',
        city: '',
        state: '',
        country: '',
        pincode: '',
      });
    } catch (error) {
      console.error('[App] Error loading storage data:', error);
      showToast('Failed to load storage data', 'error');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // ==========================================
  // SELECTION HANDLERS (ORDER-PRESERVING & PERSISTENT)
  // ==========================================

  const updateSelection = useCallback((newIds: string[]) => {
    // Preserve sequence while eliminating duplicate IDs
    const unique = Array.from(new Set(newIds));
    setSelectedPilgrimIds(unique);
    storageService.saveSelectedPilgrimIds(unique).catch((err) => {
      console.error('[App] Failed to persist selected pilgrims:', err);
    });
  }, []);

  const handleToggleSelect = (id: string) => {
    const next = selectedPilgrimIds.includes(id)
      ? selectedPilgrimIds.filter((x) => x !== id)
      : [...selectedPilgrimIds, id];
    setSelectedGroupId(null);
    updateSelection(next);
  };

  const handleSelectAll = (visibleIds: string[]) => {
    setSelectedGroupId(null);
    const allSelected =
      visibleIds.length > 0 && visibleIds.every((id) => selectedPilgrimIds.includes(id));
    if (allSelected) {
      // Deselect all visible
      const next = selectedPilgrimIds.filter((id) => !visibleIds.includes(id));
      updateSelection(next);
    } else {
      // Append unselected visible IDs in sequence
      const toAdd = visibleIds.filter((id) => !selectedPilgrimIds.includes(id));
      const next = [...selectedPilgrimIds, ...toAdd];
      updateSelection(next);
    }
  };

  const handleClearSelection = () => {
    setSelectedGroupId(null);
    updateSelection([]);
  };

  const handleSelectGroup = (group: PilgrimGroup) => {
    // Preserve strict group.pilgrimIds sequence
    setSelectedGroupId(group.id);
    updateSelection([...group.pilgrimIds]);
    showToast(`Selected group "${group.name}" (${group.pilgrimIds.length} devotees)`, 'success');
  };

  const handleDeselectGroup = () => {
    setSelectedGroupId(null);
    updateSelection([]);
    showToast('Group selection cleared', 'success');
  };

  const handleAddPilgrimsToGroup = async (groupId: string, pilgrimIds: string[]) => {
    try {
      const updated = await storageService.addPilgrimsToGroup(groupId, pilgrimIds);
      setGroups((prev) => prev.map((g) => (g.id === updated.id ? updated : g)));
      if (selectedGroupId === groupId) {
        updateSelection([...updated.pilgrimIds]);
      }
      showToast(`Added ${pilgrimIds.length} pilgrim(s) to "${updated.name}"`, 'success');
    } catch (err) {
      console.error('Failed to add pilgrims to group:', err);
      showToast('Failed to add pilgrims to group', 'error');
    }
  };

  const handleRemovePilgrimFromGroup = async (groupId: string, pilgrimId: string) => {
    try {
      const updated = await storageService.removePilgrimFromGroup(groupId, pilgrimId);
      setGroups((prev) => prev.map((g) => (g.id === updated.id ? updated : g)));
      if (selectedGroupId === groupId) {
        updateSelection([...updated.pilgrimIds]);
      }
      showToast(`Removed pilgrim from "${updated.name}"`, 'success');
    } catch (err) {
      console.error('Failed to remove pilgrim from group:', err);
      showToast('Failed to remove pilgrim from group', 'error');
    }
  };

  const handleSaveGeneralDetails = async (details: BookingGeneralDetails) => {
    try {
      const updated = await storageService.saveGeneralDetails(details);
      setGeneralDetails(updated);
      showToast('General Details saved to storage', 'success');
    } catch (err) {
      console.error('[App] Failed to save General Details:', err);
      showToast('Failed to save General Details', 'error');
    }
  };

  /**
   * Chapter 5: One-Click Direct Group Autofill
   * Resolves the clicked group ID, validates, and sends directly into the existing Chapter 3 pipeline.
   */
  const handleAddGroupToTTD = async (groupId: string): Promise<AutofillResult | null> => {
    if (isFilling) return null;

    // Refresh live page status first to ensure freshest detection
    setIsCheckingPage(true);
    let currentStatus = pageStatus;
    try {
      currentStatus = await getTTDActivePageStatus();
      setPageStatus(currentStatus);
    } catch (err) {
      console.error('[App] Error refreshing status before group fill:', err);
    } finally {
      setIsCheckingPage(false);
    }

    // Resolve group from storage
    const resolution = await storageService.resolveGroup(groupId);
    if (!resolution || !resolution.group) {
      showToast('Group not found.', 'error');
      return null;
    }

    const { group, resolvedPilgrims, missingIds, isValid } = resolution;

    // Validation 1: Group must have at least 1 member
    if (resolvedPilgrims.length === 0) {
      showToast(`Cannot fill "${group.name}": Group has no pilgrims.`, 'error');
      return null;
    }

    // Validation 2: Missing pilgrim profiles
    if (!isValid || missingIds.length > 0) {
      showToast(
        `Cannot fill "${group.name}": Contains ${missingIds.length} missing pilgrim profile(s). Update group before filling.`,
        'error'
      );
      return null;
    }

    // Validation 3: Official TTD portal active
    if (!currentStatus?.isTTDDomain) {
      showToast('Open the official TTD Pilgrim Details form before adding this group.', 'error');
      return null;
    }

    // Validation 4: TTD Pilgrim Details form detected
    if (!currentStatus?.formDetected) {
      showToast('TTD Pilgrim Details form not detected on active tab.', 'error');
      return null;
    }

    // Validation 5: Row count safety (All-or-Nothing check)
    const availableRows = currentStatus.availableRows || 0;
    if (availableRows > 0 && resolvedPilgrims.length > availableRows) {
      const msg = `Cannot fill "${group.name}": ${resolvedPilgrims.length} pilgrims selected, but the TTD form currently has only ${availableRows} pilgrim rows.`;
      showToast(msg, 'error');
      setGroupFillResult({
        groupId,
        result: {
          success: false,
          filledCount: 0,
          totalRequested: resolvedPilgrims.length,
          availableRows,
          requestedPilgrims: resolvedPilgrims.length,
          detectedRows: availableRows,
          filledPilgrims: 0,
          fieldsFilled: 0,
          totalFieldsExpected: resolvedPilgrims.length * 5,
          statusMessage: msg,
          message: msg,
          errors: [msg],
          fieldErrors: [],
        },
      });
      return null;
    }

    // Synchronize selection state in extension
    setSelectedGroupId(groupId);
    updateSelection([...group.pilgrimIds]);

    // Acquire global lock
    setIsFilling(true);
    setFillingGroupId(groupId);

    try {
      // Execute existing Chapter 3 autofill pipeline with booking general details
      const result = await executeTTDAutofill(resolvedPilgrims, generalDetails);
      setGroupFillResult({ groupId, result });

      if (result.success) {
        showToast(
          `✓ "${group.name}" added successfully (${result.filledCount}/${resolvedPilgrims.length} pilgrims filled and verified)`,
          'success'
        );
      } else {
        showToast(result.statusMessage || `Autofill incomplete for "${group.name}"`, 'error');
      }

      // Recheck form status after filling
      checkActivePage();
      return result;
    } catch (err) {
      console.error('[App] Error in handleAddGroupToTTD:', err);
      showToast('Error communicating with TTD page content script.', 'error');
      return null;
    } finally {
      setIsFilling(false);
      setFillingGroupId(null);
    }
  };

  // Currently active selected group if any
  const activeSelectedGroup = useMemo(
    () => (selectedGroupId ? groups.find((g) => g.id === selectedGroupId) || null : null),
    [selectedGroupId, groups]
  );

  // Missing pilgrim IDs in active group if profiles were deleted
  const missingPilgrimIds = useMemo(() => {
    if (!activeSelectedGroup) return [];
    const pilgrimIdsSet = new Set(pilgrims.map((p) => p.id));
    return activeSelectedGroup.pilgrimIds.filter((id) => !pilgrimIdsSet.has(id));
  }, [activeSelectedGroup, pilgrims]);

  // Resolved selected pilgrim profiles API for autofill engine
  const selectedPilgrimProfiles = useMemo(() => {
    const map = new Map(pilgrims.map((p) => [p.id, p]));
    const list = selectedPilgrimIds
      .map((id) => map.get(id))
      .filter((p): p is Pilgrim => Boolean(p));

    if (typeof window !== 'undefined') {
      (window as unknown as { __ttdSelectedPilgrims?: Pilgrim[] }).__ttdSelectedPilgrims = list;
    }
    return list;
  }, [selectedPilgrimIds, pilgrims]);

  /**
   * Primary autofill handler for Home Dashboard (handles both group & individual selection)
   */
  const handleFillSelected = async () => {
    if (selectedPilgrimProfiles.length === 0 || isFilling) return;

    if (activeSelectedGroup) {
      await handleAddGroupToTTD(activeSelectedGroup.id);
      return;
    }

    if (!pageStatus?.isTTDDomain) {
      showToast('Open the official TTD Pilgrim Details form before filling.', 'error');
      return;
    }

    if (!pageStatus?.formDetected) {
      showToast('TTD Pilgrim Details form not detected on active tab.', 'error');
      return;
    }

    const availableRows = pageStatus.availableRows || 0;
    if (availableRows > 0 && selectedPilgrimProfiles.length > availableRows) {
      showToast(
        `Cannot fill ${selectedPilgrimProfiles.length} pilgrims. TTD form only has ${availableRows} row(s).`,
        'error'
      );
      return;
    }

    setIsFilling(true);
    try {
      const result = await executeTTDAutofill(selectedPilgrimProfiles, generalDetails);
      if (result.success) {
        showToast(
          `✓ Filled ${result.filledCount} devotee(s) into TTD form!`,
          'success'
        );
      } else {
        showToast(result.statusMessage || 'Autofill partially completed or failed', 'error');
      }
      checkActivePage();
    } catch (err) {
      console.error('[App] Error in handleFillSelected:', err);
      showToast('Error communicating with TTD page content script.', 'error');
    } finally {
      setIsFilling(false);
    }
  };

  /**
   * Primary Paste Assistant Launcher for Dashboard
   */
  const handleOpenPasteAssistant = async () => {
    if (isOpeningPasteAssistant) return;
    setIsOpeningPasteAssistant(true);
    try {
      if (typeof chrome === 'undefined' || !chrome.tabs) {
        showToast('Dev mode: Chrome tabs unavailable.', 'error');
        return;
      }
      const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!activeTab || !activeTab.id || !activeTab.url) {
        showToast('Please open official TTD booking portal (ttdevasthanams.ap.gov.in) to use Paste Assistant.', 'error');
        return;
      }

      const isTTD =
        activeTab.url.includes('tirupatibalaji.ap.gov.in') ||
        activeTab.url.includes('ttdevasthanams.ap.gov.in');

      if (!isTTD) {
        showToast('Please open official TTD booking portal (ttdevasthanams.ap.gov.in) to use Paste Assistant.', 'error');
        return;
      }

      const scriptReady = await ensureContentScript(activeTab.id);
      if (!scriptReady) {
        showToast('Could not initialize assistant on TTD page. Please refresh the page.', 'error');
        return;
      }

      let pilgrimsToMount = selectedPilgrimProfiles;
      if (pilgrimsToMount.length === 0) {
        if (pilgrims.length > 0) {
          pilgrimsToMount = pilgrims;
        } else {
          try {
            pilgrimsToMount = await storageService.getPilgrims();
          } catch {
            pilgrimsToMount = [];
          }
        }
      }

      if (pilgrimsToMount.length === 0) {
        showToast('Please add at least one pilgrim before opening Paste Assistant.', 'error');
        return;
      }

      const res = await openQuickCopyOnTTD(
        pilgrimsToMount,
        activeSelectedGroup?.name,
        generalDetails
      );

      if (res.success) {
        showToast('✓ Paste Assistant opened on TTD booking page!', 'success');
      } else {
        showToast(res.error || 'Failed to open Paste Assistant on TTD page.', 'error');
      }
    } catch (err) {
      console.error('[App] Error opening Paste Assistant:', err);
      showToast('Error opening Paste Assistant.', 'error');
    } finally {
      setIsOpeningPasteAssistant(false);
    }
  };

  // ==========================================
  // PILGRIM CRUD HANDLERS
  // ==========================================

  const handleSavePilgrim = async (formData: PilgrimFormData) => {
    try {
      if (editingPilgrim) {
        // Edit existing pilgrim
        const updated = await storageService.updatePilgrim(editingPilgrim.id, formData);
        setPilgrims((prev) =>
          prev.map((p) => (p.id === updated.id ? updated : p))
        );
        showToast(`Pilgrim ${updated.fullName} updated!`, 'success');
      } else {
        // Create new pilgrim
        const saved = await storageService.savePilgrim(formData);
        // Guard against duplicate insertion
        setPilgrims((prev) => {
          if (prev.some((p) => p.id === saved.id)) {
            return prev.map((p) => (p.id === saved.id ? saved : p));
          }
          return [saved, ...prev];
        });
        showToast(`Pilgrim ${saved.fullName} added!`, 'success');
      }
      setIsAddPilgrimOpen(false);
      setEditingPilgrim(null);
    } catch (error) {
      console.error('Error saving pilgrim:', error);
      showToast('Failed to save pilgrim profile', 'error');
      throw error;
    }
  };

  const handleDeletePilgrim = async (id: string) => {
    try {
      await storageService.deletePilgrim(id);
      setPilgrims((prev) => prev.filter((p) => p.id !== id));
      // Refresh groups since reference was proactively cleaned
      const updatedGroups = await storageService.getGroups();
      setGroups(updatedGroups);
      if (selectedGroupId) {
        const activeGroup = updatedGroups.find((g) => g.id === selectedGroupId);
        if (activeGroup) {
          updateSelection([...activeGroup.pilgrimIds]);
        } else {
          updateSelection(selectedPilgrimIds.filter((pId) => pId !== id));
        }
      } else {
        updateSelection(selectedPilgrimIds.filter((pId) => pId !== id));
      }
      showToast('Pilgrim profile deleted', 'success');
    } catch (error) {
      console.error('Error deleting pilgrim:', error);
      showToast('Failed to delete pilgrim', 'error');
    }
  };

  const handleOpenEditPilgrim = (pilgrim: Pilgrim) => {
    setEditingPilgrim(pilgrim);
    setIsAddPilgrimOpen(true);
  };

  // ==========================================
  // GROUP CRUD HANDLERS
  // ==========================================

  const handleSaveGroup = async (formData: PilgrimGroupFormData) => {
    try {
      if (editingGroup) {
        const updated = await storageService.updateGroup(editingGroup.id, formData);
        setGroups((prev) =>
          prev.map((g) => (g.id === updated.id ? updated : g))
        );
        if (selectedGroupId === updated.id) {
          updateSelection([...updated.pilgrimIds]);
        }
        showToast(`Group "${updated.name}" updated!`, 'success');
      } else {
        const created = await storageService.saveGroup(formData);
        setGroups((prev) => [...prev, created]);
        showToast(`Group "${created.name}" created!`, 'success');
      }
      setIsGroupModalOpen(false);
      setEditingGroup(null);
    } catch (error) {
      console.error('Error saving group:', error);
      showToast('Failed to save group', 'error');
    }
  };

  const handleDeleteGroup = async (id: string) => {
    try {
      await storageService.deleteGroup(id);
      setGroups((prev) => prev.filter((g) => g.id !== id));
      if (selectedGroupId === id) {
        setSelectedGroupId(null);
        updateSelection([]);
      }
      showToast('Group deleted (pilgrims preserved)', 'success');
    } catch (error) {
      console.error('Error deleting group:', error);
      showToast('Failed to delete group', 'error');
    }
  };

  const handleOpenEditGroup = (group: PilgrimGroup) => {
    setEditingGroup(group);
    setIsGroupModalOpen(true);
  };

  const handleSaveBookingHistory = async (entryData: BookingHistoryFormData, id?: string) => {
    try {
      const saved = await storageService.saveBookingHistoryEntry(entryData, id);
      setBookingHistory((prev) => {
        if (id) {
          return prev.map((e) => (e.id === id ? saved : e));
        }
        return [...prev, saved];
      });
      showToast(id ? 'Booking record updated' : 'Booking record added', 'success');
    } catch (err: any) {
      console.error('[App] Error saving booking history:', err);
      showToast(err?.message || 'Failed to save booking history', 'error');
    }
  };

  const handleDeleteBookingHistory = async (id: string) => {
    try {
      await storageService.deleteBookingHistoryEntry(id);
      setBookingHistory((prev) => prev.filter((e) => e.id !== id));
      showToast('Booking record deleted', 'success');
    } catch (err: any) {
      console.error('[App] Error deleting booking history:', err);
      showToast('Failed to delete booking history', 'error');
    }
  };

  return (
    <div className="min-h-[580px] max-w-[540px] bg-slate-50 flex flex-col antialiased relative">
      {/* App Header */}
      <Header storageVersion={storageVersion} />

      {/* Navigation Bar */}
      <Navigation
        activeTab={activeTab}
        onTabChange={setActiveTab}
        pilgrimCount={pilgrims.length}
        selectedCount={selectedPilgrimIds.length}
      />

      {/* Main Page Area */}
      <main className="flex-1 overflow-y-auto">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-20 text-slate-400 space-y-2">
            <Loader2 className="w-6 h-6 animate-spin text-amber-600" />
            <span className="text-xs font-medium">Loading assistant data...</span>
          </div>
        ) : (
          <>
            {activeTab === 'dashboard' && (
              <DashboardPage
                pilgrimCount={pilgrims.length}
                groupsCount={groups.length}
                selectedCount={selectedPilgrimIds.length}
                selectedGroup={activeSelectedGroup}
                pageStatus={pageStatus}
                isCheckingPage={isCheckingPage}
                onCheckPageStatus={checkActivePage}
                isFilling={isFilling}
                onFillSelected={handleFillSelected}
                onOpenPasteAssistant={handleOpenPasteAssistant}
                isOpeningPasteAssistant={isOpeningPasteAssistant}
                services={services}
                releaseRules={releaseRules}
                onNavigate={setActiveTab}
                onOpenAddPilgrim={() => {
                  setEditingPilgrim(null);
                  setIsAddPilgrimOpen(true);
                }}
              />
            )}

            {activeTab === 'pilgrims' && (
              <PilgrimsPage
                pilgrims={pilgrims}
                selectedPilgrimIds={selectedPilgrimSet}
                generalDetails={generalDetails}
                onUpdateGeneralDetails={handleSaveGeneralDetails}
                onToggleSelect={handleToggleSelect}
                onSelectAll={handleSelectAll}
                onClearSelection={handleClearSelection}
                onOpenAddPilgrim={() => {
                  setEditingPilgrim(null);
                  setIsAddPilgrimOpen(true);
                }}
                onViewPilgrim={(p) => setViewingPilgrim(p)}
                onEditPilgrim={handleOpenEditPilgrim}
                onDeletePilgrim={handleDeletePilgrim}
              />
            )}

            {activeTab === 'groups' && (
              <GroupsPage
                groups={groups}
                pilgrims={pilgrims}
                selectedPilgrimIds={selectedPilgrimSet}
                selectedGroupId={selectedGroupId}
                pageStatus={pageStatus}
                isCheckingPage={isCheckingPage}
                onCheckPageStatus={checkActivePage}
                isFilling={isFilling}
                fillingGroupId={fillingGroupId}
                groupFillResult={groupFillResult}
                bookingHistory={bookingHistory}
                accountDetails={generalDetails}
                onAddGroupToTTD={handleAddGroupToTTD}
                onSelectGroup={handleSelectGroup}
                onDeselectGroup={handleDeselectGroup}
                onOpenCreateGroup={() => {
                  setEditingGroup(null);
                  setIsGroupModalOpen(true);
                }}
                onEditGroup={handleOpenEditGroup}
                onDeleteGroup={handleDeleteGroup}
                onAddPilgrimsToGroup={handleAddPilgrimsToGroup}
                onRemovePilgrimFromGroup={handleRemovePilgrimFromGroup}
              />
            )}

            {activeTab === 'autofill' && (
              <AutofillPage
                selectedPilgrims={selectedPilgrimProfiles}
                selectedGroup={activeSelectedGroup}
                missingPilgrimIds={missingPilgrimIds}
                generalDetailsProp={generalDetails}
                bookingHistoryProp={bookingHistory}
                pageStatusProp={pageStatus}
                isCheckingPageProp={isCheckingPage}
                onCheckPageStatusProp={checkActivePage}
                isFillingProp={isFilling}
                onSetIsFillingProp={setIsFilling}
                onNavigateToPilgrims={() => setActiveTab('pilgrims')}
                onNavigateToGroups={() => setActiveTab('groups')}
                onClearSelection={handleClearSelection}
              />
            )}

            {activeTab === 'releases' && (
              <ReleasesPage services={services} releaseRules={releaseRules} />
            )}

            {activeTab === 'eligibility' && (
              <EligibilityPage
                pilgrims={pilgrims}
                bookingHistory={bookingHistory}
                accountDetails={generalDetails}
                onSaveAccountDetails={handleSaveGeneralDetails}
                onSaveHistory={handleSaveBookingHistory}
                onDeleteHistory={handleDeleteBookingHistory}
                onNavigateToPilgrims={() => setActiveTab('pilgrims')}
              />
            )}
          </>
        )}
      </main>

      {/* Toast Notification */}
      {toastMessage && (
        <div
          className={`fixed bottom-4 left-1/2 -translate-x-1/2 z-50 px-3 py-2 rounded-lg shadow-lg text-xs font-medium flex items-center space-x-1.5 transition-all animate-bounce ${
            toastMessage.type === 'success'
              ? 'bg-slate-900 text-white'
              : 'bg-rose-700 text-white'
          }`}
        >
          {toastMessage.type === 'success' ? (
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          ) : (
            <AlertCircle className="w-3.5 h-3.5 text-rose-300 shrink-0" />
          )}
          <span>{toastMessage.text}</span>
        </div>
      )}

      {/* Add / Edit Pilgrim Modal */}
      <AddPilgrimModal
        isOpen={isAddPilgrimOpen}
        initialPilgrim={editingPilgrim}
        onClose={() => {
          setIsAddPilgrimOpen(false);
          setEditingPilgrim(null);
        }}
        onSave={handleSavePilgrim}
      />

      {/* View Pilgrim Modal */}
      <ViewPilgrimModal
        isOpen={Boolean(viewingPilgrim)}
        pilgrim={viewingPilgrim}
        onClose={() => setViewingPilgrim(null)}
        onEdit={(p) => {
          setViewingPilgrim(null);
          handleOpenEditPilgrim(p);
        }}
      />

      {/* Create / Edit Group Modal */}
      <GroupModal
        isOpen={isGroupModalOpen}
        initialGroup={editingGroup}
        existingGroups={groups}
        pilgrims={pilgrims}
        onClose={() => {
          setIsGroupModalOpen(false);
          setEditingGroup(null);
        }}
        onSave={handleSaveGroup}
      />
    </div>
  );
};

export default App;
