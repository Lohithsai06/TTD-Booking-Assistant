// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { GroupsPage } from '@/pages/GroupsPage';
import { Pilgrim, PilgrimGroup, TTDPageStatus } from '@/types';

// Configure act environment for React 19 in jsdom
// @ts-expect-error React act environment flag
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

describe('TTD Booking Assistant — Group Active State & Fill Button UI Consistency', () => {
  let container: HTMLDivElement;
  let root: Root;

  const mockPilgrims: Pilgrim[] = [
    {
      id: 'p1',
      fullName: 'Venkateswara Rao',
      age: 45,
      gender: 'male',
      idType: 'aadhaar',
      idNumber: '1111 2222 3333',
      isActive: true,
      createdAt: '2026-09-17T00:00:00.000Z',
      updatedAt: '2026-09-17T00:00:00.000Z',
    },
    {
      id: 'p2',
      fullName: 'Padmavathi Ammavaru',
      age: 40,
      gender: 'female',
      idType: 'aadhaar',
      idNumber: '4444 5555 6666',
      isActive: true,
      createdAt: '2026-09-17T00:00:00.000Z',
      updatedAt: '2026-09-17T00:00:00.000Z',
    },
    {
      id: 'p3',
      fullName: 'Govinda Krishna',
      age: 22,
      gender: 'male',
      idType: 'aadhaar',
      idNumber: '7777 8888 9999',
      isActive: true,
      createdAt: '2026-09-17T00:00:00.000Z',
      updatedAt: '2026-09-17T00:00:00.000Z',
    },
  ];

  const mockGroups: PilgrimGroup[] = [
    {
      id: 'group-family',
      name: 'Family',
      description: 'Immediate family members',
      pilgrimIds: ['p1', 'p2'],
      createdAt: '2026-09-17T00:00:00.000Z',
      updatedAt: '2026-09-17T00:00:00.000Z',
    },
    {
      id: 'group-friends',
      name: 'Friends',
      description: 'Devotee friends group',
      pilgrimIds: ['p2', 'p3'], // Shares p2 with Family
      createdAt: '2026-09-17T00:00:00.000Z',
      updatedAt: '2026-09-17T00:00:00.000Z',
    },
    {
      id: 'group-empty',
      name: 'Empty Group',
      description: 'No members yet',
      pilgrimIds: [],
      createdAt: '2026-09-17T00:00:00.000Z',
      updatedAt: '2026-09-17T00:00:00.000Z',
    },
  ];

  const readyPageStatus: TTDPageStatus = {
    detected: true,
    pilgrimRows: 4,
    availableRows: 4,
    formDetected: true,
    isTTDDomain: true,
    isPilgrimDetailsPage: true,
    isContentScriptAvailable: true,
    isTTDPilgrimFormDetected: true,
    fields: { name: 4, age: 4, gender: 4, photoIdProof: 4, photoIdNumber: 4 },
    url: 'https://ttdevasthanams.ap.gov.in/spat/pilgrim-details',
  };

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
  });

  function renderGroupsPage({
    selectedGroupId = null,
    selectedPilgrimIds = new Set<string>(),
    pageStatus = readyPageStatus,
    isFilling = false,
    onSelectGroup = vi.fn(),
    onDeselectGroup = vi.fn(),
    onAddGroupToTTD = vi.fn(),
  }: {
    selectedGroupId?: string | null;
    selectedPilgrimIds?: Set<string>;
    pageStatus?: TTDPageStatus | null;
    isFilling?: boolean;
    onSelectGroup?: (g: PilgrimGroup) => void;
    onDeselectGroup?: () => void;
    onAddGroupToTTD?: (id: string) => Promise<any>;
  }) {
    act(() => {
      root.render(
        <GroupsPage
          groups={mockGroups}
          pilgrims={mockPilgrims}
          selectedPilgrimIds={selectedPilgrimIds}
          selectedGroupId={selectedGroupId}
          pageStatus={pageStatus}
          isCheckingPage={false}
          onCheckPageStatus={vi.fn()}
          isFilling={isFilling}
          fillingGroupId={null}
          groupFillResult={null}
          onAddGroupToTTD={onAddGroupToTTD}
          onSelectGroup={onSelectGroup}
          onDeselectGroup={onDeselectGroup}
          onOpenCreateGroup={vi.fn()}
          onEditGroup={vi.fn()}
          onDeleteGroup={vi.fn()}
          onAddPilgrimsToGroup={vi.fn()}
          onRemovePilgrimFromGroup={vi.fn()}
        />
      );
    });
  }

  it('Requirement 1 & 2: When no group is selected, ALL groups are inactive, ZERO show Fill This Group, ALL show Select Group', () => {
    renderGroupsPage({
      selectedGroupId: null,
      selectedPilgrimIds: new Set(),
    });

    // Verify no "Active Group" badges
    const activeBadges = Array.from(container.querySelectorAll('span')).filter(
      (el) => el.textContent?.trim() === 'Active Group'
    );
    expect(activeBadges.length).toBe(0);

    // Verify ZERO "Fill This Group" buttons rendered
    const fillButtons = Array.from(container.querySelectorAll('button')).filter((b) =>
      b.textContent?.includes('Fill This Group')
    );
    expect(fillButtons.length).toBe(0);

    // Verify "Select Group" buttons are rendered for non-empty groups
    const selectButtons = Array.from(container.querySelectorAll('button')).filter(
      (b) => b.textContent?.trim() === 'Select Group'
    );
    // 3 groups total; Family, Friends, Empty Group
    expect(selectButtons.length).toBe(3);

    // Empty group's Select Group button must be disabled
    const emptyGroupCard = selectButtons[2];
    expect(emptyGroupCard.hasAttribute('disabled')).toBe(true);
  });

  it('Requirement 3: When Group A (Family) is selected, ONLY Group A shows "Active Group" badge and "Fill This Group" button', () => {
    const onSelectGroup = vi.fn();
    const onDeselectGroup = vi.fn();
    const onAddGroupToTTD = vi.fn();

    renderGroupsPage({
      selectedGroupId: 'group-family',
      selectedPilgrimIds: new Set(['p1', 'p2']),
      onSelectGroup,
      onDeselectGroup,
      onAddGroupToTTD,
    });

    // Exactly 1 "Active Group" badge exists
    const activeBadges = container.querySelectorAll('span.bg-emerald-100');
    expect(activeBadges.length).toBe(1);
    expect(activeBadges[0].textContent).toContain('Active Group');

    // Exactly 1 "Fill This Group" button exists across all groups
    const fillButtons = Array.from(container.querySelectorAll('button')).filter((b) =>
      b.textContent?.includes('Fill This Group')
    );
    expect(fillButtons.length).toBe(1);
    expect(fillButtons[0].textContent).toContain('Fill This Group (2 Devotees)');

    // Clicking "Fill This Group" triggers onAddGroupToTTD with 'group-family'
    act(() => {
      fillButtons[0].click();
    });
    expect(onAddGroupToTTD).toHaveBeenCalledWith('group-family');

    // Group A displays "Group Selected" button; clicking it calls onDeselectGroup
    const groupSelectedButtons = Array.from(container.querySelectorAll('button')).filter(
      (b) => b.textContent?.trim() === 'Group Selected'
    );
    expect(groupSelectedButtons.length).toBe(1);

    act(() => {
      groupSelectedButtons[0].click();
    });
    expect(onDeselectGroup).toHaveBeenCalledTimes(1);

    // Group B (Friends) is inactive: does NOT have Fill button, has "Select Group"
    const friendsCard = Array.from(container.querySelectorAll('h3'))
      .find((h) => h.textContent === 'Friends')
      ?.closest('.bg-white');
    expect(friendsCard).toBeDefined();

    const friendsFillButton = friendsCard?.querySelector('button:has(.lucide-zap)');
    expect(friendsFillButton).toBeNull();

    const friendsSelectButton = Array.from(friendsCard!.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Select Group'
    );
    expect(friendsSelectButton).toBeDefined();
  });

  it('Requirement 4: Shared pilgrims across groups do NOT falsely activate inactive groups', () => {
    // Note: p2 is present in BOTH 'group-family' and 'group-friends'.
    // If Family is selected, Friends also has p2 selected in selectedPilgrimIds.
    // Friends MUST NOT show Active Group or Fill button!
    renderGroupsPage({
      selectedGroupId: 'group-family',
      selectedPilgrimIds: new Set(['p1', 'p2']),
    });

    const friendsHeading = Array.from(container.querySelectorAll('h3')).find(
      (h) => h.textContent === 'Friends'
    );
    const friendsCard = friendsHeading?.closest('.bg-white');
    expect(friendsCard).toBeDefined();

    // Friends card must not have the active ring or emerald badge
    expect(friendsCard?.className).not.toContain('ring-amber-300');
    const friendsBadge = friendsCard?.querySelector('span.bg-emerald-100');
    expect(friendsBadge).toBeNull();

    // Inactive group member pills must not show active checkmarks
    const friendsPills = friendsCard?.querySelectorAll('.rounded-full');
    expect(friendsPills).toBeDefined();
    friendsPills?.forEach((pill) => {
      expect(pill.className).not.toContain('bg-amber-100/80');
      expect(pill.querySelector('.lucide-check-circle-2')).toBeNull();
    });
  });

  it('Requirement 5: Switching selection from Group A to Group B immediately transfers active state and Fill button', () => {
    // Render initially with Group Family active
    renderGroupsPage({
      selectedGroupId: 'group-family',
      selectedPilgrimIds: new Set(['p1', 'p2']),
    });

    expect(container.querySelectorAll('button:has(.lucide-zap)').length).toBe(1);

    // Switch selection to Group Friends
    renderGroupsPage({
      selectedGroupId: 'group-friends',
      selectedPilgrimIds: new Set(['p2', 'p3']),
    });

    // Still exactly 1 "Active Group" badge and 1 "Fill This Group" button
    const activeBadges = container.querySelectorAll('span.bg-emerald-100');
    expect(activeBadges.length).toBe(1);
    expect(activeBadges[0].textContent).toContain('Active Group');

    const fillButtons = Array.from(container.querySelectorAll('button')).filter((b) =>
      b.textContent?.includes('Fill This Group')
    );
    expect(fillButtons.length).toBe(1);

    // Verify it is on the Friends card
    const friendsHeading = Array.from(container.querySelectorAll('h3')).find(
      (h) => h.textContent === 'Friends'
    );
    const friendsCard = friendsHeading?.closest('.bg-white');
    expect(friendsCard?.querySelector('button:has(.lucide-zap)')).not.toBeNull();

    // Family card now has "Select Group" and NO Fill button
    const familyHeading = Array.from(container.querySelectorAll('h3')).find(
      (h) => h.textContent === 'Family'
    );
    const familyCard = familyHeading?.closest('.bg-white');
    expect(familyCard?.querySelector('button:has(.lucide-zap)')).toBeNull();
    expect(familyCard?.textContent).toContain('Select Group');
  });

  it('Requirement 6: Deselecting active group removes Fill This Group button completely', () => {
    renderGroupsPage({
      selectedGroupId: 'group-family',
      selectedPilgrimIds: new Set(['p1', 'p2']),
    });
    expect(container.querySelectorAll('button:has(.lucide-zap)').length).toBe(1);

    // Deselect
    renderGroupsPage({
      selectedGroupId: null,
      selectedPilgrimIds: new Set(),
    });

    expect(container.querySelectorAll('button:has(.lucide-zap)').length).toBe(0);
    expect(container.querySelectorAll('span.bg-emerald-100').length).toBe(0);
  });

  it('Requirement 7: Inactive empty group has disabled Select Group button', () => {
    renderGroupsPage({
      selectedGroupId: null,
      selectedPilgrimIds: new Set(),
    });

    const emptyGroupHeading = Array.from(container.querySelectorAll('h3')).find(
      (h) => h.textContent === 'Empty Group'
    );
    const emptyCard = emptyGroupHeading?.closest('.bg-white');
    const selectBtn = Array.from(emptyCard!.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Select Group')
    );
    expect(selectBtn?.textContent).toContain('Select Group');
    expect(selectBtn?.hasAttribute('disabled')).toBe(true);
  });

  it('Requirement 8: Pre-fill validation states correctly disable active group Fill button with descriptive hint', () => {
    // 8a. When active tab is NOT on official TTD domain
    renderGroupsPage({
      selectedGroupId: 'group-family',
      selectedPilgrimIds: new Set(['p1', 'p2']),
      pageStatus: {
        ...readyPageStatus,
        isTTDDomain: false,
        formDetected: false,
      },
    });

    const fillButtonNotDomain = container.querySelector('button:has(.lucide-zap)');
    expect(fillButtonNotDomain).not.toBeNull();
    expect(fillButtonNotDomain?.hasAttribute('disabled')).toBe(true);
    expect(container.textContent).toContain('Open official TTD booking portal in active tab to enable direct fill');

    // 8b. When on TTD domain but form not detected
    renderGroupsPage({
      selectedGroupId: 'group-family',
      selectedPilgrimIds: new Set(['p1', 'p2']),
      pageStatus: {
        ...readyPageStatus,
        isTTDDomain: true,
        formDetected: false,
        availableRows: 0,
      },
    });

    const fillButtonNoForm = container.querySelector('button:has(.lucide-zap)');
    expect(fillButtonNoForm?.hasAttribute('disabled')).toBe(true);
    expect(container.textContent).toContain('TTD Pilgrim Details form not detected on active tab');

    // 8c. When group member count exceeds available form rows
    renderGroupsPage({
      selectedGroupId: 'group-family',
      selectedPilgrimIds: new Set(['p1', 'p2']),
      pageStatus: {
        ...readyPageStatus,
        isTTDDomain: true,
        formDetected: true,
        availableRows: 1, // 1 slot but group has 2 pilgrims
      },
    });

    const fillButtonExceeded = container.querySelector('button:has(.lucide-zap)');
    expect(fillButtonExceeded?.hasAttribute('disabled')).toBe(true);
    expect(container.textContent).toContain('Cannot fill: 2 pilgrims in group, but only 1 slots in TTD form');
  });

  it('Requirement 9: Active group with missing profiles displays cleanup banner and disables Fill button', () => {
    // Only p1 exists in pilgrims list; p2 is missing
    act(() => {
      root.render(
        <GroupsPage
          groups={mockGroups}
          pilgrims={[mockPilgrims[0]]} // Only p1
          selectedPilgrimIds={new Set(['p1'])}
          selectedGroupId="group-family" // Family requires ['p1', 'p2']
          pageStatus={readyPageStatus}
          isCheckingPage={false}
          onCheckPageStatus={vi.fn()}
          isFilling={false}
          fillingGroupId={null}
          groupFillResult={null}
          onAddGroupToTTD={vi.fn()}
          onSelectGroup={vi.fn()}
          onDeselectGroup={vi.fn()}
          onOpenCreateGroup={vi.fn()}
          onEditGroup={vi.fn()}
          onDeleteGroup={vi.fn()}
          onAddPilgrimsToGroup={vi.fn()}
          onRemovePilgrimFromGroup={vi.fn()}
        />
      );
    });

    // Warning banner present
    expect(container.textContent).toContain('Family contains 1 missing profile(s) (deleted)');
    expect(container.textContent).toContain('Contains 1 missing profile(s). Update group before filling.');

    // Fill button disabled
    const fillButton = container.querySelector('button:has(.lucide-zap)');
    expect(fillButton?.hasAttribute('disabled')).toBe(true);
  });

  it('Requirement 10: State management simulation for selection transitions', () => {
    // Simulate App.tsx selection reducer/handlers logic
    let selectedGroupId: string | null = null;
    let selectedPilgrimIds: string[] = [];

    const selectGroup = (group: PilgrimGroup) => {
      selectedGroupId = group.id;
      selectedPilgrimIds = [...group.pilgrimIds];
    };

    const deselectGroup = () => {
      selectedGroupId = null;
      selectedPilgrimIds = [];
    };

    const deleteGroup = (id: string) => {
      if (selectedGroupId === id) {
        selectedGroupId = null;
        selectedPilgrimIds = [];
      }
    };

    const togglePilgrim = (id: string) => {
      selectedGroupId = null; // Individual selection clears group active state
      if (selectedPilgrimIds.includes(id)) {
        selectedPilgrimIds = selectedPilgrimIds.filter((p) => p !== id);
      } else {
        selectedPilgrimIds = [...selectedPilgrimIds, id];
      }
    };

    const syncActiveGroupMembers = (groupId: string, newMemberIds: string[]) => {
      if (selectedGroupId === groupId) {
        selectedPilgrimIds = [...newMemberIds];
      }
    };

    // 1. Initially no group
    expect(selectedGroupId).toBeNull();
    expect(selectedPilgrimIds).toEqual([]);

    // 2. Select Family
    selectGroup(mockGroups[0]);
    expect(selectedGroupId).toBe('group-family');
    expect(selectedPilgrimIds).toEqual(['p1', 'p2']);

    // Deselect group
    deselectGroup();
    expect(selectedGroupId).toBeNull();
    expect(selectedPilgrimIds).toEqual([]);

    // 3. Switch to Friends
    selectGroup(mockGroups[1]);
    expect(selectedGroupId).toBe('group-friends');
    expect(selectedPilgrimIds).toEqual(['p2', 'p3']);

    // 4. Update Friends members (e.g. add p1)
    syncActiveGroupMembers('group-friends', ['p2', 'p3', 'p1']);
    expect(selectedGroupId).toBe('group-friends');
    expect(selectedPilgrimIds).toEqual(['p2', 'p3', 'p1']);

    // 5. Manual toggle clears active group
    togglePilgrim('p1');
    expect(selectedGroupId).toBeNull();

    // 6. Reselect Family, then delete Family
    selectGroup(mockGroups[0]);
    expect(selectedGroupId).toBe('group-family');
    deleteGroup('group-family');
    expect(selectedGroupId).toBeNull();
    expect(selectedPilgrimIds).toEqual([]);
  });
});

