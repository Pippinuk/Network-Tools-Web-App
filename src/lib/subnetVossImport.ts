import { buildVlanIdRange, computeIsid, parseNumberList, type IsidOptions, type VlanRow } from './vossUtils';

export interface SubnetVlanPlanRow {
  subnet: string;
  vlanId: number;
  name: string;
}

export interface SubnetVossImport {
  rows?: SubnetVlanPlanRow[];
  subnets?: string[];
  startingVlanId?: number;
  excludedVlans?: string;
  source?: string;
}

export const buildSubnetVlanPlan = (
  subnets: Array<{ subnet: string }>,
  vlanIds: Record<number, number>,
  vlanNames: Record<number, string>,
): SubnetVlanPlanRow[] => subnets.map(({ subnet }, index) => ({
  subnet,
  vlanId: vlanIds[index],
  name: vlanNames[index] || `VLAN-${vlanIds[index]}`,
}));

/** Keep resolved rows intact; older handoffs without rows retain their original defaults. */
export const resolveSubnetVossImport = (payload: SubnetVossImport, options: IsidOptions): VlanRow[] => {
  if (Array.isArray(payload.rows)) {
    return payload.rows.map((row) => {
      if (!row || typeof row.subnet !== 'string' || typeof row.name !== 'string' || !Number.isInteger(row.vlanId)) {
        throw new Error('The Subnet Slicer results could not be read. Please send them again.');
      }
      return { ...row, isid: computeIsid(row.vlanId, options) };
    });
  }
  const list = (payload.subnets ?? []).filter(Boolean);
  const start = payload.startingVlanId && payload.startingVlanId >= 2 ? payload.startingVlanId : 2;
  const ids = buildVlanIdRange(start, list.length, parseNumberList(payload.excludedVlans ?? ''));
  return list.map((subnet, index) => {
    const vlanId = ids[index] ?? start + index;
    return { subnet, vlanId, name: `VLAN-${vlanId}`, isid: computeIsid(vlanId, options) };
  });
};