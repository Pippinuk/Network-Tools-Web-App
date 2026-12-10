import { Subinterface, InterfaceTarget } from './panosInterfaceUtils';

// HCL strings must keep user-authored interpolation sequences literal.
const str = (v: string) => JSON.stringify(v).replace(/\$\{/g, '$$$${').replace(/%\{/g, '%%{');
const hcl = (v: unknown): string => {
  if (typeof v === 'string') return str(v);
  if (Array.isArray(v)) return `[${v.map(hcl).join(', ')}]`;
  if (v && typeof v === 'object') return `{\n${Object.entries(v).filter(([, x]) => x !== null && x !== undefined).map(([k, x]) => `    ${k} = ${hcl(x)}`).join('\n')}\n  }`;
  return String(v);
};
const resource = (type: string, id: string, attrs: Record<string, unknown>) =>
  `resource "${type}" "${id}" {\n${Object.entries(attrs).filter(([, v]) => v !== null && v !== undefined).map(([k, v]) => `  ${k} = ${hcl(v)}`).join('\n')}\n}\n`;

/** Native provider resources; existing shared routers/zones need importing and merging before apply. */
export const generateSubinterfaceTerraform = (items: Subinterface[], t: InterfaceTarget): string => {
  const location = (vsys?: string) => t.target === 'panorama'
    ? { template: { name: t.template, ...(vsys ? { vsys } : {}) } }
    : vsys ? { vsys: { name: vsys } } : { ngfw: {} };
  const ref = (i: number) => `${items[i].parent.startsWith('ae') ? 'panos_aggregate_layer3_subinterface' : 'panos_ethernet_layer3_subinterface'}.subinterface_${i + 1}.name`;
  // Use references rather than literals for membership dependency ordering.
  const refs = new Map(items.map((s, i) => [s.name, `__REF_${i}__`]));
  let out = `# PAN-OS Layer 3 subinterfaces — PaloAltoNetworks/panos v2.x
# Run terraform init and terraform plan; review before applying.
# Parent interfaces, profiles and the Panorama template must already exist.
# IMPORTANT: import existing zones/logical routers and merge ALL existing memberships
# and settings into these resources before apply, or Terraform can remove them.
# Direct-firewall vsys import is not exposed by the subinterface resource.
# Apply the companion assignment CLI after Terraform, then commit on the device.
# Terraform does not automatically commit or push a Panorama template.
# DDNS provider credentials can appear in state: protect it and use sensitive variables.

terraform {
  required_providers {
    panos = {
      source = "PaloAltoNetworks/panos"
      version = "~> 2.0"
    }
  }
}

variable "panos_hostname" {
  type = string
  default = ${str(t.host || (t.target === 'panorama' ? 'panorama.example.com' : 'firewall.example.com'))}
}
variable "panos_api_key" {
  type = string
  sensitive = true
}
provider "panos" {
  hostname = var.panos_hostname
  api_key = var.panos_api_key
}

`;
  items.forEach((s, i) => {
    const attrs: Record<string, unknown> = {
      location: location(t.target === 'panorama' ? s.vsys : undefined), parent: s.parent, name: s.name,
      tag: s.untagged ? undefined : s.tag, comment: s.comment || undefined,
      netflow_profile: s.netflowProfile || undefined,
      ip: s.ipv4Addresses.length ? s.ipv4Addresses.map((name) => ({ name })) : undefined,
      dhcp_client: s.ipv4Mode === 'dhcp' ? { enable: true, create_default_route: s.dhcpDefaultRoute, default_route_metric: s.dhcpRouteMetric, send_hostname: s.dhcpSendHostname ? { enable: true, hostname: s.dhcpHostname } : undefined } : undefined,
      ipv6: s.ipv6Enabled ? {
        enabled: true, interface_id: s.ipv6InterfaceId,
        address: s.ipv6Addresses.map((name) => ({ name, enable_on_interface: true })),
        neighbor_discovery: { enable_dad: s.ndpDad, enable_ndp_monitor: s.ndpMonitor, dad_attempts: s.ndpDadAttempts, ns_interval: s.ndpNsInterval, reachable_time: s.ndpReachableTime, neighbor: s.ndpNeighbors.length ? s.ndpNeighbors : undefined },
      } : undefined,
      arp: s.arpEntries.length ? s.arpEntries : undefined,
      ndp_proxy: s.ndpProxyEnabled ? { enabled: true, address: s.ndpProxyAddresses } : undefined,
      ddns_config: s.ddnsEnabled ? {
        ddns_enabled: true, ddns_hostname: s.ddnsHostname, ddns_vendor: s.ddnsVendor,
        ddns_cert_profile: s.ddnsCertProfile || undefined, ddns_update_interval: s.ddnsUpdateInterval,
        ddns_ip: s.ddnsIpv4.length ? s.ddnsIpv4 : undefined, ddns_ipv6: s.ddnsIpv6.length ? s.ddnsIpv6 : undefined,
        ddns_vendor_config: s.ddnsVendorConfig.length ? s.ddnsVendorConfig : undefined,
      } : undefined,
      interface_management_profile: s.managementProfile || undefined, mtu: s.mtu,
      adjust_tcp_mss: s.adjustTcpMss ? { enable: true, ipv4_mss_adjustment: s.ipv4MssAdjustment, ipv6_mss_adjustment: s.ipv6MssAdjustment } : undefined,
    };
    out += resource(s.parent.startsWith('ae') ? 'panos_aggregate_layer3_subinterface' : 'panos_ethernet_layer3_subinterface', `subinterface_${i + 1}`, attrs) + '\n';
    if (s.routerType === 'virtual') out += resource('panos_virtual_router_interface', `router_attachment_${i + 1}`, { location: location(), virtual_router: s.routerName, interface: refs.get(s.name) }) + '\n';
    if (s.dhcpRelayServers.length) out += resource('panos_dhcp', `relay_${i + 1}`, { location: location(), name: refs.get(s.name), relay: { ip: { enabled: true, server: s.dhcpRelayServers } } }) + '\n';
  });
  const zones = new Map<string, Subinterface[]>(), routers = new Map<string, Subinterface[]>();
  items.forEach((s) => {
    if (s.zone) { const k = JSON.stringify([s.vsys, s.zone]); zones.set(k, [...(zones.get(k) || []), s]); }
    if (s.routerType === 'logical') routers.set(s.routerName, [...(routers.get(s.routerName) || []), s]);
  });
  let n = 0;
  zones.forEach((members) => { const s = members[0]; out += resource('panos_zone', `zone_${++n}`, { location: location(s.vsys), name: s.zone, network: { layer3: members.map((m) => refs.get(m.name)) } }) + '\n'; });
  n = 0;
  routers.forEach((members, name) => {
    const vrfs = [...new Set(members.map((s) => s.logicalVrf))].map((vrf) => ({ name: vrf, interface: members.filter((s) => s.logicalVrf === vrf).map((s) => refs.get(s.name)) }));
    out += resource('panos_logical_router', `logical_router_${++n}`, { location: location(), name, vrf: vrfs }) + '\n';
  });
  items.forEach((_, i) => { out = out.split(str(`__REF_${i}__`)).join(ref(i)); });
  return out;
};

/** Separate commands only for the provider's direct-firewall vsys assignment gap. */
export const generateSubinterfaceAssignmentCli = (items: Subinterface[], t: InterfaceTarget): string =>
  t.target === 'panorama' ? '# Panorama template vsys assignments are handled by Terraform.\n' :
    '# Configure mode: run after Terraform apply, then review and commit.\n' + items.map((s) => `set vsys ${s.vsys} import network interface ${s.name}`).join('\n') + '\ncommit\n';
