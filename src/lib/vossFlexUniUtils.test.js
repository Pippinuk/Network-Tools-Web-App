import { describe, expect, test } from 'bun:test';
import { defaultFlexUniOptions as on, generateFlexUniConfig, parsePortList, validateFlexUni } from './vossFlexUniUtils';

describe('VOSS Flex-UNI port commands', () => {
  test('single port and I-SID reproduce the reference command sequence', () => {
    expect(generateFlexUniConfig([{ ports: '1/1', isid: '10101010' }], on)).toBe(
      'configure terminal\ninterface gigabit 1/1\nno auto-sense enable\nflex-uni enable\nexit\ni-sid 10101010 elan\nuntagged-traffic port 1/1\nexit\ninterface gigabit 1/1\nshutdown\nno shutdown\nexit');
  });

  test('several ports are applied together and each entry gets its own I-SID', () => {
    const config = generateFlexUniConfig([{ ports: '1/1, 1/3-1/5 1/1', isid: '100' }, { ports: '2/1', isid: '200' }], on);
    expect(config).toContain('interface gigabit 1/1,1/3-1/5\nno auto-sense enable');
    expect(config).toContain('i-sid 100 elan\nuntagged-traffic port 1/1,1/3-1/5\nexit');
    expect(config).toContain('i-sid 200 elan\nuntagged-traffic port 2/1\nexit');
    expect(config.match(/configure terminal/g).length).toBe(1);
  });

  test('each action can be switched off independently', () => {
    const row = [{ ports: '1/1', isid: '' }];
    expect(generateFlexUniConfig(row, { ...on, setUntagged: false, bouncePorts: false, configureTerminal: false })).toBe('interface gigabit 1/1\nno auto-sense enable\nflex-uni enable\nexit');
    expect(generateFlexUniConfig(row, { ...on, enableFlexUni: false, setUntagged: false, bouncePorts: false })).not.toContain('flex-uni');
    expect(generateFlexUniConfig([{ ports: '1/1', isid: '5' }], { ...on, disableAutoSense: false, enableFlexUni: false, bouncePorts: false, configureTerminal: false })).toBe('i-sid 5 elan\nuntagged-traffic port 1/1\nexit');
  });

  test('invalid ports, I-SIDs and overlapping ports are rejected', () => {
    expect(parsePortList('1/1; 1/2/3 eth1 1/1-2').invalid).toEqual(['eth1', '1/1-2']);
    expect(validateFlexUni([{ ports: '', isid: '10' }], on).length).toBe(1);
    expect(validateFlexUni([{ ports: '1/1\nend', isid: '10' }], on).length).toBe(1);
    expect(validateFlexUni([{ ports: '1/5-1/2', isid: '10' }], on).length).toBe(1);
    for (const isid of ['', '0', '16777216', '10 elan', 'abc']) expect(validateFlexUni([{ ports: '1/1', isid }], on).length).toBe(1);
    expect(validateFlexUni([{ ports: '1/1-1/4', isid: '10' }, { ports: '1/2', isid: '20' }], on)[0]).toContain('port 1/2 is already used in entry 1');
    expect(validateFlexUni([{ ports: '1/1', isid: '' }], { ...on, disableAutoSense: false, enableFlexUni: false, setUntagged: false, bouncePorts: false }).length).toBe(1);
    expect(() => generateFlexUniConfig([{ ports: 'x', isid: '1' }], on)).toThrow();
  });
});
