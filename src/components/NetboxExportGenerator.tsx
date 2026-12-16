import React from 'react';
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import {
  downloadFile,
  generateNetboxPrefixesCsv,
  generateNetboxVlansCsv,
} from '@/lib/exportUtils';
import { Download, Database, AlertTriangle } from 'lucide-react';

interface NetboxExportGeneratorProps {
  subnets: Array<{
    subnet: string;
    networkAddress: string;
    broadcastAddress: string;
    firstUsableHost: string;
    lastUsableHost: string;
    hostsCount: number;
  }>;
  originalSubnet: string;
  vlanIds: Record<number, number>;
  vlanNames: Record<number, string>;
}

const NetboxExportGenerator: React.FC<NetboxExportGeneratorProps> = ({ subnets, originalSubnet, vlanIds, vlanNames }) => {
  const { toast } = useToast();

  const stamp = () => new Date().toISOString().replace(/[:.]/g, '-');

  const exportPrefixes = () => {
    const csv = generateNetboxPrefixesCsv(subnets, vlanIds, vlanNames, originalSubnet);
    downloadFile(csv, `netbox-prefixes-${stamp()}.csv`, 'text/csv');
    toast({ title: "netbox prefixes exported", description: `${subnets.length} prefixes ready for import.` });
  };

  const exportVlans = () => {
    const csv = generateNetboxVlansCsv(subnets, vlanIds, vlanNames);
    downloadFile(csv, `netbox-vlans-${stamp()}.csv`, 'text/csv');
    toast({ title: "netbox VLANs exported", description: `${subnets.length} VLANs ready for import.` });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-lg font-medium flex items-center gap-2">
          <Database className="size-5" />
          netbox CSV Export
        </h3>
        <div className="flex flex-wrap gap-2">
          <Button onClick={exportPrefixes} variant="outline" className="gap-2">
            <Download className="size-4" />
            netbox Prefixes CSV
          </Button>
          <Button onClick={exportVlans} variant="outline" className="gap-2">
            <Download className="size-4" />
            netbox VLANs CSV
          </Button>
        </div>
      </div>

      <p className="text-sm text-muted-foreground">
        Download the VLAN IDs and names from the table above as CSVs for netbox bulk import
        (IPAM &gt; Prefixes &gt; Import and IPAM &gt; VLANs &gt; Import).
      </p>

      <div className="text-xs text-muted-foreground pt-2 space-y-1">
        <p className="flex items-center gap-1 text-destructive">
          <AlertTriangle className="size-3.5" />
          <strong>Note:</strong> Import VLANs first if you want prefixes linked to VLANs by VID.
        </p>
        <p>Prefixes CSV columns: prefix, status, vlan_group, vlan, is_pool, description.</p>
        <p>VLANs CSV columns: vid, name, status, description.</p>
      </div>
    </div>
  );
};

export default NetboxExportGenerator;
