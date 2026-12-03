import React, { useState } from 'react';
import { Delete, KeyRound, ShieldCheck, UserCheck } from 'lucide-react';
import { Role, UserSession } from '../types';
import { verifyRolePin } from '../utils/posLogic';
import { BrandWordmark } from './BrandWordmark';

interface LoginScreenProps {
  onLogin: (session: UserSession) => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ onLogin }) => {
  const [selectedRole, setSelectedRole] = useState<Role>('admin');
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');

  const handleDigit = (digit: string) => {
    if (pin.length >= 6) return;
    setError('');
    const next = pin + digit;
    setPin(next);
    if (next.length === 4 && verifyRolePin(selectedRole, next)) {
      submitSession(selectedRole, next);
    }
  };

  const handleBackspace = () => {
    setError('');
    setPin((prev) => prev.slice(0, -1));
  };

  const submitSession = (role: Role, pinToTest: string) => {
    if (!verifyRolePin(role, pinToTest)) {
      setError(
        role === 'admin'
          ? 'Incorrect Admin PIN. Hint: 1234'
          : 'Incorrect Employee PIN. Hint: 0000'
      );
      return;
    }

    onLogin(
      role === 'admin'
        ? { role: 'admin', displayName: 'Rashi (Admin)', userId: 'admin_rashi' }
        : { role: 'employee', displayName: 'Boutique Associate', userId: 'employee_default' }
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitSession(selectedRole, pin);
  };

  const selectRole = (role: Role) => {
    setSelectedRole(role);
    setPin('');
    setError('');
  };

  return (
    <div className="min-h-screen bg-[#FAF8F5] flex items-center justify-center p-6">
      <div className="w-full max-w-4xl bg-white border border-[#EAE4DC] rounded-xl overflow-hidden grid md:grid-cols-12">
        {/* Left Boutique Brand Panel */}
        <div className="md:col-span-5 bg-[#291716] text-[#FAF8F5] p-8 flex flex-col justify-between">
          <div>
            <p className="text-xs tracking-widest uppercase text-[#E7D7C9] mb-3">
              Kathmandu Craft &amp; Apparel
            </p>
            <h1>
              <BrandWordmark variant="hero" />
            </h1>
            <p className="mt-4 text-sm text-[#D6C7BD] leading-relaxed">
              Point-of-Sale &amp; Inventory Terminal for authentic Nepali Dhaka garments,
              cashmere pashminas, singing bowls, and artisan handicrafts.
            </p>
          </div>

          <div className="mt-8 pt-6 border-t border-white/15 space-y-2 text-xs text-[#E7D7C9]">
            <p className="font-medium text-white">Quick Test Credentials</p>
            <p className="font-mono tabular-nums">Admin (Rashi) PIN: 1234</p>
            <p className="font-mono tabular-nums">Employee PIN: 0000</p>
          </div>
        </div>

        {/* Right Role & PIN Entry */}
        <div className="md:col-span-7 p-8">
          <h2 className="text-xl font-semibold text-[#1C1917]">Sign In to Terminal</h2>
          <p className="text-sm text-[#57534E] mt-1">
            Select your role and enter your 4-digit PIN to continue.
          </p>

          <div className="grid grid-cols-2 gap-3 mt-5" role="radiogroup" aria-label="Select Role">
            <button
              type="button"
              onClick={() => selectRole('admin')}
              className={`p-3.5 rounded-lg border text-left transition-colors ${
                selectedRole === 'admin'
                  ? 'border-[#991B1B] bg-[#991B1B]/5 text-[#1C1917]'
                  : 'border-[#EAE4DC] bg-white text-[#57534E] hover:border-[#D6CFC5]'
              }`}
            >
              <div className="flex items-center justify-between">
                <ShieldCheck
                  className={`w-5 h-5 ${
                    selectedRole === 'admin' ? 'text-[#991B1B]' : 'text-[#78716C]'
                  }`}
                />
                <span className="font-mono text-xs text-[#78716C]">PIN 1234</span>
              </div>
              <p className="mt-2 font-semibold text-sm text-[#1C1917]">Admin (Rashi)</p>
              <p className="text-xs text-[#57534E] mt-0.5">Full cost, profit &amp; stock control</p>
            </button>

            <button
              type="button"
              onClick={() => selectRole('employee')}
              className={`p-3.5 rounded-lg border text-left transition-colors ${
                selectedRole === 'employee'
                  ? 'border-[#991B1B] bg-[#991B1B]/5 text-[#1C1917]'
                  : 'border-[#EAE4DC] bg-white text-[#57534E] hover:border-[#D6CFC5]'
              }`}
            >
              <div className="flex items-center justify-between">
                <UserCheck
                  className={`w-5 h-5 ${
                    selectedRole === 'employee' ? 'text-[#991B1B]' : 'text-[#78716C]'
                  }`}
                />
                <span className="font-mono text-xs text-[#78716C]">PIN 0000</span>
              </div>
              <p className="mt-2 font-semibold text-sm text-[#1C1917]">Employee</p>
              <p className="text-xs text-[#57534E] mt-0.5">POS checkout &amp; personal totals</p>
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-6">
            <label
              htmlFor="login-pin-input"
              className="block text-xs font-medium text-[#57534E] mb-1.5"
            >
              Enter {selectedRole === 'admin' ? 'Admin (Rashi)' : 'Employee'} PIN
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
                  setPin(e.target.value);
                }}
                placeholder={selectedRole === 'admin' ? 'Enter 1234' : 'Enter 0000'}
                className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-[#EAE4DC] bg-[#FAF8F5] font-mono text-base tracking-[0.25em] text-[#1C1917] focus:outline-none focus:border-[#991B1B] focus:bg-white"
                autoFocus
              />
            </div>

            {error && (
              <p role="alert" className="mt-2 text-xs font-medium text-[#991B1B]">
                {error}
              </p>
            )}

            {/* Touch-friendly keypad */}
            <div className="grid grid-cols-3 gap-2 mt-4">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => handleDigit(d)}
                  className="py-2.5 rounded-lg border border-[#EAE4DC] bg-white hover:bg-[#FAF8F5] font-mono text-sm font-medium text-[#1C1917] transition-colors"
                >
                  {d}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setPin('');
                  setError('');
                }}
                className="py-2.5 rounded-lg border border-[#EAE4DC] bg-white hover:bg-[#FAF8F5] text-xs font-medium text-[#57534E]"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={() => handleDigit('0')}
                className="py-2.5 rounded-lg border border-[#EAE4DC] bg-white hover:bg-[#FAF8F5] font-mono text-sm font-medium text-[#1C1917]"
              >
                0
              </button>
              <button
                type="button"
                onClick={handleBackspace}
                aria-label="Backspace"
                className="py-2.5 rounded-lg border border-[#EAE4DC] bg-white hover:bg-[#FAF8F5] flex items-center justify-center text-[#57534E]"
              >
                <Delete className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-5 flex items-center gap-3">
              <button
                type="submit"
                className="flex-1 py-2.5 px-4 rounded-lg bg-[#991B1B] hover:bg-[#7F1D1D] text-white text-sm font-semibold transition-colors whitespace-nowrap"
              >
                Unlock Terminal
              </button>
              <button
                type="button"
                onClick={() =>
                  submitSession(selectedRole, selectedRole === 'admin' ? '1234' : '0000')
                }
                className="py-2.5 px-4 rounded-lg border border-[#EAE4DC] bg-[#FAF8F5] hover:bg-[#F3EFE9] text-[#1C1917] text-sm font-medium transition-colors whitespace-nowrap"
              >
                Quick Test ({selectedRole === 'admin' ? '1234' : '0000'})
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
