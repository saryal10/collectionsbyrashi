import React, { useState } from 'react';
import {
  Check,
  Delete,
  KeyRound,
  Lock,
  ShieldCheck,
  User,
  UserCheck,
  Users,
} from 'lucide-react';
import { Role, StaffMember, UserSession } from '../types';
import {
  authenticateByPin,
  authenticateMemberByIdAndPin,
  getRoleBadgeStyle,
  getRoleDisplayName,
  verifyAdminAuthorization,
} from '../utils/staffCredentials';
import { BrandWordmark } from './BrandWordmark';

interface LoginScreenProps {
  onLogin: (session: UserSession) => void;
  staffMembers: StaffMember[];
  onOpenStaffManagement: () => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  onLogin,
  staffMembers,
  onOpenStaffManagement,
}) => {
  const activeStaff = staffMembers.filter((m) => m.active);
  const [selectedMemberId, setSelectedMemberId] = useState<string>('any');
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [isAdminPromptOpen, setIsAdminPromptOpen] = useState(false);
  const [adminPinInput, setAdminPinInput] = useState('');
  const [adminPromptError, setAdminPromptError] = useState('');

  const selectedMember = activeStaff.find((m) => m.id === selectedMemberId);

  const handleDigit = (digit: string) => {
    if (pin.length >= 6) return;
    setError('');
    const next = pin + digit;
    setPin(next);

    // Auto-check when reaching 4-6 digits if it's a match
    if (next.length >= 4) {
      if (selectedMemberId === 'any') {
        const auth = authenticateByPin(next, activeStaff);
        if (auth.success && auth.member) {
          onLogin({
            role: auth.member.role,
            displayName: auth.member.name,
            userId: auth.member.id,
          });
          return;
        }
      } else {
        const auth = authenticateMemberByIdAndPin(selectedMemberId, next, activeStaff);
        if (auth.success && auth.member) {
          onLogin({
            role: auth.member.role,
            displayName: auth.member.name,
            userId: auth.member.id,
          });
          return;
        }
      }
    }
  };

  const handleBackspace = () => {
    setError('');
    setPin((prev) => prev.slice(0, -1));
  };

  const handleClear = () => {
    setError('');
    setPin('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pin.trim()) {
      setError('Please enter your 4-6 digit numeric PIN.');
      return;
    }

    if (selectedMemberId === 'any') {
      const auth = authenticateByPin(pin, activeStaff);
      if (auth.success && auth.member) {
        onLogin({
          role: auth.member.role,
          displayName: auth.member.name,
          userId: auth.member.id,
        });
      } else {
        setError(auth.error ?? 'Invalid PIN. Please try again.');
      }
    } else {
      const auth = authenticateMemberByIdAndPin(selectedMemberId, pin, activeStaff);
      if (auth.success && auth.member) {
        onLogin({
          role: auth.member.role,
          displayName: auth.member.name,
          userId: auth.member.id,
        });
      } else {
        setError(auth.error ?? 'Invalid PIN for selected team member.');
      }
    }
  };

  const handleOpenStaffWithPin = (e: React.FormEvent) => {
    e.preventDefault();
    const res = verifyAdminAuthorization(adminPinInput, staffMembers);
    if (res.authorized) {
      setIsAdminPromptOpen(false);
      setAdminPinInput('');
      setAdminPromptError('');
      onOpenStaffManagement();
    } else {
      setAdminPromptError('Incorrect Admin PIN. Only Admin can manage staff credentials.');
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF8F5] flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-4xl bg-white border border-[#EAE4DC] rounded-2xl shadow-xl overflow-hidden grid md:grid-cols-12">
        {/* Left Boutique Brand Panel */}
        <div className="md:col-span-5 bg-[#291716] text-[#FAF8F5] p-6 sm:p-8 flex flex-col justify-between">
          <div>
            <p className="text-xs tracking-widest uppercase text-[#E7D7C9] mb-3">
              Kathmandu Craft &amp; Apparel
            </p>
            <h1>
              <BrandWordmark variant="hero" />
            </h1>
            <p className="mt-4 text-xs sm:text-sm text-[#D6C7BD] leading-relaxed">
              Point-of-Sale &amp; Inventory Terminal for authentic Nepali Dhaka garments,
              cashmere pashminas, singing bowls, and artisan handicrafts.
            </p>
          </div>

          <div className="mt-8 pt-6 border-t border-white/15 space-y-3 text-xs text-[#E7D7C9]">
            <div className="flex items-center gap-2 font-medium text-white">
              <ShieldCheck className="w-4 h-4 text-[#E7D7C9]" />
              <span>Role-Based Terminal Access</span>
            </div>
            <p className="text-[11px] text-[#D6C7BD] leading-normal">
              Enter your assigned numeric PIN to unlock the POS terminal with your store role
              permissions.
            </p>
            <button
              type="button"
              onClick={() => {
                setAdminPinInput('');
                setAdminPromptError('');
                setIsAdminPromptOpen(true);
              }}
              className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-white hover:text-[#E7D7C9] underline underline-offset-4"
            >
              <Users className="w-3.5 h-3.5" />
              <span>Staff Setup &amp; PIN Management</span>
            </button>
          </div>
        </div>

        {/* Right Role & PIN Entry */}
        <div className="md:col-span-7 p-6 sm:p-8 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-semibold text-[#1C1917]">Terminal Sign In</h2>
                <p className="text-xs sm:text-sm text-[#57534E] mt-0.5">
                  Enter your assigned PIN or tap your profile to sign in.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setAdminPinInput('');
                  setAdminPromptError('');
                  setIsAdminPromptOpen(true);
                }}
                className="hidden sm:inline-flex items-center gap-1.5 py-1.5 px-3 rounded-lg border border-[#EAE4DC] hover:bg-[#FAF8F5] text-xs font-medium text-[#57534E]"
              >
                <KeyRound className="w-3.5 h-3.5 text-[#78716C]" />
                <span>Staff &amp; PINs</span>
              </button>
            </div>

            {/* Staff profile selector tabs */}
            <div className="mt-5">
              <span className="block text-xs font-semibold text-[#57534E] mb-2">
                Select Profile (or enter PIN directly below)
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedMemberId('any');
                    setPin('');
                    setError('');
                  }}
                  className={`p-2.5 rounded-xl border text-left transition-colors flex items-center gap-2 ${
                    selectedMemberId === 'any'
                      ? 'border-[#991B1B] bg-[#991B1B]/5 text-[#1C1917]'
                      : 'border-[#EAE4DC] bg-white text-[#57534E] hover:border-[#D6CFC5]'
                  }`}
                >
                  <div className="w-7 h-7 rounded-lg bg-[#FAF8F5] border border-[#EAE4DC] flex items-center justify-center shrink-0">
                    <User className="w-4 h-4 text-[#78716C]" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold truncate">Any Staff</p>
                    <p className="text-[10px] text-[#78716C]">Auto-detect PIN</p>
                  </div>
                </button>

                {activeStaff.map((m) => {
                  const isSelected = selectedMemberId === m.id;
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
                      className={`p-2.5 rounded-xl border text-left transition-colors flex items-center gap-2 ${
                        isSelected
                          ? 'border-[#991B1B] bg-[#991B1B]/5 text-[#1C1917]'
                          : 'border-[#EAE4DC] bg-white text-[#57534E] hover:border-[#D6CFC5]'
                      }`}
                    >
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
                        <p className="text-xs font-semibold text-[#1C1917] truncate">{m.name}</p>
                        <p className={`text-[10px] font-medium truncate ${badge.text}`}>
                          {getRoleDisplayName(m.role)}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* PIN entry input */}
            <form onSubmit={handleSubmit} className="mt-5">
              <label
                htmlFor="login-pin-input"
                className="block text-xs font-medium text-[#57534E] mb-1.5"
              >
                {selectedMember
                  ? `Enter PIN for ${selectedMember.name} (${getRoleDisplayName(
                      selectedMember.role
                    )})`
                  : 'Enter 4-6 Digit Staff PIN'}
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-[#78716C] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="login-pin-input"
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  value={pin}
                  onChange={(e) => {
                    setError('');
                    setPin(e.target.value.replace(/\D/g, ''));
                  }}
                  placeholder="••••"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#EAE4DC] bg-[#FAF8F5] font-mono text-base tracking-[0.3em] text-[#1C1917] focus:outline-none focus:border-[#991B1B] focus:bg-white transition-colors"
                  autoFocus
                />
              </div>

              {error && (
                <p role="alert" className="mt-2 text-xs font-medium text-[#991B1B]">
                  {error}
                </p>
              )}

              {/* Touch keypad */}
              <div className="grid grid-cols-3 gap-2 mt-4">
                {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => handleDigit(d)}
                    className="py-3 rounded-xl border border-[#EAE4DC] bg-white hover:bg-[#FAF8F5] font-mono text-base font-semibold text-[#1C1917] transition-colors active:scale-95 shadow-xs"
                  >
                    {d}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={handleClear}
                  className="py-3 rounded-xl border border-[#EAE4DC] bg-white hover:bg-[#FAF8F5] text-xs font-semibold text-[#57534E] active:scale-95"
                >
                  Clear
                </button>
                <button
                  type="button"
                  onClick={() => handleDigit('0')}
                  className="py-3 rounded-xl border border-[#EAE4DC] bg-white hover:bg-[#FAF8F5] font-mono text-base font-semibold text-[#1C1917] active:scale-95 shadow-xs"
                >
                  0
                </button>
                <button
                  type="button"
                  onClick={handleBackspace}
                  aria-label="Backspace"
                  className="py-3 rounded-xl border border-[#EAE4DC] bg-white hover:bg-[#FAF8F5] flex items-center justify-center text-[#57534E] active:scale-95"
                >
                  <Delete className="w-5 h-5" />
                </button>
              </div>

              <div className="mt-5">
                <button
                  type="submit"
                  className="w-full py-3 px-4 rounded-xl bg-[#991B1B] hover:bg-[#7F1D1D] text-white text-sm font-semibold transition-colors shadow-sm"
                >
                  Unlock POS Terminal
                </button>
              </div>
            </form>
          </div>

          <div className="mt-4 pt-3 border-t border-[#EAE4DC] text-center">
            <p className="text-[11px] text-[#78716C]">
              Boutique terminal access is strictly authorized per staff member.
            </p>
          </div>
        </div>
      </div>

      {/* Admin Authorization Prompt for opening Staff Management before login */}
      {isAdminPromptOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-prompt-title"
        >
          <div className="w-full max-w-sm bg-white border border-[#EAE4DC] rounded-2xl p-6 shadow-2xl">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#991B1B]/10 text-[#991B1B] flex items-center justify-center shrink-0">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <h3 id="admin-prompt-title" className="text-base font-semibold text-[#1C1917]">
                  Admin Authorization
                </h3>
                <p className="text-xs text-[#57534E]">
                  Enter Admin PIN to manage team credentials.
                </p>
              </div>
            </div>

            <form onSubmit={handleOpenStaffWithPin} className="mt-4 space-y-3">
              <div>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  value={adminPinInput}
                  onChange={(e) => {
                    setAdminPromptError('');
                    setAdminPinInput(e.target.value);
                  }}
                  placeholder="Enter Admin PIN"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#EAE4DC] bg-[#FAF8F5] font-mono text-sm tracking-widest text-[#1C1917] focus:outline-none focus:border-[#991B1B] focus:bg-white"
                  autoFocus
                />
              </div>

              {adminPromptError && (
                <p className="text-xs text-[#991B1B] font-medium">{adminPromptError}</p>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAdminPromptOpen(false)}
                  className="py-2 px-3.5 rounded-xl border border-[#EAE4DC] text-xs font-medium text-[#57534E]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="py-2 px-4 rounded-xl bg-[#991B1B] hover:bg-[#7F1D1D] text-white text-xs font-semibold"
                >
                  Authorize
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
