export type TTDServiceCategory =
  | 'electronic_dip'
  | 'general_arjitha'
  | 'darshan'
  | 'virtual_seva'
  | 'privileged'
  | 'accommodation'
  | 'other';

export interface TTDService {
  id: string;
  name: string;
  category: TTDServiceCategory;
  description: string;
  subSevas?: string[]; // Specific sevas e.g. Suprabhatam, Kalyanotsavam, etc.
  active: boolean;
  defaultReleaseRuleId?: string;
  defaultEligibilityRuleId?: string;
  quotaNotes?: string;
}
