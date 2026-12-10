import { describe, test, expect } from 'bun:test';
import { createSubinterfaceDraft, parseSubinterfaceDraft, parseSubinterfaceCsv, generateSubinterfaceCsvTemplate, generateSubinterfaceXmlApi, generateSubinterfaceCli, subinterfaceToDraft, subinterfacesToCsv, generateSubinterfaceRawXml } from './panosInterfaceUtils';

import { generateSubinterfaceTerraform, generateSubinterfaceAssignmentCli } from './panosInterfaceTerraform';

const fw = { target: 'firewall', host: 'fw.example.com', template: '', apiKeyPlaceholder: '{api_key}' };
const draft = (o = {}) => ({ ...createSubinterfaceDraft(), parent_interface: 'ethernet1/1', unit: '100', ipv4_addresses: '10.0.100.1/24', zone: 'Trust', ...o });

describe('PAN-OS subinterfaces', () => {
  test('builds name and defaults tag to unit number', () => {
    const { item } = parseSubinterfaceDraft(draft());
    expect(item.name).toBe('ethernet1/1.100');
    expect(item.tag).toBe(100);
  });
  test('rejects bad parent, tag, addresses and relay with DHCP client', () => {
    expect(parseSubinterfaceDraft(draft({ parent_interface: 'eth1' })).item).toBeNull();
    expect(parseSubinterfaceDraft(draft({ tag: '5000' })).item).toBeNull();
    expect(parseSubinterfaceDraft(draft({ ipv4_addresses: '10.0.0.300/24' })).item).toBeNull();
    expect(parseSubinterfaceDraft(draft({ ipv6_enabled: 'yes', ipv6_addresses: '2001:db8::zz/64' })).item).toBeNull();
    expect(parseSubinterfaceDraft(draft({ ipv4_mode: 'dhcp', dhcp_relay_servers: '10.0.0.10' })).item).toBeNull();
  });
  test('XML API covers interface, router, vsys, zone and relay', () => {
    const { item } = parseSubinterfaceDraft(draft({ dhcp_relay_servers: '10.0.0.10', ipv6_enabled: 'yes', ipv6_addresses: '2001:db8::1/64' }));
    const out = generateSubinterfaceXmlApi([item], fw);
    expect(out).toContain("ethernet/entry[@name='ethernet1/1']/layer3/units/entry[@name='ethernet1/1.100']");
    expect(out).toContain('<tag>100</tag>');
    expect(out).toContain("virtual-router/entry[@name='default']/interface");
    expect(out).toContain("zone/entry[@name='Trust']/network/layer3");
    expect(out).toContain('import/network/interface');
    expect(out).toContain('<member>10.0.0.10</member>');
    expect(out).toContain("<entry name='2001:db8::1/64'>");
  });
  test('aggregate parent, logical router and Panorama template paths', () => {
    const { item } = parseSubinterfaceDraft(draft({ parent_interface: 'ae1', router_type: 'logical', router_name: 'LR-1' }));
    const t = { ...fw, target: 'panorama', template: 'Branch-T' };
    const xml = generateSubinterfaceXmlApi([item], t);
    expect(xml).toContain("template/entry[@name='Branch-T']");
    expect(xml).toContain('aggregate-ethernet');
    expect(xml).toContain("logical-router/entry[@name='LR-1']/vrf/entry[@name='default']");
    expect(generateSubinterfaceCli([item], t)).toContain('set template Branch-T config network logical-router LR-1 vrf default interface ae1.100');
  });
  test('DHCP client output', () => {
    const { item } = parseSubinterfaceDraft(draft({ ipv4_mode: 'dhcp', ipv4_addresses: '' }));
    expect(generateSubinterfaceXmlApi([item], fw)).toContain('<dhcp-client><enable>yes</enable><create-default-route>yes</create-default-route><default-route-metric>10</default-route-metric>');
  });
  test('CSV template imports cleanly and round-trips drafts', () => {
    const { items, errors } = parseSubinterfaceCsv(generateSubinterfaceCsvTemplate());
    expect(errors).toEqual([]);
    expect(items.map((i) => i.name)).toEqual(['ethernet1/1.100', 'ae1.200', 'ethernet1/2.300']);
    items.forEach((i) => expect(parseSubinterfaceDraft(subinterfaceToDraft(i)).item).toEqual(i));
  });
  test('CSV skips duplicates and invalid rows with line numbers', () => {
    const { items, errors } = parseSubinterfaceCsv('Parent Interface,unit,ipv4_addresses\nethernet1/1,10,10.0.0.1/24\nethernet1/1,10,10.0.0.1/24\nbad,11,10.0.0.1/24');
    expect(items).toHaveLength(1);
    expect(errors[0]).toContain('Line 3');
    expect(errors[1]).toContain('Line 4');
  });
});

describe('ARP, NDP and DDNS', () => {
  const advanced = {
    arp_entries: '10.0.100.2=AA:BB:CC:DD:EE:FF', ipv6_enabled: 'yes',
    ipv6_addresses: '2001:db8::1/64', ndp_neighbors: '2001:db8::2=00:11:22:33:44:55',
    ndp_monitor: 'yes', ndp_dad_attempts: '2', ndp_ns_interval: '3', ndp_reachable_time: '60',
    ndp_proxy_enabled: 'yes', ndp_proxy_addresses: '2001:db8:100::/64; !2001:db8:100::5',
    ddns_enabled: 'yes', ddns_hostname: 'branch.example.com', ddns_vendor: 'dyndns',
    ddns_cert_profile: 'DDNS-Cert', ddns_update_interval: '7', ddns_ipv4: '10.0.100.1',
    ddns_ipv6: '2001:db8::1', ddns_vendor_config: 'username=REPLACE_ME; password=REPLACE_ME',
  };
  test('normalizes ARP and round-trips all added settings through CSV', () => {
    const { item, errors } = parseSubinterfaceDraft(draft(advanced));
    expect(errors).toEqual([]);
    expect(item.arpEntries[0].hw_address).toBe('aa:bb:cc:dd:ee:ff');
    expect(item.ndpProxyAddresses[1]).toEqual({ name: '2001:db8:100::5', negate: true });
    expect(parseSubinterfaceCsv(subinterfacesToCsv([item])).items).toEqual([item]);
  });
  test('generates ARP, NDP and DDNS in XML API, raw XML and CLI', () => {
    const { item } = parseSubinterfaceDraft(draft(advanced));
    for (const out of [generateSubinterfaceXmlApi([item], fw), generateSubinterfaceRawXml([item], fw)]) {
      expect(out).toContain('<arp>');
      expect(out).toContain('<hw-address>aa:bb:cc:dd:ee:ff</hw-address>');
      expect(out).toContain('<enable-ndp-monitor>yes</enable-ndp-monitor>');
      expect(out).toContain('<dad-attempts>2</dad-attempts>');
      expect(out).toContain('<negate>yes</negate>');
      expect(out).toContain('<ddns-update-interval>7</ddns-update-interval>');
      expect(out).toContain('<ddns-vendor-config>');
    }
    const cli = generateSubinterfaceCli([item], fw);
    expect(cli).toContain('arp 10.0.100.2 hw-address aa:bb:cc:dd:ee:ff');
    expect(cli).toContain('ndp-proxy address 2001:db8:100::5 negate yes');
    expect(cli).toContain('ddns-config ddns-vendor-config password value REPLACE_ME');
  });
  test('rejects invalid neighbour IPs and MACs and duplicate ARP entries', () => {
    for (const arp_entries of ['300.1.1.1=aa:bb:cc:dd:ee:ff', '10.0.0.1=bad', '10.0.0.1=aa:bb:cc:dd:ee:ff; 10.0.0.1=aa:bb:cc:dd:ee:ff']) expect(parseSubinterfaceDraft(draft({ arp_entries })).item).toBeNull();
    expect(parseSubinterfaceDraft(draft({ ipv6_enabled: 'yes', ndp_neighbors: '2001:::1=aa:bb:cc:dd:ee:ff' })).item).toBeNull();
  });
  test('requires IPv6 for NDP and enabled proxy for proxy entries', () => {
    expect(parseSubinterfaceDraft(draft({ ndp_proxy_enabled: 'yes' })).item).toBeNull();
    expect(parseSubinterfaceDraft(draft({ ndp_monitor: 'yes' })).item).toBeNull();
    expect(parseSubinterfaceDraft(draft({ ipv6_enabled: 'yes', ndp_proxy_addresses: '2001:db8::/64' })).item).toBeNull();
    expect(parseSubinterfaceDraft(draft({ ipv6_enabled: 'yes', ndp_proxy_enabled: 'yes', ndp_proxy_addresses: 'bad' })).item).toBeNull();
  });
  test('validates NDP timer limits', () => {
    for (const o of [{ ndp_dad_attempts: '11' }, { ndp_ns_interval: '0' }, { ndp_reachable_time: '36001' }]) expect(parseSubinterfaceDraft(draft({ ipv6_enabled: 'yes', ...o })).item).toBeNull();
  });
  test('requires hostname and vendor for DDNS and validates intervals and addresses', () => {
    expect(parseSubinterfaceDraft(draft({ ddns_enabled: 'yes' })).item).toBeNull();
    for (const o of [{ ddns_update_interval: '31' }, { ddns_ipv4: '999.1.1.1' }, { ddns_ipv6: '2001:::1' }]) expect(parseSubinterfaceDraft(draft({ ...advanced, ...o })).item).toBeNull();
    expect(parseSubinterfaceDraft(draft({ ddns_enabled: 'yes', ddns_hostname: 'branch.example.com', ddns_vendor: 'dyndns', ddns_ipv6: '2001:db8::1' })).item).toBeNull();
  });
  test('CSV supports quoted multi-line entries and older templates', () => {
    const csv = 'parent_interface,unit,ipv4_addresses,arp_entries\nethernet1/1,100,10.0.100.1/24,"10.0.100.2=aa:bb:cc:dd:ee:ff\n10.0.100.3=aa:bb:cc:dd:ee:00"';
    const { items, errors } = parseSubinterfaceCsv(csv);
    expect(errors).toEqual([]); expect(items[0].arpEntries).toHaveLength(2);
    expect(parseSubinterfaceCsv('parent_interface,unit,ipv4_addresses\nethernet1/1,100,10.0.100.1/24').items[0].ddnsEnabled).toBe(false);
  });
  test('shell output keeps DDNS values literal', () => {
    const { item } = parseSubinterfaceDraft(draft({ ...advanced, ddns_vendor_config: 'password=$TOKEN`echo test`' }));
    const out = generateSubinterfaceXmlApi([item], fw);
    expect(out).toContain('\\$TOKEN\\`echo test\\`');
  });
  test('Terraform includes both parent types, advanced settings and grouped assignments', () => {
    const one = parseSubinterfaceDraft(draft(advanced)).item;
    const two = parseSubinterfaceDraft(draft({ ...advanced, parent_interface: 'ae1', unit: '200', router_type: 'logical', router_name: 'LR-1' })).item;
    const tf = generateSubinterfaceTerraform([one, two], fw);
    expect(tf).toContain('resource "panos_ethernet_layer3_subinterface"');
    expect(tf).toContain('resource "panos_aggregate_layer3_subinterface"');
    expect(tf).toContain('resource "panos_virtual_router_interface"');
    expect(tf).toContain('resource "panos_logical_router"');
    expect(tf.match(/resource "panos_zone"/g)).toHaveLength(1);
    expect(tf).toContain('panos_ethernet_layer3_subinterface.subinterface_1.name');
    expect(tf).toContain('arp = ['); expect(tf).toContain('ndp_proxy = {'); expect(tf).toContain('ddns_config = {');
    expect(tf).toContain('ddns_update_interval = 7');
    expect(generateSubinterfaceAssignmentCli([one], fw)).toContain('set vsys vsys1 import network interface ethernet1/1.100');
    expect(generateSubinterfaceTerraform([one], { ...fw, target: 'panorama', template: 'Branch-T' })).toContain('vsys = "vsys1"');
  });
  test('Terraform escapes authored interpolation and excludes disabled features', () => {
    const item = parseSubinterfaceDraft(draft({ comment: '${unsafe} %{unsafe}' })).item;
    const tf = generateSubinterfaceTerraform([item], fw);
    expect(tf).toContain('$${unsafe} %%{unsafe}');
    expect(tf).not.toContain('ddns_config ='); expect(tf).not.toContain('ndp_proxy =');
  });
});
