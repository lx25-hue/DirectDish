import React from 'react';

interface DietBadgeProps {
  isVeg: boolean;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function DietBadge({ isVeg, size = 'sm', className = '' }: DietBadgeProps) {
  const containerSize =
    size === 'lg' ? 'w-5 h-5 p-[3px]' : size === 'md' ? 'w-4 h-4 p-[2px]' : 'w-3.5 h-3.5 p-[2px]';
  const dotSize =
    size === 'lg' ? 'w-2.5 h-2.5' : size === 'md' ? 'w-2 h-2' : 'w-1.5 h-1.5';

  if (isVeg) {
    return (
      <span
        role="img"
        title="Vegetarian"
        aria-label="Vegetarian"
        className={`inline-flex items-center justify-center border-2 border-emerald-600 rounded-[4px] bg-white dark:bg-zinc-900 flex-shrink-0 ${containerSize} ${className}`}
      >
        <span className={`rounded-full bg-emerald-600 ${dotSize}`} />
      </span>
    );
  }

  return (
    <span
      role="img"
      title="Non-Vegetarian"
      aria-label="Non-Vegetarian"
      className={`inline-flex items-center justify-center border-2 border-rose-600 rounded-[4px] bg-white dark:bg-zinc-900 flex-shrink-0 ${containerSize} ${className}`}
    >
      <span
        className={`border-l-[3.5px] border-l-transparent border-r-[3.5px] border-r-transparent border-b-[7px] border-b-rose-600`}
      />
    </span>
  );
}
