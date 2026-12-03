import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Plus,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { Role, StaffMember } from '../types';
import {
  createStaffMember,
  deleteStaffMember,
  getRoleBadgeStyle,
  getRoleDisplayName,
  updateStaffMember,
} from '../utils/staffCredentials';

interface StaffManagementModalProps {
  staffMembers: StaffMember[];
  onUpdateStaffList: (updated: StaffMember[]) => void;
  onClose: () => void;
}

export const StaffManagementModal: React.FC<StaffManagementModalProps> = ({
  staffMembers,
  onUpdateStaffList,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<'roster' | 'add'>('roster');

  // New staff form state
  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState<Role>('employee');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [showNewPin, setShowNewPin] = useState(false);

  // Edit PIN inline state
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [editPinValue, setEditPinValue] = useState('');
  const [showPinsMap, setShowPinsMap] = useState<Record<string, boolean>>({});

  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const toggleShowPin = (id: string) => {
    setShowPinsMap((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleCreateMember = (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);

    if (newPin !== confirmPin) {
      setMessage({ type: 'error', text: 'PINs do not match. Please re-enter identical 4-6 digit PINs.' });
      return;
    }

    const res = createStaffMember(staffMembers, {
      name: newName,
      role: newRole,
      pin: newPin,
    });

    if (res.error) {
      setMessage({ type: 'error', text: res.error });
      return;
    }

    onUpdateStaffList(res.updated);
    setMessage({
      type: 'success',
      text: `Successfully added ${res.newMember?.name} (${getRoleDisplayName(
        res.newMember?.role ?? 'employee'
      )}) with custom PIN.`,
    });
    setNewName('');
    setNewPin('');
    setConfirmPin('');
    setActiveTab('roster');
  };

  const handleUpdatePin = (id: string) => {
    setMessage(null);
    const res = updateStaffMember(staffMembers, id, { pin: editPinValue });
    if (res.error) {
      setMessage({ type: 'error', text: res.error });
      return;
    }
    onUpdateStaffList(res.updated);
    setMessage({ type: 'success', text: 'Staff PIN updated successfully.' });
    setEditingMemberId(null);
    setEditPinValue('');
  };

  const handleToggleActive = (member: StaffMember) => {
    setMessage(null);
    const res = updateStaffMember(staffMembers, member.id, { active: !member.active });
    if (res.error) {
      setMessage({ type: 'error', text: res.error });
      return;
    }
    onUpdateStaffList(res.updated);
    setMessage({
      type: 'success',
      text: `${member.name} marked as ${!member.active ? 'Active' : 'Inactive'}.`,
    });
  };

  const handleDeleteMember = (member: StaffMember) => {
    if (!window.confirm(`Are you sure you want to remove staff credential for ${member.name}?`)) {
      return;
    }
    setMessage(null);
    const res = deleteStaffMember(staffMembers, member.id);
    if (res.error) {
      setMessage({ type: 'error', text: res.error });
      return;
    }
    onUpdateStaffList(res.updated);
    setMessage({ type: 'success', text: `Removed credential for ${member.name}.` });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="staff-management-title"
    >
      <div className="w-full max-w-2xl bg-white border border-[#EAE4DC] rounded-2xl shadow-xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="p-5 border-b border-[#EAE4DC] bg-[#FAF8F5] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#291716] text-[#FAF8F5] flex items-center justify-center">
              <KeyRound className="w-5 h-5 text-[#E7D7C9]" />
            </div>
            <div>
              <h3 id="staff-management-title" className="text-base font-semibold text-[#1C1917]">
                Staff &amp; Role-Based PIN Credentials
              </h3>
              <p className="text-xs text-[#57534E]">
                Collections By Rashi · Lakeville, MN
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-[#57534E] hover:bg-[#EAE4DC]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab switchers */}
        <div className="px-5 pt-3 border-b border-[#EAE4DC] flex items-center gap-4 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setActiveTab('roster')}
            className={`pb-3 border-b-2 flex items-center gap-1.5 transition-colors ${
              activeTab === 'roster'
                ? 'border-[#991B1B] text-[#991B1B]'
                : 'border-transparent text-[#78716C] hover:text-[#1C1917]'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Active Team Roster ({staffMembers.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('add')}
            className={`pb-3 border-b-2 flex items-center gap-1.5 transition-colors ${
              activeTab === 'add'
                ? 'border-[#991B1B] text-[#991B1B]'
                : 'border-transparent text-[#78716C] hover:text-[#1C1917]'
            }`}
          >
            <UserPlus className="w-4 h-4" />
            <span>Add New Team Member</span>
          </button>
        </div>

        {/* Alert message */}
        {message && (
          <div
            className={`mx-5 mt-4 p-3 rounded-lg flex items-center gap-2 text-xs font-medium ${
              message.type === 'success'
                ? 'bg-[#16A34A]/10 text-[#15803D] border border-[#16A34A]/30'
                : 'bg-[#991B1B]/10 text-[#991B1B] border border-[#991B1B]/30'
            }`}
          >
            {message.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{message.text}</span>
          </div>
        )}

        {/* Modal body */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          {activeTab === 'roster' ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs text-[#57534E]">
                  Staff members sign in using their unique 4-6 digit numeric PIN.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('add')}
                  className="inline-flex items-center gap-1 py-1.5 px-2.5 rounded-lg bg-[#991B1B] hover:bg-[#7F1D1D] text-white text-xs font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Member</span>
                </button>
              </div>

              <div className="divide-y divide-[#EAE4DC] border border-[#EAE4DC] rounded-xl overflow-hidden bg-white">
                {staffMembers.map((member) => {
                  const badge = getRoleBadgeStyle(member.role);
                  const isEditingPin = editingMemberId === member.id;
                  const isVisiblePin = showPinsMap[member.id];

                  return (
                    <div
                      key={member.id}
                      className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        !member.active ? 'bg-[#FAF8F5] opacity-60' : 'bg-white'
                      }`}
                    >
                      <div className="flex items-start sm:items-center gap-3">
                        <div
                          className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${
                            member.role === 'admin'
                              ? 'bg-[#991B1B] text-white'
                              : member.role === 'manager'
                              ? 'bg-[#B45309] text-white'
                              : 'bg-[#57534E] text-white'
                          }`}
                        >
                          {member.name.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-semibold text-[#1C1917]">
                              {member.name}
                            </span>
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium border ${badge.bg} ${badge.text} ${badge.border}`}
                            >
                              {getRoleDisplayName(member.role)}
                            </span>
                            {!member.active && (
                              <span className="text-[10px] uppercase tracking-wider font-semibold px-1.5 py-0.5 rounded bg-gray-200 text-gray-700">
                                Inactive
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-3 mt-1 text-xs text-[#78716C]">
                            <div className="flex items-center gap-1">
                              <span className="font-mono">
                                PIN:{' '}
                                {isVisiblePin ? (
                                  <span className="font-bold text-[#1C1917] tracking-wider">
                                    {member.pin}
                                  </span>
                                ) : (
                                  '••••'
                                )}
                              </span>
                              <button
                                type="button"
                                onClick={() => toggleShowPin(member.id)}
                                aria-label={isVisiblePin ? 'Hide PIN' : 'Show PIN'}
                                className="p-0.5 text-[#78716C] hover:text-[#1C1917]"
                              >
                                {isVisiblePin ? (
                                  <EyeOff className="w-3.5 h-3.5" />
                                ) : (
                                  <Eye className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </div>
                            <span>·</span>
                            <span>Added {new Date(member.createdAt).toLocaleDateString()}</span>
                          </div>
                        </div>
                      </div>

                      {/* Right controls */}
                      <div className="flex items-center gap-2 self-end sm:self-center">
                        {isEditingPin ? (
                          <div className="flex items-center gap-1.5">
                            <input
                              type="password"
                              inputMode="numeric"
                              maxLength={6}
                              value={editPinValue}
                              onChange={(e) => setEditPinValue(e.target.value)}
                              placeholder="New PIN"
                              className="w-24 px-2 py-1 rounded border border-[#EAE4DC] font-mono text-xs"
                              autoFocus
                            />
                            <button
                              type="button"
                              onClick={() => handleUpdatePin(member.id)}
                              className="py-1 px-2 rounded bg-[#991B1B] text-white text-xs font-semibold"
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingMemberId(null);
                                setEditPinValue('');
                              }}
                              className="py-1 px-2 rounded border border-[#EAE4DC] bg-white text-xs"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingMemberId(member.id);
                                setEditPinValue(member.pin);
                              }}
                              className="py-1 px-2.5 rounded-lg border border-[#EAE4DC] hover:bg-[#FAF8F5] text-xs font-medium text-[#57534E]"
                            >
                              Change PIN
                            </button>

                            <button
                              type="button"
                              onClick={() => handleToggleActive(member)}
                              className={`py-1 px-2.5 rounded-lg border text-xs font-medium ${
                                member.active
                                  ? 'border-[#EAE4DC] hover:bg-[#FAF8F5] text-[#78716C]'
                                  : 'border-[#16A34A]/30 bg-[#16A34A]/10 text-[#15803D]'
                              }`}
                            >
                              {member.active ? 'Deactivate' : 'Activate'}
                            </button>

                            <button
                              type="button"
                              onClick={() => handleDeleteMember(member)}
                              aria-label={`Delete ${member.name}`}
                              className="p-1.5 rounded-lg text-[#78716C] hover:text-[#991B1B] hover:bg-[#991B1B]/10"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Roles summary card */}
              <div className="p-4 rounded-xl bg-[#FAF8F5] border border-[#EAE4DC] space-y-2 text-xs text-[#57534E]">
                <p className="font-semibold text-[#1C1917] flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[#991B1B]" />
                  <span>Role Permissions Reference</span>
                </p>
                <ul className="space-y-1.5 list-disc list-inside">
                  <li>
                    <strong className="text-[#1C1917]">Admin / Owner (Rashi):</strong> Full cost
                    prices &amp; profit margins, add/remove staff credentials, link Google Sheets,
                    authorize price overrides, and manage store settings.
                  </li>
                  <li>
                    <strong className="text-[#1C1917]">Store Manager:</strong> Full POS access,
                    inventory stock adjustments, authorize price overrides, view daily revenue.
                    Cannot remove Admins or unlink primary cloud accounts.
                  </li>
                  <li>
                    <strong className="text-[#1C1917]">Boutique Associate:</strong> Register
                    checkout, barcode scans, receipts, customer payments (Cash, Zelle, Venmo, etc.).
                    Price overrides and wholesale cost prices require Manager/Admin approval.
                  </li>
                </ul>
              </div>
            </div>
          ) : (
            <form onSubmit={handleCreateMember} className="space-y-4">
              <div>
                <label
                  htmlFor="staff-name-input"
                  className="block text-xs font-semibold text-[#1C1917] mb-1"
                >
                  Staff Full Name
                </label>
                <input
                  id="staff-name-input"
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Priya Sharma or Milan Aryal"
                  className="w-full px-3.5 py-2 rounded-lg border border-[#EAE4DC] bg-[#FAF8F5] text-sm text-[#1C1917] focus:outline-none focus:border-[#991B1B] focus:bg-white"
                  autoFocus
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1C1917] mb-2">
                  Select Role &amp; Permissions Level
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {(
                    [
                      {
                        role: 'admin' as Role,
                        title: 'Admin / Owner',
                        desc: 'Full cost, profit, staff & cloud control',
                      },
                      {
                        role: 'manager' as Role,
                        title: 'Store Manager',
                        desc: 'POS, stock updates & price override power',
                      },
                      {
                        role: 'employee' as Role,
                        title: 'Boutique Associate',
                        desc: 'Frontline checkout, scans & receipts',
                      },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.role}
                      type="button"
                      onClick={() => setNewRole(opt.role)}
                      className={`p-3 rounded-xl border text-left transition-colors ${
                        newRole === opt.role
                          ? 'border-[#991B1B] bg-[#991B1B]/5 ring-1 ring-[#991B1B]'
                          : 'border-[#EAE4DC] bg-white hover:border-[#D6CFC5]'
                      }`}
                    >
                      <p className="font-semibold text-xs text-[#1C1917]">{opt.title}</p>
                      <p className="text-[11px] text-[#57534E] mt-1 leading-snug">{opt.desc}</p>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label
                      htmlFor="staff-pin-input"
                      className="text-xs font-semibold text-[#1C1917]"
                    >
                      9-Digit Numeric PIN
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowNewPin((prev) => !prev)}
                      className="text-[11px] text-[#78716C] hover:text-[#1C1917] inline-flex items-center gap-1"
                    >
                      {showNewPin ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                      <span>{showNewPin ? 'Hide' : 'Show'}</span>
                    </button>
                  </div>
                  <input
                    id="staff-pin-input"
                    type={showNewPin ? 'text' : 'password'}
                    inputMode="numeric"
                    maxLength={9}
                    required
                    value={newPin}
                    onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 9))}
                    placeholder="e.g. 123456789"
                    className="w-full px-3.5 py-2 rounded-lg border border-[#EAE4DC] bg-[#FAF8F5] font-mono text-sm tracking-widest text-[#1C1917] focus:outline-none focus:border-[#991B1B] focus:bg-white"
                  />
                </div>

                <div>
                  <label
                    htmlFor="staff-confirm-pin"
                    className="block text-xs font-semibold text-[#1C1917] mb-1"
                  >
                    Confirm 9-Digit PIN
                  </label>
                  <input
                    id="staff-confirm-pin"
                    type={showNewPin ? 'text' : 'password'}
                    inputMode="numeric"
                    maxLength={9}
                    required
                    value={confirmPin}
                    onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 9))}
                    placeholder="Repeat 9-digit PIN"
                    className="w-full px-3.5 py-2 rounded-lg border border-[#EAE4DC] bg-[#FAF8F5] font-mono text-sm tracking-widest text-[#1C1917] focus:outline-none focus:border-[#991B1B] focus:bg-white"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setActiveTab('roster')}
                  className="py-2 px-4 rounded-lg border border-[#EAE4DC] bg-white hover:bg-[#FAF8F5] text-xs font-medium text-[#57534E]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="py-2 px-5 rounded-lg bg-[#991B1B] hover:bg-[#7F1D1D] text-white text-xs font-semibold"
                >
                  Save Team Member
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
