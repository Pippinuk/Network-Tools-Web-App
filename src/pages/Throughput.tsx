import React, { useState } from 'react';
import { Activity, ArrowRight, Clock, Copy, Gauge, Info, RotateCcw, Settings2 } from 'lucide-react';
import Navigation from '@/components/Navigation';
import Logo from '@/components/Logo';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { useToast } from '@/hooks/use-toast';
import { BandwidthUnit, DataUnit, calculateTransfer, formatBandwidth, formatDuration } from '@/lib/throughputUtils';

const selectClass = 'h-10 rounded-md border border-input bg-background px-3 text-sm w-full';

export default function Throughput() {
  const [dataSize, setDataSize] = useState('100');
  const [dataUnit, setDataUnit] = useState<DataUnit>('GB');
  const [bandwidth, setBandwidth] = useState('1');
  const [bandwidthUnit, setBandwidthUnit] = useState<BandwidthUnit>('Gbps');
  const [latency, setLatency] = useState('20');
  const [efficiency, setEfficiency] = useState('90');
  const [windowSize, setWindowSize] = useState('16');
  const { toast } = useToast();

  let result: ReturnType<typeof calculateTransfer> | undefined;
  let error = '';
  try {
    result = calculateTransfer({ dataSize: Number(dataSize), dataUnit, bandwidth: Number(bandwidth), bandwidthUnit, latencyMs: latency.trim() ? Number(latency) : NaN, efficiencyPercent: Number(efficiency), windowMiB: Number(windowSize) });
  } catch (e) {
    error = e instanceof Error ? e.message : 'Please check your values.';
  }

  const reset = () => {
    setDataSize('100'); setDataUnit('GB'); setBandwidth('1'); setBandwidthUnit('Gbps');
    setLatency('20'); setEfficiency('90'); setWindowSize('16');
  };
  const copy = async () => {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(`SwitchCraft transfer estimate\nData: ${dataSize} ${dataUnit}\nBandwidth: ${bandwidth} ${bandwidthUnit}\nLatency (RTT): ${latency} ms\nEfficiency: ${efficiency}%\nTCP window: ${windowSize} MiB (single stream)\nEstimated transfer time: ${formatDuration(result.estimatedSeconds)}\nIdeal minimum: ${formatDuration(result.idealSeconds)}\nEffective throughput: ${formatBandwidth(result.effectiveBps)}\nSimplified steady-state estimate; excludes packet loss, TCP slow start and storage limits.`);
      toast({ title: 'Estimate copied', description: 'Your settings and assumptions are included.' });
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
          <p className="mt-3 text-muted-foreground max-w-xl mx-auto">How long will your data take to arrive? Enter a size and connection speed — we’ll account for latency too.</p>
        </section>

        <div className="grid gap-6 lg:grid-cols-2 items-start">
          <section className="glass-panel p-5 sm:p-7 space-y-6" aria-labelledby="settings-heading">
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
                {[{ label: '100 Mbps', value: '100', unit: 'Mbps' }, { label: '1 Gbps', value: '1', unit: 'Gbps' }, { label: '10 Gbps', value: '10', unit: 'Gbps' }].map(preset => <Button key={preset.label} variant="outline" size="sm" onClick={() => { setBandwidth(preset.value); setBandwidthUnit(preset.unit as BandwidthUnit); }}>{preset.label}</Button>)}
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
                  <Label htmlFor="transfer-efficiency">Usable bandwidth (%)</Label>
                  <Input id="transfer-efficiency" type="number" min="0" max="100" step="any" value={efficiency} onChange={e => setEfficiency(e.target.value)} />
                  <p className="text-xs text-muted-foreground">90% is a planning assumption for overhead and shared traffic, not a measured value. Use 100% for a theoretical link.</p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="transfer-window">Effective TCP window (MiB)</Label>
                  <Input id="transfer-window" type="number" min="0" step="any" value={windowSize} onChange={e => setWindowSize(e.target.value)} />
                  <p className="text-xs text-muted-foreground">Data in flight for one TCP stream. The assumed 16 MiB is not universal; use the effective window if known. 1 MiB = 1,048,576 bytes.</p>
                </div>
              </div>
            </details>
          </section>

          <section className="space-y-4" aria-labelledby="estimate-heading">
            <div className="glass-panel p-5 sm:p-7 border-primary/20">
              <div className="flex items-center gap-2 text-primary"><Clock className="size-5" /><h2 id="estimate-heading" className="font-semibold">Estimated transfer time</h2></div>
              {result ? <>
                <div role="status" aria-live="polite" aria-atomic="true" className="my-6">
                  <p className="text-4xl sm:text-5xl font-bold tracking-tight break-words" data-testid="estimated-time">{formatDuration(result.estimatedSeconds)}</p>
                  <p className="mt-3 text-sm text-muted-foreground">For {dataSize} {dataUnit} over {bandwidth} {bandwidthUnit}</p>
                </div>
                <Separator />
                <dl className="grid grid-cols-2 gap-5 my-6">
                  <div><dt className="text-xs text-muted-foreground flex items-center gap-1"><ArrowRight className="size-3" />Ideal minimum</dt><dd className="mt-1 text-lg font-semibold" data-testid="ideal-time">{formatDuration(result.idealSeconds)}</dd></div>
                  <div><dt className="text-xs text-muted-foreground flex items-center gap-1"><Gauge className="size-3" />Effective throughput</dt><dd className="mt-1 text-lg font-semibold" data-testid="effective-throughput">{formatBandwidth(result.effectiveBps)}</dd></div>
                </dl>
                <p className="text-xs text-muted-foreground mb-4">Assumes {efficiency}% usable bandwidth, {latency} ms RTT and a {windowSize} MiB TCP window on one stream.</p>
                {result.windowLimited && <div className="rounded-lg bg-accent p-4 text-sm mb-4" role="note"><p className="font-semibold">Latency is limiting this transfer</p><p className="mt-1 text-muted-foreground">At this latency, the TCP window caps throughput. About {result.requiredWindowMiB.toFixed(2)} MiB in flight is needed to use the available bandwidth. A larger effective window or parallel streams may help.</p></div>}
                <Button className="w-full gap-2" onClick={copy}><Copy className="size-4" />Copy estimate</Button>
              </> : <p role="alert" className="my-6 text-destructive">{error} {(!efficiency.trim() || !windowSize.trim() || Number(efficiency) <= 0 || Number(efficiency) > 100 || Number(windowSize) <= 0) && 'Check Advanced settings below Your transfer.'}</p>}
            </div>
            <div className="rounded-xl border bg-background/70 p-5 text-sm">
              <h3 className="font-semibold flex items-center gap-2"><Info className="size-4 text-primary" />An estimate, not a speed test</h3>
              <p className="mt-2 text-muted-foreground leading-relaxed">Latency doesn’t add a delay for every packet: TCP sends multiple packets before waiting for acknowledgements. We limit throughput to the smaller of usable bandwidth and TCP window ÷ round-trip time, then add one round trip for startup.</p>
              <p className="mt-3 text-muted-foreground leading-relaxed">This simplified model excludes TCP slow start, packet loss, extra connection handshakes, protocol-specific behaviour and disk or CPU limits. Small transfers and lossy links may take longer. No data is uploaded and no network test is run.</p>
            </div>
          </section>
        </div>
      </main>
      <footer className="w-full max-w-7xl mx-auto p-6 mt-auto"><Separator className="mb-6" /><div className="flex flex-col sm:flex-row justify-between items-center gap-4 text-muted-foreground text-sm"><Logo iconClassName="size-4" textClassName="text-base" /><p>© {new Date().getFullYear()} SwitchCraft. All rights reserved.</p></div></footer>
    </div>
  );
}