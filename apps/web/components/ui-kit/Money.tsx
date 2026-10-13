import React from 'react';
import { cn } from '@/lib/utils';

interface MoneyProps {
  /**
   * Amount in paise (integer, e.g. 15000 = ₹150)
   */
  paise?: number;
  /**
   * Or direct amount in Rupees
   */
  rupees?: number;
  /**
   * Alias for paise (common across dashboard pages)
   */
  amount?: number;
  value?: number;
  showDecimals?: boolean;
  className?: string;
  currencySymbol?: string;
}

/**
 * Formats a number using the Indian number system grouping (e.g. 1,50,000.00)
 */
export function formatIndianCurrency(
  rupees: number,
  showDecimals: boolean = false
): string {
  const isNegative = rupees < 0;
  const abs = Math.abs(rupees);
  const integerPart = Math.floor(abs);
  const decimalPart = Math.round((abs - integerPart) * 100);

  const numStr = integerPart.toString();
  let result = '';

  if (numStr.length <= 3) {
    result = numStr;
  } else {
    // Last 3 digits
    const lastThree = numStr.substring(numStr.length - 3);
    const otherNumbers = numStr.substring(0, numStr.length - 3);
    // Group other numbers by 2 digits
    const formattedOthers = otherNumbers.replace(/\B(?=(\d{2})+(?!\d))/g, ',');
    result = formattedOthers + ',' + lastThree;
  }

  if (showDecimals && decimalPart > 0) {
    result += `.${decimalPart.toString().padStart(2, '0')}`;
  } else if (showDecimals) {
    result += '.00';
  }

  return `${isNegative ? '-' : ''}${result}`;
}

export function Money({
  paise,
  rupees,
  amount,
  value,
  showDecimals = false,
  className,
  currencySymbol = '₹',
}: MoneyProps) {
  let actualRupees = 0;
  if (rupees !== undefined) {
    actualRupees = rupees;
  } else if (paise !== undefined) {
    actualRupees = paise / 100;
  } else if (amount !== undefined) {
    actualRupees = amount / 100;
  } else if (value !== undefined) {
    actualRupees = value / 100;
  }

  const formatted = formatIndianCurrency(actualRupees, showDecimals);

  return (
    <span className={cn('font-semibold tabular-nums', className)}>
      <span className="mr-0.5 text-[0.9em] opacity-80">{currencySymbol}</span>
      <span>{formatted}</span>
    </span>
  );
}
