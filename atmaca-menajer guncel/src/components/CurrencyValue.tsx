import { useState } from 'react';

interface CurrencyValueProps {
  amount?: number | string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
  prefix?: string;
  suffix?: string;
}

const SIZE_CLASSES = {
  xs: 'w-4 h-4',
  sm: 'w-5 h-5',
  md: 'w-6 h-6',
  lg: 'w-7 h-7',
};

export function CurrencyIcon({
  size = 'sm',
  className = '',
}: {
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <span
        aria-hidden="true"
        className={`inline-flex items-center justify-center rounded-full bg-amber-400 text-[#1b1500] font-bold text-[10px] shrink-0 ${SIZE_CLASSES[size]} ${className}`}
      >
        A
      </span>
    );
  }

  return (
    <img
      src="/assets/atmaca-coin.png"
      alt="Atmaca Parası"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`inline-block object-contain shrink-0 select-none ${SIZE_CLASSES[size]} ${className}`}
    />
  );
}

export function CurrencyValue({
  amount,
  size = 'sm',
  className = '',
  prefix = '',
  suffix = '',
}: CurrencyValueProps) {
  return (
    <span className={`inline-flex items-center gap-1.5 tabular-nums ${className}`}>
      {prefix && <span>{prefix}</span>}
      <CurrencyIcon size={size} />
      {amount !== undefined && <span className="font-semibold">{amount}</span>}
      {suffix && <span>{suffix}</span>}
    </span>
  );
}
