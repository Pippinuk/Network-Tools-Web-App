import { describe, expect, test } from 'bun:test';
import { buildSubnetVlanPlan, resolveSubnetVossImport } from './subnetVossImport';
import { generateVossVrrpConfig, validateRows } from './vossUtils';

const options = { mode: 'offset', base: 10000, prefix: 1 };

describe('Subnet Slicer to VOSS hand-off', () => {
  test('preserves bulk names, individual edits and actual IDs despite conflicting raw exclusions', () => {
    const rows = buildSubnetVlanPlan(
      [{ subnet: '192.168.1.0/26' }, { subnet: '192.168.1.64/26' }],
      { 0: 100, 1: 102 }, { 0: 'Office-100', 1: 'Printers' },
    );
    const imported = resolveSubnetVossImport({ rows, startingVlanId: 500, excludedVlans: '100-102' }, options);
    expect(imported.map(r => [r.vlanId, r.name, r.isid])).toEqual([[100, 'Office-100', 10100], [102, 'Printers', 10102]]);
    const config = generateVossVrrpConfig(imported, { layer2Only: true, switchCount: 2, memberPorts: '' });
    expect(config).toContain('vlan create 100 name "Office-100"');
    expect(config).toContain('vlan create 102 name "Printers"');
  });

  test('uses the same default name as NetBox when an edited name is empty', () => {
    expect(buildSubnetVlanPlan([{ subnet: '10.0.0.0/24' }], { 0: 200 }, { 0: '' })[0].name).toBe('VLAN-200');
  });

  test('preserves invalid names and reserved IDs for VOSS to flag instead of changing them', () => {
    const imported = resolveSubnetVossImport({ rows: [{ subnet: '10.0.0.0/24', vlanId: 4048, name: 'Bad name' }] }, options);
    expect(imported[0]).toMatchObject({ vlanId: 4048, name: 'Bad name' });
    expect(validateRows(imported)).toContain('VLAN 4048 is reserved by VOSS');
    expect(validateRows(imported)).toContain('VLAN 4048: name must be 1-32 characters (letters, numbers, . _ -)');
  });

  test('older subnets-only handoffs retain their existing default names', () => {
    const imported = resolveSubnetVossImport({ subnets: ['10.0.0.0/24'], startingVlanId: 100 }, options);
    expect(imported[0]).toMatchObject({ vlanId: 100, name: 'VLAN-100' });
  });
});