import { hashPin, verifyPin } from './crypto.js';

const KEY = 'bahad-pin';

export function getPinRecord() {
  try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; }
}

export async function setPin(pin) {
  const rec = await hashPin(pin);
  localStorage.setItem(KEY, JSON.stringify({ ...rec, len: pin.length }));
}

export async function checkPin(pin) {
  return verifyPin(pin, getPinRecord());
}

export function clearPin() {
  localStorage.removeItem(KEY);
}
