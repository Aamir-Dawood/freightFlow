import crypto from 'crypto';

export const UAE_VAT_RATE = 0.05;

export function calculateUaeVatTotals(subtotalAed: number) {
  const subtotal = Math.round(subtotalAed * 100) / 100;
  const vatAmount = Math.round(subtotal * UAE_VAT_RATE * 100) / 100;
  const totalAmount = Math.round((subtotal + vatAmount) * 100) / 100;
  return { subtotal, vatAmount, totalAmount };
}

export function computePayloadChecksum(content: string): string {
  return crypto.createHash('sha256').update(content.trim()).digest('hex');
}

export function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export function computeNextStockBalance(currentBalance: number, quantityChange: number): number {
  const next = currentBalance + quantityChange;
  if (next < 0) {
    throw new Error(`Insufficient stock: available ${currentBalance}, requested change ${quantityChange}`);
  }
  return next;
}
