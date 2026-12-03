import { Pilgrim } from './pilgrim';
import { BookingGeneralDetails } from './storage';

export type { BookingGeneralDetails };

export const TTD_ACTIONS = {
  TTD_HELPER_PING: 'TTD_HELPER_PING',
  GET_TTD_FORM_STATUS: 'GET_TTD_FORM_STATUS',
  GET_PAGE_STATUS: 'GET_TTD_FORM_STATUS',
  FILL_PILGRIMS: 'FILL_PILGRIMS',
  FOCUS_TTD_FIELD: 'FOCUS_TTD_FIELD',
  OPEN_QUICK_COPY: 'OPEN_QUICK_COPY',
  SYNC_QUICK_COPY: 'SYNC_QUICK_COPY',
  TOGGLE_QUICK_COPY: 'TOGGLE_QUICK_COPY',
} as const;

export type TTDActionType = typeof TTD_ACTIONS[keyof typeof TTD_ACTIONS];

export interface TTDFieldCounts {
  name: number;
  age: number;
  gender: number;
  photoIdProof: number;
  photoIdNumber: number;
}

export interface TTDGeneralFieldsStatus {
  email: boolean;
  city: boolean;
  state: boolean;
  country: boolean;
  pincode: boolean;
}

export type GeneralDetailFieldState = 'filled' | 'skipped_empty' | 'not_present' | 'failed';

export interface GeneralDetailsFieldResult {
  email?: GeneralDetailFieldState;
  city?: GeneralDetailFieldState;
  state?: GeneralDetailFieldState;
  country?: GeneralDetailFieldState;
  pincode?: GeneralDetailFieldState;
}

export interface TTDFormStatusRequest {
  action: typeof TTD_ACTIONS.GET_TTD_FORM_STATUS;
}

export interface TTDFormStatusResponse {
  detected: boolean;
  pilgrimRows: number;
  availableRows: number;
  formDetected: boolean;
  pageTitle?: string;
  url?: string;
  isTTDDomain: boolean;
  isPilgrimDetailsPage: boolean;
  isContentScriptAvailable: boolean;
  isTTDPilgrimFormDetected: boolean;
  fields: TTDFieldCounts;
  hasGeneralDetails?: boolean;
  generalFields?: TTDGeneralFieldsStatus;
  pageType?: 'Modern TTD' | 'SRIVANI' | 'unknown';
  message?: string;
  domVerified?: boolean;
  missingFields?: string[];
  details?: {
    url: string;
    path: string;
    isTTDDomain: boolean;
    pilgrimDetailsFound: boolean;
    nameCount: number;
    ageCount: number;
    genderCount: number;
    proofCount: number;
    idNumberCount: number;
    hasGeneralDetails?: boolean;
    generalFields?: TTDGeneralFieldsStatus;
  };
}

export type AutofillErrorCode =
  | 'FIELD_NOT_FOUND'
  | 'FIELD_NOT_EDITABLE'
  | 'DROPDOWN_OPTION_NOT_FOUND'
  | 'INPUT_REJECTED'
  | 'VALUE_MISMATCH'
  | 'FIELD_CLEARED_AFTER_UPDATE'
  | 'VERIFICATION_FAILED';

export interface AutofillTimingBreakdown {
  formAndRowDetectionMs: number;
  fieldMappingMs: number;
  initialTextBatchMs: number;
  dropdownSelectionMs: number;
  idNumberAvailabilityMs: number;
  idNumberBatchMs: number;
  recoverySetupMs: number;
  totalMs: number;
}

export interface AutofillSessionReport {
  flowId: string;
  totalFieldsDetected: number;
  totalFieldsAttempted: number;
  successfullyFilled: number;
  failedFields: number;
  dropdownFailures: number;
  recoveryAttempts: number;
  verificationFailures: number;
  earlyAborted: boolean;
  durationMs: number;
  timings?: AutofillTimingBreakdown;
}

export interface AutofillFieldError {
  row: number;
  pilgrimName: string;
  field: string;
  reason: string;
  errorCode?: AutofillErrorCode;
  stage?: number;
  selectorStrategy?: string;
  elementMeta?: string;
  diagnostics?: Record<string, any>;
}

export interface FillPilgrimsRequest {
  action: typeof TTD_ACTIONS.FILL_PILGRIMS;
  pilgrims: Pilgrim[];
  generalDetails?: BookingGeneralDetails;
}

export interface FillPilgrimsResponse {
  success: boolean;
  requestedPilgrims: number;
  detectedRows: number;
  filledPilgrims: number;
  fieldsFilled: number;
  generalFieldsFilled?: number;
  generalDetailsResult?: GeneralDetailsFieldResult;
  totalFieldsExpected: number;
  fieldErrors: AutofillFieldError[];
  mode?: string;
  ms?: number;
  message?: string;
  reason?: string;
  earlyAborted?: boolean;
  sessionReport?: AutofillSessionReport;
}

// UI representation aliases for seamless React component consumption
export interface TTDPageStatus extends TTDFormStatusResponse {}

export interface AutofillResult extends FillPilgrimsResponse {
  filledCount: number;
  totalRequested: number;
  availableRows: number;
  statusMessage: string;
  errors: (AutofillFieldError | string)[];
  filledRows?: number;
  totalRows?: number;
  generalFieldsFilled?: number;
  generalDetailsResult?: GeneralDetailsFieldResult;
  unverifiedDomNotice?: string;
}
