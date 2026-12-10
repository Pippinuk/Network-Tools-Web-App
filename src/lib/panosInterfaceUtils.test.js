import { describe, test, expect } from 'bun:test';
import { createSubinterfaceDraft, parseSubinterfaceDraft, parseSubinterfaceCsv, generateSubinterfaceCsvTemplate, generateSubinterfaceXmlApi, generateSubinterfaceCli, subinterfaceToDraft } from './panosInterfaceUtils';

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
