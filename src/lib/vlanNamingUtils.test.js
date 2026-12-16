import { describe, expect, test } from 'bun:test';
import { nameVlansWithPrefix } from './vlanNamingUtils';
import { generateNetboxPrefixesCsv, generateNetboxVlansCsv } from './exportUtils';

describe('VLAN prefix naming', () => {
  test('appends the actual VLAN ID, including gaps, without adding a separator', () => {
    expect(nameVlansWithPrefix([100, 102, 105], 'Office-')).toEqual({
      0: 'Office-100', 1: 'Office-102', 2: 'Office-105',
    });
    expect(nameVlansWithPrefix([100], 'Office ')).toEqual({ 0: 'Office 100' });
  });

  test('NetBox downloads use bulk names and subsequent individual edits', () => {
    const subnets = [{ subnet: '192.168.1.0/26' }, { subnet: '192.168.1.64/26' }];
    const ids = { 0: 100, 1: 102 };
    const names = { ...nameVlansWithPrefix([100, 102], 'Office-'), 1: 'Printers' };
    const vlans = generateNetboxVlansCsv(subnets, ids, names);
    const prefixes = generateNetboxPrefixesCsv(subnets, ids, names, '192.168.1.0/24');
    expect(vlans).toContain('100,Office-100');
    expect(vlans).toContain('102,Printers');
    expect(prefixes).toContain('Office-100');
    expect(prefixes).toContain('Printers');
  });
});