import { describe, expect, test } from 'bun:test';
import { calculateTransfer, formatDuration } from './throughputUtils';

const defaults = { dataSize: 100, dataUnit: 'GB', bandwidth: 1, bandwidthUnit: 'Gbps', latencyMs: 20, efficiencyPercent: 90, windowMiB: 16 };

describe('Transfer-time estimates', () => {
  test('converts bytes to bits and decimal GB to gigabits', () => {
    const result = calculateTransfer({ ...defaults, latencyMs: 0, efficiencyPercent: 100 });
    expect(result.idealSeconds).toBe(800);
    expect(result.estimatedSeconds).toBe(800);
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
  test('high latency limits a single stream by its TCP window', () => {
    const result = calculateTransfer({ ...defaults, latencyMs: 200 });
    expect(result.effectiveBps).toBe(16 * 1024 ** 2 * 8 / 0.2);
    expect(result.windowLimited).toBe(true);
    expect(result.estimatedSeconds).toBeGreaterThan(calculateTransfer(defaults).estimatedSeconds);
    expect(result.requiredWindowMiB).toBeCloseTo(900e6 * 0.2 / 8 / 1024 ** 2);
  });
  test('a larger TCP window removes the latency throughput cap', () => {
    const result = calculateTransfer({ ...defaults, latencyMs: 200, windowMiB: 64 });
    expect(result.windowLimited).toBe(false);
    expect(result.effectiveBps).toBe(900e6);
  });
  test('rejects invalid and unrepresentable input rather than showing a misleading result', () => {
    for (const change of [{ dataSize: 0 }, { dataSize: NaN }, { bandwidth: -1 }, { latencyMs: -1 }, { windowMiB: 0 }, { efficiencyPercent: 101 }, { efficiencyPercent: 0 }, { bandwidth: Infinity }, { dataSize: Number.MAX_VALUE }]) {
      expect(() => calculateTransfer({ ...defaults, ...change })).toThrow();
    }
  });
  test('formats seconds, minutes, hours and days without rounding down', () => {
    expect(formatDuration(800)).toBe('13m 20s');
    expect(formatDuration(86461.1)).toBe('1d 1m 2s');
    expect(formatDuration(3600)).toBe('1h');
    expect(formatDuration(0.02)).toBe('0.020 seconds');
  });
});