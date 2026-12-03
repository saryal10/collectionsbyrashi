import React, { useState } from 'react';
import { KeyRound, ShieldCheck, UserCheck, X } from 'lucide-react';
import { Role, StaffMember, UserSession } from '../types';
import {
  authenticateMemberByIdAndPin,
  getRoleBadgeStyle,
  getRoleDisplayName,
  verifyAdminAuthorization,
} from '../utils/staffCredentials';

interface RoleSwitcherModalProps {
  currentUserId: string;
  staffMembers: StaffMember[];
  onSwitch: (session: UserSession) => void;
  onClose: () => void;
}

export const RoleSwitcherModal: React.FC<RoleSwitcherModalProps> = ({
  currentUserId,
  staffMembers,
  onSwitch,
  onClose,
}) => {
  const activeStaff = staffMembers.filter((m) => m.active);
  const [selectedMemberId, setSelectedMemberId] = useState<string>(
    activeStaff.find((m) => m.id !== currentUserId)?.id ?? activeStaff[0]?.id ?? ''
  );
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');

  const selectedMember = activeStaff.find((m) => m.id === selectedMemberId);

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMember) return;

    // Either the staff member's own PIN, or an Admin PIN can authorize the switch
    const directAuth = authenticateMemberByIdAndPin(selectedMember.id, pin, activeStaff);
    const adminAuth = verifyAdminAuthorization(pin, activeStaff);

    if (directAuth.success || adminAuth.authorized) {
      onSwitch({
        role: selectedMember.role,
        displayName: selectedMember.name,
        userId: selectedMember.id,
      });
      onClose();
    } else {
      setError('Invalid PIN for this team member.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="switch-role-title"
    >
      <div className="w-full max-w-md bg-white border border-[#EAE4DC] rounded-2xl shadow-xl p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#991B1B]/10 text-[#991B1B] flex items-center justify-center">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <h3 id="switch-role-title" className="text-base font-semibold text-[#1C1917]">
                Switch Active Staff Account
              </h3>
              <p className="text-xs text-[#57534E]">
                Collections By Rashi · Lakeville, MN
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close role switcher"
            className="p-1.5 rounded-lg text-[#57534E] hover:bg-[#FAF8F5]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-4 space-y-2">
          <label className="block text-xs font-semibold text-[#1C1917]">
            Select Team Member
          </label>
          <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
            {activeStaff.map((m) => {
              const isSelected = selectedMemberId === m.id;
              const isCurrent = currentUserId === m.id;
              const badge = getRoleBadgeStyle(m.role);

              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setSelectedMemberId(m.id);
                    setPin('');
                    setError('');
                  }}
                  className={`w-full p-2.5 rounded-xl border text-left transition-colors flex items-center justify-between gap-2 ${
                    isSelected
                      ? 'border-[#991B1B] bg-[#991B1B]/5'
                      : 'border-[#EAE4DC] hover:border-[#D6CFC5] bg-white'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-7 h-7 rounded-lg flex items-center justify-center font-bold text-xs shrink-0 ${
                        m.role === 'admin'
                          ? 'bg-[#991B1B] text-white'
                          : m.role === 'manager'
                          ? 'bg-[#B45309] text-white'
                          : 'bg-[#57534E] text-white'
                      }`}
                    >
                      {m.name.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#1C1917] truncate">
                        {m.name} {isCurrent && '(Active)'}
                      </p>
                      <span
                        className={`inline-block px-1.5 py-0.2 rounded text-[10px] font-medium border ${badge.bg} ${badge.text} ${badge.border}`}
                      >
                        {getRoleDisplayName(m.role)}
                      </span>
                    </div>
                  </div>
                  {isSelected && (
                    <span className="w-2 h-2 rounded-full bg-[#991B1B] shrink-0" />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <form onSubmit={handleConfirm} className="mt-4 space-y-3">
          <div>
            <label
              htmlFor="switch-role-pin"
              className="block text-xs font-medium text-[#57534E] mb-1"
            >
              Enter PIN for {selectedMember?.name ?? 'Selected Account'}
            </label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-[#78716C] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="switch-role-pin"
                type="password"
                inputMode="numeric"
                maxLength={6}
                value={pin}
                onChange={(e) => {
                  setError('');
                  setPin(e.target.value.replace(/\D/g, ''));
                }}
                placeholder="Enter 4-6 digit PIN"
                className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-[#EAE4DC] bg-[#FAF8F5] font-mono text-sm tracking-widest focus:outline-none focus:border-[#991B1B] focus:bg-white"
                autoFocus
              />
            </div>
          </div>

          {error && (
            <p role="alert" className="text-xs font-medium text-[#991B1B]">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="py-2 px-3.5 rounded-xl border border-[#EAE4DC] bg-white text-xs font-medium text-[#57534E]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="py-2 px-4 rounded-xl bg-[#991B1B] hover:bg-[#7F1D1D] text-white text-xs font-semibold whitespace-nowrap"
            >
              Verify &amp; Switch
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
