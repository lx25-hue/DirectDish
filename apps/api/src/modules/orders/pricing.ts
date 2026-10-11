export interface PricingLineItem {
  price: number; // in integer paise
  quantity: number;
}

export interface OrderPricingResult {
  subtotalPaise: number;
  taxPaise: number;
  totalPaise: number;
  taxPercent: number;
}

/**
 * Calculates subtotal, tax, and estimated total in integer paise.
 * All financial values are strictly integers (paise).
 * Tax is computed as `Math.round((subtotalPaise * taxPercent) / 100)`.
 */
export function calculateOrderPricing(
  items: PricingLineItem[],
  taxPercent: number = 0
): OrderPricingResult {
  if (!Array.isArray(items) || items.length === 0) {
    return {
      subtotalPaise: 0,
      taxPaise: 0,
      totalPaise: 0,
      taxPercent: Math.max(0, taxPercent),
    };
  }

  const safeTaxPercent = Math.max(0, Number(taxPercent) || 0);

  let subtotalPaise = 0;
  for (const item of items) {
    const qty = Math.max(1, Math.min(20, Math.floor(Number(item.quantity) || 1)));
    const price = Math.max(0, Math.floor(Number(item.price) || 0));
    subtotalPaise += price * qty;
  }

  const taxPaise = Math.round((subtotalPaise * safeTaxPercent) / 100);
  const totalPaise = subtotalPaise + taxPaise;

  return {
    subtotalPaise,
    taxPaise,
    totalPaise,
    taxPercent: safeTaxPercent,
  };
}
