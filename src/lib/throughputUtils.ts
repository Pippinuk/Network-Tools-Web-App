export type DataUnit = 'MB' | 'GB' | 'TB';
export type BandwidthUnit = 'Mbps' | 'Gbps' | 'Kbps';

export interface TransferInputs {
  dataSize: number;
  dataUnit: DataUnit;
  bandwidth: number;
  bandwidthUnit: BandwidthUnit;
  latencyMs: number;
  efficiencyPercent: number;
  windowMiB: number;
}

const dataFactors = { MB: 1e6, GB: 1e9, TB: 1e12 };
const bandwidthFactors = { Kbps: 1e3, Mbps: 1e6, Gbps: 1e9 };

/** Steady-state single TCP stream estimate, plus one RTT for startup. */
export function calculateTransfer(input: TransferInputs) {
  const { dataSize, dataUnit, bandwidth, bandwidthUnit, latencyMs, efficiencyPercent, windowMiB } = input;
  if (!Number.isFinite(dataSize) || dataSize <= 0) throw new Error('Enter a data size greater than zero.');
  if (!Number.isFinite(bandwidth) || bandwidth <= 0) throw new Error('Enter a bandwidth greater than zero.');
  if (!Number.isFinite(latencyMs) || latencyMs < 0) throw new Error('Latency must be zero or greater.');
  if (!Number.isFinite(efficiencyPercent) || efficiencyPercent <= 0 || efficiencyPercent > 100) throw new Error('Efficiency must be greater than 0 and no more than 100%.');
  if (!Number.isFinite(windowMiB) || windowMiB <= 0) throw new Error('Enter a TCP window greater than zero.');
  if (!(dataUnit in dataFactors) || !(bandwidthUnit in bandwidthFactors)) throw new Error('Choose valid units.');

  const bits = dataSize * dataFactors[dataUnit] * 8;
  const linkBps = bandwidth * bandwidthFactors[bandwidthUnit];
  const rttSeconds = latencyMs / 1000;
  const usableBps = linkBps * efficiencyPercent / 100;
  const windowBps = rttSeconds > 0 ? windowMiB * 1024 ** 2 * 8 / rttSeconds : Infinity;
  const effectiveBps = Math.min(usableBps, windowBps);
  const idealSeconds = bits / linkBps;
  const estimatedSeconds = bits / effectiveBps + rttSeconds;
  const requiredWindowMiB = usableBps * rttSeconds / 8 / 1024 ** 2;
  if (![bits, linkBps, effectiveBps, idealSeconds, estimatedSeconds, requiredWindowMiB].every(Number.isFinite) || effectiveBps <= 0) {
    throw new Error('These values are too large or too small. Please use a more realistic range.');
  }
  return { idealSeconds, estimatedSeconds, effectiveBps, requiredWindowMiB, windowLimited: windowBps < usableBps };
}

export function formatDuration(seconds: number) {
  if (seconds < 1) return `${seconds.toFixed(3)} seconds`;
  let remaining = Math.ceil(seconds);
  const days = Math.floor(remaining / 86400);
  remaining %= 86400;
  const hours = Math.floor(remaining / 3600);
  remaining %= 3600;
  const minutes = Math.floor(remaining / 60);
  const secs = remaining % 60;
  return [days && `${days}d`, hours && `${hours}h`, minutes && `${minutes}m`, secs && `${secs}s`].filter(Boolean).join(' ');
}

export function formatBandwidth(bps: number) {
  const factor = bps >= 1e9 ? 1e9 : bps >= 1e6 ? 1e6 : 1e3;
  const unit = factor === 1e9 ? 'Gbps' : factor === 1e6 ? 'Mbps' : 'Kbps';
  return `${(bps / factor).toLocaleString('en-GB', { maximumFractionDigits: 2 })} ${unit}`;
}