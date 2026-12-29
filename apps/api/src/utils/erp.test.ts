import { describe, expect, it } from 'vitest';
import {
  calculateUaeVatTotals,
  computeNextStockBalance,
  computePayloadChecksum,
  parseCsvLine,
} from './erp';

describe('UAE VAT (5%) Calculation', () => {
  it('computes 5% VAT and total accurately for standard AED amounts', () => {
    const result = calculateUaeVatTotals(1000);
    expect(result).toEqual({
      subtotal: 1000,
      vatAmount: 50,
      totalAmount: 1050,
    });
  });

  it('rounds fils (2 decimal places) cleanly', () => {
    const result = calculateUaeVatTotals(33.33);
    expect(result.subtotal).toBe(33.33);
    expect(result.vatAmount).toBe(1.67);
    expect(result.totalAmount).toBe(35);
  });
});

describe('Stock Balance Integrity', () => {
  it('allows inbound and valid outbound changes', () => {
    expect(computeNextStockBalance(10, 25)).toBe(35);
    expect(computeNextStockBalance(10, -10)).toBe(0);
  });

  it('rejects negative stock to prevent overselling', () => {
    expect(() => computeNextStockBalance(5, -6)).toThrow('Insufficient stock');
  });
});

describe('CSV Import Parser & SHA-256 Checksum', () => {
  it('parses quoted CSV fields containing commas', () => {
    const cols = parseCsvLine('PKG-100,"Heavy Duty Pallet, Euro",Packaging,95.00');
    expect(cols).toEqual(['PKG-100', 'Heavy Duty Pallet, Euro', 'Packaging', '95.00']);
  });

  it('produces deterministic SHA-256 checksum regardless of trailing whitespace', () => {
    const a = computePayloadChecksum('sku,name\nA,Box');
    const b = computePayloadChecksum('  sku,name\nA,Box\n  ');
    expect(a).toBe(b);
    expect(a).toHaveLength(64);
  });
});
