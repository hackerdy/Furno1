import type { PoolStatus, PoolView } from './furnoTypes';

export const BPS_DENOM = 10_000;

/** Format base-unit bigint into a compact human string. */
export function formatAmount(raw: bigint, decimals: number, maxFrac = 2): string {
  const neg = raw < 0n;
  const v = neg ? -raw : raw;
  const base = 10n ** BigInt(decimals);
  const whole = v / base;
  const frac = v % base;

  // Compact large numbers
  if (whole >= 1_000_000_000n) return `${neg ? '-' : ''}${compact(Number(whole), 1e9, 'B')}`;
  if (whole >= 1_000_000n) return `${neg ? '-' : ''}${compact(Number(whole), 1e6, 'M')}`;
  if (whole >= 100_000n) return `${neg ? '-' : ''}${compact(Number(whole), 1e3, 'K')}`;

  let fracStr = decimals > 0 ? frac.toString().padStart(decimals, '0').slice(0, maxFrac) : '';
  fracStr = fracStr.replace(/0+$/, '');
  const wholeStr = whole.toLocaleString('en-US');
  return `${neg ? '-' : ''}${wholeStr}${fracStr ? `.${fracStr}` : ''}`;
}

function compact(n: number, div: number, suffix: string) {
  const val = n / div;
  return `${val >= 100 ? val.toFixed(0) : val.toFixed(2).replace(/\.?0+$/, '')}${suffix}`;
}

/** Full precision string for inputs (no compaction). */
export function toInputString(raw: bigint, decimals: number): string {
  const base = 10n ** BigInt(decimals);
  const whole = raw / base;
  const frac = raw % base;
  if (decimals === 0 || frac === 0n) return whole.toString();
  return `${whole}.${frac.toString().padStart(decimals, '0').replace(/0+$/, '')}`;
}

/** Parse a decimal string into base units. Returns null when invalid. */
export function parseAmount(input: string, decimals: number): bigint | null {
  const s = input.trim().replace(/,/g, '');
  if (!s) return null;
  if (!/^\d*\.?\d*$/.test(s) || s === '.') return null;
  const [w = '0', f = ''] = s.split('.');
  if (f.length > decimals) return null;
  return BigInt(w || '0') * 10n ** BigInt(decimals) + BigInt((f.padEnd(decimals, '0') || '0'));
}

export function bpsToPercent(bps: number): string {
  const pct = bps / 100;
  return `${Number.isInteger(pct) ? pct : pct.toFixed(2).replace(/\.?0+$/, '')}%`;
}

export function rewardFor(amount: bigint, bps: number): bigint {
  return (amount * BigInt(bps)) / BigInt(BPS_DENOM);
}

export function shortAddr(addr: string, chars = 4): string {
  if (!addr) return '';
  return `${addr.slice(0, chars)}…${addr.slice(-chars)}`;
}

export function nowSec(): number {
  return Math.floor(Date.now() / 1000);
}

export function poolStatus(p: PoolView, now = nowSec()): PoolStatus {
  if (p.isClosed) return 'closed';
  if (p.endTime > 0 && now >= p.endTime) return 'ended';
  if (now < p.startTime) return 'upcoming';
  if (p.rewardBps > 0 && p.rewardAvailable === 0n) return 'depleted';
  return 'live';
}

export function relativeTime(target: number, now = nowSec()): string {
  const diff = target - now;
  const abs = Math.abs(diff);
  const units: [number, string][] = [
    [86400, 'd'],
    [3600, 'h'],
    [60, 'm'],
  ];
  let str = `${abs}s`;
  for (const [sec, label] of units) {
    if (abs >= sec) {
      const major = Math.floor(abs / sec);
      str = `${major}${label}`;
      break;
    }
  }
  return diff >= 0 ? `in ${str}` : `${str} ago`;
}

export function formatDate(sec: number): string {
  if (!sec) return '—';
  return new Date(sec * 1000).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** Percentage (0-100) of reward budget already reserved or claimed. */
export function poolUsedPct(p: PoolView): number {
  if (p.totalDeposited === 0n) return 0;
  const used = p.totalDeposited - p.rewardAvailable;
  return Math.min(100, Math.max(0, Number((used * 10000n) / p.totalDeposited) / 100));
}

export const explorerTx = (sig: string) => `https://solscan.io/tx/${sig}?cluster=devnet`;
export const explorerAccount = (addr: string) => `https://solscan.io/account/${addr}?cluster=devnet`;
