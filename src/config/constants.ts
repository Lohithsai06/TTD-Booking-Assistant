export const APP_CONFIG_DEFAULTS = {
  timezone: 'Asia/Kolkata',
  theme: 'system' as const,
  releaseReminderNotifications: true,
  reminderNoticeDays: 2,
  autoValidateBeforeSelection: true,
  version: 1,
};

export const CURRENT_STORAGE_VERSION = 1;
export const STORAGE_KEY = 'ttd_booking_assistant_data';

export const OFFICIAL_TTD_DOMAINS = [
  'tirupatibalaji.ap.gov.in',
  'ttdevasthanams.ap.gov.in',
];
