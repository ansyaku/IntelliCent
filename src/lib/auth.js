// Login PIN untuk satu pemilik (modul Create dan Wrangle).
//
// PENTING: di situs statis (GitHub Pages) PIN ini hanya gerbang tampilan,
// bukan pengaman data. Siapa pun yang membuka kode sumber bisa melewatinya.
// Karena itu data privat tidak pernah ikut dibangun ke situs; penulisan data
// nanti hanya terjadi lewat server lokal di laptop pemilik.

import { PIN_HASH, PIN_SALT } from '../config.js';

const KEY = 'ic.session';
const TTL_MS = 8 * 60 * 60 * 1000; // 8 jam

export async function hashPin(pin) {
  const data = new TextEncoder().encode(PIN_SALT + ':' + pin);
  const buf = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export const pinConfigured = () => Boolean(PIN_HASH);

export async function login(pin) {
  if (!PIN_HASH) return false;
  const ok = (await hashPin(pin)) === PIN_HASH;
  if (ok) sessionStorage.setItem(KEY, String(Date.now() + TTL_MS));
  return ok;
}

export const logout = () => sessionStorage.removeItem(KEY);

export const isLoggedIn = () => {
  const exp = Number(sessionStorage.getItem(KEY) || 0);
  return exp > Date.now();
};
