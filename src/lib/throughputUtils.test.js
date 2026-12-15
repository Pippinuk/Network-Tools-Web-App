import { describe, expect, test } from 'bun:test';
import { calculateTransfer, formatDuration, formatWindowSize } from './throughputUtils';

const defaults = {
  dataSize: 100,
  dataUnit: 'GB',
  bandwidth: 1,
  bandwidthUnit: 'Gbps',
  latencyMs: 20,
  efficiencyPercent: 90,
  windowMiB: 16,
  windowMode: 'fixed',
  packetLossPercent: 0,
  mssBytes: 1460,
};

describe('Transfer-time estimates', () => {
  test('converts bytes to bits and decimal GB to gigabits', () => {
    const result = calculateTransfer({ ...defaults, latencyMs: 0, efficiencyPercent: 100 });
    expect(result.idealSeconds).toBe(800);
    expect(result.estimatedSeconds).toBe(800);
    expect(result.bottleneck).toBe('link');
  });

  test('MB, GB and TB represent equivalent sizes correctly', () => {
    const seconds = ['MB', 'GB', 'TB'].map((dataUnit, i) => calculateTransfer({ ...defaults, dataUnit, dataSize: [1000, 1, 0.001][i] }).estimatedSeconds);
    expect(seconds[0]).toBe(seconds[1]);
    expect(seconds[1]).toBe(seconds[2]);
  });

  test('bandwidth units convert consistently', () => {
    const results = ['Kbps', 'Mbps', 'Gbps'].map((bandwidthUnit, i) => calculateTransfer({ ...defaults, bandwidthUnit, bandwidth: [1e6, 1000, 1][i] }).idealSeconds);
    expect(results).toEqual([800, 800, 800]);
  });

  test('efficiency reduces payload bandwidth and startup adds one RTT', () => {
    const result = calculateTransfer(defaults);
    expect(result.effectiveBps).toBe(900e6);
    expect(result.estimatedSeconds).toBeCloseTo(800 / 0.9 + 0.02, 8);
    expect(result.windowLimited).toBe(false);
  });

  test('high latency limits a fixed single stream by its advertised window', () => {
    const result = calculateTransfer({ ...defaults, latencyMs: 200 });
    expect(result.effectiveBps).toBe(16 * 1024 ** 2 * 8 / 0.2);
    expect(result.windowLimited).toBe(true);
    expect(result.bottleneck).toBe('window');
    expect(result.estimatedSeconds).toBeGreaterThan(calculateTransfer(defaults).estimatedSeconds);
    expect(result.requiredWindowMiB).toBeCloseTo(900e6 * 0.2 / 8 / 1024 ** 2);
  });

  test('a larger fixed window removes the latency throughput cap', () => {
    const result = calculateTransfer({ ...defaults, latencyMs: 200, windowMiB: 64 });
    expect(result.windowLimited).toBe(false);
    expect(result.effectiveBps).toBe(900e6);
    expect(result.effectiveWindowMiB).toBe(64);
  });

  test('auto-tuning uses the BDP when it is below the maximum window', () => {
    const result = calculateTransfer({ ...defaults, windowMode: 'auto', windowMiB: 4 });
    expect(result.requiredWindowMiB).toBeCloseTo(2.1457672119140625);
    expect(result.effectiveWindowMiB).toBe(result.requiredWindowMiB);
    expect(result.bottleneck).toBe('link');
  });

  test('auto-tuning caps the window at the configured maximum', () => {
    const result = calculateTransfer({ ...defaults, windowMode: 'auto', windowMiB: 4, latencyMs: 200 });
    expect(result.requiredWindowMiB).toBeGreaterThan(4);
    expect(result.effectiveWindowMiB).toBe(4);
    expect(result.bottleneck).toBe('window');
  });

  test('the Mathis loss limit can become the bottleneck', () => {
    const result = calculateTransfer({ ...defaults, latencyMs: 100, packetLossPercent: 1, efficiencyPercent: 100 });
    const expected = (1460 * 8 / 0.1) * 1.22 / Math.sqrt(0.01);
    expect(result.lossLimitBps).toBeCloseTo(expected);
    expect(result.effectiveBps).toBeCloseTo(expected);
    expect(result.bottleneck).toBe('loss');
    expect(result.lossLimited).toBe(true);
  });

  test('zero packet loss does not impose a Mathis limit and BDP still describes the link', () => {
    const result = calculateTransfer({ ...defaults, latencyMs: 100, packetLossPercent: 0 });
    expect(result.lossLimitBps).toBe(Infinity);
    expect(result.requiredWindowMiB).toBeCloseTo(900e6 * 0.1 / 8 / 1024 ** 2);
  });

  test('rejects invalid and unrepresentable input rather than showing a misleading result', () => {
    const changes = [
      { dataSize: 0 }, { dataSize: NaN }, { bandwidth: -1 }, { latencyMs: -1 },
      { windowMiB: 0 }, { windowMiB: 1024.01 }, { efficiencyPercent: 101 },
      { efficiencyPercent: 0 }, { bandwidth: Infinity }, { dataSize: Number.MAX_VALUE },
      { packetLossPercent: -0.1 }, { packetLossPercent: 100 }, { packetLossPercent: NaN },
      { packetLossPercent: 1, latencyMs: 0 }, { mssBytes: 0 }, { mssBytes: 1460.5 },
      { mssBytes: 65536 }, { windowMode: 'unknown' },
    ];
    for (const change of changes) {
      expect(() => calculateTransfer({ ...defaults, ...change })).toThrow();
    }
  });

  test('formats seconds, minutes, hours and days without rounding down', () => {
    expect(formatDuration(800)).toBe('13m 20s');
    expect(formatDuration(86461.1)).toBe('1d 1m 2s');
    expect(formatDuration(3600)).toBe('1h');
    expect(formatDuration(0.02)).toBe('0.020 seconds');
  });

  test('formats binary window sizes as KiB, MiB and GiB', () => {
    expect(formatWindowSize(0.0625)).toBe('64 KiB');
    expect(formatWindowSize(0.25)).toBe('256 KiB');
    expect(formatWindowSize(4)).toBe('4 MiB');
    expect(formatWindowSize(1024)).toBe('1 GiB');
  });
});
