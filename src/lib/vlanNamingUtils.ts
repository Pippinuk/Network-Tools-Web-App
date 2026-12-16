/** Names follow the displayed VLAN IDs, including gaps for excluded IDs. */
export const nameVlansWithPrefix = (vlanIds: number[], prefix: string): Record<number, string> =>
  Object.fromEntries(vlanIds.map((id, index) => [index, `${prefix}${id}`]));