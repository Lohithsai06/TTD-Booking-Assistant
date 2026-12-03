import React, { useState, useEffect, useCallback } from 'react';
import {
  Pilgrim,
  PilgrimGroup,
  TTDPageStatus,
  AutofillResult,
  TTD_ACTIONS,
  BookingGeneralDetails,
  BookingHistoryEntry,
  TTD_SERVICE_RULES,
} from '@/types';
import { evaluateGroupEligibility } from '@/services/eligibilityService';
import { storageService } from '@/storage/storageService';
import { formatIdType, maskIdNumber } from '@/utils/validators';
import { ensureContentScript } from '@/services/ensureContentScript';
import {
  Zap,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  Users,
  ShieldCheck,
  AlertCircle,
  ArrowRight,
  Info,
  Check,
  UserCheck,
  Copy,
  ClipboardCheck,
  Focus,
  ListChecks,
  ExternalLink,
} from 'lucide-react';
import { focusTTDField, openQuickCopyOnTTD } from '@/services/ttdClient';

interface AutofillPageProps {
  selectedPilgrims: Pilgrim[];
  selectedGroup?: PilgrimGroup | null;
  missingPilgrimIds?: string[];
  pageStatusProp?: TTDPageStatus | null;
  isCheckingPageProp?: boolean;
  onCheckPageStatusProp?: () => Promise<void> | void;
  isFillingProp?: boolean;
  onSetIsFillingProp?: (isFilling: boolean) => void;
  generalDetailsProp?: BookingGeneralDetails;
  bookingHistoryProp?: BookingHistoryEntry[];
  onNavigateToPilgrims: () => void;
  onNavigateToGroups?: () => void;
  onClearSelection: () => void;
}

export const AutofillPage: React.FC<AutofillPageProps> = ({
  selectedPilgrims,
  selectedGroup,
  missingPilgrimIds = [],
  pageStatusProp,
  isCheckingPageProp,
  onCheckPageStatusProp,
  isFillingProp,
  onSetIsFillingProp,
  generalDetailsProp,
  bookingHistoryProp,
  onNavigateToPilgrims,
  onNavigateToGroups,
  onClearSelection,
}) => {
  const [internalPageStatus, setInternalPageStatus] = useState<TTDPageStatus | null>(null);
  const [internalIsChecking, setInternalIsChecking] = useState(false);
  const [internalIsFilling, setInternalIsFilling] = useState(false);
  const [fillResult, setFillResult] = useState<AutofillResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [activeFillMode, setActiveFillMode] = useState<'auto' | 'assisted'>('auto');
  const [copiedFields, setCopiedFields] = useState<Record<string, boolean>>({});
  const [justCopiedKey, setJustCopiedKey] = useState<string | null>(null);
  const [focusingKey, setFocusingKey] = useState<string | null>(null);
  const [isOpeningQuickCopy, setIsOpeningQuickCopy] = useState(false);
  const [quickCopyStatus, setQuickCopyStatus] = useState<string | null>(null);

  const handleOpenQuickCopy = useCallback(async () => {
    setIsOpeningQuickCopy(true);
    setQuickCopyStatus(null);
    setErrorMessage(null);
    try {
      let pilgrimsToMount = selectedPilgrims;
      if (pilgrimsToMount.length === 0) {
        try {
          pilgrimsToMount = await storageService.getPilgrims();
        } catch {
          pilgrimsToMount = [];
        }
      }

      if (pilgrimsToMount.length === 0) {
        setErrorMessage('Please add at least one pilgrim before opening Paste Assistant.');
        return;
      }

      let effectiveGeneralDetails = generalDetailsProp;
      if (!effectiveGeneralDetails) {
        try {
          effectiveGeneralDetails = await storageService.getGeneralDetails();
        } catch {
          // ignore error
        }
      }
      const res = await openQuickCopyOnTTD(
        pilgrimsToMount,
        selectedGroup?.name,
        effectiveGeneralDetails
      );
      if (res.success) {
        setQuickCopyStatus('Floating Paste Assistant opened on TTD booking page!');
        setTimeout(() => setQuickCopyStatus(null), 4500);
      } else {
        setErrorMessage(res.error || 'Failed to open Paste Assistant on TTD page.');
      }
    } catch (err) {
      setErrorMessage(String(err));
    } finally {
      setIsOpeningQuickCopy(false);
    }
  }, [selectedPilgrims, selectedGroup, generalDetailsProp]);

  const handleCopyValue = useCallback(async (key: string, value: string) => {
    if (value === undefined || value === null || value === '') return false;
    const cleanText = String(value);
    let copied = false;

    // Strategy 1: Modern Async Clipboard API
    if (navigator?.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(cleanText);
        copied = true;
      } catch (_) {
        copied = false;
      }
    }

    // Strategy 2: Resilient off-screen textarea fallback
    if (!copied && typeof document !== 'undefined') {
      try {
        const textArea = document.createElement('textarea');
        textArea.value = cleanText;
        textArea.setAttribute('readonly', '');
        textArea.style.position = 'fixed';
        textArea.style.top = '0';
        textArea.style.left = '0';
        textArea.style.width = '2em';
        textArea.style.height = '2em';
        textArea.style.padding = '0';
        textArea.style.border = 'none';
        textArea.style.outline = 'none';
        textArea.style.boxShadow = 'none';
        textArea.style.background = 'transparent';
        textArea.style.opacity = '0.01';
        textArea.style.zIndex = '-1';
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        textArea.setSelectionRange(0, cleanText.length);
        copied = document.execCommand('copy');
        document.body.removeChild(textArea);
      } catch (err) {
        console.warn('Failed to copy to clipboard via fallback:', err);
      }
    }

    if (copied) {
      setCopiedFields((prev) => ({ ...prev, [key]: true }));
      setJustCopiedKey(key);
      setTimeout(() => setJustCopiedKey((curr) => (curr === key ? null : curr)), 2000);
      return true;
    }
    return false;
  }, []);

  const handleFocusField = useCallback(async (key: string, rowIndex: number, fieldName: string) => {
    setFocusingKey(key);
    try {
      await focusTTDField(rowIndex, fieldName);
    } finally {
      setTimeout(() => setFocusingKey((curr) => (curr === key ? null : curr)), 1200);
    }
  }, []);

  const toggleFieldCompletion = useCallback((key: string) => {
    setCopiedFields((prev) => ({ ...prev, [key]: !prev[key] }));
  }, []);

  const pageStatus = pageStatusProp !== undefined ? pageStatusProp : internalPageStatus;
  const setPageStatus = setInternalPageStatus;
  const isCheckingPage = isCheckingPageProp !== undefined ? isCheckingPageProp : internalIsChecking;
  const setIsCheckingPage = setInternalIsChecking;
  const isFilling = isFillingProp !== undefined ? isFillingProp : internalIsFilling;
  const setIsFilling = (val: boolean) => {
    setInternalIsFilling(val);
    onSetIsFillingProp?.(val);
  };

  /**
   * Queries active tab in Chrome, ensures content script is present, and requests page detection status
   */
  const checkActivePage = useCallback(async () => {
    if (onCheckPageStatusProp) {
      await onCheckPageStatusProp();
      return;
    }

    setIsCheckingPage(true);
    setErrorMessage(null);

    // If running outside Chrome extension environment (e.g., local dev)
    if (typeof chrome === 'undefined' || !chrome.tabs) {
      setPageStatus({
        isTTDDomain: false,
        url: 'http://localhost:5173',
        formDetected: false,
        detected: false,
        pilgrimRows: 0,
        availableRows: 0,
        isPilgrimDetailsPage: false,
        isContentScriptAvailable: false,
        isTTDPilgrimFormDetected: false,
        fields: { name: 0, age: 0, gender: 0, photoIdProof: 0, photoIdNumber: 0 },
        domVerified: false,
        message: 'Dev mode: Extension not running in Chrome browser context.',
      });
      setIsCheckingPage(false);
      return;
    }

    try {
      const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });

      if (!activeTab || !activeTab.id || !activeTab.url) {
        setPageStatus({
          isTTDDomain: false,
          url: 'Unknown',
          formDetected: false,
          detected: false,
          pilgrimRows: 0,
          availableRows: 0,
          isPilgrimDetailsPage: false,
          isContentScriptAvailable: false,
          isTTDPilgrimFormDetected: false,
          fields: { name: 0, age: 0, gender: 0, photoIdProof: 0, photoIdNumber: 0 },
          domVerified: false,
          message: 'Unable to detect active browser tab.',
        });
        setIsCheckingPage(false);
        return;
      }

      const isTTD =
        activeTab.url.includes('tirupatibalaji.ap.gov.in') ||
        activeTab.url.includes('ttdevasthanams.ap.gov.in');

      if (!isTTD) {
        setPageStatus({
          isTTDDomain: false,
          url: activeTab.url,
          formDetected: false,
          detected: false,
          pilgrimRows: 0,
          availableRows: 0,
          isPilgrimDetailsPage: false,
          isContentScriptAvailable: false,
          isTTDPilgrimFormDetected: false,
          fields: { name: 0, age: 0, gender: 0, photoIdProof: 0, photoIdNumber: 0 },
          domVerified: false,
          message: 'Active tab is not a supported TTD booking portal.',
        });
        setIsCheckingPage(false);
        return;
      }

      // Step 1: Ensure content script is running or injected dynamically
      const scriptReady = await ensureContentScript(activeTab.id);
      if (!scriptReady) {
        setPageStatus({
          isTTDDomain: true,
          url: activeTab.url || '',
          formDetected: false,
          detected: false,
          pilgrimRows: 0,
          availableRows: 0,
          isPilgrimDetailsPage: false,
          isContentScriptAvailable: false,
          isTTDPilgrimFormDetected: false,
          fields: { name: 0, age: 0, gender: 0, photoIdProof: 0, photoIdNumber: 0 },
          domVerified: false,
          message: 'TTD tab active, but content script could not be initialized. Please refresh the page.',
        });
        setIsCheckingPage(false);
        return;
      }

      // Step 2: Request live form status from content script
      chrome.tabs.sendMessage(
        activeTab.id,
        { action: TTD_ACTIONS.GET_TTD_FORM_STATUS },
        (response: TTDPageStatus | undefined) => {
          if (chrome.runtime.lastError || !response) {
            setPageStatus({
              isTTDDomain: true,
              url: activeTab.url || '',
              formDetected: false,
              detected: false,
              pilgrimRows: 0,
              availableRows: 0,
              isPilgrimDetailsPage: false,
              isContentScriptAvailable: false,
              isTTDPilgrimFormDetected: false,
              fields: { name: 0, age: 0, gender: 0, photoIdProof: 0, photoIdNumber: 0 },
              domVerified: false,
              message: 'TTD page active, but form response timed out.',
            });
          } else {
            setPageStatus(response);
          }
          setIsCheckingPage(false);
        }
      );
    } catch (err) {
      console.error('[AutofillPage] Error checking active tab:', err);
      setErrorMessage('Failed to communicate with active browser tab.');
      setIsCheckingPage(false);
    }
  }, []);

  useEffect(() => {
    checkActivePage();
  }, [checkActivePage]);

  /**
   * Sends selected pilgrims data to content script for autofill execution
   */
  const handleFillDetails = async () => {
    if (selectedPilgrims.length === 0) return;

    setIsFilling(true);
    setFillResult(null);
    setErrorMessage(null);

    if (typeof chrome === 'undefined' || !chrome.tabs) {
      setFillResult({
        success: false,
        filledCount: 0,
        totalRequested: selectedPilgrims.length,
        availableRows: 0,
        requestedPilgrims: selectedPilgrims.length,
        detectedRows: 0,
        filledPilgrims: 0,
        fieldsFilled: 0,
        totalFieldsExpected: selectedPilgrims.length * 5,
        statusMessage: 'Dev mode: Real DOM injection requires active Chrome tab with TTD portal open.',
        message: 'Dev mode: Real DOM injection requires active Chrome tab with TTD portal open.',
        errors: [],
        fieldErrors: [],
      });
      setIsFilling(false);
      return;
    }

    try {
      const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });

      if (!activeTab || !activeTab.id) {
        setErrorMessage('No active tab found.');
        setIsFilling(false);
        return;
      }

      // Ensure content script is available
      const scriptReady = await ensureContentScript(activeTab.id);
      if (!scriptReady) {
        setErrorMessage('Cannot communicate with TTD page. Please refresh the TTD tab.');
        setIsFilling(false);
        return;
      }

      // Get latest general details from prop or storageService fallback
      let effectiveGeneralDetails = generalDetailsProp;
      if (!effectiveGeneralDetails) {
        try {
          effectiveGeneralDetails = await storageService.getGeneralDetails();
        } catch {
          // ignore error
        }
      }

      chrome.tabs.sendMessage(
        activeTab.id,
        {
          action: TTD_ACTIONS.FILL_PILGRIMS,
          pilgrims: selectedPilgrims,
          generalDetails: effectiveGeneralDetails,
        },
        (response: AutofillResult | undefined) => {
          setIsFilling(false);
          if (chrome.runtime.lastError || !response) {
            setFillResult({
              success: false,
              filledCount: 0,
              totalRequested: selectedPilgrims.length,
              availableRows: pageStatus?.availableRows || 0,
              requestedPilgrims: selectedPilgrims.length,
              detectedRows: pageStatus?.availableRows || 0,
              filledPilgrims: 0,
              fieldsFilled: 0,
              totalFieldsExpected: selectedPilgrims.length * 5,
              statusMessage: 'Failed to receive autofill confirmation from content script.',
              message: 'Failed to receive autofill confirmation from content script.',
              errors: [],
              fieldErrors: [],
            });
          } else {
            setFillResult(response);
            // Refresh form detection status after filling
            checkActivePage();
          }
        }
      );
    } catch (err) {
      console.error('[AutofillPage] Error executing autofill:', err);
      setErrorMessage('Error communicating with TTD page content script.');
      setIsFilling(false);
    }
  };

  const isFormReady = Boolean(pageStatus?.formDetected && (pageStatus?.availableRows || 0) > 0);
  const isCountMismatched = Boolean(
    pageStatus && pageStatus.availableRows > 0 && selectedPilgrims.length > pageStatus.availableRows
  );
  const hasMissingPilgrims = Boolean(missingPilgrimIds && missingPilgrimIds.length > 0);

  const getGeneralFieldStatus = (fieldKey: 'email' | 'city' | 'state' | 'country' | 'pincode') => {
    if (fillResult?.generalDetailsResult) {
      const res = fillResult.generalDetailsResult[fieldKey];
      if (res === 'filled') {
        return { label: '✓ Filled', style: 'bg-emerald-50 border-emerald-200 text-emerald-800 font-semibold' };
      }
      if (res === 'skipped_empty') {
        return { label: '⚠ Value Missing', style: 'bg-amber-50 border-amber-200 text-amber-800 font-medium' };
      }
      if (res === 'failed') {
        return { label: '✕ Fill Failed', style: 'bg-rose-50 border-rose-200 text-rose-700 font-medium' };
      }
      return { label: '— Not present', style: 'bg-slate-50 border-slate-200 text-slate-500 font-normal' };
    }

    const isPresent = Boolean(pageStatus?.generalFields?.[fieldKey]);
    if (!isPresent) {
      return { label: '— Not present', style: 'bg-slate-50 border-slate-200 text-slate-400 font-normal' };
    }

    const hasDedicatedValue = Boolean(generalDetailsProp?.[fieldKey]?.trim());
    const primaryPilgrim = selectedPilgrims[0];
    const hasPilgrimValue = primaryPilgrim && Boolean(primaryPilgrim[fieldKey]?.trim());
    const hasValue = hasDedicatedValue || hasPilgrimValue;

    if (!hasValue) {
      return { label: '⚠ Value Missing', style: 'bg-amber-50 border-amber-200 text-amber-700 font-medium' };
    }

    return { label: '✓ Present', style: 'bg-emerald-50 border-emerald-200 text-emerald-800 font-medium' };
  };

  return (
    <div className="p-4 space-y-4 text-xs">
      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-bold text-slate-800 flex items-center space-x-1.5">
            <Zap className="w-4 h-4 text-amber-600" />
            <span>TTD Form Autofill</span>
          </h2>
          <p className="text-[11px] text-slate-500">
            Fills selected pilgrim profiles in deterministic row sequence into TTD forms
          </p>
        </div>
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            checkActivePage();
          }}
          disabled={isCheckingPage}
          className="flex items-center space-x-1 px-2.5 py-1 text-xs rounded border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 transition-colors disabled:opacity-50 cursor-pointer"
          title="Recheck active browser tab"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isCheckingPage ? 'animate-spin text-amber-600' : ''}`} />
          <span>{isCheckingPage ? 'Checking...' : 'Recheck'}</span>
        </button>
      </div>

      {/* Mode Switcher: 1-Click Autofill vs Assisted Fill Mode */}
      <div className="grid grid-cols-2 p-1 bg-slate-100 rounded-lg border border-slate-200 gap-1">
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            setActiveFillMode('auto');
          }}
          className={`py-1.5 px-3 rounded-md font-semibold text-xs transition-all flex items-center justify-center space-x-1.5 cursor-pointer ${
            activeFillMode === 'auto'
              ? 'bg-white text-amber-900 shadow-xs border border-amber-200'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Zap className="w-3.5 h-3.5 text-amber-600 shrink-0" />
          <span>1-Click Autofill</span>
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            setActiveFillMode('assisted');
          }}
          className={`py-1.5 px-3 rounded-md font-semibold text-xs transition-all flex items-center justify-center space-x-1.5 cursor-pointer ${
            activeFillMode === 'assisted'
              ? 'bg-white text-amber-900 shadow-xs border border-amber-200'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <ListChecks className="w-3.5 h-3.5 text-amber-600 shrink-0" />
          <span>Assisted Fill Mode</span>
        </button>
      </div>

      {/* Selected Group Banner if Group Selection Active */}
      {selectedGroup && (
        <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-300/80 flex items-center justify-between shadow-2xs">
          <div className="flex items-center space-x-2">
            <UserCheck className="w-4 h-4 text-amber-700 shrink-0" />
            <div>
              <div className="font-bold text-amber-950 text-xs flex items-center space-x-1.5">
                <span>Selected Group: {selectedGroup.name}</span>
                <span className="text-[10px] bg-amber-200/70 text-amber-900 px-1.5 py-0.2 rounded font-semibold">
                  1-Click Autofill
                </span>
              </div>
              <p className="text-[10px] text-amber-800">
                {selectedPilgrims.length} devotee{selectedPilgrims.length === 1 ? '' : 's'} assigned in fill order
              </p>
            </div>
          </div>
          {onNavigateToGroups && (
            <button
              onClick={onNavigateToGroups}
              className="text-[10px] text-amber-800 hover:text-amber-950 font-semibold underline cursor-pointer"
            >
              Change Group
            </button>
          )}
        </div>
      )}

      {/* Missing Pilgrim Profiles Guard (Section 14 & 18) */}
      {hasMissingPilgrims && (
        <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center space-x-2 shadow-2xs">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>
            <strong>{selectedGroup ? selectedGroup.name : 'Selection'}</strong> contains {missingPilgrimIds.length} missing pilgrim profile(s) (deleted). Update the group before filling.
          </span>
        </div>
      )}

      {/* TTD Tab & Form Status Card */}
      <div
        className={`p-3 rounded-lg border transition-all ${
          pageStatus?.isTTDDomain
            ? 'bg-amber-50/60 border-amber-200 text-amber-950'
            : 'bg-slate-100 border-slate-200 text-slate-700'
        }`}
      >
        <div className="flex items-start space-x-2">
          {pageStatus?.isTTDDomain ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          ) : (
            <Info className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
          )}
          <div className="flex-1">
            <div className="font-semibold text-xs flex items-center justify-between">
              <span>
                {pageStatus?.isTTDDomain
                  ? 'Official TTD Portal Active'
                  : 'Not on TTD Booking Portal'}
              </span>
              {pageStatus?.pageType && (
                <span className="text-[10px] px-1.5 py-0.5 bg-amber-200/60 text-amber-900 rounded font-medium">
                  {pageStatus.pageType}
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-600 mt-0.5">
              {pageStatus?.isTTDDomain
                ? 'Active tab is on official TTD portal (ttdevasthanams.ap.gov.in / tirupatibalaji.ap.gov.in).'
                : 'Open the official TTD booking portal in your active Chrome tab to autofill.'}
            </p>
          </div>
        </div>

        {/* Live Form Detection Breakdown */}
        <div className="mt-2.5 pt-2 border-t border-amber-200/60 space-y-1.5 text-[11px]">
          <div className="flex items-center justify-between">
            <span className="font-medium text-slate-700">Pilgrim Form Status:</span>
            {isFormReady ? (
              <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded font-semibold flex items-center space-x-1">
                <Check className="w-3 h-3" />
                <span>Form Detected ({pageStatus?.availableRows} slot{pageStatus?.availableRows === 1 ? '' : 's'})</span>
              </span>
            ) : pageStatus?.isTTDDomain ? (
              <span className="px-2 py-0.5 bg-amber-100 text-amber-900 rounded font-medium flex items-center space-x-1">
                <AlertTriangle className="w-3 h-3 text-amber-700 shrink-0" />
                <span>
                  {pageStatus?.missingFields && pageStatus.missingFields.length > 0 && (pageStatus.availableRows || 0) > 0
                    ? `Partial Form (Missing ${pageStatus.missingFields.join(', ')})`
                    : 'Waiting for Pilgrim Form'}
                </span>
              </span>
            ) : (
              <span className="px-2 py-0.5 bg-slate-200 text-slate-600 rounded font-medium">
                Not Applicable
              </span>
            )}
          </div>

          {/* Missing fields alert if partial detection */}
          {pageStatus?.missingFields && pageStatus.missingFields.length > 0 && (pageStatus.availableRows || 0) > 0 && !isFormReady && (
            <div className="text-[10px] text-amber-800 bg-amber-100/60 p-1.5 rounded border border-amber-200">
              ⚠ Partial Pilgrim Form Detected: <strong>{pageStatus.missingFields.join(', ')}</strong> control could not be mapped.
            </div>
          )}
        </div>
      </div>

      {/* Development & Diagnostics Detection Details Card (Requirement 30) */}
      {pageStatus?.isTTDDomain && (
        <div className="bg-white p-2.5 rounded-lg border border-slate-200 space-y-2 text-[11px] shadow-2xs">
          <div className="font-semibold text-slate-800 flex items-center justify-between text-xs">
            <span>Detection Details</span>
            <span className="text-[10px] text-slate-500 font-mono">
              {pageStatus.url ? new URL(pageStatus.url).pathname : ''}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-1.5 text-[10px]">
            <div className="flex items-center justify-between p-1 bg-slate-50 rounded">
              <span className="text-slate-600">TTD Website:</span>
              <strong className="text-emerald-700">✓ Official</strong>
            </div>
            <div className="flex items-center justify-between p-1 bg-slate-50 rounded">
              <span className="text-slate-600">Content Script:</span>
              <strong className={pageStatus.isContentScriptAvailable ? 'text-emerald-700' : 'text-rose-600'}>
                {pageStatus.isContentScriptAvailable ? '✓ Connected' : '✕ Disconnected'}
              </strong>
            </div>
            <div className="flex items-center justify-between p-1 bg-slate-50 rounded">
              <span className="text-slate-600">Pilgrim Page:</span>
              <strong className={pageStatus.isPilgrimDetailsPage ? 'text-emerald-700' : 'text-amber-700'}>
                {pageStatus.isPilgrimDetailsPage ? '✓ Detected' : '✕ Other Page'}
              </strong>
            </div>
            <div className="flex items-center justify-between p-1 bg-slate-50 rounded">
              <span className="text-slate-600">Pilgrim Rows:</span>
              <strong className="text-slate-900">{pageStatus.availableRows} available</strong>
            </div>
          </div>

          {/* Pilgrim Details Header & 5-Field Breakdown Grid */}
          <div className="pt-2 border-t border-slate-100 space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold text-slate-700">Pilgrim Details:</span>
              <span className="text-[10px] text-slate-500">
                {pageStatus.availableRows} slot{pageStatus.availableRows === 1 ? '' : 's'} detected
              </span>
            </div>
            <div className="grid grid-cols-5 gap-1 text-[10px] text-center">
              <div className={`p-1 rounded border ${pageStatus.fields?.name > 0 ? 'bg-emerald-50 border-emerald-200 text-emerald-800 font-semibold' : 'bg-rose-50 border-rose-200 text-rose-700'}`}>
                <div>Name</div>
                <div className="text-[9px]">{pageStatus.fields?.name > 0 ? `✓ (${pageStatus.fields.name})` : '✕'}</div>
              </div>
              <div className={`p-1 rounded border ${pageStatus.fields?.age > 0 ? 'bg-emerald-50 border-emerald-200 text-emerald-800 font-semibold' : 'bg-rose-50 border-rose-200 text-rose-700'}`}>
                <div>Age</div>
                <div className="text-[9px]">{pageStatus.fields?.age > 0 ? `✓ (${pageStatus.fields.age})` : '✕'}</div>
              </div>
              <div className={`p-1 rounded border ${pageStatus.fields?.gender > 0 ? 'bg-emerald-50 border-emerald-200 text-emerald-800 font-semibold' : 'bg-rose-50 border-rose-200 text-rose-700'}`}>
                <div>Gender</div>
                <div className="text-[9px]">{pageStatus.fields?.gender > 0 ? `✓ (${pageStatus.fields.gender})` : '✕'}</div>
              </div>
              <div className={`p-1 rounded border ${pageStatus.fields?.photoIdProof > 0 ? 'bg-emerald-50 border-emerald-200 text-emerald-800 font-semibold' : 'bg-rose-50 border-rose-200 text-rose-700'}`}>
                <div>ID Proof</div>
                <div className="text-[9px]">{pageStatus.fields?.photoIdProof > 0 ? `✓ (${pageStatus.fields.photoIdProof})` : '✕'}</div>
              </div>
              <div className={`p-1 rounded border ${pageStatus.fields?.photoIdNumber > 0 ? 'bg-emerald-50 border-emerald-200 text-emerald-800 font-semibold' : 'bg-rose-50 border-rose-200 text-rose-700'}`}>
                <div>ID Num</div>
                <div className="text-[9px]">{pageStatus.fields?.photoIdNumber > 0 ? `✓ (${pageStatus.fields.photoIdNumber})` : '✕'}</div>
              </div>
            </div>
          </div>

          {/* General Details Header & Fields */}
          <div className="pt-2 border-t border-slate-100 space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold text-slate-700">General Details:</span>
              {pageStatus.hasGeneralDetails ? (
                <span className="px-1.5 py-0.5 bg-emerald-100 text-emerald-800 text-[10px] rounded font-medium">
                  Detected on Seva
                </span>
              ) : (
                <span className="px-1.5 py-0.5 bg-slate-100 text-slate-500 text-[10px] rounded font-normal">
                  — Not present on this seva
                </span>
              )}
            </div>

            {pageStatus.hasGeneralDetails && (
              <div className="grid grid-cols-5 gap-1 text-[10px] text-center">
                {(['email', 'city', 'state', 'country', 'pincode'] as const).map((key) => {
                  const status = getGeneralFieldStatus(key);
                  const title =
                    key === 'email'
                      ? 'Email'
                      : key === 'city'
                      ? 'City'
                      : key === 'state'
                      ? 'State'
                      : key === 'country'
                      ? 'Country'
                      : 'Pincode';
                  return (
                    <div key={key} className={`p-1 rounded border ${status.style}`}>
                      <div>{title}</div>
                      <div className="text-[9px]">{status.label}</div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Selected Pilgrims Sequence: Assisted Mode vs 1-Click Mode */}
      {activeFillMode === 'assisted' ? (
        <div className="space-y-3">
          {/* Assisted Mode Intro Banner */}
          <div className="p-3 bg-amber-50/80 border border-amber-300 rounded-lg space-y-2 shadow-2xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-1.5 font-bold text-amber-950 text-xs">
                <ClipboardCheck className="w-4 h-4 text-amber-700 shrink-0" />
                <span>Assisted Fill Mode (Official TTD Portal Safe)</span>
              </div>
              <button
                type="button"
                onClick={handleOpenQuickCopy}
                disabled={!pageStatus?.isTTDDomain || isOpeningQuickCopy}
                className="inline-flex items-center space-x-1 px-2.5 py-1 bg-emerald-600 text-white rounded text-[11px] font-bold hover:bg-emerald-700 transition-colors cursor-pointer disabled:opacity-50"
              >
                <span>Open Paste Assistant</span>
                <ExternalLink className="w-3 h-3" />
              </button>
            </div>
            <p className="text-[11px] text-amber-900 leading-relaxed">
              When dynamic scripts or custom drop-downs restrict direct typing, copy each verified field value with one click or focus the field on the official page. <strong>No bypass, no auto-submit</strong> — you review and submit manually.
            </p>
          </div>

          {/* Assisted Devotee Cards */}
          {selectedPilgrims.length === 0 ? (
            <div className="bg-white rounded-lg border border-dashed border-slate-300 p-6 text-center space-y-2">
              <Users className="w-7 h-7 text-slate-300 mx-auto" />
              <p className="font-semibold text-slate-700">No Pilgrims Selected</p>
              <p className="text-[11px] text-slate-500 max-w-xs mx-auto">
                Select pilgrims from your saved profiles or choose a group to use Assisted Fill Mode.
              </p>
              <button
                type="button"
                onClick={onNavigateToPilgrims}
                className="mt-2 inline-flex items-center space-x-1 px-3 py-1.5 bg-amber-600 text-white rounded-md font-medium hover:bg-amber-700 transition-colors cursor-pointer"
              >
                <span>Select Pilgrims</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {selectedPilgrims.map((pilgrim, idx) => {
                const nameKey = `${pilgrim.id}_name`;
                const ageKey = `${pilgrim.id}_age`;
                const genderKey = `${pilgrim.id}_gender`;
                const proofKey = `${pilgrim.id}_proof`;
                const idNumKey = `${pilgrim.id}_idnum`;

                const completedCount = [nameKey, ageKey, genderKey, proofKey, idNumKey].filter(
                  (k) => copiedFields[k]
                ).length;

                return (
                  <div
                    key={pilgrim.id}
                    className="bg-white rounded-lg border border-slate-200 overflow-hidden shadow-2xs transition-all hover:border-amber-300"
                  >
                    {/* Devotee Header */}
                    <div className="bg-slate-50 px-3 py-2 border-b border-slate-200 flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <span className="w-5 h-5 rounded-full bg-amber-600 text-white font-bold text-[10px] flex items-center justify-center shrink-0">
                          {idx + 1}
                        </span>
                        <span className="font-bold text-slate-900 text-xs">{pilgrim.fullName}</span>
                      </div>
                      <div className="flex items-center space-x-2">
                        <span className="text-[10px] text-slate-500 font-medium">
                          {completedCount}/5 entered
                        </span>
                        <div className="w-12 h-1.5 bg-slate-200 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-emerald-500 transition-all duration-300"
                            style={{ width: `${(completedCount / 5) * 100}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Field Rows */}
                    <div className="p-3 space-y-2">
                      {/* 1. Name */}
                      <div className="flex items-center justify-between p-1.5 bg-slate-50/70 rounded border border-slate-200/80">
                        <div className="space-y-0.5">
                          <div className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide">
                            Name
                          </div>
                          <div className="font-medium text-slate-900 text-xs">{pilgrim.fullName}</div>
                        </div>
                        <div className="flex items-center space-x-1.5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.preventDefault();
                              handleFocusField(nameKey, idx, 'Name');
                            }}
                            className="px-2 py-1 bg-white border border-slate-200 hover:border-slate-300 rounded text-[11px] text-slate-700 flex items-center space-x-1 transition-colors cursor-pointer"
                            title="Scroll to and focus this field on TTD page"
                          >
                            <Focus className="w-3 h-3 text-slate-500" />
                            <span>{focusingKey === nameKey ? 'Focused' : 'Focus'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.preventDefault();
                              handleCopyValue(nameKey, pilgrim.fullName);
                            }}
                            className={`px-2 py-1 rounded text-[11px] font-semibold flex items-center space-x-1 transition-colors cursor-pointer ${
                              copiedFields[nameKey]
                                ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                : 'bg-amber-600 hover:bg-amber-700 text-white'
                            }`}
                          >
                            {justCopiedKey === nameKey ? (
                              <>
                                <Check className="w-3 h-3" />
                                <span>Copied!</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" />
                                <span>{copiedFields[nameKey] ? 'Copied' : 'Copy'}</span>
                              </>
                            )}
                          </button>
                          <input
                            type="checkbox"
                            checked={Boolean(copiedFields[nameKey])}
                            onChange={() => toggleFieldCompletion(nameKey)}
                            title="Mark as entered"
                            className="w-3.5 h-3.5 rounded border-slate-300 text-amber-600 cursor-pointer ml-1"
                          />
                        </div>
                      </div>

                      {/* 2. Age */}
                      {(() => {
                        const cleanAge = String(pilgrim.age ?? '').trim().replace(/\D/g, '');
                        const parsedAge = parseInt(cleanAge, 10);
                        const isAgeValid = !isNaN(parsedAge) && parsedAge >= 1 && parsedAge <= 120;
                        const ageToCopy = isAgeValid ? String(parsedAge) : cleanAge;

                        return (
                          <div className="flex items-center justify-between p-1.5 bg-slate-50/70 rounded border border-slate-200/80">
                            <div className="space-y-0.5">
                              <div className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide">
                                Age
                              </div>
                              <div className="font-medium text-slate-900 text-xs">
                                {isAgeValid ? `${parsedAge} years` : 'Invalid Age'}
                              </div>
                            </div>
                            <div className="flex items-center space-x-1.5">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.preventDefault();
                                  handleFocusField(ageKey, idx, 'Age');
                                }}
                                className="px-2 py-1 bg-white border border-slate-200 hover:border-slate-300 rounded text-[11px] text-slate-700 flex items-center space-x-1 transition-colors cursor-pointer"
                                title="Scroll to and focus this field on TTD page"
                              >
                                <Focus className="w-3 h-3 text-slate-500" />
                                <span>{focusingKey === ageKey ? 'Focused' : 'Focus'}</span>
                              </button>
                              <button
                                type="button"
                                disabled={!isAgeValid}
                                onClick={(e) => {
                                  e.preventDefault();
                                  if (isAgeValid) {
                                    handleCopyValue(ageKey, ageToCopy);
                                  }
                                }}
                                className={`px-2 py-1 rounded text-[11px] font-semibold flex items-center space-x-1 transition-colors cursor-pointer ${
                                  !isAgeValid
                                    ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                                    : copiedFields[ageKey]
                                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                    : 'bg-amber-600 hover:bg-amber-700 text-white'
                                }`}
                              >
                                {justCopiedKey === ageKey ? (
                                  <>
                                    <Check className="w-3 h-3" />
                                    <span>Age copied!</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3 h-3" />
                                    <span>{copiedFields[ageKey] ? 'Age copied' : 'Copy'}</span>
                                  </>
                                )}
                              </button>
                              <input
                                type="checkbox"
                                checked={Boolean(copiedFields[ageKey])}
                                onChange={() => toggleFieldCompletion(ageKey)}
                                title="Mark as entered"
                                className="w-3.5 h-3.5 rounded border-slate-300 text-amber-600 cursor-pointer ml-1"
                              />
                            </div>
                          </div>
                        );
                      })()}

                      {/* 3. Gender */}
                      <div className="flex items-center justify-between p-1.5 bg-slate-50/70 rounded border border-slate-200/80">
                        <div className="space-y-0.5">
                          <div className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide">
                            Gender (Dropdown)
                          </div>
                          <div className="font-semibold text-amber-900 text-xs capitalize flex items-center space-x-1.5">
                            <span className="px-1.5 py-0.5 bg-amber-100 rounded border border-amber-200">
                              {pilgrim.gender}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center space-x-1.5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.preventDefault();
                              handleFocusField(genderKey, idx, 'Gender');
                            }}
                            className="px-2 py-1 bg-white border border-slate-200 hover:border-slate-300 rounded text-[11px] text-slate-700 flex items-center space-x-1 transition-colors cursor-pointer"
                            title="Focus Gender dropdown on TTD page"
                          >
                            <Focus className="w-3 h-3 text-slate-500" />
                            <span>{focusingKey === genderKey ? 'Focused' : 'Focus'}</span>
                          </button>
                          <span className="text-[10px] text-slate-500 italic">Select on page</span>
                          <input
                            type="checkbox"
                            checked={Boolean(copiedFields[genderKey])}
                            onChange={() => toggleFieldCompletion(genderKey)}
                            title="Mark as selected"
                            className="w-3.5 h-3.5 rounded border-slate-300 text-amber-600 cursor-pointer ml-1"
                          />
                        </div>
                      </div>

                      {/* 4. Photo ID Proof */}
                      <div className="flex items-center justify-between p-1.5 bg-slate-50/70 rounded border border-slate-200/80">
                        <div className="space-y-0.5">
                          <div className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide">
                            Photo ID Proof (Dropdown)
                          </div>
                          <div className="font-semibold text-amber-900 text-xs flex items-center space-x-1.5">
                            <span className="px-1.5 py-0.5 bg-amber-100 rounded border border-amber-200">
                              {formatIdType(pilgrim.idType)}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center space-x-1.5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.preventDefault();
                              handleFocusField(proofKey, idx, 'Photo ID Proof');
                            }}
                            className="px-2 py-1 bg-white border border-slate-200 hover:border-slate-300 rounded text-[11px] text-slate-700 flex items-center space-x-1 transition-colors cursor-pointer"
                            title="Focus Photo ID Proof dropdown on TTD page"
                          >
                            <Focus className="w-3 h-3 text-slate-500" />
                            <span>{focusingKey === proofKey ? 'Focused' : 'Focus'}</span>
                          </button>
                          <span className="text-[10px] text-slate-500 italic">Select to open ID field</span>
                          <input
                            type="checkbox"
                            checked={Boolean(copiedFields[proofKey])}
                            onChange={() => toggleFieldCompletion(proofKey)}
                            title="Mark as selected"
                            className="w-3.5 h-3.5 rounded border-slate-300 text-amber-600 cursor-pointer ml-1"
                          />
                        </div>
                      </div>

                      {/* 5. Photo ID Number */}
                      {(() => {
                        const isAadhaar = (pilgrim.idType || '').toLowerCase() === 'aadhaar';
                        const cleanDigits = (pilgrim.idNumber || '').replace(/\D/g, '');
                        const isAadhaarComplete = isAadhaar ? cleanDigits.length === 12 : true;
                        const idToCopy = isAadhaar ? cleanDigits.slice(0, 12) : (pilgrim.idNumber || '').trim();

                        return (
                          <div className="flex items-center justify-between p-1.5 bg-slate-50/70 rounded border border-slate-200/80">
                            <div className="space-y-0.5">
                              <div className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide">
                                {isAadhaar ? '12-Digit Aadhaar Number' : 'Photo ID Number'}
                              </div>
                              <div className="font-mono font-medium text-slate-900 text-xs">
                                {maskIdNumber(pilgrim.idType, pilgrim.idNumber)}
                              </div>
                            </div>
                            <div className="flex items-center space-x-1.5">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.preventDefault();
                                  handleFocusField(idNumKey, idx, 'Photo ID Number');
                                }}
                                className="px-2 py-1 bg-white border border-slate-200 hover:border-slate-300 rounded text-[11px] text-slate-700 flex items-center space-x-1 transition-colors cursor-pointer"
                                title="Scroll to and focus ID Number field on TTD page"
                              >
                                <Focus className="w-3 h-3 text-slate-500" />
                                <span>{focusingKey === idNumKey ? 'Focused' : 'Focus'}</span>
                              </button>
                              <button
                                type="button"
                                disabled={isAadhaar && !isAadhaarComplete}
                                onClick={(e) => {
                                  e.preventDefault();
                                  if (!isAadhaar || isAadhaarComplete) {
                                    handleCopyValue(idNumKey, idToCopy);
                                  }
                                }}
                                className={`px-2 py-1 rounded text-[11px] font-semibold flex items-center space-x-1 transition-colors cursor-pointer ${
                                  isAadhaar && !isAadhaarComplete
                                    ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                                    : copiedFields[idNumKey]
                                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                    : 'bg-amber-600 hover:bg-amber-700 text-white'
                                }`}
                              >
                                {justCopiedKey === idNumKey ? (
                                  <>
                                    <Check className="w-3 h-3" />
                                    <span>{isAadhaar ? '12-digit Aadhaar copied!' : 'ID copied!'}</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3 h-3" />
                                    <span>{copiedFields[idNumKey] ? 'Copied' : isAadhaar ? 'Copy 12 Digits' : 'Copy'}</span>
                                  </>
                                )}
                              </button>
                              <input
                                type="checkbox"
                                checked={Boolean(copiedFields[idNumKey])}
                                onChange={() => toggleFieldCompletion(idNumKey)}
                                title="Mark as entered"
                                className="w-3.5 h-3.5 rounded border-slate-300 text-amber-600 cursor-pointer ml-1"
                              />
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Assisted General Details Section */}
          {pageStatus?.hasGeneralDetails && (
            <div className="bg-white rounded-lg border border-slate-200 p-3 space-y-2 shadow-2xs">
              <div className="font-bold text-slate-900 text-xs flex items-center justify-between border-b pb-1.5">
                <span>General Details (Assisted Copy)</span>
                <span className="text-[10px] text-amber-800 bg-amber-100 px-1.5 py-0.5 rounded font-medium">
                  Seva Specific
                </span>
              </div>
              <div className="space-y-1.5">
                {(['email', 'city', 'state', 'country', 'pincode'] as const).map((key) => {
                  const val =
                    generalDetailsProp?.[key] ||
                    (selectedPilgrims[0] && selectedPilgrims[0][key]) ||
                    '';
                  const fieldKey = `gen_${key}`;
                  const title =
                    key === 'email'
                      ? 'Email'
                      : key === 'city'
                      ? 'City'
                      : key === 'state'
                      ? 'State'
                      : key === 'country'
                      ? 'Country'
                      : 'Pincode';

                  return (
                    <div
                      key={key}
                      className="flex items-center justify-between p-1.5 bg-slate-50 rounded border border-slate-200/80"
                    >
                      <div>
                        <div className="text-[10px] font-semibold text-slate-500 uppercase">{title}</div>
                        <div className="text-xs text-slate-800 font-medium">
                          {val || <span className="text-slate-400 italic">Not set</span>}
                        </div>
                      </div>
                      {val && (
                        <div className="flex items-center space-x-1.5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.preventDefault();
                              handleCopyValue(fieldKey, val);
                            }}
                            className={`px-2 py-0.5 rounded text-[10px] font-semibold flex items-center space-x-1 transition-colors cursor-pointer ${
                              copiedFields[fieldKey]
                                ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                : 'bg-slate-200 hover:bg-slate-300 text-slate-800'
                            }`}
                          >
                            <Copy className="w-2.5 h-2.5" />
                            <span>{copiedFields[fieldKey] ? 'Copied' : 'Copy'}</span>
                          </button>
                          <input
                            type="checkbox"
                            checked={Boolean(copiedFields[fieldKey])}
                            onChange={() => toggleFieldCompletion(fieldKey)}
                            title="Mark as entered"
                            className="w-3.5 h-3.5 rounded border-slate-300 text-amber-600 cursor-pointer"
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Standard 1-Click Sequence View */
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-1.5">
              <Users className="w-3.5 h-3.5 text-amber-700" />
              <span className="font-semibold text-slate-800 text-xs">
                Selected Pilgrims for Booking ({selectedPilgrims.length})
              </span>
            </div>
            {selectedPilgrims.length > 0 && (
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  onClearSelection();
                }}
                className="text-[11px] text-slate-500 hover:text-rose-600 transition-colors cursor-pointer"
              >
                Clear Selection
              </button>
            )}
          </div>

          {selectedPilgrims.length === 0 ? (
            <div className="bg-white rounded-lg border border-dashed border-slate-300 p-6 text-center space-y-2">
              <Users className="w-7 h-7 text-slate-300 mx-auto" />
              <p className="font-semibold text-slate-700">No Pilgrims Selected</p>
              <p className="text-[11px] text-slate-500 max-w-xs mx-auto">
                Select pilgrims from your saved profiles or choose a pre-configured group to prepare for autofill.
              </p>
              <button
                type="button"
                onClick={onNavigateToPilgrims}
                className="mt-2 inline-flex items-center space-x-1 px-3 py-1.5 bg-amber-600 text-white rounded-md font-medium hover:bg-amber-700 transition-colors cursor-pointer"
              >
                <span>Select Pilgrims</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>
          ) : (
            <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
              {selectedPilgrims.map((pilgrim, idx) => (
                <div
                  key={pilgrim.id}
                  className="bg-white p-2.5 rounded-md border border-slate-200 flex items-center justify-between shadow-2xs hover:border-amber-300 transition-all"
                >
                  <div className="flex items-center space-x-2.5">
                    <span className="w-5 h-5 rounded-full bg-amber-100 text-amber-900 font-bold text-[10px] flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <div>
                      <div className="font-semibold text-slate-900 text-xs">
                        {pilgrim.fullName}
                      </div>
                      <div className="text-[10px] text-slate-500 space-x-1.5">
                        <span className="capitalize">{pilgrim.gender}</span>
                        <span>•</span>
                        <span>Age {pilgrim.age}</span>
                        <span>•</span>
                        <span>{formatIdType(pilgrim.idType)}:</span>
                        <span className="font-mono">{maskIdNumber(pilgrim.idType, pilgrim.idNumber)}</span>
                      </div>
                    </div>
                  </div>
                  <div className="text-[10px] px-2 py-0.5 bg-slate-100 text-slate-600 rounded font-medium">
                    Row {idx + 1}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Row Comparison Alert (if available rows detected) */}
      {pageStatus && pageStatus.availableRows > 0 && (
        <div
          className={`p-2.5 rounded-lg border text-xs flex items-center justify-between ${
            isCountMismatched
              ? 'bg-rose-50 border-rose-200 text-rose-800'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          <div className="flex items-center space-x-1.5">
            {isCountMismatched ? (
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            )}
            <span>
              <strong>{selectedPilgrims.length}</strong> selected / <strong>{pageStatus.availableRows}</strong> slots available in TTD form
            </span>
          </div>
          {isCountMismatched && (
            <span className="text-[10px] font-semibold text-rose-600 bg-rose-100 px-1.5 py-0.5 rounded">
              Count Exceeded
            </span>
          )}
        </div>
      )}

      {/* Eligibility Advisory Summary (Chapter 6) */}
      {selectedPilgrims.length > 0 && (
        <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-[11px] space-y-1">
          <div className="flex items-center justify-between font-semibold text-slate-700">
            <span className="flex items-center space-x-1">
              <ShieldCheck className="w-3.5 h-3.5 text-amber-600" />
              <span>Eligibility Summary</span>
            </span>
            <span className="text-[10px] text-slate-400 font-normal">Advisory check</span>
          </div>
          {(() => {
            const eligSummary = evaluateGroupEligibility(
              selectedPilgrims,
              TTD_SERVICE_RULES,
              bookingHistoryProp || [],
              generalDetailsProp
            );
            return (
              <div className="flex items-center space-x-2 text-[10.5px]">
                <span className="text-emerald-700 font-medium">
                  ✓ {eligSummary.eligibleCount} no active local restriction
                </span>
                {eligSummary.cooldownActiveCount > 0 && (
                  <>
                    <span>•</span>
                    <span className="text-rose-700 font-bold">
                      ⏳ {eligSummary.cooldownActiveCount} active cooldown
                    </span>
                  </>
                )}
                {eligSummary.historyMissingCount > 0 && (
                  <>
                    <span>•</span>
                    <span className="text-amber-700 font-medium">
                      ⚠ {eligSummary.historyMissingCount} history missing
                    </span>
                  </>
                )}
              </div>
            );
          })()}
        </div>
      )}

      {/* Primary Action Controls */}
      <div className="pt-1 space-y-2">
        {/* Quick Copy Floating Panel Action (Recommended Fast-Assist) */}
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            handleOpenQuickCopy();
          }}
          disabled={selectedPilgrims.length === 0 || !pageStatus?.isTTDDomain || isOpeningQuickCopy}
          className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 disabled:bg-slate-300 text-white rounded-lg font-bold text-xs shadow-xs flex items-center justify-center space-x-2 transition-all cursor-pointer disabled:cursor-not-allowed"
        >
          {isOpeningQuickCopy ? (
            <>
              <RefreshCw className="w-4 h-4 animate-spin" />
              <span>Launching on TTD Page...</span>
            </>
          ) : (
            <>
              <ClipboardCheck className="w-4 h-4" />
              <span>
                Open Quick Copy on Page ({selectedPilgrims.length} Devotee{selectedPilgrims.length === 1 ? '' : 's'})
              </span>
              <ExternalLink className="w-3 h-3 ml-1 opacity-80" />
            </>
          )}
        </button>

        {quickCopyStatus && (
          <div className="p-2 rounded bg-emerald-50 border border-emerald-300 text-emerald-900 flex items-center space-x-2 text-xs font-semibold animate-fadeIn">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{quickCopyStatus}</span>
          </div>
        )}

        {/* 1-Click Programmatic Autofill Button */}
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            handleFillDetails();
          }}
          disabled={
            selectedPilgrims.length === 0 ||
            isFilling ||
            !pageStatus?.isTTDDomain ||
            !pageStatus?.formDetected ||
            isCountMismatched ||
            hasMissingPilgrims
          }
          className="w-full py-2 px-3 bg-amber-600 hover:bg-amber-700 active:bg-amber-800 disabled:bg-slate-200 disabled:text-slate-400 text-white rounded-lg font-semibold text-xs shadow-xs flex items-center justify-center space-x-2 transition-all cursor-pointer disabled:cursor-not-allowed"
        >
          {isFilling ? (
            <>
              <RefreshCw className="w-4 h-4 animate-spin" />
              <span>Filling {selectedGroup ? selectedGroup.name : 'TTD'} Details...</span>
            </>
          ) : (
            <>
              <Zap className="w-4 h-4" />
              <span>
                {selectedGroup
                  ? `Attempt 1-Click Fill (${selectedPilgrims.length} Devotee${selectedPilgrims.length === 1 ? '' : 's'})`
                  : `Attempt 1-Click Fill (${selectedPilgrims.length} Devotee${selectedPilgrims.length === 1 ? '' : 's'})`}
              </span>
            </>
          )}
        </button>

        {isCountMismatched && (
          <p className="text-[11px] text-rose-600 text-center font-medium">
            Cannot fill {selectedGroup ? 'group' : 'details'}: {selectedGroup ? selectedGroup.name : 'Selection'} contains {selectedPilgrims.length} pilgrims, but only {pageStatus?.availableRows} TTD rows are available.
          </p>
        )}

        {hasMissingPilgrims && (
          <p className="text-[11px] text-rose-600 text-center font-medium">
            Cannot autofill: {selectedGroup ? selectedGroup.name : 'Selection'} contains {missingPilgrimIds.length} missing profile(s). Update the group before filling.
          </p>
        )}

        {!pageStatus?.isTTDDomain && (
          <p className="text-[11px] text-slate-500 text-center">
            Open the official TTD booking page in your active tab to enable autofill.
          </p>
        )}

        {pageStatus?.isTTDDomain && !pageStatus?.formDetected && (
          <p className="text-[11px] text-amber-700 text-center">
            Navigate to the TTD Pilgrim Details form on the active tab.
          </p>
        )}

        <div className="flex items-center justify-center space-x-1.5 text-[11px] text-slate-500">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          <span>FILL ONLY: No auto-submit. Devotee reviews form before manual submission.</span>
        </div>
      </div>

      {/* Result / Notification Card */}
      {fillResult && (
        <div
          className={`p-3 rounded-lg border text-xs space-y-1.5 animate-fadeIn ${
            fillResult.success
              ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
              : 'bg-amber-50 border-amber-200 text-amber-950'
          }`}
        >
          <div className="flex items-start space-x-2">
            {fillResult.success ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            )}
            <div className="space-y-1 flex-1">
              <div className="font-semibold">{fillResult.statusMessage || fillResult.message}</div>
              <div className="text-[10px] text-slate-600 flex items-center space-x-2 pt-0.5">
                <span>Requested: {fillResult.totalRequested ?? fillResult.totalRows}</span>
                <span>•</span>
                <span>Filled Devotees: {fillResult.filledPilgrims ?? fillResult.filledCount}</span>
                <span>•</span>
                <span>Fields Filled: {fillResult.fieldsFilled} / {fillResult.totalFieldsExpected}</span>
                {fillResult.generalFieldsFilled !== undefined && fillResult.generalFieldsFilled > 0 && (
                  <>
                    <span>•</span>
                    <span className="font-semibold text-emerald-800">
                      General Details: {fillResult.generalFieldsFilled} filled
                    </span>
                  </>
                )}
                {fillResult.ms !== undefined && (
                  <>
                    <span>•</span>
                    <span>Time: {fillResult.ms} ms</span>
                  </>
                )}
              </div>

              {/* Field-level error breakdown */}
              {fillResult.fieldErrors && fillResult.fieldErrors.length > 0 && (
                <div className="mt-2 space-y-1">
                  <span className="font-semibold text-rose-800 text-[11px]">Field Errors:</span>
                  {fillResult.fieldErrors.map((err, i) => (
                    <div
                      key={i}
                      className="text-[11px] text-rose-700 bg-rose-50 p-1.5 rounded border border-rose-200"
                    >
                      Row {err.row} ({err.pilgrimName}) — <strong>{err.field}</strong>: {err.reason}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* General Error Notice */}
      {errorMessage && (
        <div className="p-2.5 rounded bg-rose-50 border border-rose-200 text-rose-700 flex items-center space-x-1.5 text-[11px]">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}
    </div>
  );
};
