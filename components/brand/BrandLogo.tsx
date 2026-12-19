import React from 'react';

interface BrandEmblemProps {
  variant?: 'dark-on-cream' | 'light-on-dark';
  size?: number;
  className?: string;
}

/**
 * Faithful vector emblem recreated from the uploaded Perii Chillies signage photo:
 * open circular ring, lower-left chilli-leaf sprig, and PERII (swash R) / CHILLIES typography.
 */
export function BrandEmblem({
  variant = 'dark-on-cream',
  size = 56,
  className = '',
}: BrandEmblemProps) {
  const isLight = variant === 'light-on-dark';
  const ink = isLight ? '#FFFCF7' : '#211916';
  const bgFill = isLight ? '#211916' : 'none';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 240 240"
      aria-hidden="true"
      className={className}
    >
      {isLight && <circle cx="120" cy="120" r="116" fill={bgFill} />}
      <path
        d="M 21 106 A 100 100 0 1 1 112 219"
        fill="none"
        stroke={ink}
        strokeWidth="4.2"
        strokeLinecap="round"
      />
      <g
        fill="#B82227"
        stroke="#B82227"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path
          d="M 106 218 C 72 208 42 180 28 136"
          fill="none"
          strokeWidth="3.6"
        />
        <path d="M 96 214 C 85 225 70 227 59 221 C 72 212 83 210 96 214 Z" />
        <path d="M 73 198 C 58 206 43 203 34 194 C 48 189 61 190 73 198 Z" />
        <path d="M 52 178 C 35 181 22 172 16 160 C 31 159 43 166 52 178 Z" />
        <path d="M 36 156 C 21 154 12 142 10 128 C 23 132 31 142 36 156 Z" />
        <path d="M 86 205 C 83 192 88 179 98 172 C 97 186 93 197 86 205 Z" />
        <path d="M 65 188 C 60 174 64 159 73 151 C 74 166 71 178 65 188 Z" />
        <path d="M 45 166 C 42 152 46 138 54 130 C 55 144 52 156 45 166 Z" />
        <path d="M 28 136 C 24 123 26 111 33 103 C 35 114 33 126 28 136 Z" />
      </g>
      <g fill={ink} textAnchor="middle">
        <text
          x="120"
          y="123"
          fontFamily="var(--font-serif-brand), Georgia, 'Times New Roman', serif"
          fontSize="45"
          fontWeight="700"
          letterSpacing="1.5"
        >
          PERII
        </text>
        <path
          d="M 129 122 C 138 134 157 136 173 128"
          fill="none"
          stroke={ink}
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <line
          x1="158"
          y1="127"
          x2="177"
          y2="127"
          stroke={ink}
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <text
          x="121"
          y="163"
          fontFamily="var(--font-serif-brand), Georgia, 'Times New Roman', serif"
          fontSize="25"
          fontWeight="600"
          letterSpacing="2.2"
        >
          CHILLIES
        </text>
      </g>
    </svg>
  );
}

interface BrandLockupProps {
  variant?: 'dark-on-cream' | 'light-on-dark';
  compact?: boolean;
}

export function BrandLockup({
  variant = 'dark-on-cream',
  compact = false,
}: BrandLockupProps) {
  const isLight = variant === 'light-on-dark';

  return (
    <span className="inline-flex items-center gap-2.5">
      <BrandEmblem
        variant={isLight ? 'light-on-dark' : 'dark-on-cream'}
        size={compact ? 42 : 52}
        className="shrink-0"
      />
      <span className="flex flex-col leading-none">
        <span
          className={`font-serif-brand text-lg font-bold tracking-wide sm:text-xl ${
            isLight ? 'text-warm-white' : 'text-charcoal'
          }`}
        >
          PERII{' '}
          <span className={isLight ? 'text-[#F58C80]' : 'text-chilli'}>
            CHILLIES
          </span>
        </span>
        <span
          className={`mt-1 text-[10px] font-semibold tracking-[0.2em] uppercase ${
            isLight ? 'text-cream/75' : 'text-muted'
          }`}
        >
          Ashiyana · Lucknow
        </span>
      </span>
    </span>
  );
}

export function ChilliAccent({ className = 'h-7 w-7' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      aria-hidden="true"
      className={className}
      fill="none"
    >
      <path
        d="M36 19c8 3 12 0 17-5 1 13-9 28-23 34-10 4-19 3-25 1 13-4 24-14 31-30Z"
        stroke="#B82227"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <path
        d="M53 14c0-5-3-8-8-10"
        stroke="#47603D"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <path
        d="M52 24l6-3M54 31l7 1M47 18l4-5"
        stroke="#EF692C"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}
