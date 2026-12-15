import { describe, expect, test } from 'bun:test';
import { CSV_TEMPLATE, DEFAULT_VRF, computeMasterSwitch, parseMltIds, parseVlanCsv, resolveVrf, rowsToCsv, validateRows, generateVossVrrpConfig } from './vossUtils';

const isid = { mode: 'offset', base: 10000, prefix: 1 };
const row = { vlanId: 100, name: 'Data', subnet: '10.10.100.0/24', isid: 10100 };
const options = { useFirstIps: true, switchCount: 2, priority: 200, backupMaster: true, memberPorts: '', dhcpEnabled: true, dhcpServers: ['10.1.1.10'] };

describe('VRRP first master switch', () => {
  test('round-robin defaults to switch 1 and can start on switch 2', () => {
    const vlans = [100, 101, 105, 110];
    expect(vlans.map((id, i) => computeMasterSwitch(id, i, 2, 'alternate'))).toEqual([1, 2, 1, 2]);
    expect(vlans.map((id, i) => computeMasterSwitch(id, i, 2, 'alternate', 2))).toEqual([2, 1, 2, 1]);
  });

  test('cycles through larger clusters and falls back when the first switch is unavailable', () => {
    expect([0, 1, 2, 3, 4].map(i => computeMasterSwitch(100 + i, i, 4, 'alternate', 3))).toEqual([3, 4, 1, 2, 3]);
    expect([0, 1, 2].map(i => computeMasterSwitch(100 + i, i, 2, 'alternate', 3))).toEqual([1, 2, 1]);
    expect(computeMasterSwitch(100, 0, 1, 'alternate', 2)).toBe(1);
  });

  test('starting switch does not alter unsplit or odd/even allocation', () => {
    expect(computeMasterSwitch(100, 0, 2, 'first', 2)).toBe(1);
    expect([100, 101].map((id, i) => computeMasterSwitch(id, i, 2, 'parity', 2))).toEqual([1, 2]);
  });

  test('CLI master headers and priorities follow the chosen start while overrides win', () => {
    const rows = [row, { ...row, vlanId: 101 }, { ...row, vlanId: 102, masterSwitch: 1 }, { ...row, vlanId: 103 }];
    const config = generateVossVrrpConfig(rows, { ...options, masterMode: 'alternate', firstMasterSwitch: 2 });
    const blocks = config.split(/# SWITCH \d of 2/).slice(1);
    for (const [switchIndex, priorities] of [[0, [180, 200, 200, 200]], [1, [200, 180, 180, 180]]]) {
      for (let i = 0; i < rows.length; i++) {
        expect(blocks[switchIndex]).toContain(`VRID ${100 + i} - master: switch ${[2, 1, 1, 1][i]}`);
        expect(blocks[switchIndex]).toContain(`ip vrrp ${100 + i} priority ${priorities[i]}`);
      }
    }
  });
});

describe('VRRP odd/even master switches', () => {
  test('defaults remain even on 1 and odd on 2, with independently selectable masters', () => {
    const ids = [105, 100, 103, 108];
    expect(ids.map((id, i) => computeMasterSwitch(id, i, 2, 'parity'))).toEqual([2, 1, 2, 1]);
    expect(ids.map((id, i) => computeMasterSwitch(id, i, 2, 'parity', 1, { oddMasterSwitch: 1, evenMasterSwitch: 2 }))).toEqual([1, 2, 1, 2]);
    expect(ids.map((id, i) => computeMasterSwitch(id, i, 4, 'parity', 1, { oddMasterSwitch: 3, evenMasterSwitch: 4 }))).toEqual([3, 4, 3, 4]);
  });

  test('same-switch choices are valid and unavailable choices fall back safely', () => {
    expect([100, 101].map((id, i) => computeMasterSwitch(id, i, 2, 'parity', 1, { oddMasterSwitch: 1, evenMasterSwitch: 1 }))).toEqual([1, 1]);
    expect([100, 101].map((id, i) => computeMasterSwitch(id, i, 2, 'parity', 1, { oddMasterSwitch: 3, evenMasterSwitch: 4 }))).toEqual([1, 2]);
    expect([100, 101].map((id, i) => computeMasterSwitch(id, i, 1, 'parity', 1, { oddMasterSwitch: 2, evenMasterSwitch: 2 }))).toEqual([1, 1]);
  });

  test('parity choices do not change round-robin or unsplit allocation', () => {
    const parity = { oddMasterSwitch: 3, evenMasterSwitch: 4 };
    expect([100, 101].map((id, i) => computeMasterSwitch(id, i, 4, 'alternate', 2, parity))).toEqual([2, 3]);
    expect(computeMasterSwitch(101, 0, 4, 'first', 2, parity)).toBe(1);
  });

  test('CSV overrides win while CLI priorities follow odd/even choices for other VLANs', () => {
    const parsed = parseVlanCsv('vlan_id,vlan_name,subnet,isid,master_switch\n105,Odd,10.10.5.0/24,10105,\n100,Even,10.10.0.0/24,10100,\n103,Override,10.10.3.0/24,10103,2\n108,Even,10.10.8.0/24,10108,', isid);
    expect(parsed.errors).toEqual([]);
    const config = generateVossVrrpConfig(parsed.rows, { ...options, masterMode: 'parity', oddMasterSwitch: 1, evenMasterSwitch: 2 });
    const blocks = config.split(/# SWITCH \d of 2/).slice(1);
    for (const [s, priorities] of [[0, [200, 180, 180, 180]], [1, [180, 200, 200, 200]]]) {
      for (let i = 0; i < parsed.rows.length; i++) {
        expect(blocks[s]).toContain(`VRID ${parsed.rows[i].vlanId} - master: switch ${[1, 2, 2, 2][i]}`);
        expect(blocks[s]).toContain(`ip vrrp ${parsed.rows[i].vlanId} priority ${priorities[i]}`);
      }
    }
  });
});

describe('VOSS routing tables', () => {
  test('UTF-7 vlan+AF8-id headers and encoded row values import correctly', () => {
    const csv = 'vlan+AF8-id,vlan+AF8-name,subnet,isid,master+AF8-switch,dhcp+AF8-enabled,dhcp+AF8-server+AF8-1,vrf\n2100,Data+AF8-Net,10.21.0.0/24,12100,1,yes,10.1.1.10,Corp+AF8-VRF\n2200,Voice,10.22.0.0/24,12200,2,no,,GlobalRouter\n2300,Wireless,10.23.0.0/24,12300,,no,,Guest';
    const parsed = parseVlanCsv(csv, isid);
    expect(parsed.errors).toEqual([]);
    expect(parsed.rows.map(r => r.vlanId)).toEqual([2100, 2200, 2300]);
    expect(parsed.rows[0]).toMatchObject({ name: 'Data_Net', vrf: 'Corp_VRF', masterSwitch: 1, dhcpEnabled: true, dhcpServers: ['10.1.1.10'] });
    expect(validateRows(parsed.rows)).toEqual([]);
    expect(generateVossVrrpConfig(parsed.rows, options)).toContain('interface vlan 2100\nvrf Corp_VRF\nip address');
  });

  test('UTF-7 simplified Layer 2 CSV is decoded without adding routing', () => {
    const parsed = parseVlanCsv('vlan+AF8-id,vlan+AF8-name,isid\n2100,Data+AF8-Net,12100', isid, true);
    expect(parsed.errors).toEqual([]);
    expect(parsed.rows[0]).toMatchObject({ vlanId: 2100, name: 'Data_Net', isid: 12100, subnet: '' });
  });

  test('ordinary UTF-8 values resembling UTF-7 remain unchanged', () => {
    const parsed = parseVlanCsv('vlan_id,vlan_name,subnet,isid\n2100,Data+AF8-Net,10.21.0.0/24,12100', isid);
    expect(parsed.errors).toEqual([]);
    expect(parsed.rows[0].name).toBe('Data+AF8-Net');
  });

  test('spreadsheet headings accept VLAN IDs 2100, 2200 and 2300', () => {
    for (const header of ['VLAN ID,VLAN Name,Subnet,I-SID,VRF', 'vlan_id,vlan_name,subnet,isid,vrf', 'VLAN-ID,VLAN-Name,Subnet,I SID,VRF']) {
      for (const quoted of [false, true]) {
        let csv = `${header}\n2100,Data,10.21.0.0/24,12100,Corp\n2200,Voice,10.22.0.0/24,12200,GlobalRouter\n2300,Wireless,10.23.0.0/24,12300,Guest`;
        if (quoted) csv = '\ufeff' + csv.split('\n').map(line => line.split(',').map(cell => `"${cell}"`).join(',')).join('\r\n');
        const parsed = parseVlanCsv(csv, isid);
        expect(parsed.errors).toEqual([]);
        expect(parsed.rows.map(r => r.vlanId)).toEqual([2100, 2200, 2300]);
        expect(parsed.rows.map(r => r.vrf)).toEqual(['Corp', 'GlobalRouter', 'Guest']);
        expect(validateRows(parsed.rows)).toEqual([]);
      }
    }
  });

  test('headerless VLAN-named rows are not discarded as a header', () => {
    const parsed = parseVlanCsv('2100,VLAN-2100,10.21.0.0/24,12100', isid);
    expect(parsed.errors).toEqual([]);
    expect(parsed.rows[0].vlanId).toBe(2100);
  });

  test('spreadsheet parsing still blocks reserved VLAN IDs', () => {
    for (const id of [4048, 4060, 4094]) {
      const parsed = parseVlanCsv(`"VLAN ID","VLAN Name","Subnet","I-SID"\n"${id}","Data","10.21.0.0/24","12100"`, isid);
      expect(parsed.rows).toEqual([]);
      expect(parsed.errors[0]).toContain('reserved by VOSS');
    }
  });

  test('GlobalRouter is the default for omitted and blank VRFs and the CSV template', () => {
    expect(DEFAULT_VRF).toBe('GlobalRouter');
    expect(resolveVrf()).toBe('GlobalRouter');
    expect(resolveVrf('  ')).toBe('GlobalRouter');
    expect(resolveVrf('globalrouter')).toBe('GlobalRouter');
    for (const csv of ['vlan_id,vlan_name,subnet,isid\n100,Data,10.10.100.0/24,10100', 'vlan_id,vlan_name,subnet,isid,vrf\n100,Data,10.10.100.0/24,10100,', CSV_TEMPLATE]) {
      const parsed = parseVlanCsv(csv, isid);
      expect(parsed.errors).toEqual([]);
      expect(parsed.rows.every(r => r.vrf === 'GlobalRouter')).toBe(true);
    }
    const config = generateVossVrrpConfig([row], options);
    expect(config).not.toContain('vrf GlobalRouter');
    expect(config).not.toContain('router vrrp enable');
    expect(config).toContain('ip vrrp 100 enable');
    expect(config).toContain('ip dhcp-relay fwd-path 10.10.100.2 10.1.1.10');
  });

  test('per-VLAN VRFs override the shared automatic/manual default', () => {
    const config = generateVossVrrpConfig([row, { ...row, vlanId: 101, vrf: 'Voice' }], { ...options, defaultVrf: 'Corp' });
    expect(config).toContain('interface vlan 100\nvrf Corp\nip address');
    expect(config).toContain('interface vlan 101\nvrf Voice\nip address');
    const exported = parseVlanCsv(rowsToCsv([row, { ...row, vlanId: 101, vrf: 'Voice' }], true, false, 'Corp'), isid);
    expect(exported.errors).toEqual([]);
    expect(exported.rows.map(r => r.vrf)).toEqual(['Corp', 'Voice']);
  });

  test('DHCP paths use local switch addresses inside the correct named VRF and exit that context', () => {
    const config = generateVossVrrpConfig([{ ...row, vrf: 'Corp' }, { ...row, vlanId: 101 }], options);
    for (const ip of ['10.10.100.2', '10.10.100.3']) {
      expect(config).toContain(`router vrf Corp\nip dhcp-relay fwd-path ${ip} 10.1.1.10`);
      expect(config).toContain(`ip dhcp-relay fwd-path ${ip} 10.1.1.10 mode bootp_dhcp\nexit`);
    }
    expect(config).not.toContain('fwd-path 10.10.100.1');
  });

  test('VRF CSV columns preserve master and DHCP fields irrespective of column order', () => {
    const parsed = parseVlanCsv('vlan_id,vrf,vlan_name,subnet,isid,master_switch,dhcp_enabled,dhcp_server_1\n100,Corp,Data,10.10.100.0/24,10100,2,yes,10.1.1.10', isid);
    expect(parsed.errors).toEqual([]);
    expect(parsed.rows[0]).toMatchObject({ vrf: 'Corp', masterSwitch: 2, dhcpEnabled: true, dhcpServers: ['10.1.1.10'] });
  });

  test('legacy exported gateway columns are not mistaken for a VRF', () => {
    const parsed = parseVlanCsv('vlan_id,vlan_name,subnet,isid,vrid,master_switch,dhcp_enabled,dhcp_server_1,dhcp_server_2,dhcp_server_3,gateway_vip,subnet_mask\n100,Data,10.10.100.0/24,10100,,,,,,,10.10.100.1,255.255.255.0', isid);
    expect(parsed.errors).toEqual([]);
    expect(parsed.rows[0].vrf).toBe('GlobalRouter');
  });

  test('invalid VRF names cannot inject configuration commands', () => {
    for (const vrf of ['Corp\nend', 'a'.repeat(17), 'Corp;end']) {
      expect(validateRows([{ ...row, vrf }]).length).toBeGreaterThan(0);
      expect(() => generateVossVrrpConfig([{ ...row, vrf }], options)).toThrow();
    }
  });

  test('multiple MLT/SMLT IDs each produce a vlan mlt command', () => {
    expect(parseMltIds('1, 2 3;2')).toEqual([1, 2, 3]);
    expect(parseMltIds('')).toEqual([]);
    expect(parseMltIds('0, 513, abc, 7')).toEqual([7]);
    const config = generateVossVrrpConfig([row], { ...options, mltIds: [1, 2, 3] });
    expect(config).toContain('vlan mlt 100 1');
    expect(config).toContain('vlan mlt 100 2');
    expect(config).toContain('vlan mlt 100 3');
    const l2 = generateVossVrrpConfig([{ ...row, subnet: '' }], { ...options, layer2Only: true, mltIds: [4, 5] });
    expect(l2).toContain('vlan mlt 100 4');
    expect(l2).toContain('vlan mlt 100 5');
  });

  test('Layer 2-only output has no routing, VRRP or DHCP commands', () => {
    const config = generateVossVrrpConfig([{ ...row, subnet: '', vrf: 'Corp' }], { ...options, layer2Only: true });
    expect(config).toContain('vlan i-sid 100 10100');
    for (const command of ['interface vlan', 'vrf Corp', 'ip address', 'vrrp', 'dhcp-relay']) expect(config).not.toContain(command);
    expect(rowsToCsv([row], true, true)).toBe('vlan_id,vlan_name,isid\n100,Data,10100');
  });
});