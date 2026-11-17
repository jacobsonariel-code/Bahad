// הצפנה עם Web Crypto בלבד (מובנה בדפדפן). PBKDF2-SHA256 + AES-GCM.
const enc = new TextEncoder();
const dec = new TextDecoder();
const subtle = globalThis.crypto.subtle;

export const b64 = (buf) => {
  const bytes = new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
};
export const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
export const randomBytes = (n) => globalThis.crypto.getRandomValues(new Uint8Array(n));

async function pbkdf2Bits(secret, salt, iterations) {
  const key = await subtle.importKey('raw', enc.encode(secret), 'PBKDF2', false, ['deriveBits']);
  return subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256);
}

async function aesKey(password, salt, iterations) {
  const bits = await pbkdf2Bits(password, salt, iterations);
  return subtle.importKey('raw', bits, 'AES-GCM', false, ['encrypt', 'decrypt']);
}

// ---------- PIN ----------
const PIN_ITER = 150000;

export async function hashPin(pin, saltB64) {
  const salt = saltB64 ? unb64(saltB64) : randomBytes(16);
  const bits = await pbkdf2Bits(pin, salt, PIN_ITER);
  return { salt: b64(salt), hash: b64(bits), iter: PIN_ITER };
}

export async function verifyPin(pin, record) {
  if (!record) return false;
  const { hash } = await hashPin(pin, record.salt);
  // השוואה בזמן קבוע
  if (hash.length !== record.hash.length) return false;
  let diff = 0;
  for (let i = 0; i < hash.length; i++) diff |= hash.charCodeAt(i) ^ record.hash.charCodeAt(i);
  return diff === 0;
}

// ---------- גיבוי מוצפן ----------
export const BACKUP_FORMAT = 'bahad-samap-backup';
const BACKUP_ITER = 310000;

export async function encryptJSON(obj, password) {
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const key = await aesKey(password, salt, BACKUP_ITER);
  const data = await subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(obj)));
  return {
    format: BACKUP_FORMAT,
    version: 1,
    createdAt: new Date().toISOString(),
    kdf: { name: 'PBKDF2-SHA256', iterations: BACKUP_ITER, salt: b64(salt) },
    cipher: { name: 'AES-256-GCM', iv: b64(iv) },
    data: b64(data),
  };
}

export async function decryptJSON(file, password) {
  if (!file || file.format !== BACKUP_FORMAT) throw new Error('זה לא קובץ גיבוי של האפליקציה');
  const key = await aesKey(password, unb64(file.kdf.salt), file.kdf.iterations);
  let plain;
  try {
    plain = await subtle.decrypt({ name: 'AES-GCM', iv: unb64(file.cipher.iv) }, key, unb64(file.data));
  } catch {
    throw new Error('סיסמה שגויה או קובץ פגום');
  }
  return JSON.parse(dec.decode(plain));
}
