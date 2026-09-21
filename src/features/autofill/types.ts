/**
 * Future Autofill Module Architecture (Chapter 1 Foundation)
 *
 * NOTE: No DOM selectors or autofill execution logic are implemented here.
 * In Chapter 5, the actual autofill engine will be built around verified
 * TTD portal structure and working source code.
 */

export interface AutofillSession {
  sessionId: string;
  serviceId: string;
  selectedPilgrimIds: string[];
  status: 'idle' | 'detecting_form' | 'ready' | 'filling' | 'completed' | 'error';
  errorMessage?: string;
  startedAt: string;
}

export interface AutofillResult {
  success: boolean;
  filledCount: number;
  unfilledFields?: string[];
  message: string;
}
