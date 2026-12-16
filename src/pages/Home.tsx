import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Separator } from '@/components/ui/separator';
import { Button } from '@/components/ui/button';
import Logo from '@/components/Logo';
import Navigation from '@/components/Navigation';
import { Network, Server, ArrowRight, Layers, Shield, Gauge, Cable, Plug } from 'lucide-react';

const Home = () => {
  const navigate = useNavigate();

  const tools = [
    {
      id: 'subnet',
      group: 'Network Tools',
      title: 'Subnet Slicer',
      description: 'Divide IP subnets by VLAN count, target mask, or IP range. Export NetBox-ready CSVs or send the subnets to the VOSS VLAN & VRRP Builder.',
      icon: Network,
      path: '/subnet',
      color: 'bg-primary/10 text-primary',
    },
    {
      id: 'voss',
      group: 'Extreme Networks',
      title: 'VOSS VLAN & VRRP Builder',
      description: 'Build Extreme Networks VOSS configurations with VLANs, I-SIDs, and VRRP cluster settings.',
      icon: Server,
      path: '/voss',
      color: 'bg-emerald-500/10 text-emerald-600',
    },
    {
      id: 'voss-flex-uni',
      group: 'Extreme Networks',
      title: 'VOSS Flex-UNI Ports',
      description: 'Turn off auto-sense, enable Flex-UNI and map untagged ports to an I-SID, as ready-to-paste CLI commands.',
      icon: Plug,
      path: '/voss-flex-uni',
      color: 'bg-emerald-500/10 text-emerald-600',
    },
    {
      id: 'panos',
      group: 'Palo Alto Networks',
      title: 'PAN-OS Security Policies',
      description: 'Create App-ID based rules or upload a CSV and generate Panorama or firewall API, XML, REST, or Terraform commands.',
      icon: Shield,
      path: '/panos',
      color: 'bg-orange-500/10 text-orange-600',
    },
    {
      id: 'panos-interfaces',
      group: 'Palo Alto Networks',
      title: 'PAN-OS Subinterfaces',
      description: 'Describe the subinterfaces you need, in the form or from a CSV, and get the config or Terraform to create them.',
      icon: Cable,
      path: '/panos-interfaces',
      color: 'bg-orange-500/10 text-orange-600',
    },
    {
      id: 'throughput',
      group: 'Network Tools',
      title: 'Throughput Calculator',
      description: 'Estimate transfer times with latency, packet loss and TCP window settings, and see which factor limits throughput.',
      icon: Gauge,
      path: '/throughput',
      color: 'bg-primary/10 text-primary',
    },
  ];

  const groups = ['Extreme Networks', 'Palo Alto Networks', 'Network Tools'].map((title) => ({
    title,
    tools: tools.filter((tool) => tool.group === title),
  }));

  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/30 flex flex-col theme-transition">
      <header className="w-full max-w-7xl mx-auto flex justify-between items-center p-6">
        <div className="flex items-center">
          <Navigation />
          <Logo />
        </div>
      </header>

      <main className="flex-1 w-full max-w-7xl mx-auto p-6">
        <section className="mb-12 text-center animate-slide-down">
          <div className="max-w-3xl mx-auto space-y-5 py-12">
            <div className="inline-flex items-center bg-primary/10 text-primary px-3 py-1 rounded-full text-sm font-medium">
              <Layers className="size-4 mr-2" />
              SwitchCraft Network Toolkit
            </div>
            <h1 className="text-4xl md:text-5xl font-bold tracking-tight">
              Welcome to SwitchCraft
            </h1>
            <p className="text-xl text-muted-foreground max-w-2xl mx-auto leading-relaxed">
              SwitchCraft is a handful of everyday utilities for network engineers, all in the browser. Slice a subnet
              into VLANs, plan VOSS VLANs with I-SIDs and VRRP, set up Flex-UNI ports, write Palo Alto security rules and Layer 3
              subinterfaces, and work out how long a transfer will really take. Each one leaves you with copy-ready
              config, CSV or Terraform when you need it.
            </p>
          </div>
        </section>

        <div className="max-w-4xl mx-auto">
          <h2 className="text-center text-2xl font-semibold tracking-tight mb-8">
            Choose a tool to get started
          </h2>

          <div className="space-y-10">
            {groups.map((group) => (
              <section key={group.title} aria-label={group.title}>
                <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                  {group.title}
                </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {group.tools.map((tool) => {
                  const Icon = tool.icon;
                  return (
                    <button
                      key={tool.id}
                      onClick={() => navigate(tool.path)}
                      className="group text-left glass-panel p-6 rounded-2xl transition-all duration-200 hover:shadow-lg hover:-translate-y-1 focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
                    >
                      <div className="flex items-start justify-between mb-4">
                        <div className={`p-3 rounded-xl ${tool.color}`}>
                          <Icon className="size-7" />
                        </div>
                        <ArrowRight className="size-5 text-muted-foreground transition-transform duration-200 group-hover:translate-x-1" />
                      </div>
                      <h4 className="text-xl font-semibold mb-2">{tool.title}</h4>
                      <p className="text-muted-foreground leading-relaxed">
                        {tool.description}
                      </p>
                    </button>
                  );
                })}
              </div>
              </section>
            ))}
          </div>

          <div className="mt-12 text-center">
            <p className="text-sm text-muted-foreground mb-4">
              Not sure where to start?
            </p>
            <Button onClick={() => navigate('/subnet')} size="lg" className="gap-2">
              <Network className="size-4" />
              Open the Subnet Slicer
              <ArrowRight className="size-4" />
            </Button>
          </div>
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
};

export default Home;
