import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { nameVlansWithPrefix } from '@/lib/vlanNamingUtils';
import { buildSubnetVlanPlan, type SubnetVlanPlanRow } from '@/lib/subnetVossImport';
import NetboxExportGenerator from './NetboxExportGenerator';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { subnetsToCsv, downloadFile, prefixToSubnetMask, generateVlanIds } from '@/lib/exportUtils';
import { FileDown, ChevronRight, ChevronDown, Network, Globe, Users, Server, ArrowRight, Copy } from 'lucide-react';
import { formatNumber } from '@/lib/subnetUtils';
import { useToast } from '@/components/ui/use-toast';
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead,
  TableHeader,
  TableRow 
} from '@/components/ui/table';

interface SubnetResultProps {
  subnets: Array<{
    subnet: string;
    networkAddress: string;
    broadcastAddress: string;
    firstUsableHost: string;
    lastUsableHost: string;
    hostsCount: number;
  }>;
  originalSubnet: string;
  calculationMethod?: 'vlans' | 'mask';
  className?: string;
  vlanSettings?: React.ReactNode;
  onSendToVoss?: (rows: SubnetVlanPlanRow[]) => void;
}

const SubnetResult: React.FC<SubnetResultProps> = ({ 
  subnets,
  originalSubnet,
  calculationMethod = 'vlans',
  className,
  vlanSettings,
  onSendToVoss
}) => {
  const [expandedSubnet, setExpandedSubnet] = useState<string | null>(null);
  const [vlanIds, setVlanIds] = useState<Record<number, number>>({});
  const [vlanNames, setVlanNames] = useState<Record<number, string>>({});
  const [vlanNamePrefix, setVlanNamePrefix] = useState('');
  const { toast } = useToast();

  // Initialize VLAN IDs based on session storage with default starting at 2
  React.useEffect(() => {
    const storedStartingVlanId = sessionStorage.getItem('startingVlanId') || '2';
    const storedExcludedVlans = sessionStorage.getItem('excludedVlans') || '';
    const startVlanId = parseInt(storedStartingVlanId, 10);
    
    const parsedExcluded = parseExcludedVlans(storedExcludedVlans);
    
    if (!isNaN(startVlanId) && startVlanId > 0 && startVlanId <= 4094) {
      const newVlanIds = generateVlanIds(startVlanId, subnets.length, parsedExcluded);
      setVlanIds(newVlanIds);
    }
    
    const handleStorageChange = () => {
      const updatedStartingVlanId = sessionStorage.getItem('startingVlanId') || '2';
      const updatedExcludedVlans = sessionStorage.getItem('excludedVlans') || '';
      const updatedStartVlanId = parseInt(updatedStartingVlanId, 10);
      const updatedParsedExcluded = parseExcludedVlans(updatedExcludedVlans);
      
      if (!isNaN(updatedStartVlanId) && updatedStartVlanId > 0 && updatedStartVlanId <= 4094) {
        const updatedVlanIds = generateVlanIds(updatedStartVlanId, subnets.length, updatedParsedExcluded);
        setVlanIds(updatedVlanIds);
      }
    };
    
    window.addEventListener('sessionStorageChange', handleStorageChange);
    
    return () => {
      window.removeEventListener('sessionStorageChange', handleStorageChange);
    };
  }, [subnets.length]);

  const parseExcludedVlans = (input: string): number[] => {
    if (!input.trim()) return [];
    
    try {
      return input.split(',')
        .map(part => part.trim())
        .filter(part => part.length > 0)
        .map(part => {
          const num = parseInt(part, 10);
          if (isNaN(num)) throw new Error(`Invalid VLAN ID: ${part}`);
          return num;
        });
    } catch (error) {
      console.error('Error parsing excluded VLANs:', error);
      return [];
    }
  };

  const generateVlanName = (vlanId: number): string => {
    return `VLAN-${vlanId}`;
  };

  const getVlanId = (index: number): number =>
    vlanIds[index] || (parseInt(sessionStorage.getItem('startingVlanId') || '2', 10) + index);

  const applyVlanNamePrefix = () => {
    setVlanNames(nameVlansWithPrefix(subnets.map((_, index) => getVlanId(index)), vlanNamePrefix));
    toast({ title: 'VLAN names updated', description: `Renamed ${subnets.length} VLANs. You can still edit individual names below.` });
  };

  const toggleExpand = (subnet: string) => {
    setExpandedSubnet(expandedSubnet === subnet ? null : subnet);
  };

  const handleExportCsv = () => {
    try {
      const csvData = subnetsToCsv(subnets, originalSubnet, calculationMethod);
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const filename = `subnet-slices-${timestamp}.csv`;
      downloadFile(csvData, filename, 'text/csv');
      
      toast({
        title: "Export Successful",
        description: `Exported ${subnets.length} subnets to ${filename}`,
      });
    } catch (error) {
      console.error('Export error:', error);
      toast({
        title: "Export Failed",
        description: "Failed to export subnet data",
        variant: "destructive"
      });
    }
  };

  if (!subnets.length) return null;

  const targetMask = subnets[0].subnet.split('/')[1];

  return (
    <Card className={cn('animate-fade-in', className)}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Network className="size-5 text-primary" />
          Subnet & VLAN Results
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          {calculationMethod === 'vlans' 
            ? `Original subnet ${originalSubnet} divided into ${subnets.length} equal parts`
            : `Original subnet ${originalSubnet} divided into /${targetMask} subnets (${subnets.length} total)`
          }
        </p>
      </CardHeader>
      
      <CardContent className="space-y-6">
        <section aria-label="VLAN settings" className="rounded-lg border bg-muted/20 p-4">
          <h3 className="font-medium mb-3">VLAN settings</h3>
          {vlanSettings}
          <div className="space-y-2">
            <Label htmlFor="vlanNamePrefix">VLAN name prefix</Label>
            <div className="flex flex-col sm:flex-row gap-2">
              <Input
                id="vlanNamePrefix"
                placeholder="e.g. Office-"
                value={vlanNamePrefix}
                onChange={(e) => setVlanNamePrefix(e.target.value)}
                aria-describedby="vlanNamePrefixHelp"
                className="sm:max-w-sm"
              />
              <Button variant="outline" onClick={applyVlanNamePrefix} disabled={!vlanNamePrefix.trim()}>
                Apply to all VLANs
              </Button>
            </div>
            <p id="vlanNamePrefixHelp" className="text-xs text-muted-foreground">
              The prefix is followed directly by each VLAN ID (e.g. Office-100). Include any space or separator you want.
              Applying it replaces all current VLAN names; you can edit individual names afterwards.
            </p>
          </div>
        </section>
        <p className="text-sm text-muted-foreground">
          Edit VLAN names here. Use the details button to see addresses, subnet masks and host ranges.
        </p>
        {/* Stylish Subnet Overview Table */}
        <div className="border rounded-lg overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50">
                <TableHead className="w-20">VLAN</TableHead>
                <TableHead>VLAN Name</TableHead>
                <TableHead>Subnet</TableHead>
                <TableHead className="text-right">Hosts</TableHead>
                <TableHead className="w-12"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {subnets.map((subnet, index) => {
                const currentVlanId = getVlanId(index);
                const isExpanded = expandedSubnet === subnet.subnet;
                
                return [
                    <TableRow key={subnet.subnet}
                      className="hover:bg-muted/30 transition-colors"
                    >
                      <TableCell>
                        <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-primary/10 text-primary">
                          {currentVlanId}
                        </span>
                      </TableCell>
                      <TableCell>
                        <Input
                          aria-label={`VLAN name for ${subnet.subnet}`}
                          placeholder={generateVlanName(currentVlanId)}
                          value={vlanNames[index] || ''}
                          onChange={(e) => setVlanNames((prev) => ({ ...prev, [index]: e.target.value }))}
                          className="h-8 min-w-32"
                        />
                      </TableCell>
                      <TableCell className="font-mono text-sm">
                        <div className="flex items-center gap-1 whitespace-nowrap">
                          {subnet.subnet}
                          <Button
                            variant="ghost"
                            size="sm"
                            aria-label={`Copy subnet ${subnet.subnet}`}
                            onClick={() => navigator.clipboard.writeText(subnet.subnet).then(
                              () => toast({ title: "Subnet copied", description: subnet.subnet }),
                              () => toast({ title: "Copy failed", description: "Please copy the subnet manually.", variant: "destructive" })
                            )}
                            className="h-7 w-7 p-0"
                          >
                            <Copy className="size-3.5" />
                          </Button>
                        </div>
                      </TableCell>
                      <TableCell className="text-right text-sm">
                        {formatNumber(subnet.hostsCount)}
                      </TableCell>
                      <TableCell>
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-label={`Details for ${subnet.subnet}`}
                          aria-expanded={isExpanded}
                          onClick={() => toggleExpand(subnet.subnet)}
                        >
                          {isExpanded ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
                        </Button>
                      </TableCell>
                    </TableRow>,
                    isExpanded && (
                      <TableRow key={`${subnet.subnet}-details`}>
                        <TableCell colSpan={5} className="p-0">
                          <div className="p-4 bg-muted/20 border-t">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              <div className="space-y-3">
                                <div className="flex items-center gap-2">
                                  <Globe className="size-4 text-blue-500" />
                                  <span className="font-medium text-sm">Network Details</span>
                                </div>
                                <div className="space-y-2 text-sm">
                                  <div className="flex justify-between">
                                    <span className="text-muted-foreground">Network Address:</span>
                                    <span className="font-mono">{subnet.networkAddress}</span>
                                  </div>
                                  <div className="flex justify-between">
                                    <span className="text-muted-foreground">Subnet Mask:</span>
                                    <span className="font-mono">{prefixToSubnetMask(parseInt(subnet.subnet.split('/')[1], 10))}</span>
                                  </div>
                                  <div className="flex justify-between">
                                    <span className="text-muted-foreground">Broadcast:</span>
                                    <span className="font-mono">{subnet.broadcastAddress}</span>
                                  </div>
                                </div>
                              </div>
                              
                              <div className="space-y-3">
                                <div className="flex items-center gap-2">
                                  <Users className="size-4 text-green-500" />
                                  <span className="font-medium text-sm">Host Range</span>
                                </div>
                                <div className="space-y-2 text-sm">
                                  <div className="flex justify-between">
                                    <span className="text-muted-foreground">First Host:</span>
                                    <span className="font-mono">{subnet.firstUsableHost}</span>
                                  </div>
                                  <div className="flex justify-between">
                                    <span className="text-muted-foreground">Last Host:</span>
                                    <span className="font-mono">{subnet.lastUsableHost}</span>
                                  </div>
                                  <div className="flex justify-between">
                                    <span className="text-muted-foreground">Total Hosts:</span>
                                    <span className="font-medium">{formatNumber(subnet.hostsCount)}</span>
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>
                        </TableCell>
                      </TableRow>
                    )
                ];
              })}
            </TableBody>
          </Table>
        </div>

        <section aria-label="Export results" className="border-t pt-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-medium flex items-center gap-2">
                <FileDown className="size-5" aria-hidden="true" />
                Export results
              </h3>
              <p className="text-sm text-muted-foreground">Download subnet details or choose a NetBox import below.</p>
            </div>
            <Button variant="outline" size="sm" onClick={handleExportCsv} className="gap-2">
              <FileDown className="size-4" />
              Subnet Details CSV
            </Button>
          </div>
          <NetboxExportGenerator
            subnets={subnets}
            originalSubnet={originalSubnet}
            vlanIds={vlanIds}
            vlanNames={vlanNames}
          />
        </section>
        {onSendToVoss && (
          <div className="border-t pt-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">Need switch commands instead?</p>
            <Button onClick={() => onSendToVoss(buildSubnetVlanPlan(
              subnets,
              Object.fromEntries(subnets.map((_, index) => [index, getVlanId(index)])),
              vlanNames,
            ))} variant="secondary" className="gap-2 whitespace-normal h-auto py-2">
              <Server className="size-4 shrink-0" />
              Send subnets to VOSS generator
              <ArrowRight className="size-4 shrink-0" />
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default SubnetResult;
