import React, { useMemo, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/components/ui/use-toast';
import { downloadFile } from '@/lib/exportUtils';
import {
  Subinterface, SubinterfaceDraft, InterfaceTarget,
  createSubinterfaceDraft, parseSubinterfaceDraft, subinterfaceToDraft, parseSubinterfaceCsv,
  generateSubinterfaceCsvTemplate, subinterfacesToCsv, generateSubinterfaceXmlApi, generateSubinterfaceCli, generateSubinterfaceRawXml,
} from '@/lib/panosInterfaceUtils';
import { generateSubinterfaceTerraform, generateSubinterfaceAssignmentCli } from '@/lib/panosInterfaceTerraform';
import { Copy, Download, FileSpreadsheet, Pencil, Plus, Trash2, Upload } from 'lucide-react';

type Key = keyof SubinterfaceDraft;

const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <fieldset className="rounded-lg border border-border/60 p-4 space-y-3">
    <legend className="px-1 text-sm font-semibold">{title}</legend>
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{children}</div>
  </fieldset>
);

const PanosInterfaceBuilder: React.FC = () => {
  const { toast } = useToast();
  const [draft, setDraft] = useState<SubinterfaceDraft>(createSubinterfaceDraft());
  const [editing, setEditing] = useState<number | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [items, setItems] = useState<Subinterface[]>([]);
  const [csvErrors, setCsvErrors] = useState<string[]>([]);
  const [target, setTarget] = useState<InterfaceTarget>({ target: 'firewall', host: '', template: '', apiKeyPlaceholder: '{api_key}' });
  const [format, setFormat] = useState('xml');
  const fileRef = useRef<HTMLInputElement>(null);

  const set = (k: Key) => (v: string) => setDraft((d) => ({ ...d, [k]: v }));
  const text = (k: Key, label: string, placeholder = '', hint = '') => (
    <div className="space-y-1">
      <Label htmlFor={`si-${k}`}>{label}</Label>
      <Input id={`si-${k}`} value={draft[k]} placeholder={placeholder} onChange={(e) => set(k)(e.target.value)} />
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
  const toggle = (k: Key, label: string) => (
    <div className="flex items-center gap-2 pt-6">
      <Switch id={`si-${k}`} checked={draft[k] === 'yes'} onCheckedChange={(c) => set(k)(c ? 'yes' : 'no')} />
      <Label htmlFor={`si-${k}`}>{label}</Label>
    </div>
  );
  const choose = (k: Key, label: string, options: [string, string][]) => (
    <div className="space-y-1">
      <Label>{label}</Label>
      <Select value={draft[k]} onValueChange={set(k)}>
        <SelectTrigger aria-label={label}><SelectValue /></SelectTrigger>
        <SelectContent>{options.map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent>
      </Select>
    </div>
  );

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const { item, errors: errs } = parseSubinterfaceDraft(draft);
    if (!item) { setErrors(errs); return; }
    if (items.some((s, i) => s.name === item.name && i !== editing)) { setErrors([`${item.name} is already in the list.`]); return; }
    setItems((list) => (editing === null ? [...list, item] : list.map((s, i) => (i === editing ? item : s))));
    setErrors([]);
    setEditing(null);
    setDraft({ ...createSubinterfaceDraft(), parent_interface: draft.parent_interface, vsys: draft.vsys, router_type: draft.router_type, router_name: draft.router_name, logical_vrf: draft.logical_vrf });
    toast({ title: editing === null ? 'Subinterface added' : 'Subinterface updated', description: item.name });
  };

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const { items: parsed, errors: errs } = parseSubinterfaceCsv(await file.text());
    const existing = new Set(items.map((s) => s.name));
    const fresh = parsed.filter((s) => !existing.has(s.name));
    const dupes = parsed.filter((s) => existing.has(s.name)).map((s) => `${s.name} is already in the list — skipped.`);
    setItems((list) => [...list, ...fresh]);
    setCsvErrors([...errs, ...dupes]);
    toast({ title: 'CSV imported', description: `${fresh.length} subinterface(s) added.` });
    e.target.value = '';
  };

  const output = useMemo(() => {
    if (!items.length) return '';
    if (format === 'tf') return generateSubinterfaceTerraform(items, target);
    if (format === 'cli') return generateSubinterfaceCli(items, target);
    if (format === 'raw') return generateSubinterfaceRawXml(items, target);
    return generateSubinterfaceXmlApi(items, target);
  }, [items, target, format]);
  const panoramaMissing = target.target === 'panorama' && !target.template.trim();

  const copy = async () => { await navigator.clipboard.writeText(output); toast({ title: 'Copied to clipboard' }); };
  const download = () => downloadFile(output, format === 'tf' ? 'panos-subinterfaces.tf' : format === 'cli' ? 'panos-subinterfaces-cli.txt' : format === 'raw' ? 'panos-subinterfaces.xml' : 'panos-subinterfaces-xml-api.sh', 'text/plain');

  const ipv4 = draft.ipv4_mode;
  return (
    <div className="space-y-8">
      <Tabs defaultValue="manual">
        <TabsList>
          <TabsTrigger value="manual">Create in UI</TabsTrigger>
          <TabsTrigger value="csv">Upload CSV</TabsTrigger>
        </TabsList>

        <TabsContent value="manual">
          <form noValidate onSubmit={save} className="space-y-4">
            <Section title="General">
              {text('parent_interface', 'Parent interface', 'ethernet1/1 or ae1 (example)')}
              {text('unit', 'Subinterface number', '100', `Interface name: ${draft.parent_interface || 'ethernet1/1'}.${draft.unit || '100'}`)}
              {text('tag', 'VLAN tag', draft.unit || '1-4094', 'Blank uses the subinterface number')}
              {text('comment', 'Comment')}
              {text('netflow_profile', 'NetFlow profile (optional)')}
              {toggle('untagged_sub_interface', 'Untagged subinterface')}
            </Section>

            <Section title="Assignment">
              {choose('router_type', 'Routing', [['virtual', 'Virtual router (legacy routing)'], ['logical', 'Logical router (advanced routing)'], ['none', 'None']])}
              {draft.router_type !== 'none' && text('router_name', draft.router_type === 'logical' ? 'Logical router' : 'Virtual router', 'default')}
              {draft.router_type === 'logical' && text('logical_vrf', 'Logical router VRF', 'default')}
              {text('vsys', 'Virtual system', 'vsys1')}
              {text('zone', 'Security zone', 'e.g. Trust')}
            </Section>

            <Section title="IPv4">
              {choose('ipv4_mode', 'Address type', [['static', 'Static'], ['dhcp', 'DHCP client'], ['none', 'None']])}
              {ipv4 === 'static' && text('ipv4_addresses', 'IPv4 addresses', '10.0.100.1/24', 'Separate several with ; or ,')}
              {ipv4 === 'dhcp' && toggle('dhcp_default_route', 'Create default route from server')}
              {ipv4 === 'dhcp' && text('dhcp_route_metric', 'Default route metric', '10')}
              {ipv4 === 'dhcp' && toggle('dhcp_send_hostname', 'Send hostname')}
              {ipv4 === 'dhcp' && draft.dhcp_send_hostname === 'yes' && text('dhcp_hostname', 'Hostname', 'system-hostname')}
            </Section>

            <Section title="IPv6">
              {toggle('ipv6_enabled', 'Enable IPv6 on the interface')}
              {draft.ipv6_enabled === 'yes' && text('ipv6_interface_id', 'Interface ID', 'EUI-64')}
              {draft.ipv6_enabled === 'yes' && text('ipv6_addresses', 'IPv6 addresses', '2001:db8:100::1/64', 'Separate several with ;')}
            </Section>

            <Section title="DHCP relay">
              {ipv4 === 'dhcp'
                ? <p className="text-sm text-muted-foreground sm:col-span-3">Not available while the interface gets its own address by DHCP.</p>
                : text('dhcp_relay_servers', 'DHCP relay servers (optional)', '10.0.0.10; 10.0.0.11', 'Up to 8 IPv4 servers')}
            </Section>

            <Section title="Static ARP">
              {text('arp_entries', 'Static ARP entries (optional)', '10.0.100.2=00:11:22:33:44:55', 'Use IPv4=MAC; separate entries with semicolons.')}
            </Section>

            <Section title="NDP (IPv6 neighbours)">
              <p className="text-xs text-muted-foreground sm:col-span-2 lg:col-span-3">Enable IPv6 above to configure neighbour discovery or NDP proxy.</p>
              {draft.ipv6_enabled === 'yes' && <>
                {text('ndp_neighbors', 'Static NDP neighbours (optional)', '2001:db8::2=00:11:22:33:44:55', 'Use IPv6=MAC; separate entries with semicolons.')}
                {toggle('ndp_monitor', 'Enable NDP monitoring')}
                {toggle('ndp_dad', 'Enable duplicate address detection')}
                {text('ndp_dad_attempts', 'DAD attempts (optional)', '1', '0–10; blank leaves the device default')}
                {text('ndp_ns_interval', 'Solicitation interval (seconds)', '', '1–3600; blank leaves the device default')}
                {text('ndp_reachable_time', 'Reachable time (seconds)', '', '10–36000; blank leaves the device default')}
                {toggle('ndp_proxy_enabled', 'Enable NDP proxy')}
                {draft.ndp_proxy_enabled === 'yes' && text('ndp_proxy_addresses', 'NDP proxy addresses / prefixes', '2001:db8:100::/64; !2001:db8:100::10', 'Separate with semicolons. Prefix an excluded address with !.')}
              </>}
            </Section>

            <Section title="Dynamic DNS (DDNS)">
              {toggle('ddns_enabled', 'Enable DDNS')}
              {draft.ddns_enabled === 'yes' && <>
                {text('ddns_hostname', 'DDNS hostname', 'branch.example.com')}
                {text('ddns_vendor', 'DDNS vendor', 'Exact vendor value from your device', 'Use the vendor identifier shown in your PAN-OS API browser.')}
                {text('ddns_cert_profile', 'DDNS certificate profile (optional)')}
                {text('ddns_update_interval', 'DDNS update interval (days)', '1', '1–30 days')}
                {text('ddns_ipv4', 'DDNS IPv4 addresses (optional)', '10.0.100.1', 'Separate with semicolons; blank leaves address selection to the device.')}
                {text('ddns_ipv6', 'DDNS IPv6 addresses (optional)', '2001:db8::1', 'IPv6 must be enabled; separate with semicolons.')}
                {text('ddns_vendor_config', 'DDNS provider parameters (optional)', 'username=REPLACE_ME; password=REPLACE_ME', 'Use provider-specific name=value pairs; separate with semicolons.')}
                <p className="text-xs text-destructive sm:col-span-2 lg:col-span-3">Use placeholders rather than real passwords in shared CSVs or downloads. Provider parameter names vary; verify them on your device. Protect Terraform state if you add credentials.</p>
              </>}
            </Section>

            <Section title="Advanced">
              {text('management_profile', 'Management profile (optional)', 'e.g. Allow-Ping')}
              {text('mtu', 'MTU (optional)', '1500', '576-9216')}
              {toggle('adjust_tcp_mss', 'Adjust TCP MSS')}
              {draft.adjust_tcp_mss === 'yes' && text('ipv4_mss_adjustment', 'IPv4 MSS adjustment', '40')}
              {draft.adjust_tcp_mss === 'yes' && text('ipv6_mss_adjustment', 'IPv6 MSS adjustment', '60')}
            </Section>

            {errors.length > 0 && (
              <ul role="alert" className="text-sm text-destructive list-disc pl-5 space-y-1">{errors.map((e) => <li key={e}>{e}</li>)}</ul>
            )}
            <div className="flex gap-2">
              <Button type="submit" className="gap-2"><Plus className="size-4" />{editing === null ? 'Add subinterface' : 'Save changes'}</Button>
              {editing !== null && <Button type="button" variant="outline" onClick={() => { setEditing(null); setDraft(createSubinterfaceDraft()); setErrors([]); }}>Cancel</Button>}
            </div>
          </form>
        </TabsContent>

        <TabsContent value="csv" className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Download the template, fill in one row per subinterface, then upload it. Blank cells use the same defaults as the form. ARP/NDP entries use address=MAC; DDNS parameters use name=value. Separate multiple entries with semicolons. NDP proxy exclusions start with !. Older templates still import.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" className="gap-2" onClick={() => downloadFile(generateSubinterfaceCsvTemplate(), 'panos-subinterfaces-template.csv', 'text/csv')}>
              <FileSpreadsheet className="size-4" />Download template
            </Button>
            <Button className="gap-2" onClick={() => fileRef.current?.click()}><Upload className="size-4" />Upload CSV</Button>
            <input ref={fileRef} type="file" accept=".csv,text/csv" className="hidden" data-testid="subinterface-csv" onChange={onFile} />
          </div>
          {csvErrors.length > 0 && (
            <ul role="alert" className="text-sm text-destructive list-disc pl-5 space-y-1">{csvErrors.map((e) => <li key={e}>{e}</li>)}</ul>
          )}
        </TabsContent>
      </Tabs>

      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h2 className="text-lg font-semibold">Subinterfaces ({items.length})</h2>
          {items.length > 0 && (
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => downloadFile(subinterfacesToCsv(items), 'panos-subinterfaces.csv', 'text/csv')}>Export CSV</Button>
              <Button variant="outline" size="sm" onClick={() => setItems([])}>Clear all</Button>
            </div>
          )}
        </div>
        {items.length === 0 ? (
          <p className="text-sm text-muted-foreground">No subinterfaces yet — add one above or upload a CSV.</p>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-border/60">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-left">
                <tr>{['Interface', 'Tag', 'Zone', 'Router', 'IPv4', 'IPv6', ''].map((h) => <th key={h} className="p-2 font-medium">{h}</th>)}</tr>
              </thead>
              <tbody>
                {items.map((s, i) => (
                  <tr key={s.name} className="border-t border-border/60">
                    <td className="p-2 font-mono">{s.name}</td>
                    <td className="p-2">{s.untagged ? 'untagged' : s.tag}</td>
                    <td className="p-2">{s.zone || '—'}</td>
                    <td className="p-2">{s.routerType === 'none' ? '—' : `${s.routerType === 'logical' ? 'LR' : 'VR'} ${s.routerName}`}</td>
                    <td className="p-2">{s.ipv4Mode === 'dhcp' ? 'DHCP client' : s.ipv4Addresses.join(', ') || '—'}</td>
                    <td className="p-2">{s.ipv6Enabled ? s.ipv6Addresses.join(', ') || 'enabled' : '—'}</td>
                    <td className="p-2 whitespace-nowrap text-right">
                      <Button variant="ghost" size="icon" aria-label={`Edit ${s.name}`} onClick={() => { setDraft(subinterfaceToDraft(s)); setEditing(i); setErrors([]); window.scrollTo({ top: 0, behavior: 'smooth' }); }}><Pencil className="size-4" /></Button>
                      <Button variant="ghost" size="icon" aria-label={`Delete ${s.name}`} onClick={() => setItems((l) => l.filter((_, j) => j !== i))}><Trash2 className="size-4" /></Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Output</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1">
            <Label>Push to</Label>
            <Select value={target.target} onValueChange={(v) => setTarget((t) => ({ ...t, target: v as InterfaceTarget['target'] }))}>
              <SelectTrigger aria-label="Push to"><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="firewall">Firewall directly</SelectItem><SelectItem value="panorama">Panorama template</SelectItem></SelectContent>
            </Select>
          </div>
          {target.target === 'panorama' && (
            <div className="space-y-1">
              <Label htmlFor="si-template">Template name</Label>
              <Input id="si-template" value={target.template} placeholder="e.g. Branch-Template" onChange={(e) => setTarget((t) => ({ ...t, template: e.target.value }))} />
            </div>
          )}
          <div className="space-y-1">
            <Label htmlFor="si-host">{target.target === 'panorama' ? 'Panorama address' : 'Firewall address'}</Label>
            <Input id="si-host" value={target.host} placeholder="{firewall}" onChange={(e) => setTarget((t) => ({ ...t, host: e.target.value }))} />
          </div>
        </div>
        {panoramaMissing && <p className="text-sm text-destructive">Enter the Panorama template name to generate output.</p>}
        <Tabs value={format} onValueChange={setFormat}>
          <TabsList className="h-auto flex flex-wrap justify-start">
            <TabsTrigger value="xml">XML API</TabsTrigger>
            <TabsTrigger value="cli">CLI set commands</TabsTrigger>
            <TabsTrigger value="raw">Raw XML</TabsTrigger>
            <TabsTrigger value="tf">Terraform HCL</TabsTrigger>
          </TabsList>
        </Tabs>
        {format === 'tf' && <div className="space-y-2 text-sm">
          <p className="text-destructive">Before applying: import existing zones and logical routers, and merge their existing settings and interface memberships into the generated resources. Otherwise Terraform may remove them.</p>
          <p className="text-muted-foreground">Uses PaloAltoNetworks/panos v2.x. Run init and plan first; Terraform does not commit or push automatically. For a direct firewall, also run the companion virtual-system assignment commands after applying.</p>
          {target.target === 'firewall' && <Button variant="outline" disabled={!items.length} onClick={() => downloadFile(generateSubinterfaceAssignmentCli(items, target), 'panos-subinterfaces-vsys-assignments.txt', 'text/plain')}>Download vsys assignment commands</Button>}
        </div>}
        <Textarea readOnly aria-label="Generated configuration" value={panoramaMissing ? '' : output} placeholder="Add subinterfaces to see the generated configuration." className="font-mono text-xs min-h-[320px]" />
        <div className="flex gap-2">
          <Button variant="outline" className="gap-2" disabled={!output || panoramaMissing} onClick={copy}><Copy className="size-4" />Copy</Button>
          <Button className="gap-2" disabled={!output || panoramaMissing} onClick={download}><Download className="size-4" />Download</Button>
        </div>
        <p className="text-xs text-muted-foreground">
          Zones, routers and profiles you reference should already exist. Review the candidate configuration before committing.
        </p>
      </section>
    </div>
  );
};

export default PanosInterfaceBuilder;
