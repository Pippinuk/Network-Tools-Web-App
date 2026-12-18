/**
 * Extreme Networks VOSS VLAN / I-SID / VRRP generation utilities
 */

import { ipToNumber, numberToIp, getNetworkAddress, isValidSubnet } from './subnetUtils';

export interface VlanRow {
  vlanId: number;
  name: string;
  subnet: string;
  isid: number;
  vrid?: number;
  masterSwitch?: number;
  dhcpEnabled?: boolean;
  dhcpServers?: string[];
  vrf?: string;
}

export const DEFAULT_VRF = 'GlobalRouter';
export const resolveVrf = (vrf?: string, fallback = DEFAULT_VRF): string => {
  const name = vrf?.trim() || fallback.trim() || DEFAULT_VRF;
  return name.toLowerCase() === DEFAULT_VRF.toLowerCase() ? DEFAULT_VRF : name;
};
export const isValidVrf = (name: string): boolean => /^[a-zA-Z0-9_.-]{1,16}$/.test(name);

export type IsidMode = 'offset' | 'prefix';

export type VridMode = 'vlan' | 'fixed' | 'parity' | 'formula';

export interface VridOptions {
  mode: VridMode;
  fixed: number;
  oddVrid: number;
  evenVrid: number;
  formula: string;
}

export const defaultVridOptions: VridOptions = {
  mode: 'vlan',
  fixed: 1,
  oddVrid: 1,
  evenVrid: 2,
  formula: '{id} % 255 + 1',
};

export const isValidVrid = (vrid: number): boolean =>
  Number.isInteger(vrid) && vrid >= 1 && vrid <= 255;

/** Evaluate a whitelisted arithmetic formula using {id} (VLAN ID) and {n} (sequence number, 1-based). */
export const evaluateVridFormula = (formula: string, vlanId: number, index: number): number => {
  const expr = formula
    .replace(/\{\s*id\s*\}/gi, String(vlanId))
    .replace(/\{\s*n\s*\}/gi, String(index + 1));
  if (!/^[\d\s+\-*/%().]+$/.test(expr)) throw new Error('Formula may only use numbers, {id}, {n} and + - * / % ( )');
  // eslint-disable-next-line no-new-func
  const value = Function(`"use strict"; return (${expr});`)();
  if (typeof value !== 'number' || !isFinite(value)) throw new Error('Formula did not produce a number');
  return Math.floor(value);
};

export const computeVrid = (vlanId: number, index: number, opts: VridOptions): number => {
  switch (opts.mode) {
    case 'fixed':
      return opts.fixed;
    case 'parity':
      return vlanId % 2 === 0 ? opts.evenVrid : opts.oddVrid;
    case 'formula':
      try {
        return evaluateVridFormula(opts.formula, vlanId, index);
      } catch {
        return NaN;
      }
    case 'vlan':
    default:
      return ((vlanId - 1) % 255) + 1;
  }
};

export type MasterMode = 'first' | 'alternate' | 'parity';

/** Which switch (1-based) should be the VRRP master for a given VLAN. */
export const computeMasterSwitch = (
  vlanId: number,
  index: number,
  switchCount: number,
  mode: MasterMode,
  firstMasterSwitch = 1,
  parityMasters: { oddMasterSwitch?: number; evenMasterSwitch?: number } = {}
): number => {
  const count = Math.max(1, switchCount);
  const first = isValidMasterSwitch(firstMasterSwitch, count) ? firstMasterSwitch : 1;
  switch (mode) {
    case 'alternate':
      return ((index + first - 1) % count) + 1;
    case 'parity': {
      const odd = isValidMasterSwitch(parityMasters.oddMasterSwitch, count) ? parityMasters.oddMasterSwitch : Math.min(2, count);
      const even = isValidMasterSwitch(parityMasters.evenMasterSwitch, count) ? parityMasters.evenMasterSwitch : 1;
      return vlanId % 2 === 0 ? even : odd;
    }
    case 'first':
    default:
      return 1;
  }
};

export const isValidMasterSwitch = (value: number, switchCount: number): boolean =>
  Number.isInteger(value) && value >= 1 && value <= Math.max(1, switchCount);

export interface IsidOptions {
  mode: IsidMode;
  base: number;
  prefix: number;
}

export interface VrrpOptions {
  useFirstIps: boolean;
  switchCount: number;
  priority: number;
  backupMaster: boolean;
  memberPorts: string;
  mltIds?: number[];
  vrid?: VridOptions;
  masterMode?: MasterMode;
  firstMasterSwitch?: number;
  oddMasterSwitch?: number;
  evenMasterSwitch?: number;
  layer2Only?: boolean;
  defaultVrf?: string;
  dhcpEnabled?: boolean;
  dhcpServers?: string[];
}

export const isValidIpv4 = (ip: string): boolean =>
  /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/.test(ip.trim());

export const isReservedVlanId = (id: number): boolean =>
  id === 4048 || (id >= 4060 && id <= 4094);

export const isValidVlanId = (id: number): boolean =>
  Number.isInteger(id) && id >= 2 && id <= 4094;

export const isValidMltId = (id: number): boolean =>
  Number.isInteger(id) && id >= 1 && id <= 512;

// Accepts comma/space-separated MLT or SMLT IDs; invalid entries are dropped.
export const parseMltIds = (input: string): number[] => {
  const ids = input
    .split(/[\s,;]+/)
    .map((part) => parseInt(part, 10))
    .filter(isValidMltId);
  return [...new Set(ids)];
};

export const isValidIsid = (isid: number): boolean =>
  Number.isInteger(isid) && isid >= 1 && isid <= 16777215;

export const parseNumberList = (input: string): number[] => {
  if (!input || !input.trim()) return [];
  const out = new Set<number>();
  input.split(',').forEach((chunk) => {
    const part = chunk.trim();
    if (!part) return;
    if (part.includes('-')) {
      const [a, b] = part.split('-').map((n) => parseInt(n.trim(), 10));
      if (!isNaN(a) && !isNaN(b) && b >= a) for (let i = a; i <= b; i++) out.add(i);
      return;
    }
    const n = parseInt(part, 10);
    if (!isNaN(n)) out.add(n);
  });
  return Array.from(out).sort((a, b) => a - b);
};

export const buildVlanIdRange = (start: number, count: number, excluded: number[] = []): number[] => {
  const ids: number[] = [];
  let current = start;
  while (ids.length < count && current <= 4094) {
    if (!excluded.includes(current) && !isReservedVlanId(current)) ids.push(current);
    current++;
  }
  return ids;
};

export const computeIsid = (vlanId: number, opts: IsidOptions): number =>
  opts.mode === 'prefix' ? opts.prefix * 10000 + vlanId : opts.base + vlanId;

export const splitSupernet = (supernet: string, targetPrefix: number, max = 1024): string[] => {
  if (!isValidSubnet(supernet)) throw new Error('Invalid supernet in CIDR notation');
  const [ip, basePrefixStr] = supernet.split('/');
  const basePrefix = parseInt(basePrefixStr, 10);
  if (targetPrefix <= basePrefix) throw new Error('Subnet size must be smaller than the supernet');
  if (targetPrefix > 30) throw new Error('Subnet prefix cannot be larger than /30');

  const baseNum = ipToNumber(getNetworkAddress(ip, basePrefix));
  const size = Math.pow(2, 32 - targetPrefix);
  const total = Math.min(Math.pow(2, targetPrefix - basePrefix), max);

  const result: string[] = [];
  for (let i = 0; i < total; i++) result.push(`${numberToIp(baseNum + i * size)}/${targetPrefix}`);
  return result;
};

export interface SubnetAddressing {
  network: string;
  broadcast: string;
  prefix: number;
  switchIps: string[];
  virtualIp: string;
}

export const getSubnetAddressing = (
  cidr: string,
  useFirstIps: boolean,
  switchCount: number
): SubnetAddressing => {
  const [ip, prefixStr] = cidr.split('/');
  const prefix = parseInt(prefixStr, 10);
  const network = ipToNumber(getNetworkAddress(ip, prefix));
  const size = Math.pow(2, 32 - prefix);
  const broadcast = network + size - 1;

  const ips: number[] = [];
  if (useFirstIps) {
    for (let i = 0; i <= switchCount; i++) ips.push(network + 1 + i);
  } else {
    for (let i = 0; i <= switchCount; i++) ips.push(broadcast - 1 - i);
  }

  return {
    network: numberToIp(network),
    broadcast: numberToIp(broadcast),
    prefix,
    virtualIp: numberToIp(ips[0]),
    switchIps: ips.slice(1).map(numberToIp),
  };
};

export const prefixToMask = (prefix: number): string => {
  const mask = (0xffffffff << (32 - prefix)) >>> 0;
  return [(mask >>> 24) & 255, (mask >>> 16) & 255, (mask >>> 8) & 255, mask & 255].join('.');
};

export const CSV_TEMPLATE_L2 = `vlan_id,vlan_name,isid
100,Data,10100
101,Voice,10101
102,Wireless,
`;

export const CSV_TEMPLATE = `vlan_id,vlan_name,subnet,isid,vrid,master_switch,dhcp_enabled,dhcp_server_1,dhcp_server_2,dhcp_server_3,vrf
100,Data,10.10.100.0/24,10100,1,1,yes,10.1.1.10,10.1.1.11,,GlobalRouter
101,Voice,10.10.101.0/24,10101,2,2,yes,10.1.1.10,,,GlobalRouter
102,Wireless,10.10.102.0/24,,,,no,,,,GlobalRouter
`;

const parseBoolCell = (value?: string): boolean | undefined => {
  if (value === undefined) return undefined;
  const v = value.trim().toLowerCase();
  if (!v) return undefined;
  if (['yes', 'y', 'true', '1', 'enable', 'enabled'].includes(v)) return true;
  if (['no', 'n', 'false', '0', 'disable', 'disabled'].includes(v)) return false;
  return undefined;
};

export interface CsvParseResult {
  rows: VlanRow[];
  errors: string[];
}

// Spreadsheet exports may quote every cell, including headings and numbers.
const splitVlanCsvLine = (line: string): string[] => {
  const cells: string[] = [];
  let value = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (quoted && line[i + 1] === '"') {
        value += '"';
        i++;
      } else quoted = !quoted;
    } else if (ch === ',' && !quoted) {
      cells.push(value.trim());
      value = '';
    } else value += ch;
  }
  cells.push(value.trim());
  return cells;
};

const normalizeVlanHeader = (header: string): string =>
  header.toLowerCase().replace(/[^a-z0-9]/g, '');

// UTF-7 spreadsheet exports encode punctuation as shifted UTF-16BE base64.
// Detect it in the heading before decoding so ordinary UTF-8 values stay intact.
const decodeVlanCsvEncoding = (text: string): string => {
  const decode = (value: string): string => value.replace(/\+([A-Za-z0-9/]*?)-/g, (original, encoded: string) => {
    if (!encoded) return '+';
    try {
      const bytes = atob(encoded.padEnd(Math.ceil(encoded.length / 4) * 4, '='));
      if (bytes.length % 2 !== 0) return original;
      let decoded = '';
      for (let i = 0; i < bytes.length; i += 2) {
        decoded += String.fromCharCode(bytes.charCodeAt(i) * 256 + bytes.charCodeAt(i + 1));
      }
      return decoded;
    } catch {
      return original;
    }
  });
  const heading = text.split(/\r?\n/).find(line => line.trim() && !line.trim().startsWith('#')) || '';
  if (!/\+[A-Za-z0-9/]+-/.test(heading)) return text;
  const decodedHeaders = splitVlanCsvLine(decode(heading)).map(normalizeVlanHeader);
  return decodedHeaders.includes('vlanid') ? decode(text) : text;
};

export const parseVlanCsv = (
  text: string,
  isidOptions: IsidOptions,
  layer2Only = false
): CsvParseResult => {
  const errors: string[] = [];
  const rows: VlanRow[] = [];

  const lines = decodeVlanCsvEncoding(text)
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith('#'));

  if (lines.length === 0) return { rows, errors: ['CSV file is empty'] };

  const firstCells = splitVlanCsvLine(lines[0]);
  const normalizedHeaders = firstCells.map(normalizeVlanHeader);
  const startIdx = normalizedHeaders.includes('vlanid') || normalizedHeaders[0] === 'vlan' ? 1 : 0;
  const headers = startIdx ? normalizedHeaders.map(h => h === 'vlan' ? 'vlanid' : h) : [];
  if (headers.length && !layer2Only && !headers.includes('subnet')) {
    return { rows, errors: ['CSV header is missing the subnet column required for Layer 3 configuration'] };
  }

  for (let i = startIdx; i < lines.length; i++) {
    const cols = splitVlanCsvLine(lines[i]);
    const lineNo = i + 1;
    const cell = (name: string, legacyIndex: number): string => {
      const index = headers.length ? headers.indexOf(normalizeVlanHeader(name)) : legacyIndex;
      return index < 0 ? '' : cols[index] || '';
    };
    const vlanId = parseInt(cell('vlan_id', 0), 10);
    const name = cell('vlan_name', 1);
    const subnet = cell('subnet', 2);
    const isidRaw = cell('isid', layer2Only && cols.length <= 3 ? 2 : 3);
    const vridRaw = cell('vrid', 4);
    const masterRaw = cell('master_switch', 5);
    const dhcpEnabled = parseBoolCell(cell('dhcp_enabled', 6));
    const dhcpServers = [cell('dhcp_server_1', 7), cell('dhcp_server_2', 8), cell('dhcp_server_3', 9)].filter(Boolean);
    const vrf = resolveVrf(cell('vrf', 10));
    if (!layer2Only && !isValidVrf(vrf)) {
      errors.push(`Line ${lineNo}: VRF must be 1-16 characters (letters, numbers, . _ -)`);
      continue;
    }

    if (!isValidVlanId(vlanId)) {
      errors.push(`Line ${lineNo}: invalid VLAN ID "${cell('vlan_id', 0)}"`);
      continue;
    }
    if (isReservedVlanId(vlanId)) {
      errors.push(`Line ${lineNo}: VLAN ${vlanId} is reserved by VOSS`);
      continue;
    }
    if (!layer2Only && !isValidSubnet(subnet)) {
      errors.push(`Line ${lineNo}: invalid subnet "${subnet}"`);
      continue;
    }

    let isid = isidRaw ? parseInt(isidRaw, 10) : NaN;
    if (isNaN(isid)) isid = computeIsid(vlanId, isidOptions);
    if (!isValidIsid(isid)) {
      errors.push(`Line ${lineNo}: invalid I-SID "${isidRaw}"`);
      continue;
    }

    const vrid: number | undefined = vridRaw ? parseInt(vridRaw, 10) : undefined;
    if (vrid !== undefined && !isValidVrid(vrid)) {
      errors.push(`Line ${lineNo}: invalid VRRP instance ID "${vridRaw}" (1-255)`);
      continue;
    }

    const masterSwitch: number | undefined = masterRaw ? parseInt(masterRaw, 10) : undefined;
    if (masterSwitch !== undefined && (!Number.isInteger(masterSwitch) || masterSwitch < 1 || masterSwitch > 8)) {
      errors.push(`Line ${lineNo}: invalid VRRP master switch "${masterRaw}"`);
      continue;
    }

    const badServer = dhcpServers.find((s) => !isValidIpv4(s));
    if (badServer) {
      errors.push(`Line ${lineNo}: invalid DHCP server address "${badServer}"`);
      continue;
    }

    rows.push({
      vlanId,
      vrf,
      name: name || `VLAN-${vlanId}`,
      subnet: layer2Only && !isValidSubnet(subnet) ? '' : subnet,
      isid,
      vrid,
      masterSwitch,
      dhcpEnabled: dhcpEnabled ?? (dhcpServers.length > 0 ? true : undefined),
      dhcpServers: dhcpServers.length > 0 ? dhcpServers.slice(0, 3) : undefined,
    });
  }

  return { rows, errors };
};

export const validateRows = (rows: VlanRow[], layer2Only = false, defaultVrf = DEFAULT_VRF): string[] => {
  const errors: string[] = [];
  const seenVlan = new Set<number>();
  const seenIsid = new Set<number>();

  rows.forEach((row) => {
    if (!isValidVlanId(row.vlanId)) errors.push(`VLAN ${row.vlanId} is out of range (2-4094)`);
    if (isReservedVlanId(row.vlanId)) errors.push(`VLAN ${row.vlanId} is reserved by VOSS`);
    if (!layer2Only && !isValidSubnet(row.subnet)) errors.push(`VLAN ${row.vlanId}: invalid subnet "${row.subnet}"`);
    if (!layer2Only && !isValidVrf(resolveVrf(row.vrf, defaultVrf))) {
      errors.push(`VLAN ${row.vlanId}: VRF must be 1-16 characters (letters, numbers, . _ -)`);
    }
    if (!isValidIsid(row.isid)) errors.push(`VLAN ${row.vlanId}: invalid I-SID "${row.isid}"`);
    if (row.vrid !== undefined && !isValidVrid(row.vrid)) {
      errors.push(`VLAN ${row.vlanId}: VRRP instance ID must be between 1 and 255`);
    }
    if (seenVlan.has(row.vlanId)) errors.push(`Duplicate VLAN ID ${row.vlanId}`);
    if (seenIsid.has(row.isid)) errors.push(`Duplicate I-SID ${row.isid}`);
    if (!/^[\w.-]{1,32}$/.test(row.name)) {
      errors.push(`VLAN ${row.vlanId}: name must be 1-32 characters (letters, numbers, . _ -)`);
    }
    seenVlan.add(row.vlanId);
    seenIsid.add(row.isid);
  });

  return Array.from(new Set(errors));
};

export const generateVossL2Config = (rows: VlanRow[], vrrp: VrrpOptions): string => {
  const lines: string[] = [];
  lines.push('# ------------------------------------------------------------');
  lines.push('# Extreme Networks VOSS - Layer 2 VLAN / I-SID configuration');
  lines.push(`# Generated: ${new Date().toISOString()}`);
  lines.push(`# VLANs: ${rows.length}   (no IP interfaces, no VRRP)`);
  lines.push('# ------------------------------------------------------------');
  lines.push('');
  lines.push('enable');
  lines.push('configure terminal');
  lines.push('');

  rows.forEach((row) => {
    lines.push(`# --- VLAN ${row.vlanId} (${row.name}) - I-SID ${row.isid} ---`);
    lines.push(`vlan create ${row.vlanId} name "${row.name}" type port-mstprstp 0`);
    lines.push(`vlan i-sid ${row.vlanId} ${row.isid}`);
    if (vrrp.memberPorts.trim()) {
      lines.push(`vlan members add ${row.vlanId} ${vrrp.memberPorts.trim()} portmember`);
    }
    for (const mltId of vrrp.mltIds ?? []) lines.push(`vlan mlt ${row.vlanId} ${mltId}`);
    lines.push('');
  });

  lines.push('end');
  lines.push('save config');
  lines.push('');
  lines.push('# End of configuration');
  return lines.join('\n');
};

export const generateVossVrrpConfig = (rows: VlanRow[], vrrp: VrrpOptions): string => {
  if (vrrp.layer2Only) return generateVossL2Config(rows, vrrp);
  const lines: string[] = [];
  const switchCount = Math.max(1, vrrp.switchCount);

  lines.push('# ------------------------------------------------------------');
  lines.push('# Extreme Networks VOSS - VLAN / I-SID / VRRP configuration');
  lines.push(`# Generated: ${new Date().toISOString()}`);
  lines.push(`# VLANs: ${rows.length}   Switches in cluster: ${switchCount}`);
  lines.push('# ------------------------------------------------------------');
  lines.push('');

  for (let s = 0; s < switchCount; s++) {
    lines.push('# ============================================================');
    lines.push(`# SWITCH ${s + 1} of ${switchCount}`);
    lines.push('# ============================================================');
    lines.push('enable');
    lines.push('configure terminal');
    lines.push('');
    rows.forEach((row, rowIndex) => {
      const vrf = resolveVrf(row.vrf, vrrp.defaultVrf);
      if (!isValidVrf(vrf)) throw new Error(`Invalid VRF for VLAN ${row.vlanId}`);
      const vrid = row.vrid ?? computeVrid(row.vlanId, rowIndex, vrrp.vrid ?? defaultVridOptions);
      const addr = getSubnetAddressing(row.subnet, vrrp.useFirstIps, switchCount);
      const interfaceIp = addr.switchIps[s];
      const master = row.masterSwitch ?? computeMasterSwitch(row.vlanId, rowIndex, switchCount, vrrp.masterMode ?? 'first', vrrp.firstMasterSwitch, vrrp);
      const masterIndex = Math.min(Math.max(master, 1), switchCount) - 1;
      const distance = (s - masterIndex + switchCount) % switchCount;
      const priority = Math.max(1, vrrp.priority - distance * 20);

      lines.push(`# --- VLAN ${row.vlanId} (${row.name}) - ${row.subnet} - VRF ${vrf} - I-SID ${row.isid} - VRID ${vrid} - master: switch ${masterIndex + 1} ---`);
      lines.push(`vlan create ${row.vlanId} name "${row.name}" type port-mstprstp 0`);
      lines.push(`vlan i-sid ${row.vlanId} ${row.isid}`);
      if (vrrp.memberPorts.trim()) {
        lines.push(`vlan members add ${row.vlanId} ${vrrp.memberPorts.trim()} portmember`);
      }
      for (const mltId of vrrp.mltIds ?? []) lines.push(`vlan mlt ${row.vlanId} ${mltId}`);
      lines.push(`interface vlan ${row.vlanId}`);
      if (vrf !== DEFAULT_VRF) lines.push(`vrf ${vrf}`);
      lines.push(`ip address ${interfaceIp} ${prefixToMask(addr.prefix)}`);
      lines.push('ip vrrp version 3');
      lines.push(`ip vrrp address ${vrid} ${addr.virtualIp}`);
      lines.push(`ip vrrp ${vrid} priority ${priority}`);
      if (vrrp.backupMaster) lines.push(`ip vrrp ${vrid} backup-master enable`);
      lines.push(`ip vrrp ${vrid} enable`);
      const rowDhcpEnabled = row.dhcpEnabled ?? vrrp.dhcpEnabled;
      const dhcpServers = (row.dhcpServers && row.dhcpServers.length ? row.dhcpServers : vrrp.dhcpServers || [])
        .map((s) => s.trim())
        .filter(isValidIpv4)
        .slice(0, 3);
      if (rowDhcpEnabled && dhcpServers.length > 0) {
        lines.push('ip dhcp-relay');
        lines.push('exit');
        lines.push(`# DHCP relay forward paths for VLAN ${row.vlanId}`);
        if (vrf !== DEFAULT_VRF) lines.push(`router vrf ${vrf}`);
        dhcpServers.forEach((server) => {
          lines.push(`ip dhcp-relay fwd-path ${interfaceIp} ${server}`);
          lines.push(`ip dhcp-relay fwd-path ${interfaceIp} ${server} enable`);
          lines.push(`ip dhcp-relay fwd-path ${interfaceIp} ${server} mode bootp_dhcp`);
        });
        if (vrf !== DEFAULT_VRF) lines.push('exit');
        lines.push('');
        return;
      }
      lines.push('exit');
      lines.push('');
    });

    lines.push('end');
    lines.push('save config');
    lines.push('');
  }

  lines.push('# End of configuration');
  return lines.join('\n');
};

export const rowsToCsv = (rows: VlanRow[], useFirstIps = true, layer2Only = false, defaultVrf = DEFAULT_VRF): string => {
  if (layer2Only) {
    return ['vlan_id,vlan_name,isid', ...rows.map((r) => [r.vlanId, r.name, r.isid].join(','))].join('\n');
  }
  const header =
    'vlan_id,vlan_name,subnet,isid,vrid,master_switch,dhcp_enabled,dhcp_server_1,dhcp_server_2,dhcp_server_3,gateway_vip,subnet_mask,vrf';
  const body = rows.map((row) => {
    const addr = getSubnetAddressing(row.subnet, useFirstIps, 1);
    const servers = (row.dhcpServers || []).slice(0, 3);
    return [
      row.vlanId,
      row.name,
      row.subnet,
      row.isid,
      row.vrid ?? '',
      row.masterSwitch ?? '',
      row.dhcpEnabled === undefined ? '' : row.dhcpEnabled ? 'yes' : 'no',
      servers[0] || '',
      servers[1] || '',
      servers[2] || '',
      addr.virtualIp,
      prefixToMask(addr.prefix),
      resolveVrf(row.vrf, defaultVrf),
    ].join(',');
  });
  return [header, ...body].join('\n');
};
