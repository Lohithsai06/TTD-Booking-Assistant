import { Pilgrim } from './pilgrim';

export interface PilgrimGroup {
  id: string;
  name: string;
  description?: string;
  pilgrimIds: string[];
  createdAt: string; // ISO 8601 string
  updatedAt: string; // ISO 8601 string
}

export interface PilgrimGroupFormData {
  name: string;
  description?: string;
  pilgrimIds: string[];
}

export interface GroupResolution {
  group: PilgrimGroup;
  resolvedPilgrims: Pilgrim[];
  missingIds: string[];
  isValid: boolean;
}
