import assert from 'assert';
import { calculateOrderPricing, PricingLineItem } from '../../src/modules/orders/pricing';

export function runPricingUnitTests() {
  console.log('🧪 [Unit] Testing Price & Tax Calculation...');

  // 1. Single item, zero tax
  {
    const items: PricingLineItem[] = [{ price: 25000, quantity: 1 }]; // ₹250
    const res = calculateOrderPricing(items, 0);
    assert.strictEqual(res.subtotalPaise, 25000);
    assert.strictEqual(res.taxPaise, 0);
    assert.strictEqual(res.totalPaise, 25000);
    assert.strictEqual(Number.isInteger(res.totalPaise), true);
    console.log('  ✓ Single item with 0% tax calculates integer paise exactness');
  }

  // 2. Multiple items with quantities and 5% GST
  {
    const items: PricingLineItem[] = [
      { price: 32000, quantity: 2 }, // 2x ₹320 = ₹640 (64000 paise)
      { price: 3500, quantity: 4 },  // 4x ₹35 = ₹140 (14000 paise)
    ]; // Subtotal = 78000 paise (₹780)
    // 5% tax on 78000 = 3900 paise (₹39)
    // Total = 81900 paise (₹819)
    const res = calculateOrderPricing(items, 5);
    assert.strictEqual(res.subtotalPaise, 78000);
    assert.strictEqual(res.taxPaise, 3900);
    assert.strictEqual(res.totalPaise, 81900);
    assert.strictEqual(Number.isInteger(res.taxPaise), true);
    console.log('  ✓ Multiple line items with 5% tax calculate correct integer paise');
  }

  // 3. Tax rounding verification (odd numbers)
  {
    // Subtotal 199 paise at 5% tax = 9.95 paise -> Math.round -> 10 paise
    const items: PricingLineItem[] = [{ price: 199, quantity: 1 }];
    const res = calculateOrderPricing(items, 5);
    assert.strictEqual(res.subtotalPaise, 199);
    assert.strictEqual(res.taxPaise, 10);
    assert.strictEqual(res.totalPaise, 209);
    assert.strictEqual(Number.isInteger(res.taxPaise), true);
    console.log('  ✓ Tax rounds half-up to nearest integer paise (199 paise * 5% = 10 paise)');
  }

  // 4. Tax rounding downwards
  {
    // Subtotal 101 paise at 5% tax = 5.05 paise -> Math.round -> 5 paise
    const items: PricingLineItem[] = [{ price: 101, quantity: 1 }];
    const res = calculateOrderPricing(items, 5);
    assert.strictEqual(res.subtotalPaise, 101);
    assert.strictEqual(res.taxPaise, 5);
    assert.strictEqual(res.totalPaise, 106);
    console.log('  ✓ Tax rounds down correctly for decimal < 0.5 (101 paise * 5% = 5 paise)');
  }

  // 5. High GST rate (e.g. 18% alcohol or AC restaurant)
  {
    const items: PricingLineItem[] = [{ price: 45000, quantity: 3 }]; // 135000 paise
    // 18% tax on 135000 = 24300 paise
    const res = calculateOrderPricing(items, 18);
    assert.strictEqual(res.subtotalPaise, 135000);
    assert.strictEqual(res.taxPaise, 24300);
    assert.strictEqual(res.totalPaise, 159300);
    console.log('  ✓ Higher tax rate (18%) calculates accurately');
  }

  // 6. Quantity bounding (max 20 per item rule)
  {
    const items: PricingLineItem[] = [{ price: 10000, quantity: 999 }];
    const res = calculateOrderPricing(items, 0);
    // Bounded to 20: 20 * 10000 = 200000 paise
    assert.strictEqual(res.subtotalPaise, 200000);
    console.log('  ✓ Quantity upper bound (max 20 per line) enforced');
  }

  // 7. Quantity lower bound (min 1)
  {
    const items: PricingLineItem[] = [{ price: 10000, quantity: -5 }];
    const res = calculateOrderPricing(items, 0);
    assert.strictEqual(res.subtotalPaise, 10000);
    console.log('  ✓ Quantity lower bound (min 1) enforced');
  }

  // 8. Negative taxPercent safeguard
  {
    const items: PricingLineItem[] = [{ price: 5000, quantity: 1 }];
    const res = calculateOrderPricing(items, -10);
    assert.strictEqual(res.taxPaise, 0);
    assert.strictEqual(res.totalPaise, 5000);
    console.log('  ✓ Negative tax percent clamped to 0%');
  }

  // 9. Empty line items list
  {
    const res = calculateOrderPricing([], 5);
    assert.strictEqual(res.subtotalPaise, 0);
    assert.strictEqual(res.taxPaise, 0);
    assert.strictEqual(res.totalPaise, 0);
    console.log('  ✓ Empty items list returns zero totals safely');
  }

  // 10. Strict integer verification: no floating point leak
  {
    const items: PricingLineItem[] = [
      { price: 333, quantity: 3 }, // 999 paise
    ];
    const res = calculateOrderPricing(items, 33.333333);
    assert.strictEqual(Number.isInteger(res.subtotalPaise), true);
    assert.strictEqual(Number.isInteger(res.taxPaise), true);
    assert.strictEqual(Number.isInteger(res.totalPaise), true);
    assert.strictEqual(res.totalPaise, res.subtotalPaise + res.taxPaise);
    console.log('  ✓ Strict integer guarantees preserved with irrational tax rate percentages');
  }

  console.log('✅ All 10 Pricing & Tax Unit Tests Passed!\n');
}

if (require.main === module) {
  runPricingUnitTests();
}
