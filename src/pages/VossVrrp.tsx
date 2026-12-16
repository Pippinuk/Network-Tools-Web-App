import React from 'react';
import { Link } from 'react-router-dom';
import { Separator } from '@/components/ui/separator';
import Logo from '@/components/Logo';
import Navigation from '@/components/Navigation';
import VossVrrpBuilder from '@/components/VossVrrpBuilder';
import { Info, Server } from 'lucide-react';

const VossVrrp = () => (
  <div className="min-h-screen bg-gradient-to-b from-background to-muted/30 flex flex-col theme-transition">
    <header className="w-full max-w-7xl mx-auto flex justify-between items-center p-6">
      <div className="flex items-center">
        <Navigation />
        <Logo />
      </div>
    </header>

    <main className="flex-1 w-full max-w-6xl mx-auto p-6">
      <section className="mb-10 text-center">
        <div className="inline-flex items-center bg-primary/10 text-primary px-3 py-1 rounded-full text-sm font-medium">
          <Server className="size-4 mr-2" />
          Extreme Networks VOSS
        </div>
        <h1 className="mt-4 text-3xl md:text-4xl font-bold tracking-tight">
          VOSS VLAN &amp; VRRP Builder
        </h1>
        <p className="mt-3 text-muted-foreground max-w-2xl mx-auto">
          Define VLANs and subnets manually, split a supernet automatically, or import a CSV — then generate
          VLAN creation, I-SID assignment and VRRP configuration for your VOSS cluster.
        </p>
      </section>

      <aside aria-label="Subnet Slicer tip" className="mb-6 flex items-start gap-3 rounded-xl border border-[hsl(var(--guidance-green)/0.2)] bg-[hsl(var(--guidance-green)/0.06)] p-4 text-[hsl(var(--guidance-green))]">
        <Info className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
        <p className="text-sm leading-relaxed">
          Want a head start? Use the{' '}
          <Link to="/subnet" className="font-semibold underline underline-offset-4">Subnet Slicer</Link>{' '}
          to plan your subnets, then select <strong>Send subnets to VOSS generator</strong> in its results
          to pre-populate this builder. You can review and adjust the fields here before generating your configuration.
        </p>
      </aside>

      <div className="glass-panel p-6">
        <VossVrrpBuilder />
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

export default VossVrrp;
