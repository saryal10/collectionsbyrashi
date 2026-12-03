import React, { useState } from 'react';
import { ShieldCheck, UserCheck, X } from 'lucide-react';
import { Role, UserSession } from '../types';
import { verifyRolePin } from '../utils/posLogic';

interface RoleSwitcherModalProps {
  currentRole: Role;
  onSwitch: (session: UserSession) => void;
  onClose: () => void;
}

export const RoleSwitcherModal: React.FC<RoleSwitcherModalProps> = ({
  currentRole,
  onSwitch,
  onClose,
}) => {
  const [targetRole, setTargetRole] = useState<Role>(
    currentRole === 'admin' ? 'employee' : 'admin'
  );
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!verifyRolePin(targetRole, pin)) {
      setError(
        targetRole === 'admin'
          ? 'Invalid Admin PIN (use 1234).'
          : 'Invalid Employee PIN (use 0000).'
      );
      return;
    }

    onSwitch(
      targetRole === 'admin'
        ? { role: 'admin', displayName: 'Rashi (Admin)', userId: 'admin_rashi' }
        : { role: 'employee', displayName: 'Boutique Associate', userId: 'employee_default' }
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="switch-role-title"
    >
      <div className="w-full max-w-md bg-white border border-[#EAE4DC] rounded-xl p-6">
        <div className="flex items-center justify-between">
          <h3 id="switch-role-title" className="text-lg font-semibold text-[#1C1917]">
            Switch Active Role
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close role switcher"
            className="p-1.5 rounded-lg text-[#57534E] hover:bg-[#FAF8F5]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <p className="text-sm text-[#57534E] mt-1">
          Verify PIN to switch between Admin (Rashi) and Employee views.
        </p>

        <div className="grid grid-cols-2 gap-3 mt-4">
          <button
            type="button"
            onClick={() => {
              setTargetRole('admin');
              setPin('');
              setError('');
            }}
            className={`p-3 rounded-lg border text-left transition-colors ${
              targetRole === 'admin'
                ? 'border-[#991B1B] bg-[#991B1B]/5'
                : 'border-[#EAE4DC] hover:border-[#D6CFC5]'
            }`}
          >
            <div className="flex items-center justify-between">
              <ShieldCheck className="w-4 h-4 text-[#991B1B]" />
              <span className="font-mono text-xs text-[#78716C]">1234</span>
            </div>
            <p className="mt-1.5 text-sm font-semibold text-[#1C1917]">Admin (Rashi)</p>
          </button>

          <button
            type="button"
            onClick={() => {
              setTargetRole('employee');
              setPin('');
              setError('');
            }}
            className={`p-3 rounded-lg border text-left transition-colors ${
              targetRole === 'employee'
                ? 'border-[#991B1B] bg-[#991B1B]/5'
                : 'border-[#EAE4DC] hover:border-[#D6CFC5]'
            }`}
          >
            <div className="flex items-center justify-between">
              <UserCheck className="w-4 h-4 text-[#991B1B]" />
              <span className="font-mono text-xs text-[#78716C]">0000</span>
            </div>
            <p className="mt-1.5 text-sm font-semibold text-[#1C1917]">Employee</p>
          </button>
        </div>

        <form onSubmit={handleConfirm} className="mt-4 space-y-3">
          <div>
            <label
              htmlFor="switch-role-pin"
              className="block text-xs font-medium text-[#57534E] mb-1"
            >
              {targetRole === 'admin' ? 'Admin PIN (1234)' : 'Employee PIN (0000)'}
            </label>
            <input
              id="switch-role-pin"
              type="password"
              inputMode="numeric"
              value={pin}
              onChange={(e) => {
                setError('');
                setPin(e.target.value);
              }}
              placeholder="Enter 4-digit PIN"
              className="w-full px-3.5 py-2 rounded-lg border border-[#EAE4DC] bg-[#FAF8F5] font-mono text-sm focus:outline-none focus:border-[#991B1B] focus:bg-white"
              autoFocus
            />
          </div>

          {error && (
            <p role="alert" className="text-xs font-medium text-[#991B1B]">
              {error}
            </p>
          )}

          <div className="flex items-center gap-2 pt-2">
            <button
              type="submit"
              className="flex-1 py-2 px-4 rounded-lg bg-[#991B1B] hover:bg-[#7F1D1D] text-white text-sm font-semibold whitespace-nowrap"
            >
              Switch Role
            </button>
            <button
              type="button"
              onClick={() =>
                onSwitch(
                  targetRole === 'admin'
                    ? { role: 'admin', displayName: 'Rashi (Admin)', userId: 'admin_rashi' }
                    : {
                        role: 'employee',
                        displayName: 'Boutique Associate',
                        userId: 'employee_default',
                      }
                )
              }
              className="py-2 px-3 rounded-lg border border-[#EAE4DC] bg-[#FAF8F5] hover:bg-[#F3EFE9] text-xs font-medium text-[#1C1917] whitespace-nowrap"
            >
              Quick Fill ({targetRole === 'admin' ? '1234' : '0000'})
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
