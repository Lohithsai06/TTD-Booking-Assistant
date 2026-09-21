export interface AppConfig {
  timezone: string; // Default: 'Asia/Kolkata'
  theme: 'system' | 'light' | 'dark';
  releaseReminderNotifications: boolean;
  reminderNoticeDays: number;
  autoValidateBeforeSelection: boolean;
  version: number;
}
