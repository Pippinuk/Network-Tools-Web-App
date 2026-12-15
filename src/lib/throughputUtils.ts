export type DataUnit = 'MB' | 'GB' | 'TB';
export type BandwidthUnit = 'Mbps' | 'Gbps' | 'Kbps';
export type WindowMode = 'auto' | 'fixed';
export type Bottleneck = 'link' | 'window' | 'loss';

export interface TransferInputs {
  dataSize: number;
  dataUnit: DataUnit;
  bandwidth: number;
  bandwidthUnit: BandwidthUnit;
  latencyMs: number;
  efficiencyPercent: number;
  windowMiB: number;
  windowMode: WindowMode;
  packetLossPercent: number;
  mssBytes: number;
}

export const MAX_WINDOW_MIB = 1024;
export const MATHIS_CONSTANT = 1.22;

const dataFactors = { MB: 1e6, GB: 1e9, TB: 1e12 };
const bandwidthFactors = { Kbps: 1e3, Mbps: 1e6, Gbps: 1e9 };

/** Steady-state single TCP stream estimate, plus one RTT for startup. */
export function calculateTransfer(input: TransferInputs) {
  const {
    dataSize, dataUnit, bandwidth, bandwidthUnit, latencyMs, efficiencyPercent,
    windowMiB, windowMode, packetLossPercent, mssBytes,
  } = input;
  if (!Number.isFinite(dataSize) || dataSize <= 0) throw new Error('Enter a data size greater than zero.');
  if (!Number.isFinite(bandwidth) || bandwidth <= 0) throw new Error('Enter a bandwidth greater than zero.');
  if (!Number.isFinite(latencyMs) || latencyMs < 0) throw new Error('Latency must be zero or greater.');
  if (!Number.isFinite(efficiencyPercent) || efficiencyPercent <= 0 || efficiencyPercent > 100) throw new Error('Efficiency must be greater than 0 and no more than 100%.');
  if (!Number.isFinite(windowMiB) || windowMiB <= 0) throw new Error('Enter an advertised TCP window greater than zero.');
  if (windowMiB > MAX_WINDOW_MIB) throw new Error('The advertised TCP window cannot exceed 1 GiB (1,024 MiB).');
  if (windowMode !== 'auto' && windowMode !== 'fixed') throw new Error('Choose a valid TCP window mode.');
  if (!Number.isFinite(packetLossPercent) || packetLossPercent < 0 || packetLossPercent >= 100) throw new Error('Packet loss must be at least 0% and less than 100%.');
  if (!Number.isInteger(mssBytes) || mssBytes <= 0 || mssBytes > 65535) throw new Error('Enter a whole-number TCP MSS between 1 and 65,535 bytes.');
  if (packetLossPercent > 0 && latencyMs === 0) throw new Error('Enter a round-trip time greater than zero when modelling packet loss.');
  if (!(dataUnit in dataFactors) || !(bandwidthUnit in bandwidthFactors)) throw new Error('Choose valid units.');

  const bits = dataSize * dataFactors[dataUnit] * 8;
  const linkBps = bandwidth * bandwidthFactors[bandwidthUnit];
  const rttSeconds = latencyMs / 1000;
  const usableBps = linkBps * efficiencyPercent / 100;
  const requiredWindowMiB = usableBps * rttSeconds / 8 / 1024 ** 2;
  const effectiveWindowMiB = windowMode === 'auto' ? Math.min(windowMiB, requiredWindowMiB) : windowMiB;
  const windowLimitBps = rttSeconds > 0 ? effectiveWindowMiB * 1024 ** 2 * 8 / rttSeconds : Infinity;
  const lossLimitBps = packetLossPercent > 0
    ? (mssBytes * 8 / rttSeconds) * MATHIS_CONSTANT / Math.sqrt(packetLossPercent / 100)
    : Infinity;
  const effectiveBps = Math.min(usableBps, windowLimitBps, lossLimitBps);
  const idealSeconds = bits / linkBps;
  const estimatedSeconds = bits / effectiveBps + rttSeconds;

  if (![bits, linkBps, usableBps, effectiveBps, idealSeconds, estimatedSeconds, requiredWindowMiB, effectiveWindowMiB].every(Number.isFinite) || effectiveBps <= 0) {
    throw new Error('These values are too large or too small. Please use a more realistic range.');
  }

  let bottleneck: Bottleneck = 'link';
  if (windowLimitBps < usableBps && windowLimitBps <= lossLimitBps) bottleneck = 'window';
  else if (lossLimitBps < usableBps) bottleneck = 'loss';

  return {
    idealSeconds,
    estimatedSeconds,
    effectiveBps,
    requiredWindowMiB,
    effectiveWindowMiB,
    linkLimitBps: usableBps,
    windowLimitBps,
    lossLimitBps,
    bottleneck,
    windowLimited: bottleneck === 'window',
    lossLimited: bottleneck === 'loss',
  };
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

export function formatWindowSize(mib: number) {
  if (mib >= 1024) return `${(mib / 1024).toLocaleString('en-GB', { maximumFractionDigits: 2 })} GiB`;
  if (mib < 1) return `${(mib * 1024).toLocaleString('en-GB', { maximumFractionDigits: 2 })} KiB`;
  return `${mib.toLocaleString('en-GB', { maximumFractionDigits: 2 })} MiB`;
}
