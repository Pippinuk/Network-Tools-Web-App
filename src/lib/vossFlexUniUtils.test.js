import { describe, expect, test } from 'bun:test';
import { defaultFlexUniOptions as on, generateFlexUniConfig, generateFlexUniCsvTemplate, parseFlexUniCsv, parsePortList, validateFlexUni } from './vossFlexUniUtils';

describe('VOSS Flex-UNI port commands', () => {
  test('CSV template imports quoted ports and groups non-adjacent entries by switch', () => {
    const { rows, errors } = parseFlexUniCsv(generateFlexUniCsvTemplate(), on);
    expect(errors).toEqual([]);
    expect(rows).toHaveLength(3);
    expect(rows[0].ports).toBe('1/1, 1/3-1/5');
    const config = generateFlexUniConfig(rows, on);
    const blocks = config.split('\n\n');
    expect(blocks).toHaveLength(2);
    expect(blocks[0]).toStartWith('# switch-a.example.com\nconfigure terminal\n');
    expect(blocks[0]).toContain('i-sid 10101030 elan');
    expect(blocks[1]).toStartWith('# switch-b.example.com\nconfigure terminal\n');
    expect(config.match(/configure terminal/g)).toHaveLength(2);
    expect(config.split('\n').filter(line => !line.startsWith('#')).join('\n')).not.toContain('example.com');
  });

  test('port conflicts are scoped to canonical DNS names', () => {
    const a = { switchName: 'SW-A.example.com.', ports: '1/1', isid: '100' };
    expect(validateFlexUni([a, { ...a, switchName: 'sw-b.example.com' }], on)).toEqual([]);
    expect(validateFlexUni([a, { ...a, switchName: 'sw-a.example.com' }], on)[0]).toContain('already used');
    const config = generateFlexUniConfig([a, { ...a, switchName: 'sw-a.example.com', ports: '1/2' }], on);
    expect(config.match(/^#/gm)).toHaveLength(1);
  });

  test('CSV supports spreadsheet headings, BOM, CRLF and multiline quoted port cells', () => {
    const result = parseFlexUniCsv('\uFEFFSwitch Name,Ports,I-SID\r\nsw-1,"1/1,\r\n1/2",100\r\n', on);
    expect(result.errors).toEqual([]);
    expect(generateFlexUniConfig(result.rows, on)).toContain('interface gigabit 1/1,1/2');
  });

  test('CSV rejects missing names, missing or duplicate headings, invalid values and malformed quotes with line errors', () => {
    expect(parseFlexUniCsv('', on).errors[0]).toContain('empty');
    expect(parseFlexUniCsv('ports,isid\n1/1,100', on).errors).toContain('Missing CSV column: switch_name.');
    expect(parseFlexUniCsv('switch_name,ports,isid,ports', on).errors).toContain('CSV column headings must be unique.');
    expect(parseFlexUniCsv('switch_name,ports,isid', on).errors[0]).toContain('no entries');
    expect(parseFlexUniCsv('switch_name,ports,isid\n,1/1,100', on).errors[0]).toBe('Line 2: enter the switch DNS name.');
    expect(parseFlexUniCsv('switch_name,ports,isid\nsw-a,eth1,100', on).errors[0]).toStartWith('Line 2:');
    expect(parseFlexUniCsv('switch_name,ports,isid\nsw-a,1/1,0', on).errors[0]).toContain('Line 2: I-SID');
    expect(parseFlexUniCsv('switch_name,ports,isid\nsw-a,1/1,1/2,100', on).errors[0]).toContain('double quotes');
    expect(parseFlexUniCsv('switch_name,ports,isid\nsw-a,"1/1,100', on).errors[0]).toContain('unclosed');
    expect(parseFlexUniCsv('switch_name,ports,isid\nsw-a,1/1,100\nsw-a,1/1,200', on).errors[0]).toStartWith('Line 3:');
  });

  test('switch names cannot inject commands and all action toggles apply to every switch', () => {
    for (const switchName of ['sw-a\nend', '# sw-a', 'sw a', '-sw-a', 'a'.repeat(64)]) {
      expect(() => generateFlexUniConfig([{ switchName, ports: '1/1', isid: '100' }], on)).toThrow();
    }
    const result = parseFlexUniCsv('switch_name,ports,isid\nsw-a,1/1,\nsw-b,1/1,', { ...on, setUntagged: false });
    expect(result.errors).toEqual([]);
    const config = generateFlexUniConfig(result.rows, { ...on, setUntagged: false, bouncePorts: false, configureTerminal: false });
    expect(config).not.toContain('i-sid');
    expect(config).not.toContain('shutdown');
    expect(config).not.toContain('configure terminal');
    expect(config.match(/flex-uni enable/g)).toHaveLength(2);
  });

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
