import React, { useState } from 'react';
import { AlertTriangle, Copy, Download, Plug, Plus, Server, Trash2 } from 'lucide-react';
import Navigation from '@/components/Navigation';
import Logo from '@/components/Logo';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { downloadFile } from '@/lib/exportUtils';
import { FlexUniDraft, FlexUniOptions, defaultFlexUniOptions, generateFlexUniConfig, generateFlexUniCsvTemplate, parseFlexUniCsv, validateFlexUni } from '@/lib/vossFlexUniUtils';

const ACTIONS: { key: keyof FlexUniOptions; label: string; hint: string }[] = [
  { key: 'disableAutoSense', label: 'Disable auto-sense', hint: 'no auto-sense enable' },
  { key: 'enableFlexUni', label: 'Enable Flex-UNI', hint: 'flex-uni enable' },
  { key: 'setUntagged', label: 'Set untagged ports on the I-SID', hint: 'i-sid … elan / untagged-traffic port …' },
  { key: 'bouncePorts', label: 'Restart the ports afterwards', hint: 'shutdown / no shutdown' },
  { key: 'configureTerminal', label: 'Start with configure terminal', hint: 'configure terminal' },
];

export default function VossFlexUni() {
  const [rows, setRows] = useState<FlexUniDraft[]>([{ ports: '', isid: '' }]);
  const [options, setOptions] = useState<FlexUniOptions>(defaultFlexUniOptions);
  const [csvErrors, setCsvErrors] = useState<string[]>([]);
  const { toast } = useToast();

  const untouched = rows.every(row => !row.ports.trim() && !row.isid.trim() && !row.switchName?.trim());
  const errors = untouched ? [] : validateFlexUni(rows, options);
  const config = !untouched && !errors.length ? generateFlexUniConfig(rows, options) : '';

  const update = (index: number, patch: Partial<FlexUniDraft>) => setRows(rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  const importCsv = async (file: File) => {
    try {
      const result = parseFlexUniCsv(await file.text(), options);
      setCsvErrors(result.errors);
      if (result.errors.length) return;
      setRows(result.rows);
      toast({ title: 'CSV imported', description: `${result.rows.length} entries loaded. Commands are grouped by switch name.` });
    } catch {
      setCsvErrors(['Could not read the CSV. Please choose the file again.']);
    }
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(config);
      toast({ title: 'Commands copied', description: 'Paste them into your VOSS CLI session.' });
    } catch {
      toast({ title: 'Could not copy', description: 'Please select and copy the commands manually.', variant: 'destructive' });
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/30 flex flex-col theme-transition">
      <header className="w-full max-w-7xl mx-auto flex items-center p-6"><Navigation /><Logo /></header>
      <main className="flex-1 w-full max-w-6xl mx-auto px-6 pb-10">
        <section className="text-center pt-6 pb-10">
          <div className="inline-flex items-center rounded-full bg-primary/10 text-primary px-3 py-1 text-sm font-medium"><Server className="size-4 mr-2" />Extreme Networks VOSS</div>
          <h1 className="mt-4 text-3xl md:text-4xl font-bold tracking-tight">VOSS Flex-UNI Ports</h1>
          <p className="mt-3 text-muted-foreground max-w-xl mx-auto">Turn off auto-sense, enable Flex-UNI and send a port’s untagged traffic to an I-SID — ready to paste into the CLI.</p>
        </section>

        <div className="grid gap-6 lg:grid-cols-2 items-start">
          <section className="glass-panel p-5 sm:p-7 space-y-6" aria-labelledby="ports-heading">
            <h2 id="ports-heading" className="text-xl font-semibold flex items-center gap-2"><Plug className="size-5" />Ports and I-SIDs</h2>
            <div className="space-y-3">
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" className="gap-2" onClick={() => downloadFile(generateFlexUniCsvTemplate(), 'voss-flex-uni-template.csv', 'text/csv')}><Download className="size-4" />Download CSV template</Button>
              </div>
              <Label htmlFor="flex-uni-csv">Upload CSV</Label>
              <Input id="flex-uni-csv" type="file" accept=".csv,text/csv" onChange={e => { const file = e.target.files?.[0]; e.target.value = ''; if (file) void importCsv(file); }} />
              <p className="text-xs text-muted-foreground">Use switch_name, ports and isid columns. Put comma-separated ports in double quotes. A successful upload replaces the entries below; the switches are grouped in the order they first appear.</p>
              {csvErrors.length > 0 && (
                <div role="alert" className="text-sm text-destructive space-y-2">
                  <p>CSV not imported. Your current entries are unchanged. Please fix these issues and upload again:</p>
                  <ul className="list-disc pl-5 space-y-1">{csvErrors.map((error, index) => <li key={index}>{error}</li>)}</ul>
                </div>
              )}
            </div>
            <div className="space-y-4">
              {rows.map((row, index) => (
                <div key={index} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] gap-2 items-end">
                  <div className="space-y-2 col-span-3">
                    <Label htmlFor={`switch-${index}`}>Switch DNS name (optional){rows.length > 1 ? ` (entry ${index + 1})` : ''}</Label>
                    <Input id={`switch-${index}`} className="font-mono" placeholder="e.g. switch-a.example.com" value={row.switchName ?? ''} onChange={e => update(index, { switchName: e.target.value })} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor={`ports-${index}`}>Ports{rows.length > 1 ? ` (entry ${index + 1})` : ''}</Label>
                    <Input id={`ports-${index}`} className="font-mono" placeholder="e.g. 1/1, 1/3-1/5" value={row.ports} onChange={e => update(index, { ports: e.target.value })} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor={`isid-${index}`}>I-SID{rows.length > 1 ? ` (entry ${index + 1})` : ''}</Label>
                    <Input id={`isid-${index}`} className="font-mono" inputMode="numeric" placeholder="e.g. 10101010" value={row.isid} disabled={!options.setUntagged} onChange={e => update(index, { isid: e.target.value })} />
                  </div>
                  <Button variant="ghost" size="icon" disabled={rows.length === 1} onClick={() => setRows(rows.filter((_, i) => i !== index))}>
                    <Trash2 className="size-4" /><span className="sr-only">Remove entry {index + 1}</span>
                  </Button>
                </div>
              ))}
              <p className="text-xs text-muted-foreground">Separate several ports with commas, or use a range. Add another entry for a different I-SID or switch. Switch names are comment headers only — never CLI commands. Names are required in the CSV; leave blank for an unnamed manual configuration.</p>
              <Button variant="outline" size="sm" className="gap-2" onClick={() => setRows([...rows, { ports: '', isid: '' }])}><Plus className="size-4" />Add another I-SID</Button>
            </div>

            <Separator />

            <div className="space-y-4">
              <h3 className="font-medium">What to include</h3>
              {ACTIONS.map(action => (
                <div key={action.key} className="flex items-start gap-3">
                  <Switch id={action.key} checked={options[action.key]} onCheckedChange={checked => setOptions({ ...options, [action.key]: checked })} />
                  <div>
                    <Label htmlFor={action.key}>{action.label}</Label>
                    <p className="text-xs text-muted-foreground font-mono">{action.hint}</p>
                  </div>
                </div>
              ))}
              {options.bouncePorts && (
                <p className="flex items-start gap-2 text-sm text-destructive"><AlertTriangle className="size-4 mt-0.5 shrink-0" />Restarting the ports briefly drops anything connected to them.</p>
              )}
            </div>
          </section>

          <section className="glass-panel p-5 sm:p-7 space-y-4" aria-labelledby="output-heading">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="output-heading" className="text-xl font-semibold">CLI commands</h2>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" className="gap-2" disabled={!config} onClick={copy}><Copy className="size-4" />Copy</Button>
                <Button variant="outline" size="sm" className="gap-2" disabled={!config} onClick={() => downloadFile(config, 'voss-flex-uni.txt', 'text/plain')}><Download className="size-4" />Download</Button>
              </div>
            </div>
            {errors.length > 0 ? (
              <ul role="alert" className="space-y-1 text-sm text-destructive list-disc pl-5">
                {errors.map(error => <li key={error}>{error}</li>)}
              </ul>
            ) : config ? (
              <Textarea readOnly aria-label="Generated CLI commands" value={config} className="h-96 font-mono text-xs" />
            ) : (
              <p className="text-sm text-muted-foreground">Enter a port and an I-SID to see the commands here.</p>
            )}
          </section>
        </div>
      </main>

      <footer className="w-full max-w-7xl mx-auto p-6 mt-auto">
        <Separator className="mb-6" />
        <div className="flex flex-col sm:flex-row justify-between items-center gap-4 text-muted-foreground text-sm">
          <Logo iconClassName="size-4" textClassName="text-base" />
          <p>© {new Date().getFullYear()} SwitchCraft. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
