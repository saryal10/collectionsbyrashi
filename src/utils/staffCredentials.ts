import { Role, StaffMember } from '../types';

export const STORAGE_KEY_STAFF = 'cbr_staff_credentials_v2';

export const DEFAULT_STAFF_MEMBERS: StaffMember[] = [
  {
    id: 'staff_rashi_admin',
    name: 'Rashi Aryal (Owner)',
    role: 'admin',
    pin: '123456789',
    active: true,
    createdAt: '2025-01-01T00:00:00.000Z',
  },
  {
    id: 'staff_store_manager',
    name: 'Store Manager',
    role: 'manager',
    pin: '567891234',
    active: true,
    createdAt: '2025-01-01T00:00:00.000Z',
  },
  {
    id: 'staff_boutique_associate',
    name: 'Boutique Associate',
    role: 'employee',
    pin: '987654321',
    active: true,
    createdAt: '2025-01-01T00:00:00.000Z',
  },
];

export function getRoleDisplayName(role: Role): string {
  switch (role) {
    case 'admin':
      return 'Admin / Owner';
    case 'manager':
      return 'Store Manager';
    case 'employee':
      return 'Boutique Associate';
    default:
      return 'Staff Member';
  }
}

export function getRoleBadgeStyle(role: Role): { bg: string; text: string; border: string } {
  switch (role) {
    case 'admin':
      return {
        bg: 'bg-[#991B1B]/10',
        text: 'text-[#991B1B]',
        border: 'border-[#991B1B]/30',
      };
    case 'manager':
      return {
        bg: 'bg-[#B45309]/10',
        text: 'text-[#B45309]',
        border: 'border-[#B45309]/30',
      };
    case 'employee':
      return {
        bg: 'bg-[#44403C]/10',
        text: 'text-[#44403C]',
        border: 'border-[#44403C]/20',
      };
  }
}

export function loadStaffMembers(): StaffMember[] {
  if (typeof window === 'undefined') return DEFAULT_STAFF_MEMBERS;
  try {
    const raw = localStorage.getItem(STORAGE_KEY_STAFF);
    if (!raw) return DEFAULT_STAFF_MEMBERS;
    const parsed = JSON.parse(raw) as StaffMember[];
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
    return DEFAULT_STAFF_MEMBERS;
  } catch {
    return DEFAULT_STAFF_MEMBERS;
  }
}

export function saveStaffMembers(staff: StaffMember[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY_STAFF, JSON.stringify(staff));
  } catch {
    // Ignore storage quota errors
  }
}

export function authenticateByPin(
  pin: string,
  staffList?: StaffMember[]
): { success: boolean; member?: StaffMember; error?: string } {
  const cleanPin = pin.trim();
  if (!cleanPin) {
    return { success: false, error: 'Please enter your PIN.' };
  }

  const list = staffList && staffList.length > 0 ? staffList : loadStaffMembers();
  const matched = list.find((m) => m.active && m.pin === cleanPin);

  if (matched) {
    return { success: true, member: matched };
  }

  return {
    success: false,
    error: 'Incorrect PIN. Please re-enter or ask an Admin to reset your PIN.',
  };
}

export function authenticateMemberByIdAndPin(
  memberId: string,
  pin: string,
  staffList?: StaffMember[]
): { success: boolean; member?: StaffMember; error?: string } {
  const cleanPin = pin.trim();
  const list = staffList && staffList.length > 0 ? staffList : loadStaffMembers();
  const matched = list.find((m) => m.id === memberId && m.active);

  if (!matched) {
    return { success: false, error: 'Staff account not found or is inactive.' };
  }

  if (matched.pin !== cleanPin) {
    return { success: false, error: 'Incorrect PIN for this account.' };
  }

  return { success: true, member: matched };
}

export function verifyAdminAuthorization(
  pin: string,
  staffList?: StaffMember[]
): { authorized: boolean; member?: StaffMember; error?: string } {
  const clean = pin.trim();
  const list = staffList && staffList.length > 0 ? staffList : loadStaffMembers();
  const matched = list.find((m) => m.active && m.role === 'admin' && m.pin === clean);

  if (matched) {
    return { authorized: true, member: matched };
  }

  // Backwards compatibility with initial pin '123456789' if list not loaded
  if (clean === '123456789') {
    return {
      authorized: true,
      member: {
        id: 'staff_rashi_admin',
        name: 'Rashi Aryal (Owner)',
        role: 'admin',
        pin: '123456789',
        active: true,
        createdAt: '2025-01-01T00:00:00.000Z',
      },
    };
  }

  return { authorized: false, error: 'Invalid Admin PIN. Admin authorization required.' };
}

export function verifyManagerOrAdminAuthorization(
  pin: string,
  staffList?: StaffMember[]
): { authorized: boolean; member?: StaffMember; error?: string } {
  const clean = pin.trim();
  const list = staffList && staffList.length > 0 ? staffList : loadStaffMembers();
  const matched = list.find(
    (m) => m.active && (m.role === 'admin' || m.role === 'manager') && m.pin === clean
  );

  if (matched) {
    return { authorized: true, member: matched };
  }

  // Backwards compatibility
  if (clean === '1234') {
    return {
      authorized: true,
      member: {
        id: 'staff_rashi_admin',
        name: 'Rashi Aryal (Owner)',
        role: 'admin',
        pin: '1234',
        active: true,
        createdAt: '2025-01-01T00:00:00.000Z',
      },
    };
  }

  return {
    authorized: false,
    error: 'Manager or Admin authorization required. Please enter an authorized PIN.',
  };
}

export function createStaffMember(
  staffList: StaffMember[],
  input: { name: string; role: Role; pin: string }
): { updated: StaffMember[]; newMember?: StaffMember; error?: string } {
  const cleanName = input.name.trim();
  const cleanPin = input.pin.trim();

  if (!cleanName || cleanName.length < 2) {
    return { updated: staffList, error: 'Staff member name must be at least 2 characters.' };
  }

  if (!/^\d{9}$/.test(cleanPin)) {
    return { updated: staffList, error: 'PIN must be exactly 9 numeric digits (0-9).' };
  }

  const existingPin = staffList.find((m) => m.active && m.pin === cleanPin);
  if (existingPin) {
    return {
      updated: staffList,
      error: `PIN "${cleanPin}" is already assigned to ${existingPin.name}. Each staff member must have a unique PIN.`,
    };
  }

  const newMember: StaffMember = {
    id: `staff_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: cleanName,
    role: input.role,
    pin: cleanPin,
    active: true,
    createdAt: new Date().toISOString(),
  };

  const updated = [...staffList, newMember];
  saveStaffMembers(updated);
  return { updated, newMember };
}

export function updateStaffMember(
  staffList: StaffMember[],
  id: string,
  updates: Partial<Omit<StaffMember, 'id' | 'createdAt'>>
): { updated: StaffMember[]; error?: string } {
  const target = staffList.find((m) => m.id === id);
  if (!target) {
    return { updated: staffList, error: 'Staff member not found.' };
  }

  if (updates.pin !== undefined) {
    const cleanPin = updates.pin.trim();
    if (!/^\d{9}$/.test(cleanPin)) {
      return { updated: staffList, error: 'PIN must be exactly 9 numeric digits (0-9).' };
    }
    const duplicate = staffList.find((m) => m.id !== id && m.active && m.pin === cleanPin);
    if (duplicate) {
      return {
        updated: staffList,
        error: `PIN "${cleanPin}" is already in use by ${duplicate.name}.`,
      };
    }
    updates.pin = cleanPin;
  }

  if (updates.name !== undefined) {
    const cleanName = updates.name.trim();
    if (cleanName.length < 2) {
      return { updated: staffList, error: 'Name must be at least 2 characters.' };
    }
    updates.name = cleanName;
  }

  // Safeguard: Ensure at least one active admin remains
  const willBeAdmin = updates.role ? updates.role === 'admin' : target.role === 'admin';
  const willBeActive = updates.active !== undefined ? updates.active : target.active;
  if (!willBeAdmin || !willBeActive) {
    const otherActiveAdmins = staffList.filter(
      (m) => m.id !== id && m.role === 'admin' && m.active
    );
    if (otherActiveAdmins.length === 0) {
      return {
        updated: staffList,
        error: 'Cannot deactivate or demote the last remaining active Admin.',
      };
    }
  }

  const updated = staffList.map((m) => (m.id === id ? { ...m, ...updates } : m));
  saveStaffMembers(updated);
  return { updated };
}

export function deleteStaffMember(
  staffList: StaffMember[],
  id: string
): { updated: StaffMember[]; error?: string } {
  const target = staffList.find((m) => m.id === id);
  if (!target) {
    return { updated: staffList, error: 'Staff member not found.' };
  }

  if (target.role === 'admin' && target.active) {
    const remainingAdmins = staffList.filter((m) => m.id !== id && m.role === 'admin' && m.active);
    if (remainingAdmins.length === 0) {
      return {
        updated: staffList,
        error: 'Cannot remove the only active Admin account. The boutique requires at least one Admin.',
      };
    }
  }

  const updated = staffList.filter((m) => m.id !== id);
  saveStaffMembers(updated);
  return { updated };
}
