import {
  Pilgrim,
  PilgrimFormData,
  PilgrimGroup,
  PilgrimGroupFormData,
  GroupResolution,
  TTDService,
  EligibilityRule,
  ReleaseRule,
  EligibilityRecord,
  StorageSchemaV1,
  BookingGeneralDetails,
  BookingHistoryEntry,
  BookingHistoryFormData,
} from '@/types';
import { CURRENT_STORAGE_VERSION, STORAGE_KEY } from '@/config/constants';
import { createInitialStorageData, INITIAL_SERVICES, INITIAL_RELEASE_RULES, INITIAL_ELIGIBILITY_RULES } from './initialData';
import { createDefaultStorageAdapter, IStorageAdapter } from './storageAdapter';
import { generateId } from '@/utils/id';

export class StorageService {
  private adapter: IStorageAdapter;
  private cachedData: StorageSchemaV1 | null = null;
  private initPromise: Promise<StorageSchemaV1> | null = null;

  constructor(adapter: IStorageAdapter = createDefaultStorageAdapter()) {
    this.adapter = adapter;
  }

  /**
   * Initializes storage, seeds defaults if empty, and runs schema migrations if needed.
   */
  async initialize(): Promise<StorageSchemaV1> {
    if (this.initPromise) {
      return this.initPromise;
    }

    this.initPromise = (async () => {
      try {
        const stored = await this.adapter.get<StorageSchemaV1>(STORAGE_KEY);

        if (!stored) {
          const initial = createInitialStorageData();
          await this.adapter.set(STORAGE_KEY, initial);
          this.cachedData = initial;
          return initial;
        }

        // Schema migration & catalog sync check
        const migrated = this.migrateSchemaIfNeeded(stored);
        this.cachedData = migrated;
        await this.persist(migrated);
        return migrated;
      } catch (error) {
        console.error('[StorageService] Error initializing storage:', error);
        const fallback = createInitialStorageData();
        this.cachedData = fallback;
        return fallback;
      }
    })();

    return this.initPromise;
  }

  /**
   * Handles migration of older schemas or updates to the corrected 8-service catalog.
   */
  private migrateSchemaIfNeeded(data: any): StorageSchemaV1 {
    if (!data || typeof data !== 'object') {
      return createInitialStorageData();
    }

    // Always ensure the corrected 8 services and release rules are present
    const existingServices: TTDService[] = Array.isArray(data.services) ? data.services : [];
    const hasGeneralArjitha = existingServices.some((s) => s.id === 'srv_general_arjitha');

    const updatedServices = hasGeneralArjitha && existingServices.length >= 8
      ? existingServices
      : INITIAL_SERVICES;

    const existingRules: ReleaseRule[] = Array.isArray(data.releaseRules) ? data.releaseRules : [];
    const hasGeneralArjithaRule = existingRules.some((r) => r.serviceId === 'srv_general_arjitha');
    const updatedReleaseRules = hasGeneralArjithaRule && existingRules.length >= 8
      ? existingRules
      : INITIAL_RELEASE_RULES;

    const updatedEligibilityRules = Array.isArray(data.eligibilityRules) && data.eligibilityRules.length >= 8
      ? data.eligibilityRules
      : INITIAL_ELIGIBILITY_RULES;

    return {
      ...createInitialStorageData(),
      ...data,
      version: CURRENT_STORAGE_VERSION,
      pilgrims: Array.isArray(data.pilgrims) ? data.pilgrims : [],
      groups: Array.isArray(data.groups) ? data.groups : [],
      services: updatedServices,
      releaseRules: updatedReleaseRules,
      eligibilityRules: updatedEligibilityRules,
      eligibilityRecords: Array.isArray(data.eligibilityRecords) ? data.eligibilityRecords : [],
      selectedPilgrimIds: Array.isArray(data.selectedPilgrimIds) ? data.selectedPilgrimIds : [],
      generalDetails: data.generalDetails
        ? {
            email: data.generalDetails.email || '',
            mobileNumber: data.generalDetails.mobileNumber || '',
            city: data.generalDetails.city || '',
            state: data.generalDetails.state || '',
            country: data.generalDetails.country || '',
            pincode: data.generalDetails.pincode || '',
          }
        : {
            email: '',
            mobileNumber: '',
            city: '',
            state: '',
            country: '',
            pincode: '',
          },
      bookingHistory: Array.isArray(data.bookingHistory)
        ? data.bookingHistory.map((entry: any) => {
            if (!entry || typeof entry !== 'object') return entry;
            // Old visitDate becomes the new bookedDate where available, fallback to old bookingDate
            const bookedDate = entry.bookedDate || entry.visitDate || entry.bookingDate || '';
            const quotaYear = entry.quotaYear || (bookedDate ? new Date(bookedDate).getFullYear() : undefined);
            return {
              ...entry,
              bookedDate,
              quotaYear,
            };
          })
        : [],
      lastUpdated: new Date().toISOString(),
    };
  }

  /**
   * Persists entire storage schema state.
   */
  private async persist(data: StorageSchemaV1): Promise<void> {
    data.lastUpdated = new Date().toISOString();
    this.cachedData = data;
    await this.adapter.set(STORAGE_KEY, data);
  }

  // ==========================================
  // GENERAL DATA ACCESS
  // ==========================================

  async getAllData(): Promise<StorageSchemaV1> {
    if (!this.cachedData) {
      return this.initialize();
    }
    return this.cachedData;
  }

  async resetToDefaults(): Promise<StorageSchemaV1> {
    const fresh = createInitialStorageData();
    await this.persist(fresh);
    return fresh;
  }

  // ==========================================
  // PILGRIM OPERATIONS
  // ==========================================

  async getPilgrims(): Promise<Pilgrim[]> {
    const data = await this.getAllData();
    return [...(data.pilgrims || [])];
  }

  async getPilgrimById(id: string): Promise<Pilgrim | null> {
    const pilgrims = await this.getPilgrims();
    return pilgrims.find((p) => p.id === id) || null;
  }

  async savePilgrim(formData: PilgrimFormData): Promise<Pilgrim> {
    const data = await this.getAllData();
    const now = new Date().toISOString();

    const newPilgrim: Pilgrim = {
      id: generateId(),
      fullName: formData.fullName.trim(),
      age: typeof formData.age === 'string' ? parseInt(formData.age, 10) : formData.age,
      gender: formData.gender,
      idType: formData.idType,
      idNumber: formData.idNumber.trim(),
      isActive: formData.isActive !== false,
      createdAt: now,
      updatedAt: now,
      // Optional legacy fields preserved if provided
      mobileNumber: formData.mobileNumber?.trim(),
      email: formData.email?.trim(),
      city: formData.city?.trim(),
      state: formData.state?.trim(),
      country: formData.country?.trim(),
      pincode: formData.pincode?.trim(),
      address: formData.address?.trim(),
      notes: formData.notes?.trim(),
      metadata: {},
    };

    // Immutable array replacement to prevent shared in-memory reference mutation
    data.pilgrims = [newPilgrim, ...(data.pilgrims || [])];
    await this.persist(data);
    return newPilgrim;
  }

  async updatePilgrim(id: string, updates: Partial<PilgrimFormData>): Promise<Pilgrim> {
    const data = await this.getAllData();
    const index = data.pilgrims.findIndex((p) => p.id === id);

    if (index === -1) {
      throw new Error(`Pilgrim with id ${id} not found.`);
    }

    const existing = data.pilgrims[index];
    const updated: Pilgrim = {
      ...existing,
      fullName: updates.fullName !== undefined ? updates.fullName.trim() : existing.fullName,
      age: updates.age !== undefined ? (typeof updates.age === 'string' ? parseInt(updates.age, 10) : updates.age) : existing.age,
      gender: updates.gender !== undefined ? updates.gender : existing.gender,
      idType: updates.idType !== undefined ? updates.idType : existing.idType,
      idNumber: updates.idNumber !== undefined ? updates.idNumber.trim() : existing.idNumber,
      isActive: updates.isActive !== undefined ? updates.isActive : existing.isActive,
      // Preserve any legacy fields if provided in update
      mobileNumber: updates.mobileNumber !== undefined ? updates.mobileNumber?.trim() : existing.mobileNumber,
      email: updates.email !== undefined ? updates.email?.trim() : existing.email,
      city: updates.city !== undefined ? updates.city?.trim() : existing.city,
      state: updates.state !== undefined ? updates.state?.trim() : existing.state,
      country: updates.country !== undefined ? updates.country?.trim() : existing.country,
      pincode: updates.pincode !== undefined ? updates.pincode?.trim() : existing.pincode,
      address: updates.address !== undefined ? updates.address?.trim() : existing.address,
      notes: updates.notes !== undefined ? updates.notes?.trim() : existing.notes,
      updatedAt: new Date().toISOString(),
    };

    const nextPilgrims = [...data.pilgrims];
    nextPilgrims[index] = updated;
    data.pilgrims = nextPilgrims;
    await this.persist(data);
    return updated;
  }

  async deletePilgrim(id: string): Promise<boolean> {
    const data = await this.getAllData();
    const initialCount = data.pilgrims.length;
    data.pilgrims = data.pilgrims.filter((p) => p.id !== id);

    if (data.pilgrims.length !== initialCount) {
      // Safe references: Proactively remove deleted pilgrim ID from all groups
      data.groups = data.groups.map((group) => ({
        ...group,
        pilgrimIds: group.pilgrimIds.filter((pId) => pId !== id),
        updatedAt: new Date().toISOString(),
      }));
      // Safe selection: Proactively remove deleted pilgrim ID from selected list
      if (Array.isArray(data.selectedPilgrimIds)) {
        data.selectedPilgrimIds = data.selectedPilgrimIds.filter((pId) => pId !== id);
      }
      await this.persist(data);
      return true;
    }
    return false;
  }

  /**
   * Resolves an array of pilgrim IDs into full Pilgrim profile objects.
   * Preserves exact ordered array sequence for row-by-row autofill.
   */
  async getSelectedPilgrims(selectedIds: string[]): Promise<Pilgrim[]> {
    if (!selectedIds || selectedIds.length === 0) return [];
    const pilgrims = await this.getPilgrims();
    const map = new Map(pilgrims.map((p) => [p.id, p]));
    return selectedIds
      .map((id) => map.get(id))
      .filter((p): p is Pilgrim => Boolean(p));
  }

  async getSelectedPilgrimIds(): Promise<string[]> {
    const data = await this.getAllData();
    return [...(data.selectedPilgrimIds || [])];
  }

  async saveSelectedPilgrimIds(ids: string[]): Promise<void> {
    const data = await this.getAllData();
    // Preserve order while ensuring uniqueness
    const unique = Array.from(new Set(ids));
    data.selectedPilgrimIds = unique;
    await this.persist(data);
  }

  // ==========================================
  // GROUP OPERATIONS (IMMUTABLE & ORDER-PRESERVING)
  // ==========================================

  async getGroups(): Promise<PilgrimGroup[]> {
    const data = await this.getAllData();
    return [...(data.groups || [])];
  }

  async getGroupById(id: string): Promise<PilgrimGroup | null> {
    const groups = await this.getGroups();
    return groups.find((g) => g.id === id) || null;
  }

  async saveGroup(formData: PilgrimGroupFormData): Promise<PilgrimGroup> {
    const data = await this.getAllData();
    const now = new Date().toISOString();

    const trimmedName = formData.name.trim();
    if (!trimmedName) {
      throw new Error('Group name cannot be empty.');
    }

    // Preserve insertion sequence while deduplicating pilgrim IDs
    const uniquePilgrimIds: string[] = [];
    for (const pid of (formData.pilgrimIds || [])) {
      if (pid && !uniquePilgrimIds.includes(pid)) {
        uniquePilgrimIds.push(pid);
      }
    }

    const newGroup: PilgrimGroup = {
      id: generateId(),
      name: trimmedName,
      description: formData.description?.trim(),
      pilgrimIds: uniquePilgrimIds,
      createdAt: now,
      updatedAt: now,
    };

    // Strict immutable update
    data.groups = [...(data.groups || []), newGroup];
    await this.persist(data);
    return newGroup;
  }

  async updateGroup(id: string, updates: Partial<PilgrimGroupFormData>): Promise<PilgrimGroup> {
    const data = await this.getAllData();
    const index = (data.groups || []).findIndex((g) => g.id === id);

    if (index === -1) {
      throw new Error(`Group with id ${id} not found.`);
    }

    const existing = data.groups[index];
    let uniquePilgrimIds = existing.pilgrimIds;
    if (updates.pilgrimIds !== undefined) {
      uniquePilgrimIds = [];
      for (const pid of updates.pilgrimIds) {
        if (pid && !uniquePilgrimIds.includes(pid)) {
          uniquePilgrimIds.push(pid);
        }
      }
    }

    const updatedName = updates.name !== undefined ? updates.name.trim() : existing.name;
    if (!updatedName) {
      throw new Error('Group name cannot be empty.');
    }

    const updated: PilgrimGroup = {
      ...existing,
      name: updatedName,
      description: updates.description !== undefined ? updates.description?.trim() : existing.description,
      pilgrimIds: uniquePilgrimIds,
      updatedAt: new Date().toISOString(),
    };

    const nextGroups = [...data.groups];
    nextGroups[index] = updated;
    data.groups = nextGroups;
    await this.persist(data);
    return updated;
  }

  async deleteGroup(id: string): Promise<boolean> {
    const data = await this.getAllData();
    const initialCount = (data.groups || []).length;
    data.groups = (data.groups || []).filter((g) => g.id !== id);

    if (data.groups.length !== initialCount) {
      // Deleting a group does NOT delete the pilgrims inside it
      await this.persist(data);
      return true;
    }
    return false;
  }

  async addPilgrimToGroup(groupId: string, pilgrimId: string): Promise<PilgrimGroup> {
    return this.addPilgrimsToGroup(groupId, [pilgrimId]);
  }

  async addPilgrimsToGroup(groupId: string, pilgrimIds: string[]): Promise<PilgrimGroup> {
    const group = await this.getGroupById(groupId);
    if (!group) {
      throw new Error(`Group with id ${groupId} not found.`);
    }

    const nextPilgrimIds = [...group.pilgrimIds];
    for (const pid of pilgrimIds) {
      if (pid && !nextPilgrimIds.includes(pid)) {
        nextPilgrimIds.push(pid);
      }
    }

    return this.updateGroup(groupId, { pilgrimIds: nextPilgrimIds });
  }

  async removePilgrimFromGroup(groupId: string, pilgrimId: string): Promise<PilgrimGroup> {
    const group = await this.getGroupById(groupId);
    if (!group) {
      throw new Error(`Group with id ${groupId} not found.`);
    }

    const nextPilgrimIds = group.pilgrimIds.filter((id) => id !== pilgrimId);
    return this.updateGroup(groupId, { pilgrimIds: nextPilgrimIds });
  }

  async resolveGroup(groupId: string): Promise<GroupResolution | null> {
    const group = await this.getGroupById(groupId);
    if (!group) return null;

    const allPilgrims = await this.getPilgrims();
    const pilgrimMap = new Map(allPilgrims.map((p) => [p.id, p]));

    const resolvedPilgrims: Pilgrim[] = [];
    const missingIds: string[] = [];

    for (const pid of group.pilgrimIds) {
      const found = pilgrimMap.get(pid);
      if (found) {
        resolvedPilgrims.push(found);
      } else {
        missingIds.push(pid);
      }
    }

    return {
      group,
      resolvedPilgrims,
      missingIds,
      isValid: missingIds.length === 0,
    };
  }

  // ==========================================
  // SERVICES & RULES OPERATIONS
  // ==========================================

  async getServices(): Promise<TTDService[]> {
    const data = await this.getAllData();
    return data.services || [];
  }

  async getEligibilityRules(): Promise<EligibilityRule[]> {
    const data = await this.getAllData();
    return data.eligibilityRules || [];
  }

  async getReleaseRules(): Promise<ReleaseRule[]> {
    const data = await this.getAllData();
    return data.releaseRules || [];
  }

  async getEligibilityRecords(): Promise<EligibilityRecord[]> {
    const data = await this.getAllData();
    return data.eligibilityRecords || [];
  }

  // ==========================================
  // BOOKING-LEVEL GENERAL DETAILS
  // ==========================================

  async getGeneralDetails(): Promise<BookingGeneralDetails> {
    const data = await this.getAllData();
    return {
      email: data.generalDetails?.email || '',
      mobileNumber: data.generalDetails?.mobileNumber || '',
      city: data.generalDetails?.city || '',
      state: data.generalDetails?.state || '',
      country: data.generalDetails?.country || '',
      pincode: data.generalDetails?.pincode || '',
    };
  }

  async saveGeneralDetails(details: Partial<BookingGeneralDetails>): Promise<BookingGeneralDetails> {
    const data = await this.getAllData();
    const current = data.generalDetails || {};
    const updated: BookingGeneralDetails = {
      email: details.email !== undefined ? details.email.trim() : (current.email || ''),
      mobileNumber: details.mobileNumber !== undefined ? details.mobileNumber.trim() : (current.mobileNumber || ''),
      city: details.city !== undefined ? details.city.trim() : (current.city || ''),
      state: details.state !== undefined ? details.state.trim() : (current.state || ''),
      country: details.country !== undefined ? details.country.trim() : (current.country || ''),
      pincode: details.pincode !== undefined ? details.pincode.trim() : (current.pincode || ''),
    };

    data.generalDetails = updated;
    await this.persist(data);
    return updated;
  }

  // ==========================================
  // BOOKING HISTORY OPERATIONS (Chapter 6)
  // ==========================================

  async getBookingHistory(): Promise<BookingHistoryEntry[]> {
    const data = await this.getAllData();
    return [...(data.bookingHistory || [])];
  }

  async getBookingHistoryForPilgrim(pilgrimId: string): Promise<BookingHistoryEntry[]> {
    const history = await this.getBookingHistory();
    return history.filter((h) => h.pilgrimId === pilgrimId);
  }

  async getBookingHistoryForAccount(): Promise<BookingHistoryEntry[]> {
    const history = await this.getBookingHistory();
    return history.filter((h) => !h.pilgrimId);
  }

  async saveBookingHistoryEntry(
    entryData: BookingHistoryFormData,
    id?: string
  ): Promise<BookingHistoryEntry> {
    const data = await this.getAllData();
    const existing = [...(data.bookingHistory || [])];
    const now = new Date().toISOString();

    if (id) {
      const index = existing.findIndex((e) => e.id === id);
      if (index === -1) {
        throw new Error(`Booking history entry with ID ${id} not found.`);
      }

      const current = existing[index];
      const bookedDate = entryData.bookedDate || entryData.visitDate || entryData.bookingDate || '';
      const updated: BookingHistoryEntry = {
        ...current,
        pilgrimId: entryData.pilgrimId,
        serviceId: entryData.serviceId,
        serviceName: entryData.serviceName || current.serviceName,
        bookedDate,
        quotaYear:
          entryData.quotaYear ||
          (bookedDate ? new Date(bookedDate).getFullYear() : current.quotaYear),
        cooldownDays:
          entryData.cooldownDays !== undefined ? entryData.cooldownDays : current.cooldownDays,
        identityChecks: entryData.identityChecks || current.identityChecks,
        notes: entryData.notes !== undefined ? entryData.notes.trim() : current.notes,
        updatedAt: now,
      };

      data.bookingHistory = existing.map((e) => (e.id === id ? updated : e));
      await this.persist(data);
      return updated;
    }

    const bookedDate = entryData.bookedDate || entryData.visitDate || entryData.bookingDate || '';
    const newEntry: BookingHistoryEntry = {
      id: generateId(),
      pilgrimId: entryData.pilgrimId,
      serviceId: entryData.serviceId,
      serviceName: entryData.serviceName || 'TTD Service',
      bookedDate,
      quotaYear:
        entryData.quotaYear ||
        (bookedDate ? new Date(bookedDate).getFullYear() : new Date().getFullYear()),
      cooldownDays: entryData.cooldownDays,
      identityChecks: entryData.identityChecks,
      notes: entryData.notes?.trim() || '',
      createdAt: now,
      updatedAt: now,
    };

    data.bookingHistory = [...existing, newEntry];
    await this.persist(data);
    return newEntry;
  }

  async deleteBookingHistoryEntry(id: string): Promise<void> {
    const data = await this.getAllData();
    const existing = [...(data.bookingHistory || [])];
    data.bookingHistory = existing.filter((e) => e.id !== id);
    await this.persist(data);
  }
}

export const storageService = new StorageService();
