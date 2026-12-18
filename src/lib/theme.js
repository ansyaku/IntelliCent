// Warna dasar yang bisa dipilih pengguna. Semua turunan warna (teks di atas
// warna dasar, warna tautan, latar lembut) dihitung otomatis agar kontrasnya
// tetap terbaca, termasuk untuk warna terang seperti FFEEB3 dan FFEFD2.

export const PALETTE = [
  { hex: '#1A4C59', name: 'Deep Teal' },
  { hex: '#7B9268', name: 'Sage' },
  { hex: '#9CB687', name: 'Fern' },
  { hex: '#CFD661', name: 'Lime' },
  { hex: '#FFEEB3', name: 'Butter' },
  { hex: '#FFEFD2', name: 'Cream' },
];

import { SITE_BRAND } from '../site.js';
import { isLoggedIn } from './auth.js';
export const DEFAULT_BRAND = PALETTE.some((p) => p.hex === SITE_BRAND) ? SITE_BRAND : PALETTE[0].hex;
const KEY = 'ic.brand';
const INK = '#15202B';

const toRgb = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const toHex = (rgb) => '#' + rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
const mix = (a, b, t) => {
  const A = toRgb(a), B = toRgb(b);
  return toHex(A.map((v, i) => v + (B[i] - v) * t));
};
const luminance = (hex) => {
  const [r, g, b] = toRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

// Geser warna ke arah tinta gelap sampai kontrasnya dengan putih >= 4.5
const strongOnWhite = (hex) => {
  for (let t = 0; t <= 1; t += 0.05) {
    const c = mix(hex, INK, t);
    if (contrast(c, '#FFFFFF') >= 4.5) return c;
  }
  return INK;
};

export function deriveTheme(hex) {
  const onBrand = contrast(hex, '#FFFFFF') >= 4.5 ? '#FFFFFF' : INK;
  return {
    '--brand': hex,
    '--brand-ink': onBrand,
    '--brand-strong': strongOnWhite(hex),
    '--brand-soft': mix(hex, '#FFFFFF', 0.85),
    '--brand-line': mix(hex, '#FFFFFF', 0.6),
  };
}

export function applyTheme(hex) {
  const vars = deriveTheme(hex);
  Object.entries(vars).forEach(([k, v]) => document.documentElement.style.setProperty(k, v));
}

// Pengunjung selalu melihat warna default situs; pratinjau warna dari Settings
// hanya dipakai saat pemilik sedang masuk.
export const loadBrand = () => {
  if (!isLoggedIn()) return DEFAULT_BRAND;
  const saved = localStorage.getItem(KEY);
  return PALETTE.some((p) => p.hex === saved) ? saved : DEFAULT_BRAND;
};
export const saveBrand = (hex) => localStorage.setItem(KEY, hex);
