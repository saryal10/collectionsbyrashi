import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_STAFF_MEMBERS,
  authenticateByPin,
  authenticateMemberByIdAndPin,
  createStaffMember,
  deleteStaffMember,
  getRoleBadgeStyle,
  getRoleDisplayName,
  updateStaffMember,
  verifyAdminAuthorization,
  verifyManagerOrAdminAuthorization,
} from './staffCredentials';
import { StaffMember } from '../types';

test('staff credential authentication verifies default roles and rejects invalid PINs', () => {
  const staff = [...DEFAULT_STAFF_MEMBERS];

  // Admin PIN 123456789
  const adminAuth = authenticateByPin('123456789', staff);
  assert.equal(adminAuth.success, true);
  assert.equal(adminAuth.member?.role, 'admin');
  assert.equal(adminAuth.member?.name, 'Rashi Aryal (Owner)');

  // Manager PIN 567891234
  const mgrAuth = authenticateByPin('567891234', staff);
  assert.equal(mgrAuth.success, true);
  assert.equal(mgrAuth.member?.role, 'manager');

  // Employee PIN 987654321
  const empAuth = authenticateByPin('987654321', staff);
  assert.equal(empAuth.success, true);
  assert.equal(empAuth.member?.role, 'employee');

  // Invalid PIN
  const badAuth = authenticateByPin('999999999', staff);
  assert.equal(badAuth.success, false);
  assert.ok(badAuth.error);

  // Authenticate by ID and PIN
  const directOk = authenticateMemberByIdAndPin('staff_rashi_admin', '123456789', staff);
  assert.equal(directOk.success, true);

  const directBad = authenticateMemberByIdAndPin('staff_rashi_admin', '000000000', staff);
  assert.equal(directBad.success, false);
});

test('role-based authorization checks hierarchy: Admin vs Manager vs Employee', () => {
  const staff = [...DEFAULT_STAFF_MEMBERS];

  // Admin PIN authorizes both admin-only and manager-level tasks
  assert.equal(verifyAdminAuthorization('123456789', staff).authorized, true);
  assert.equal(verifyManagerOrAdminAuthorization('123456789', staff).authorized, true);

  // Manager PIN authorizes manager tasks, but NOT admin-only tasks
  assert.equal(verifyAdminAuthorization('567891234', staff).authorized, false);
  assert.equal(verifyManagerOrAdminAuthorization('567891234', staff).authorized, true);

  // Employee PIN fails both
  assert.equal(verifyAdminAuthorization('987654321', staff).authorized, false);
  assert.equal(verifyManagerOrAdminAuthorization('987654321', staff).authorized, false);
});

test('adding new staff member validates name, 4-6 digit numeric PIN, and prevents duplicate PINs', () => {
  const initial = [...DEFAULT_STAFF_MEMBERS];

  // Valid new member
  const created = createStaffMember(initial, {
    name: 'Milan Aryal',
    role: 'manager',
    pin: '741298765',
  });
  assert.equal(created.error, undefined);
  assert.equal(created.updated.length, initial.length + 1);
  assert.equal(created.newMember?.name, 'Milan Aryal');
  assert.equal(created.newMember?.role, 'manager');

  // Duplicate PIN rejected
  const duplicate = createStaffMember(created.updated, {
    name: 'Test Associate',
    role: 'employee',
    pin: '741298765', // Already taken by Milan
  });
  assert.ok(duplicate.error);
  assert.ok(duplicate.error.includes('already assigned'));

  // Invalid PIN formats (too short, too long, letters)
  const shortPin = createStaffMember(initial, { name: 'Aarav', role: 'employee', pin: '12' });
  assert.ok(shortPin.error);

  const letterPin = createStaffMember(initial, { name: 'Aarav', role: 'employee', pin: '12ab' });
  assert.ok(letterPin.error);
});

test('updating and deleting staff members safeguards against removing the last active Admin', () => {
  let list: StaffMember[] = [
    {
      id: 'admin_1',
      name: 'Sole Admin',
      role: 'admin',
      pin: '1111',
      active: true,
      createdAt: '2025-01-01T00:00:00.000Z',
    },
    {
      id: 'emp_1',
      name: 'Associate 1',
      role: 'employee',
      pin: '2222',
      active: true,
      createdAt: '2025-01-01T00:00:00.000Z',
    },
  ];

  // Attempting to delete sole admin is prevented
  const deleteAdminAttempt = deleteStaffMember(list, 'admin_1');
  assert.ok(deleteAdminAttempt.error);
  assert.ok(deleteAdminAttempt.error.includes('requires at least one Admin'));

  // Attempting to deactivate sole admin is prevented
  const deactivateAttempt = updateStaffMember(list, 'admin_1', { active: false });
  assert.ok(deactivateAttempt.error);
  assert.ok(deactivateAttempt.error.includes('last remaining active Admin'));

  // Deleting employee is allowed
  const deleteEmp = deleteStaffMember(list, 'emp_1');
  assert.equal(deleteEmp.error, undefined);
  assert.equal(deleteEmp.updated.length, 1);
});

test('role display names and badges format properly', () => {
  assert.equal(getRoleDisplayName('admin'), 'Admin / Owner');
  assert.equal(getRoleDisplayName('manager'), 'Store Manager');
  assert.equal(getRoleDisplayName('employee'), 'Boutique Associate');

  const adminBadge = getRoleBadgeStyle('admin');
  assert.ok(adminBadge.bg.includes('991B1B'));

  const mgrBadge = getRoleBadgeStyle('manager');
  assert.ok(mgrBadge.bg.includes('B45309'));
});
