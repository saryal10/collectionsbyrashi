import React from 'react';

type WordmarkVariant = 'navbar' | 'hero' | 'receipt' | 'label' | 'report' | 'compact';

interface BrandWordmarkProps {
  variant?: WordmarkVariant;
  className?: string;
}

export const BrandWordmark: React.FC<BrandWordmarkProps> = ({
  variant = 'navbar',
  className = '',
}) => {
  if (variant === 'hero') {
    return (
      <span className={`inline-block ${className}`}>
        <span
          className="block text-[2.45rem] sm:text-[2.85rem] leading-[1.08] font-semibold tracking-[0.02em] text-white"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          Collections{' '}
          <span
            className="italic font-normal text-[#F5C67A] mx-0.5 text-[2.65rem] sm:text-[3.05rem]"
            style={{ fontFamily: 'var(--font-script)' }}
          >
            By
          </span>{' '}
          Rashi
        </span>
        <span className="mt-2.5 flex items-center gap-2 text-[#E7D7C9]/90">
          <span className="h-px w-8 bg-gradient-to-r from-[#D97706] to-transparent" aria-hidden="true" />
          <span className="text-[11px] tracking-[0.22em] uppercase text-[#F5C67A] font-medium">
            &#10022; Lakeville, MN &#10022;
          </span>
          <span className="h-px flex-1 bg-gradient-to-r from-[#D97706]/50 to-transparent" aria-hidden="true" />
        </span>
      </span>
    );
  }

  if (variant === 'receipt') {
    return (
      <span className={`inline-flex flex-col items-center ${className}`}>
        <span
          className="text-[1.75rem] leading-tight font-semibold tracking-[0.02em] text-[#1C1917]"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          Collections{' '}
          <span
            className="italic font-normal text-[#991B1B] mx-0.5 text-[2rem]"
            style={{ fontFamily: 'var(--font-script)' }}
          >
            By
          </span>{' '}
          Rashi
        </span>
        <span className="mt-0.5 flex items-center gap-2 text-[10px] tracking-[0.2em] uppercase text-[#B45309] font-semibold">
          <span className="w-5 h-px bg-[#D6CFC5]" aria-hidden="true" />
          <span>&#10022; Lakeville, MN &#10022;</span>
          <span className="w-5 h-px bg-[#D6CFC5]" aria-hidden="true" />
        </span>
      </span>
    );
  }

  if (variant === 'label') {
    return (
      <span className={`inline-flex flex-col items-center ${className}`}>
        <span
          className="text-lg leading-tight font-semibold tracking-[0.02em] text-[#991B1B]"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          Collections{' '}
          <span
            className="italic font-normal text-[#B45309] mx-0.5 text-[1.3rem]"
            style={{ fontFamily: 'var(--font-script)' }}
          >
            By
          </span>{' '}
          Rashi
        </span>
        <span className="text-[10px] tracking-[0.18em] uppercase text-[#57534E] font-medium">
          Lakeville, MN
        </span>
      </span>
    );
  }

  if (variant === 'report') {
    return (
      <span
        className={`inline-flex flex-wrap items-baseline gap-x-2 ${className}`}
        style={{ fontFamily: 'var(--font-display)' }}
      >
        <span className="text-2xl sm:text-[1.75rem] leading-tight font-semibold tracking-[0.02em] text-[#1C1917]">
          <span className="text-[#991B1B] mr-1.5" aria-hidden="true">
            &#10022;
          </span>
          Collections{' '}
          <span
            className="italic font-normal text-[#991B1B] mx-0.5 text-[2rem]"
            style={{ fontFamily: 'var(--font-script)' }}
          >
            By
          </span>{' '}
          Rashi
        </span>
        <span
          className="text-xs tracking-[0.16em] uppercase text-[#78716C] font-medium"
          style={{ fontFamily: 'var(--font-sans)' }}
        >
          | Lakeville, MN
        </span>
      </span>
    );
  }

  if (variant === 'compact') {
    return (
      <span
        className={`inline-block font-semibold tracking-[0.02em] ${className}`}
        style={{ fontFamily: 'var(--font-display)' }}
      >
        Collections{' '}
        <span
          className="italic font-normal text-[#991B1B]"
          style={{ fontFamily: 'var(--font-script)' }}
        >
          By
        </span>{' '}
        Rashi <span className="text-xs font-normal text-[#57534E]">· Lakeville, MN</span>
      </span>
    );
  }

  // Default: 'navbar'
  return (
    <span className={`inline-flex flex-col sm:flex-row sm:items-baseline sm:gap-1.5 whitespace-nowrap text-left ${className}`}>
      <span className="inline-flex items-baseline gap-1.5">
        <span className="text-[#991B1B] text-xs self-center" aria-hidden="true">
          &#10022;
        </span>
        <span
          className="text-lg sm:text-[1.55rem] leading-none font-semibold tracking-[0.02em] text-[#1C1917]"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          Collections{' '}
          <span
            className="italic font-normal text-[#991B1B] mx-0.5 text-[1.25rem] sm:text-[1.8rem]"
            style={{ fontFamily: 'var(--font-script)' }}
          >
            By
          </span>{' '}
          Rashi
        </span>
      </span>
      <span className="pl-4 sm:pl-0 text-[9px] sm:text-[11px] leading-none tracking-[0.14em] uppercase text-[#78716C] font-medium">
        <span className="hidden sm:inline">| </span>Lakeville, MN
      </span>
    </span>
  );
};
