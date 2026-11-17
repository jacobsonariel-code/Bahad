import { describe, it, expect } from 'vitest';
import { decryptJSON, encryptJSON, hashPin, verifyPin } from '../src/lib/crypto.js';

describe('PIN', () => {
  it('מאמת קוד נכון ודוחה שגוי', async () => {
    const rec = await hashPin('2580');
    expect(await verifyPin('2580', rec)).toBe(true);
    expect(await verifyPin('2581', rec)).toBe(false);
    expect(rec.hash).not.toContain('2580');
  });
});

describe('הצפנת גיבוי', () => {
  it('הצפנה ופענוח הלוך-חזור', async () => {
    const obj = { a: 'שלום', n: [1, 2, 3] };
    const file = await encryptJSON(obj, 'סיסמה-חזקה');
    expect(JSON.stringify(file)).not.toContain('שלום');
    expect(await decryptJSON(file, 'סיסמה-חזקה')).toEqual(obj);
  });
  it('סיסמה שגויה נכשלת', async () => {
    const file = await encryptJSON({ x: 1 }, 'abc');
    await expect(decryptJSON(file, 'abd')).rejects.toThrow(/סיסמה שגויה/);
  });
});
