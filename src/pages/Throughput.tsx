import React, { useState } from 'react';
import { Activity, ArrowRight, Clock, Copy, Gauge, Info, RotateCcw, Settings2 } from 'lucide-react';
import Navigation from '@/components/Navigation';
import Logo from '@/components/Logo';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { useToast } from '@/hooks/use-toast';
import {
  BandwidthUnit,
  Bottleneck,
  DataUnit,
  MAX_WINDOW_MIB,
  WindowMode,
  calculateTransfer,
  formatBandwidth,
  formatDuration,
  formatWindowSize,
} from '@/lib/throughputUtils';

const selectClass = 'h-10 rounded-md border border-input bg-background px-3 text-sm w-full';
const bottleneckLabels: Record<Bottleneck, string> = {
  link: 'Link / overhead',
  window: 'TCP window / latency',
  loss: 'Packet loss',
};
const windowPresets = [
  { label: '64 KiB', value: 0.0625 },
  { label: '256 KiB', value: 0.25 },
  { label: '1 MiB', value: 1 },
  { label: '4 MiB', value: 4 },
  { label: '6 MiB', value: 6 },
  { label: '16 MiB', value: 16 },
];

function formatLimit(bps: number) {
  return Number.isFinite(bps) ? formatBandwidth(bps) : 'Not limiting';
}

export default function Throughput() {
  const [dataSize, setDataSize] = useState('100');
  const [dataUnit, setDataUnit] = useState<DataUnit>('GB');
  const [bandwidth, setBandwidth] = useState('1');
  const [bandwidthUnit, setBandwidthUnit] = useState<BandwidthUnit>('Gbps');
  const [latency, setLatency] = useState('20');
  const [efficiency, setEfficiency] = useState('90');
  const [packetLoss, setPacketLoss] = useState('0');
  const [mss, setMss] = useState('1460');
  const [windowMode, setWindowMode] = useState<WindowMode>('auto');
  const [windowSize, setWindowSize] = useState('4');
  const [hasInput, setHasInput] = useState(false);
  const { toast } = useToast();

  let result: ReturnType<typeof calculateTransfer> | undefined;
  let error = '';
  try {
    result = calculateTransfer({
      dataSize: Number(dataSize),
      dataUnit,
      bandwidth: Number(bandwidth),
      bandwidthUnit,
      latencyMs: latency.trim() ? Number(latency) : NaN,
      efficiencyPercent: Number(efficiency),
      windowMiB: Number(windowSize),
      windowMode,
      packetLossPercent: packetLoss.trim() ? Number(packetLoss) : NaN,
      mssBytes: Number(mss),
    });
  } catch (e) {
    error = e instanceof Error ? e.message : 'Please check your values.';
  }

  const advancedInvalid = !efficiency.trim() || Number(efficiency) <= 0 || Number(efficiency) > 100
    || !packetLoss.trim() || Number(packetLoss) < 0 || Number(packetLoss) >= 100
    || !windowSize.trim() || Number(windowSize) <= 0 || Number(windowSize) > MAX_WINDOW_MIB
    || !mss.trim() || !Number.isInteger(Number(mss)) || Number(mss) <= 0 || Number(mss) > 65535
    || (Number(packetLoss) > 0 && Number(latency) === 0);

  const reset = () => {
    setDataSize('100'); setDataUnit('GB'); setBandwidth('1'); setBandwidthUnit('Gbps');
    setLatency('20'); setEfficiency('90'); setPacketLoss('0'); setMss('1460');
    setWindowMode('auto'); setWindowSize('4'); setHasInput(false);
  };

  const copy = async () => {
    if (!hasInput || !result) return;
    const windowSetting = windowMode === 'auto' ? `Auto-tuned, maximum ${windowSize} MiB` : `Fixed at ${windowSize} MiB`;
    try {
      await navigator.clipboard.writeText([
        'SwitchCraft transfer estimate',
        `Data: ${dataSize} ${dataUnit}`,
        `Bandwidth: ${bandwidth} ${bandwidthUnit}`,
        `Latency (RTT): ${latency} ms`,
        `Usable bandwidth: ${efficiency}%`,
        `Average packet loss: ${packetLoss}%`,
        `TCP MSS: ${mss} bytes`,
        `Advertised TCP window: ${windowSetting}`,
        `Window in use: ${formatWindowSize(result.effectiveWindowMiB)}`,
        `Required window (BDP): ${formatWindowSize(result.requiredWindowMiB)}`,
        `Primary bottleneck: ${bottleneckLabels[result.bottleneck]}`,
        `Estimated transfer time: ${formatDuration(result.estimatedSeconds)}`,
        `Ideal minimum: ${formatDuration(result.idealSeconds)}`,
        `Effective throughput: ${formatBandwidth(result.effectiveBps)}`,
        'Single-stream steady-state estimate with one startup RTT. Mathis loss modelling is approximate; slow start, loss patterns, congestion-control differences and endpoint limits are excluded.',
      ].join('\n'));
      toast({ title: 'Estimate copied', description: 'Your settings, bottleneck and assumptions are included.' });
    } catch {
      toast({ title: 'Could not copy', description: 'Please select and copy the result manually.', variant: 'destructive' });
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/30 flex flex-col theme-transition">
      <header className="w-full max-w-7xl mx-auto flex items-center p-6"><Navigation /><Logo /></header>
      <main className="flex-1 w-full max-w-6xl mx-auto px-6 pb-10">
        <section className="text-center pt-6 pb-10">
          <div className="inline-flex items-center rounded-full bg-primary/10 text-primary px-3 py-1 text-sm font-medium"><Activity className="size-4 mr-2" />Transfer planning</div>
          <h1 className="mt-4 text-3xl md:text-4xl font-bold tracking-tight">Throughput Calculator</h1>
          <p className="mt-3 text-muted-foreground max-w-xl mx-auto">Estimate one TCP transfer using bandwidth, latency, its advertised window and packet loss.</p>
        </section>

        <div className="grid gap-6 lg:grid-cols-2 items-start">
          <section className="glass-panel p-5 sm:p-7 space-y-6" aria-labelledby="settings-heading" onChange={() => setHasInput(true)}>
            <div className="flex items-center justify-between gap-2">
              <h2 id="settings-heading" className="text-xl font-semibold">Your transfer</h2>
              <Button variant="ghost" size="sm" onClick={reset}><RotateCcw className="size-4 mr-2" />Reset</Button>
            </div>
            <div className="space-y-2">
              <Label htmlFor="transfer-size">Amount of data</Label>
              <div className="grid grid-cols-[1fr_100px] gap-2">
                <Input id="transfer-size" type="number" min="0" step="any" value={dataSize} onChange={e => setDataSize(e.target.value)} />
                <select aria-label="Data unit" className={selectClass} value={dataUnit} onChange={e => setDataUnit(e.target.value as DataUnit)}><option>MB</option><option>GB</option><option>TB</option></select>
              </div>
              <p className="text-xs text-muted-foreground">Megabytes, gigabytes or terabytes. 1 GB = 1,000 MB.</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="transfer-bandwidth">Connection bandwidth</Label>
              <div className="grid grid-cols-[1fr_100px] gap-2">
                <Input id="transfer-bandwidth" type="number" min="0" step="any" value={bandwidth} onChange={e => setBandwidth(e.target.value)} />
                <select aria-label="Bandwidth unit" className={selectClass} value={bandwidthUnit} onChange={e => setBandwidthUnit(e.target.value as BandwidthUnit)}><option>Kbps</option><option>Mbps</option><option>Gbps</option></select>
              </div>
              <p className="text-xs text-muted-foreground">Use the slowest link in the path. Bandwidth is in bits, not bytes.</p>
              <div className="flex flex-wrap gap-2" aria-label="Bandwidth presets">
                {[{ label: '100 Mbps', value: '100', unit: 'Mbps' }, { label: '1 Gbps', value: '1', unit: 'Gbps' }, { label: '10 Gbps', value: '10', unit: 'Gbps' }].map(preset => <Button key={preset.label} variant="outline" size="sm" onClick={() => { setHasInput(true); setBandwidth(preset.value); setBandwidthUnit(preset.unit as BandwidthUnit); }}>{preset.label}</Button>)}
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="transfer-latency">Latency / ping (round-trip, ms)</Label>
              <Input id="transfer-latency" type="number" min="0" step="any" value={latency} onChange={e => setLatency(e.target.value)} />
              <p className="text-xs text-muted-foreground">Enter your ping time. If you have one-way latency, double it. Use 0 for no latency.</p>
            </div>
            <details className="rounded-xl border bg-background/60 p-4">
              <summary className="cursor-pointer text-sm font-medium"><Settings2 className="inline size-4 mr-2" />Advanced settings</summary>
              <div className="mt-5 space-y-5">
                <div className="space-y-2">
                  <Label htmlFor="transfer-efficiency">Usable link bandwidth (%)</Label>
                  <Input id="transfer-efficiency" type="number" min="0" max="100" step="any" value={efficiency} onChange={e => setEfficiency(e.target.value)} />
                  <p className="text-xs text-muted-foreground">90% is a planning assumption for protocol overhead and shared traffic, not a measured value. Lower it for a VPN, tunnel or shared traffic; use 100% for a theoretical link.</p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="transfer-loss">Average packet loss (%)</Label>
                  <Input id="transfer-loss" type="number" min="0" max="100" step="any" value={packetLoss} onChange={e => setPacketLoss(e.target.value)} />
                  <p className="text-xs text-muted-foreground">Use 0 for a clean path. Above 0, the Mathis model estimates a steady-state loss limit.</p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="transfer-mss">TCP MSS (bytes)</Label>
                  <Input id="transfer-mss" type="number" min="1" max="65535" step="1" value={mss} onChange={e => setMss(e.target.value)} />
                  <p className="text-xs text-muted-foreground">Payload per packet for the loss calculation. 1,460 bytes suits a typical 1,500-byte MTU; lower it for VPN or tunnel overhead.</p>
                </div>
                <Separator />
                <div className="space-y-2">
                  <Label>TCP window behaviour</Label>
                  <div className="grid grid-cols-2 gap-2" role="group" aria-label="TCP window mode">
                    <Button type="button" variant={windowMode === 'auto' ? 'default' : 'outline'} aria-pressed={windowMode === 'auto'} onClick={() => { setHasInput(true); setWindowMode('auto'); }}>Auto-tuned</Button>
                    <Button type="button" variant={windowMode === 'fixed' ? 'default' : 'outline'} aria-pressed={windowMode === 'fixed'} onClick={() => { setHasInput(true); setWindowMode('fixed'); }}>Fixed window</Button>
                  </div>
                  <p className="text-xs text-muted-foreground">Auto-tuned uses the smaller of the required window and your maximum. Fixed always uses the value below.</p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="transfer-window">{windowMode === 'auto' ? 'Maximum advertised window (MiB)' : 'Advertised TCP window (MiB)'}</Label>
                  <Input id="transfer-window" type="number" min="0" max={MAX_WINDOW_MIB} step="any" value={windowSize} onChange={e => setWindowSize(e.target.value)} />
                  <div className="flex flex-wrap gap-2" role="group" aria-label="TCP window presets">
                    {windowPresets.map(preset => <Button key={preset.label} type="button" variant={Number(windowSize) === preset.value ? 'secondary' : 'outline'} size="sm" aria-pressed={Number(windowSize) === preset.value} onClick={() => { setHasInput(true); setWindowSize(String(preset.value)); }}>{preset.label}</Button>)}
                  </div>
                  <p className="text-xs text-muted-foreground">This is the advertised window, not the operating-system buffer. Maximum 1 GiB; 1 MiB = 1,048,576 bytes.</p>
                  {hasInput && result && <p className="text-xs font-medium" data-testid="window-guidance">Required for this path (BDP): {formatWindowSize(result.requiredWindowMiB)}. Window in use: {formatWindowSize(result.effectiveWindowMiB)}.</p>}
                </div>
              </div>
            </details>
          </section>

          <section className="space-y-4" aria-labelledby="estimate-heading">
            <div className="glass-panel p-5 sm:p-7 border-primary/20">
              <div className="flex items-center gap-2 text-primary"><Clock className="size-5" /><h2 id="estimate-heading" className="font-semibold">Estimated transfer time</h2></div>
              {hasInput && result ? <>
                <div role="status" aria-live="polite" aria-atomic="true" className="my-6">
                  <p className="text-4xl sm:text-5xl font-bold tracking-tight break-words" data-testid="estimated-time">{formatDuration(result.estimatedSeconds)}</p>
                  <p className="mt-3 text-sm text-muted-foreground">For {dataSize} {dataUnit} over {bandwidth} {bandwidthUnit}, using one TCP stream</p>
                </div>
                <Separator />
                <dl className="grid grid-cols-2 gap-5 my-6">
                  <div><dt className="text-xs text-muted-foreground flex items-center gap-1"><ArrowRight className="size-3" />Ideal minimum</dt><dd className="mt-1 text-lg font-semibold" data-testid="ideal-time">{formatDuration(result.idealSeconds)}</dd></div>
                  <div><dt className="text-xs text-muted-foreground flex items-center gap-1"><Gauge className="size-3" />Effective throughput</dt><dd className="mt-1 text-lg font-semibold" data-testid="effective-throughput">{formatBandwidth(result.effectiveBps)}</dd></div>
                  <div><dt className="text-xs text-muted-foreground">Required window (BDP)</dt><dd className="mt-1 text-lg font-semibold" data-testid="required-window">{formatWindowSize(result.requiredWindowMiB)}</dd></div>
                  <div><dt className="text-xs text-muted-foreground">Window in use</dt><dd className="mt-1 text-lg font-semibold" data-testid="effective-window">{formatWindowSize(result.effectiveWindowMiB)}</dd></div>
                </dl>
                <div className="rounded-lg border bg-background/60 p-4 mb-4 text-sm">
                  <span className="text-muted-foreground">Primary bottleneck</span>
                  <p className="mt-1 font-semibold" data-testid="bottleneck">{bottleneckLabels[result.bottleneck]}</p>
                </div>
                <p className="text-xs text-muted-foreground mb-4">Assumes {efficiency}% usable bandwidth, {latency} ms RTT, {packetLoss}% average packet loss and {mss}-byte MSS. Window mode: {windowMode === 'auto' ? `auto-tuned up to ${windowSize} MiB` : `fixed at ${windowSize} MiB`}.</p>
                {result.bottleneck === 'window' && <div className="rounded-lg bg-accent p-4 text-sm mb-4" role="note"><p className="font-semibold">The TCP window is limiting this transfer</p><p className="mt-1 text-muted-foreground">The {formatWindowSize(result.effectiveWindowMiB)} window is below the {formatWindowSize(result.requiredWindowMiB)} needed to fill the link. Increase the {windowMode === 'auto' ? 'maximum advertised window' : 'advertised window'} if the endpoint supports it, or consider parallel streams.</p></div>}
                {result.bottleneck === 'loss' && <div className="rounded-lg bg-accent p-4 text-sm mb-4" role="note"><p className="font-semibold">Packet loss is limiting this transfer</p><p className="mt-1 text-muted-foreground">The Mathis model caps throughput at {formatBandwidth(result.lossLimitBps)}. Increasing the window alone will not remove this limit; investigate loss and path quality.</p></div>}
                {result.bottleneck === 'link' && <p className="rounded-lg bg-muted/50 p-3 text-xs text-muted-foreground mb-4" role="note">The available link is the limiting factor; the current window and loss settings do not reduce it further.</p>}
                <details className="rounded-lg border bg-background/60 p-4 mb-4 text-sm">
                  <summary className="cursor-pointer font-medium">Compare the three limits</summary>
                  <dl className="mt-4 space-y-3">
                    <div className="flex justify-between gap-4"><dt className="text-muted-foreground">Usable link</dt><dd className="font-medium text-right" data-testid="link-limit">{formatBandwidth(result.linkLimitBps)}</dd></div>
                    <div className="flex justify-between gap-4"><dt className="text-muted-foreground">Window ÷ RTT</dt><dd className="font-medium text-right" data-testid="window-limit">{formatLimit(result.windowLimitBps)}</dd></div>
                    <div className="flex justify-between gap-4"><dt className="text-muted-foreground">Mathis loss estimate</dt><dd className="font-medium text-right" data-testid="loss-limit">{formatLimit(result.lossLimitBps)}</dd></div>
                  </dl>
                </details>
                <Button className="w-full gap-2" onClick={copy}><Copy className="size-4" />Copy estimate</Button>
              </> : hasInput ? <p role="alert" className="my-6 text-destructive">{error} {advancedInvalid && 'Check Advanced settings below Your transfer.'}</p> : <p className="my-6 rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground" data-testid="estimate-placeholder">Change any value to see your estimate.</p>}
            </div>
            <div className="rounded-xl border bg-background/70 p-5 text-sm">
              <h3 className="font-semibold flex items-center gap-2"><Info className="size-4 text-primary" />An estimate, not a speed test</h3>
              <p className="mt-2 text-muted-foreground leading-relaxed">TCP sends multiple packets before waiting for acknowledgements, so latency is not a delay for every packet. We take the lowest of usable link rate, advertised window ÷ RTT and the Mathis packet-loss estimate, then add one round trip for startup.</p>
              <p className="mt-3 text-muted-foreground leading-relaxed">The Mathis formula is a simplified steady-state approximation; modern congestion-control algorithms and bursty loss can behave differently. TCP slow start, connection handshakes, protocol behaviour and disk or CPU limits are excluded. Small transfers and lossy links may take longer. No data is uploaded and no network test is run.</p>
            </div>
          </section>
        </div>
      </main>
      <footer className="w-full max-w-7xl mx-auto p-6 mt-auto"><Separator className="mb-6" /><div className="flex flex-col sm:flex-row justify-between items-center gap-4 text-muted-foreground text-sm"><Logo iconClassName="size-4" textClassName="text-base" /><p>© {new Date().getFullYear()} SwitchCraft. All rights reserved.</p></div></footer>
    </div>
  );
}
