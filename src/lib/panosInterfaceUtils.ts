/**
 * PAN-OS Layer 3 subinterface generator.
 * UI forms and CSV rows both become string drafts, which are validated by
 * parseSubinterfaceDraft() so every input path shares the same rules.
 */

export type RouterType = 'none' | 'virtual' | 'logical';
export type Ipv4Mode = 'static' | 'dhcp' | 'none';

export interface SubinterfaceDraft {
  parent_interface: string;
  unit: string;
  tag: string;
  comment: string;
  netflow_profile: string;
  vsys: string;
  zone: string;
  router_type: string;
  router_name: string;
  logical_vrf: string;
  ipv4_mode: string;
  ipv4_addresses: string;
  dhcp_default_route: string;
  dhcp_route_metric: string;
  dhcp_send_hostname: string;
  dhcp_hostname: string;
  ipv6_enabled: string;
  ipv6_interface_id: string;
  ipv6_addresses: string;
  management_profile: string;
  mtu: string;
  adjust_tcp_mss: string;
  ipv4_mss_adjustment: string;
  ipv6_mss_adjustment: string;
  untagged_sub_interface: string;
  dhcp_relay_servers: string;
  arp_entries: string;
  ndp_neighbors: string;
  ndp_monitor: string;
  ndp_dad: string;
  ndp_dad_attempts: string;
  ndp_ns_interval: string;
  ndp_reachable_time: string;
  ndp_proxy_enabled: string;
  ndp_proxy_addresses: string;
  ddns_enabled: string;
  ddns_hostname: string;
  ddns_vendor: string;
  ddns_cert_profile: string;
  ddns_update_interval: string;
  ddns_ipv4: string;
  ddns_ipv6: string;
  ddns_vendor_config: string;

}

export interface Subinterface {
  parent: string;
  name: string;
  tag: number;
  comment: string;
  netflowProfile: string;
  vsys: string;
  zone: string;
  routerType: RouterType;
  routerName: string;
  logicalVrf: string;
  ipv4Mode: Ipv4Mode;
  ipv4Addresses: string[];
  dhcpDefaultRoute: boolean;
  dhcpRouteMetric: number | null;
  dhcpSendHostname: boolean;
  dhcpHostname: string;
  ipv6Enabled: boolean;
  ipv6InterfaceId: string;
  ipv6Addresses: string[];
  managementProfile: string;
  mtu: number | null;
  adjustTcpMss: boolean;
  ipv4MssAdjustment: number | null;
  ipv6MssAdjustment: number | null;
  untagged: boolean;
  dhcpRelayServers: string[];
  arpEntries: { name: string; hw_address: string }[];
  ndpNeighbors: { name: string; hw_address: string }[];
  ndpMonitor: boolean;
  ndpDad: boolean;
  ndpDadAttempts: number | null;
  ndpNsInterval: number | null;
  ndpReachableTime: number | null;
  ndpProxyEnabled: boolean;
  ndpProxyAddresses: { name: string; negate: boolean }[];
  ddnsEnabled: boolean;
  ddnsHostname: string;
  ddnsVendor: string;
  ddnsCertProfile: string;
  ddnsUpdateInterval: number | null;
  ddnsIpv4: string[];
  ddnsIpv6: string[];
  ddnsVendorConfig: { name: string; value: string }[];
}

export interface InterfaceTarget {
  target: 'firewall' | 'panorama';
  host: string;
  template: string;
  apiKeyPlaceholder: string;
}

export const SUBINTERFACE_CSV_COLUMNS: (keyof SubinterfaceDraft)[] = [
  'parent_interface', 'unit', 'tag', 'comment', 'netflow_profile', 'vsys', 'zone',
  'router_type', 'router_name', 'logical_vrf',
  'ipv4_mode', 'ipv4_addresses', 'dhcp_default_route', 'dhcp_route_metric', 'dhcp_send_hostname', 'dhcp_hostname',
  'ipv6_enabled', 'ipv6_interface_id', 'ipv6_addresses',
  'management_profile', 'mtu', 'adjust_tcp_mss', 'ipv4_mss_adjustment', 'ipv6_mss_adjustment',
  'untagged_sub_interface', 'dhcp_relay_servers',
  'arp_entries',
  'ndp_neighbors',
  'ndp_monitor',
  'ndp_dad',
  'ndp_dad_attempts',
  'ndp_ns_interval',
  'ndp_reachable_time',
  'ndp_proxy_enabled',
  'ndp_proxy_addresses',
  'ddns_enabled',
  'ddns_hostname',
  'ddns_vendor',
  'ddns_cert_profile',
  'ddns_update_interval',
  'ddns_ipv4',
  'ddns_ipv6',
  'ddns_vendor_config',

];

export const createSubinterfaceDraft = (): SubinterfaceDraft => ({
  parent_interface: '', unit: '', tag: '', comment: '', netflow_profile: '',
  vsys: 'vsys1', zone: '', router_type: 'virtual', router_name: 'default', logical_vrf: 'default',
  ipv4_mode: 'static', ipv4_addresses: '', dhcp_default_route: 'yes', dhcp_route_metric: '10',
  dhcp_send_hostname: 'no', dhcp_hostname: 'system-hostname',
  ipv6_enabled: 'no', ipv6_interface_id: 'EUI-64', ipv6_addresses: '',
  management_profile: '', mtu: '', adjust_tcp_mss: 'no', ipv4_mss_adjustment: '40', ipv6_mss_adjustment: '60',
  untagged_sub_interface: 'no', dhcp_relay_servers: '',
  arp_entries: '', ndp_neighbors: '', ndp_monitor: 'no', ndp_dad: 'yes',
  ndp_dad_attempts: '', ndp_ns_interval: '', ndp_reachable_time: '',
  ndp_proxy_enabled: 'no', ndp_proxy_addresses: '',
  ddns_enabled: 'no', ddns_hostname: '', ddns_vendor: '', ddns_cert_profile: '',
  ddns_update_interval: '1', ddns_ipv4: '', ddns_ipv6: '', ddns_vendor_config: '',
});

const list = (v: string) => v.split(/[;,\s]+/).map((s) => s.trim()).filter(Boolean);
const yes = (v: string) => ['yes', 'true', '1', 'y', 'on'].includes(v.trim().toLowerCase());
const isIpv4 = (ip: string) =>
  /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.test(ip) && ip.split('.').every((o) => Number(o) <= 255);
const isIpv4Cidr = (v: string) => {
  const [ip, p, extra] = v.split('/');
  return extra === undefined && isIpv4(ip) && /^\d{1,2}$/.test(p ?? '') && Number(p) <= 32;
};
const isIpv6 = (ip: string) => {
  if (!/^[0-9a-fA-F:]+$/.test(ip)) return false;
  const halves = ip.split('::');
  if (halves.length > 2) return false;
  const groups = halves.flatMap((h) => h ? h.split(':') : []);
  if (!groups.every((g) => /^[0-9a-fA-F]{1,4}$/.test(g))) return false;
  return halves.length === 2 ? groups.length < 8 : groups.length === 8;
};
const isIpv6Cidr = (v: string) => {
  const [ip, p, extra] = v.split('/');
  return extra === undefined && /^\d{1,3}$/.test(p ?? '') && Number(p) <= 128 && isIpv6(ip);
};
const pairs = (v: string, label: string, errors: string[]): { name: string; value: string }[] => {
  const seen = new Set<string>();
  return v.split(/[;\n]+/).map((entry) => entry.trim()).filter(Boolean).flatMap((entry) => {
    const i = entry.indexOf('=');
    if (i < 1 || !entry.slice(i + 1).trim()) { errors.push(`${label}: use name=value for each entry.`); return []; }
    const name = entry.slice(0, i).trim(), value = entry.slice(i + 1).trim();
    if (seen.has(name)) { errors.push(`${label}: duplicate entry "${name}".`); return []; }
    seen.add(name);
    return [{ name, value }];
  });
};
const macEntries = (v: string, ipv6: boolean, errors: string[]) =>
  pairs(v, ipv6 ? 'Static NDP neighbours' : 'Static ARP entries', errors).map(({ name, value }) => {
    if (!(ipv6 ? isIpv6(name) : isIpv4(name))) errors.push(`"${name}" is not a valid ${ipv6 ? 'IPv6' : 'IPv4'} neighbour address.`);
    if (!/^(?:[0-9a-fA-F]{2}:){5}[0-9a-fA-F]{2}$/.test(value)) errors.push(`"${value}" is not a valid MAC address (use aa:bb:cc:dd:ee:ff).`);
    return { name, hw_address: value.toLowerCase() };
  });
const optInt = (v: string, min: number, max: number, label: string, errors: string[]): number | null => {
  if (!v.trim()) return null;
  const n = Number(v.trim());
  if (!Number.isInteger(n) || n < min || n > max) {
    errors.push(`${label} must be a whole number from ${min} to ${max}.`);
    return null;
  }
  return n;
};

export const PARENT_INTERFACE_PATTERN = /^(ethernet\d+\/\d+|ae\d+)$/;

/** Validate a draft. Returns the subinterface, or the reasons it was rejected. */
export const parseSubinterfaceDraft = (d: SubinterfaceDraft): { item: Subinterface | null; errors: string[] } => {
  const errors: string[] = [];
  const parent = d.parent_interface.trim().toLowerCase();
  if (!PARENT_INTERFACE_PATTERN.test(parent)) errors.push('Parent interface must look like ethernet1/1 or ae1.');
  const unit = optInt(d.unit, 1, 9999, 'Subinterface number', errors);
  if (unit === null && !d.unit.trim()) errors.push('Subinterface number is required (1-9999).');
  const untagged = yes(d.untagged_sub_interface);
  const tagText = d.tag.trim() || (untagged ? '' : String(unit ?? ''));
  const tag = untagged && !tagText ? 0 : optInt(tagText, 1, 4094, 'VLAN tag', errors) ?? 0;
  if (!untagged && !tag && !errors.some((e) => e.startsWith('VLAN tag'))) errors.push('VLAN tag is required (1-4094).');

  const routerType = (d.router_type.trim().toLowerCase() || 'none') as RouterType;
  if (!['none', 'virtual', 'logical'].includes(routerType)) errors.push('Router type must be none, virtual or logical.');
  if (routerType !== 'none' && !d.router_name.trim()) errors.push('Router name is required when a router type is chosen.');

  const ipv4Mode = (d.ipv4_mode.trim().toLowerCase() || 'none') as Ipv4Mode;
  if (!['static', 'dhcp', 'none'].includes(ipv4Mode)) errors.push('IPv4 mode must be static, dhcp or none.');
  const ipv4Addresses = ipv4Mode === 'static' ? list(d.ipv4_addresses) : [];
  if (ipv4Mode === 'static') {
    if (!ipv4Addresses.length) errors.push('At least one IPv4 address (e.g. 10.0.10.1/24) is required for static IPv4.');
    ipv4Addresses.filter((a) => !isIpv4Cidr(a)).forEach((a) => errors.push(`"${a}" is not a valid IPv4 address/prefix.`));
  }
  const dhcpRouteMetric = ipv4Mode === 'dhcp' ? optInt(d.dhcp_route_metric, 1, 65535, 'DHCP default route metric', errors) : null;

  const ipv6Enabled = yes(d.ipv6_enabled);
  const ipv6Addresses = ipv6Enabled ? list(d.ipv6_addresses) : [];
  ipv6Addresses.filter((a) => !isIpv6Cidr(a)).forEach((a) => errors.push(`"${a}" is not a valid IPv6 address/prefix.`));

  const adjustTcpMss = yes(d.adjust_tcp_mss);
  const mtu = optInt(d.mtu, 576, 9216, 'MTU', errors);
  const ipv4Mss = adjustTcpMss ? optInt(d.ipv4_mss_adjustment, 40, 300, 'IPv4 MSS adjustment', errors) : null;
  const ipv6Mss = adjustTcpMss ? optInt(d.ipv6_mss_adjustment, 60, 300, 'IPv6 MSS adjustment', errors) : null;

  const dhcpRelayServers = list(d.dhcp_relay_servers);
  dhcpRelayServers.filter((s) => !isIpv4(s)).forEach((s) => errors.push(`DHCP relay server "${s}" is not a valid IPv4 address.`));
  if (dhcpRelayServers.length > 8) errors.push('A maximum of 8 DHCP relay servers is supported.');
  if (dhcpRelayServers.length && ipv4Mode === 'dhcp') errors.push('DHCP relay cannot be used when the interface itself gets its address by DHCP.');

  const arpEntries = macEntries(d.arp_entries, false, errors);
  const ndpNeighbors = macEntries(d.ndp_neighbors, true, errors);
  const ndpProxyEnabled = yes(d.ndp_proxy_enabled);
  const ndpProxyAddresses = list(d.ndp_proxy_addresses).map((a) => ({ name: a.replace(/^!/, ''), negate: a.startsWith('!') }));
  ndpProxyAddresses.filter((a) => !(isIpv6(a.name) || isIpv6Cidr(a.name))).forEach((a) => errors.push(`"${a.name}" is not a valid NDP proxy IPv6 address/prefix.`));
  if (new Set(ndpProxyAddresses.map((a) => a.name)).size !== ndpProxyAddresses.length) errors.push('NDP proxy addresses must be unique.');
  if (!ipv6Enabled && (ndpNeighbors.length || ndpProxyEnabled || yes(d.ndp_monitor) || d.ndp_dad_attempts.trim() || d.ndp_ns_interval.trim() || d.ndp_reachable_time.trim())) errors.push('Enable IPv6 before configuring NDP settings.');
  if (ndpProxyAddresses.length && !ndpProxyEnabled) errors.push('Enable NDP proxy before adding proxy addresses.');
  const ndpDadAttempts = optInt(d.ndp_dad_attempts, 0, 10, 'DAD attempts', errors);
  const ndpNsInterval = optInt(d.ndp_ns_interval, 1, 3600, 'NDP solicitation interval', errors);
  const ndpReachableTime = optInt(d.ndp_reachable_time, 10, 36000, 'NDP reachable time', errors);
  const ddnsEnabled = yes(d.ddns_enabled);
  const ddnsIpv4 = list(d.ddns_ipv4), ddnsIpv6 = list(d.ddns_ipv6);
  ddnsIpv4.filter((a) => !isIpv4(a)).forEach((a) => errors.push(`"${a}" is not a valid DDNS IPv4 address.`));
  ddnsIpv6.filter((a) => !isIpv6(a)).forEach((a) => errors.push(`"${a}" is not a valid DDNS IPv6 address.`));
  const ddnsVendorConfig = pairs(d.ddns_vendor_config, 'DDNS provider parameters', errors);
  const ddnsUpdateInterval = ddnsEnabled ? optInt(d.ddns_update_interval, 1, 30, 'DDNS update interval (days)', errors) : null;
  if (ddnsEnabled && !d.ddns_hostname.trim()) errors.push('DDNS hostname is required when DDNS is enabled.');
  if (ddnsEnabled && !d.ddns_vendor.trim()) errors.push('DDNS vendor is required when DDNS is enabled.');
  if (ddnsEnabled && ddnsIpv6.length && !ipv6Enabled) errors.push('Enable IPv6 before selecting DDNS IPv6 addresses.');

  if (errors.length) return { item: null, errors };
  return {
    errors,
    item: {
      parent,
      name: `${parent}.${unit}`,
      tag,
      comment: d.comment.trim(),
      netflowProfile: d.netflow_profile.trim(),
      vsys: d.vsys.trim() || 'vsys1',
      zone: d.zone.trim(),
      routerType,
      routerName: routerType === 'none' ? '' : d.router_name.trim(),
      logicalVrf: d.logical_vrf.trim() || 'default',
      ipv4Mode,
      ipv4Addresses,
      dhcpDefaultRoute: ipv4Mode === 'dhcp' && yes(d.dhcp_default_route),
      dhcpRouteMetric,
      dhcpSendHostname: ipv4Mode === 'dhcp' && yes(d.dhcp_send_hostname),
      dhcpHostname: d.dhcp_hostname.trim() || 'system-hostname',
      ipv6Enabled,
      ipv6InterfaceId: d.ipv6_interface_id.trim() || 'EUI-64',
      ipv6Addresses,
      managementProfile: d.management_profile.trim(),
      mtu,
      adjustTcpMss,
      ipv4MssAdjustment: ipv4Mss,
      ipv6MssAdjustment: ipv6Mss,
      untagged,
      dhcpRelayServers,
      arpEntries, ndpNeighbors, ndpMonitor: yes(d.ndp_monitor), ndpDad: yes(d.ndp_dad),
      ndpDadAttempts, ndpNsInterval, ndpReachableTime, ndpProxyEnabled, ndpProxyAddresses,
      ddnsEnabled, ddnsHostname: d.ddns_hostname.trim(), ddnsVendor: d.ddns_vendor.trim(),
      ddnsCertProfile: d.ddns_cert_profile.trim(), ddnsUpdateInterval, ddnsIpv4, ddnsIpv6, ddnsVendorConfig,
    },
  };
};

export const subinterfaceToDraft = (s: Subinterface): SubinterfaceDraft => ({
  parent_interface: s.parent,
  unit: s.name.split('.')[1],
  tag: s.tag ? String(s.tag) : '',
  comment: s.comment,
  netflow_profile: s.netflowProfile,
  vsys: s.vsys,
  zone: s.zone,
  router_type: s.routerType,
  router_name: s.routerName,
  logical_vrf: s.logicalVrf,
  ipv4_mode: s.ipv4Mode,
  ipv4_addresses: s.ipv4Addresses.join('; '),
  dhcp_default_route: s.dhcpDefaultRoute ? 'yes' : 'no',
  dhcp_route_metric: s.dhcpRouteMetric === null ? '' : String(s.dhcpRouteMetric),
  dhcp_send_hostname: s.dhcpSendHostname ? 'yes' : 'no',
  dhcp_hostname: s.dhcpHostname,
  ipv6_enabled: s.ipv6Enabled ? 'yes' : 'no',
  ipv6_interface_id: s.ipv6InterfaceId,
  ipv6_addresses: s.ipv6Addresses.join('; '),
  management_profile: s.managementProfile,
  mtu: s.mtu === null ? '' : String(s.mtu),
  adjust_tcp_mss: s.adjustTcpMss ? 'yes' : 'no',
  ipv4_mss_adjustment: s.ipv4MssAdjustment === null ? '40' : String(s.ipv4MssAdjustment),
  ipv6_mss_adjustment: s.ipv6MssAdjustment === null ? '60' : String(s.ipv6MssAdjustment),
  untagged_sub_interface: s.untagged ? 'yes' : 'no',
  dhcp_relay_servers: s.dhcpRelayServers.join('; '),
  arp_entries: s.arpEntries.map((a) => `${a.name}=${a.hw_address}`).join('; '),
  ndp_neighbors: s.ndpNeighbors.map((a) => `${a.name}=${a.hw_address}`).join('; '),
  ndp_monitor: s.ndpMonitor ? 'yes' : 'no', ndp_dad: s.ndpDad ? 'yes' : 'no',
  ndp_dad_attempts: s.ndpDadAttempts === null ? '' : String(s.ndpDadAttempts),
  ndp_ns_interval: s.ndpNsInterval === null ? '' : String(s.ndpNsInterval),
  ndp_reachable_time: s.ndpReachableTime === null ? '' : String(s.ndpReachableTime),
  ndp_proxy_enabled: s.ndpProxyEnabled ? 'yes' : 'no',
  ndp_proxy_addresses: s.ndpProxyAddresses.map((a) => `${a.negate ? '!' : ''}${a.name}`).join('; '),
  ddns_enabled: s.ddnsEnabled ? 'yes' : 'no', ddns_hostname: s.ddnsHostname,
  ddns_vendor: s.ddnsVendor, ddns_cert_profile: s.ddnsCertProfile,
  ddns_update_interval: s.ddnsUpdateInterval === null ? '' : String(s.ddnsUpdateInterval),
  ddns_ipv4: s.ddnsIpv4.join('; '), ddns_ipv6: s.ddnsIpv6.join('; '),
  ddns_vendor_config: s.ddnsVendorConfig.map((a) => `${a.name}=${a.value}`).join('; '),
});

// ---------- CSV ----------
const splitCsvLine = (line: string): string[] => {
  const out: string[] = [];
  let cur = '';
  let q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) {
      if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; }
      else if (c === '"') q = false;
      else cur += c;
    } else if (c === '"') q = true;
    else if (c === ',') { out.push(cur); cur = ''; }
    else cur += c;
  }
  out.push(cur);
  return out;
};
const csvCell = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
const normHeader = (h: string) => h.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');

export const generateSubinterfaceCsvTemplate = (): string => {
  const rows: Partial<SubinterfaceDraft>[] = [
    { parent_interface: 'ethernet1/1', unit: '100', tag: '100', comment: 'Users VLAN', arp_entries: '10.0.100.2=00:11:22:33:44:55', zone: 'Trust', router_type: 'virtual', router_name: 'default', ipv4_mode: 'static', ipv4_addresses: '10.0.100.1/24', management_profile: 'Allow-Ping', dhcp_relay_servers: '10.0.0.10; 10.0.0.11' },
    { parent_interface: 'ae1', unit: '200', tag: '200', comment: 'Servers dual-stack', ndp_neighbors: '2001:db8:200::2=00:11:22:33:44:66', ndp_proxy_enabled: 'yes', ndp_proxy_addresses: '2001:db8:201::/64', zone: 'Servers', router_type: 'logical', router_name: 'LR-1', logical_vrf: 'default', ipv4_mode: 'static', ipv4_addresses: '10.0.200.1/24', ipv6_enabled: 'yes', ipv6_addresses: '2001:db8:200::1/64', mtu: '9000', adjust_tcp_mss: 'yes' },
    { parent_interface: 'ethernet1/2', unit: '300', tag: '300', comment: 'ISP handoff', ddns_enabled: 'yes', ddns_hostname: 'branch.example.com', ddns_vendor: 'dyndns', ddns_vendor_config: 'username=REPLACE_ME; password=REPLACE_ME', zone: 'Untrust', router_type: 'virtual', router_name: 'default', ipv4_mode: 'dhcp', dhcp_default_route: 'yes', dhcp_route_metric: '10' },
  ];
  const base = createSubinterfaceDraft();
  const lines = [SUBINTERFACE_CSV_COLUMNS.join(',')];
  rows.forEach((r) => {
    const full = { ...base, ...r };
    lines.push(SUBINTERFACE_CSV_COLUMNS.map((c) => csvCell(full[c])).join(','));
  });
  return lines.join('\n') + '\n';
};

export const subinterfacesToCsv = (items: Subinterface[]): string =>
  [SUBINTERFACE_CSV_COLUMNS.join(','), ...items.map((s) => {
    const d = subinterfaceToDraft(s);
    return SUBINTERFACE_CSV_COLUMNS.map((c) => csvCell(d[c])).join(',');
  })].join('\n') + '\n';

export const parseSubinterfaceCsv = (text: string): { items: Subinterface[]; errors: string[] } => {
  const lines: string[] = [];
  let record = '', quoted = false;
  for (const c of text.replace(/^\uFEFF/, '')) {
    if (c === '"') quoted = !quoted;
    if (c === '\n' && !quoted) { if (record.trim()) lines.push(record.replace(/\r$/, '')); record = ''; }
    else record += c;
  }
  if (record.trim()) lines.push(record);
  if (quoted) return { items: [], errors: ['The CSV has an unclosed quoted cell.'] };
  if (!lines.length) return { items: [], errors: ['The CSV file appears to be empty.'] };
  const header = splitCsvLine(lines[0]).map(normHeader);
  if (!header.includes('parent_interface')) {
    return { items: [], errors: ['Missing required column "parent_interface". Download the template for the expected format.'] };
  }
  const items: Subinterface[] = [];
  const errors: string[] = [];
  const seen = new Set<string>();
  lines.slice(1).forEach((line, n) => {
    const cells = splitCsvLine(line);
    const draft = createSubinterfaceDraft();
    // Blank or missing columns fall back to the same defaults as the UI.
    header.forEach((h, i) => {
      const v = (cells[i] ?? '').trim();
      if ((SUBINTERFACE_CSV_COLUMNS as string[]).includes(h) && v) (draft as unknown as Record<string, string>)[h] = v;
    });
    const { item, errors: rowErrors } = parseSubinterfaceDraft(draft);
    if (!item) {
      errors.push(`Line ${n + 2}: ${rowErrors.join(' ')} Row skipped.`);
      return;
    }
    if (seen.has(item.name)) {
      errors.push(`Line ${n + 2}: ${item.name} is listed more than once. Row skipped.`);
      return;
    }
    seen.add(item.name);
    items.push(item);
  });
  return { items, errors };
};

// ---------- Output ----------
const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
const ifType = (s: Subinterface) => (s.parent.startsWith('ae') ? 'aggregate-ethernet' : 'ethernet');

export const subinterfaceToXml = (s: Subinterface): string => {
  let x = '';
  if (!s.untagged) x += `<tag>${s.tag}</tag>`;
  if (s.comment) x += `<comment>${esc(s.comment)}</comment>`;
  if (s.netflowProfile) x += `<netflow-profile>${esc(s.netflowProfile)}</netflow-profile>`;
  if (s.ipv4Mode === 'static') x += `<ip>${s.ipv4Addresses.map((a) => `<entry name='${a}'/>`).join('')}</ip>`;
  if (s.ipv4Mode === 'dhcp') {
    x += '<dhcp-client><enable>yes</enable>';
    x += `<create-default-route>${s.dhcpDefaultRoute ? 'yes' : 'no'}</create-default-route>`;
    if (s.dhcpRouteMetric !== null) x += `<default-route-metric>${s.dhcpRouteMetric}</default-route-metric>`;
    if (s.dhcpSendHostname) x += `<send-hostname><enable>yes</enable><hostname>${esc(s.dhcpHostname)}</hostname></send-hostname>`;
    x += '</dhcp-client>';
  }
  if (s.ipv6Enabled) {
    x += `<ipv6><enabled>yes</enabled><interface-id>${esc(s.ipv6InterfaceId)}</interface-id>`;
    if (s.ipv6Addresses.length) {
      x += `<address>${s.ipv6Addresses.map((a) => `<entry name='${a}'><enable-on-interface>yes</enable-on-interface></entry>`).join('')}</address>`;
    }
    x += `<neighbor-discovery><enable-dad>${s.ndpDad ? 'yes' : 'no'}</enable-dad><enable-ndp-monitor>${s.ndpMonitor ? 'yes' : 'no'}</enable-ndp-monitor>`;
    if (s.ndpDadAttempts !== null) x += `<dad-attempts>${s.ndpDadAttempts}</dad-attempts>`;
    if (s.ndpNsInterval !== null) x += `<ns-interval>${s.ndpNsInterval}</ns-interval>`;
    if (s.ndpReachableTime !== null) x += `<reachable-time>${s.ndpReachableTime}</reachable-time>`;
    if (s.ndpNeighbors.length) x += `<neighbor>${s.ndpNeighbors.map((a) => `<entry name='${a.name}'><hw-address>${a.hw_address}</hw-address></entry>`).join('')}</neighbor>`;
    x += '</neighbor-discovery></ipv6>';
  }
  if (s.managementProfile) x += `<interface-management-profile>${esc(s.managementProfile)}</interface-management-profile>`;
  if (s.mtu !== null) x += `<mtu>${s.mtu}</mtu>`;
  if (s.adjustTcpMss) {
    x += '<adjust-tcp-mss><enable>yes</enable>';
    if (s.ipv4MssAdjustment !== null) x += `<ipv4-mss-adjustment>${s.ipv4MssAdjustment}</ipv4-mss-adjustment>`;
    if (s.ipv6MssAdjustment !== null) x += `<ipv6-mss-adjustment>${s.ipv6MssAdjustment}</ipv6-mss-adjustment>`;
    x += '</adjust-tcp-mss>';
  }
  if (s.arpEntries.length) x += `<arp>${s.arpEntries.map((a) => `<entry name='${a.name}'><hw-address>${a.hw_address}</hw-address></entry>`).join('')}</arp>`;
  if (s.ndpProxyEnabled) x += `<ndp-proxy><enabled>yes</enabled><address>${s.ndpProxyAddresses.map((a) => `<entry name='${a.name}'><negate>${a.negate ? 'yes' : 'no'}</negate></entry>`).join('')}</address></ndp-proxy>`;
  if (s.ddnsEnabled) {
    x += `<ddns-config><ddns-enabled>yes</ddns-enabled><ddns-hostname>${esc(s.ddnsHostname)}</ddns-hostname><ddns-vendor>${esc(s.ddnsVendor)}</ddns-vendor>`;
    if (s.ddnsCertProfile) x += `<ddns-cert-profile>${esc(s.ddnsCertProfile)}</ddns-cert-profile>`;
    if (s.ddnsUpdateInterval !== null) x += `<ddns-update-interval>${s.ddnsUpdateInterval}</ddns-update-interval>`;
    if (s.ddnsIpv4.length) x += `<ddns-ip>${s.ddnsIpv4.map((a) => `<member>${a}</member>`).join('')}</ddns-ip>`;
    if (s.ddnsIpv6.length) x += `<ddns-ipv6>${s.ddnsIpv6.map((a) => `<member>${a}</member>`).join('')}</ddns-ipv6>`;
    if (s.ddnsVendorConfig.length) x += `<ddns-vendor-config>${s.ddnsVendorConfig.map((a) => `<entry name='${esc(a.name)}'><value>${esc(a.value)}</value></entry>`).join('')}</ddns-vendor-config>`;
    x += '</ddns-config>';
  }
  return x;
};

const devicePrefix = (t: InterfaceTarget) =>
  t.target === 'panorama'
    ? `/config/devices/entry[@name='localhost.localdomain']/template/entry[@name='${t.template}']/config/devices/entry[@name='localhost.localdomain']`
    : `/config/devices/entry[@name='localhost.localdomain']`;

interface XmlCall { comment: string; xpath: string; element: string }

export const buildXmlCalls = (s: Subinterface, t: InterfaceTarget): XmlCall[] => {
  const p = devicePrefix(t);
  const calls: XmlCall[] = [{
    comment: `Create subinterface ${s.name}`,
    xpath: `${p}/network/interface/${ifType(s)}/entry[@name='${s.parent}']/layer3/units/entry[@name='${s.name}']`,
    element: subinterfaceToXml(s),
  }];
  if (s.routerType === 'virtual') {
    calls.push({ comment: `Attach ${s.name} to virtual router ${s.routerName}`, xpath: `${p}/network/virtual-router/entry[@name='${s.routerName}']/interface`, element: `<member>${s.name}</member>` });
  }
  if (s.routerType === 'logical') {
    calls.push({ comment: `Attach ${s.name} to logical router ${s.routerName} (VRF ${s.logicalVrf})`, xpath: `${p}/network/logical-router/entry[@name='${s.routerName}']/vrf/entry[@name='${s.logicalVrf}']/interface`, element: `<member>${s.name}</member>` });
  }
  calls.push({ comment: `Assign ${s.name} to virtual system ${s.vsys}`, xpath: `${p}/vsys/entry[@name='${s.vsys}']/import/network/interface`, element: `<member>${s.name}</member>` });
  if (s.zone) {
    calls.push({ comment: `Add ${s.name} to security zone ${s.zone}`, xpath: `${p}/vsys/entry[@name='${s.vsys}']/zone/entry[@name='${s.zone}']/network/layer3`, element: `<member>${s.name}</member>` });
  }
  if (s.dhcpRelayServers.length) {
    calls.push({ comment: `Enable DHCP relay on ${s.name}`, xpath: `${p}/network/dhcp/interface/entry[@name='${s.name}']`, element: `<relay><ip><enabled>yes</enabled><server>${s.dhcpRelayServers.map((r) => `<member>${r}</member>`).join('')}</server></ip></relay>` });
  }
  return calls;
};

const shellDouble = (v: string) => v.replace(/[\\"$`]/g, (c) => `\\${c}`);

const targetLabel = (t: InterfaceTarget) =>
  t.target === 'panorama' ? `Panorama template "${t.template}"` : 'Firewall (direct)';

export const generateSubinterfaceXmlApi = (items: Subinterface[], t: InterfaceTarget): string => {
  const host = t.host || '{firewall}';
  let out = '# Palo Alto PAN-OS XML API - Layer 3 Subinterfaces\n';
  out += `# Target: ${targetLabel(t)}\n`;
  out += `# Replace ${t.apiKeyPlaceholder} with a valid API key.\n`;
  out += '# Referenced zones, routers, management/NetFlow profiles must exist or will be created empty.\n\n';
  items.forEach((s) => {
    out += `# ==== ${s.name} ====\n`;
    buildXmlCalls(s, t).forEach((c) => {
      out += `# ${c.comment}\n`;
      out += `curl -k -X POST "https://${host}/api/" \\\n`;
      out += '  --data-urlencode "type=config" \\\n';
      out += '  --data-urlencode "action=set" \\\n';
      out += `  --data-urlencode "key=${t.apiKeyPlaceholder}" \\\n`;
      out += `  --data-urlencode "xpath=${shellDouble(c.xpath)}" \\\n`;
      out += `  --data-urlencode "element=${shellDouble(c.element)}"\n\n`;
    });
  });
  out += '# ==== Commit ====\n';
  out += `curl -k -X POST "https://${host}/api/" \\\n  --data-urlencode "type=commit" \\\n  --data-urlencode "key=${t.apiKeyPlaceholder}" \\\n  --data-urlencode "cmd=<commit></commit>"\n`;
  if (t.target === 'panorama') {
    out += '\n# Then push the template to its devices from Panorama (Commit > Push to Devices).\n';
  }
  return out;
};

const q = (v: string) => (/[\s"]/.test(v) ? `"${v.replace(/"/g, '\\"')}"` : v);

export const generateSubinterfaceCli = (items: Subinterface[], t: InterfaceTarget): string => {
  const pre = t.target === 'panorama' ? `set template ${q(t.template)} config ` : 'set ';
  let out = '# Palo Alto PAN-OS CLI (configure mode) - Layer 3 Subinterfaces\n';
  out += `# Target: ${targetLabel(t)}\n\n`;
  items.forEach((s) => {
    const base = `${pre}network interface ${ifType(s)} ${s.parent} layer3 units ${s.name}`;
    out += `# ==== ${s.name} ====\n`;
    if (!s.untagged) out += `${base} tag ${s.tag}\n`;
    else out += `${base}\n`;
    if (s.comment) out += `${base} comment ${q(s.comment)}\n`;
    if (s.netflowProfile) out += `${base} netflow-profile ${q(s.netflowProfile)}\n`;
    s.ipv4Addresses.forEach((a) => (out += `${base} ip ${a}\n`));
    if (s.ipv4Mode === 'dhcp') {
      out += `${base} dhcp-client enable yes\n`;
      out += `${base} dhcp-client create-default-route ${s.dhcpDefaultRoute ? 'yes' : 'no'}\n`;
      if (s.dhcpRouteMetric !== null) out += `${base} dhcp-client default-route-metric ${s.dhcpRouteMetric}\n`;
      if (s.dhcpSendHostname) out += `${base} dhcp-client send-hostname enable yes hostname ${q(s.dhcpHostname)}\n`;
    }
    if (s.ipv6Enabled) {
      out += `${base} ipv6 enabled yes\n`;
      out += `${base} ipv6 interface-id ${s.ipv6InterfaceId}\n`;
      s.ipv6Addresses.forEach((a) => (out += `${base} ipv6 address ${a} enable-on-interface yes\n`));
    }
    s.arpEntries.forEach((a) => { out += `${base} arp ${a.name} hw-address ${a.hw_address}\n`; });
    if (s.ipv6Enabled) {
      out += `${base} ipv6 neighbor-discovery enable-dad ${s.ndpDad ? 'yes' : 'no'}\n`;
      out += `${base} ipv6 neighbor-discovery enable-ndp-monitor ${s.ndpMonitor ? 'yes' : 'no'}\n`;
      if (s.ndpDadAttempts !== null) out += `${base} ipv6 neighbor-discovery dad-attempts ${s.ndpDadAttempts}\n`;
      if (s.ndpNsInterval !== null) out += `${base} ipv6 neighbor-discovery ns-interval ${s.ndpNsInterval}\n`;
      if (s.ndpReachableTime !== null) out += `${base} ipv6 neighbor-discovery reachable-time ${s.ndpReachableTime}\n`;
      s.ndpNeighbors.forEach((a) => { out += `${base} ipv6 neighbor-discovery neighbor ${a.name} hw-address ${a.hw_address}\n`; });
    }
    if (s.ndpProxyEnabled) {
      out += `${base} ndp-proxy enabled yes\n`;
      s.ndpProxyAddresses.forEach((a) => { out += `${base} ndp-proxy address ${a.name} negate ${a.negate ? 'yes' : 'no'}\n`; });
    }
    if (s.ddnsEnabled) {
      const dd = `${base} ddns-config`;
      out += `${dd} ddns-enabled yes\n${dd} ddns-hostname ${q(s.ddnsHostname)}\n${dd} ddns-vendor ${q(s.ddnsVendor)}\n`;
      if (s.ddnsCertProfile) out += `${dd} ddns-cert-profile ${q(s.ddnsCertProfile)}\n`;
      if (s.ddnsUpdateInterval !== null) out += `${dd} ddns-update-interval ${s.ddnsUpdateInterval}\n`;
      s.ddnsIpv4.forEach((a) => { out += `${dd} ddns-ip ${a}\n`; });
      s.ddnsIpv6.forEach((a) => { out += `${dd} ddns-ipv6 ${a}\n`; });
      s.ddnsVendorConfig.forEach((a) => { out += `${dd} ddns-vendor-config ${q(a.name)} value ${q(a.value)}\n`; });
    }
    if (s.managementProfile) out += `${base} interface-management-profile ${q(s.managementProfile)}\n`;
    if (s.mtu !== null) out += `${base} mtu ${s.mtu}\n`;
    if (s.adjustTcpMss) {
      out += `${base} adjust-tcp-mss enable yes\n`;
      if (s.ipv4MssAdjustment !== null) out += `${base} adjust-tcp-mss ipv4-mss-adjustment ${s.ipv4MssAdjustment}\n`;
      if (s.ipv6MssAdjustment !== null) out += `${base} adjust-tcp-mss ipv6-mss-adjustment ${s.ipv6MssAdjustment}\n`;
    }
    if (s.routerType === 'virtual') out += `${pre}network virtual-router ${q(s.routerName)} interface ${s.name}\n`;
    if (s.routerType === 'logical') out += `${pre}network logical-router ${q(s.routerName)} vrf ${q(s.logicalVrf)} interface ${s.name}\n`;
    out += `${pre}vsys ${s.vsys} import network interface ${s.name}\n`;
    if (s.zone) out += `${pre}vsys ${s.vsys} zone ${q(s.zone)} network layer3 ${s.name}\n`;
    if (s.dhcpRelayServers.length) {
      out += `${pre}network dhcp interface ${s.name} relay ip enabled yes\n`;
      s.dhcpRelayServers.forEach((r) => (out += `${pre}network dhcp interface ${s.name} relay ip server ${r}\n`));
    }
    out += '\n';
  });
  out += '# On a single-vsys firewall, "set vsys vsys1 ..." can be entered as "set zone ..." / "set import ...".\n';
  out += 'commit\n';
  return out;
};

export const generateSubinterfaceRawXml = (items: Subinterface[], t: InterfaceTarget): string =>
  items.map((s) => buildXmlCalls(s, t).map((c) => `<!-- ${c.comment} -->\n<!-- xpath: ${c.xpath} -->\n${c.element}`).join('\n\n')).join('\n\n') + '\n';
