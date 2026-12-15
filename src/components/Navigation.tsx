
import React, { useState } from 'react';
import { Home, Menu, Network, Server, Shield, Gauge, Cable, Plug } from 'lucide-react';
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import Logo from '@/components/Logo';
import { Link } from 'react-router-dom';

const groups = [
  {
    title: 'Extreme Networks',
    tools: [
      { to: '/voss', label: 'VOSS VLAN / I-SID / VRRP', icon: Server },
      { to: '/voss-flex-uni', label: 'VOSS Flex-UNI Ports', icon: Plug },
    ],
  },
  {
    title: 'Palo Alto Networks',
    tools: [
      { to: '/panos', label: 'PAN-OS Security Policies', icon: Shield },
      { to: '/panos-interfaces', label: 'PAN-OS Subinterfaces', icon: Cable },
    ],
  },
  {
    title: 'Network Tools',
    tools: [
      { to: '/subnet', label: 'Subnet Slicer', icon: Network },
      { to: '/throughput', label: 'Throughput Calculator', icon: Gauge },
    ],
  },
];

const linkClass = 'flex items-center gap-3 rounded-md p-3 text-sm font-medium hover:bg-accent';

const Navigation = () => {
  const [open, setOpen] = useState(false);

  return (
    <div className="flex items-center">
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger asChild>
          <Button variant="ghost" size="icon" className="mr-2">
            <Menu className="size-5" />
            <span className="sr-only">Open menu</span>
          </Button>
        </SheetTrigger>
        <SheetContent side="left" className="w-[250px] sm:w-[300px] overflow-y-auto">
          <SheetHeader className="mb-6">
            <SheetTitle>
              <Logo iconClassName="size-5" textClassName="text-lg" />
            </SheetTitle>
            <SheetDescription>
              Choose which tool you want to use
            </SheetDescription>
          </SheetHeader>
          <nav className="flex flex-col gap-5">
            <Link to="/" className={linkClass} onClick={() => setOpen(false)}>
              <Home className="size-5" />
              <span>Home</span>
            </Link>
            {groups.map((group) => (
              <div key={group.title} role="group" aria-label={group.title}>
                <p className="px-3 pb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {group.title}
                </p>
                <div className="flex flex-col gap-1">
                  {group.tools.map(({ to, label, icon: Icon }) => (
                    <Link key={to} to={to} className={linkClass} onClick={() => setOpen(false)}>
                      <Icon className="size-5" />
                      <span>{label}</span>
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </nav>
        </SheetContent>
      </Sheet>
    </div>
  );
};

export default Navigation;
