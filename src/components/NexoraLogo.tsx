import { useId } from 'react';

interface NexoraLogoProps {
  size?: number;
  className?: string;
}

export function NexoraLogo({ size = 32, className = '' }: NexoraLogoProps) {
  const uid = useId().replace(/:/g, '');
  const goldGradId = `nexoraGoldGrad-${uid}`;
  const innerGradId = `nexoraInnerGrad-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={goldGradId} x1="4" y1="4" x2="36" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="var(--nx-gold-soft)" />
          <stop offset="55%" stopColor="var(--nx-gold)" />
          <stop offset="100%" stopColor="var(--nx-heading)" />
        </linearGradient>
        <linearGradient id={innerGradId} x1="10" y1="10" x2="30" y2="30" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="var(--nx-text)" stopOpacity="0.9" />
          <stop offset="100%" stopColor="var(--nx-gold)" stopOpacity="0.85" />
        </linearGradient>
      </defs>
      <rect
        x="2"
        y="2"
        width="36"
        height="36"
        rx="10"
        fill="var(--nx-surface)"
        stroke={`url(#${goldGradId})`}
        strokeWidth="1.5"
      />
      <path
        d="M12 27.5V12.5L20 20.5L28 12.5V27.5"
        stroke={`url(#${goldGradId})`}
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M12 12.5L28 27.5"
        stroke={`url(#${innerGradId})`}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeOpacity="0.65"
      />
      <circle cx="12" cy="12.5" r="2" fill="var(--nx-heading)" />
      <circle cx="28" cy="12.5" r="2" fill="var(--nx-heading)" />
      <circle cx="20" cy="20.5" r="2.2" fill="var(--nx-text)" />
      <circle cx="12" cy="27.5" r="2" fill="var(--nx-gold)" />
      <circle cx="28" cy="27.5" r="2" fill="var(--nx-gold)" />
    </svg>
  );
}
