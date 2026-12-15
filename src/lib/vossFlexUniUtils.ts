import { isValidIsid } from './vossUtils';

// One row = a set of ports and the I-SID that receives their untagged traffic.
export interface FlexUniDraft {
  ports: string;
  isid: string;
}

export interface FlexUniOptions {
  configureTerminal: boolean;
  disableAutoSense: boolean;
  enableFlexUni: boolean;
  setUntagged: boolean;
  bouncePorts: boolean;
}

export const defaultFlexUniOptions: FlexUniOptions = {
  configureTerminal: true,
  disableAutoSense: true,
  enableFlexUni: true,
  setUntagged: true,
  bouncePorts: true,
};

const PORT = String.raw`\d+\/\d+(?:\/\d+)?`;
const PORT_TOKEN = new RegExp(`^${PORT}(?:-${PORT})?$`);

// Splits "1/1, 1/3-1/5" into VOSS port tokens; reports anything that is not slot/port[/sub-port].
export const parsePortList = (input: string): { ports: string[]; invalid: string[] } => {
  const ports: string[] = [];
  const invalid: string[] = [];
  for (const token of input.split(/[\s,;]+/).filter(Boolean)) {
    if (!PORT_TOKEN.test(token)) { invalid.push(token); continue; }
    const [start, end] = token.split('-');
    if (end && start.split('/').length !== end.split('/').length) { invalid.push(token); continue; }
    if (!ports.includes(token)) ports.push(token);
  }
  return { ports, invalid };
};

// Expands same-slot ranges so overlapping entries such as 1/2 and 1/1-1/4 are detected.
const expandPort = (token: string): string[] => {
  const [start, end] = token.split('-');
  if (!end) return [start];
  const a = start.split('/').map(Number);
  const b = end.split('/').map(Number);
  const last = a.length - 1;
  const samePrefix = a.slice(0, last).every((n, i) => n === b[i]);
  if (!samePrefix || b[last] < a[last] || b[last] - a[last] > 512) return [token];
  const prefix = a.slice(0, last).join('/');
  return Array.from({ length: b[last] - a[last] + 1 }, (_, i) => `${prefix}/${a[last] + i}`);
};

export const validateFlexUni = (rows: FlexUniDraft[], options: FlexUniOptions): string[] => {
  const errors: string[] = [];
  if (!options.disableAutoSense && !options.enableFlexUni && !options.setUntagged && !options.bouncePorts) {
    errors.push('Switch on at least one action to generate commands.');
  }
  const seen = new Map<string, number>();
  rows.forEach((row, index) => {
    const label = `Entry ${index + 1}`;
    const { ports, invalid } = parsePortList(row.ports);
    if (invalid.length) errors.push(`${label}: "${invalid.join('", "')}" is not a valid port. Use slot/port, e.g. 1/1 or 1/3-1/5.`);
    else if (!ports.length) errors.push(`${label}: enter at least one port.`);
    for (const [start, end] of ports.map((p) => p.split('-'))) {
      if (!end) continue;
      const a = start.split('/').map(Number);
      const b = end.split('/').map(Number);
      const order = a.map((n, i) => n - b[i]).find((d) => d !== 0) ?? 0;
      if (order > 0) errors.push(`${label}: range ${start}-${end} ends before it starts.`);
    }
    if (options.setUntagged) {
      const isid = row.isid.trim();
      if (!isid) errors.push(`${label}: enter the I-SID for the untagged ports.`);
      else if (!/^\d+$/.test(isid) || !isValidIsid(Number(isid))) errors.push(`${label}: I-SID "${isid}" must be a whole number from 1 to 16777215.`);
    }
    for (const port of ports.flatMap(expandPort)) {
      const first = seen.get(port);
      if (first === undefined) seen.set(port, index);
      else if (first !== index) errors.push(`${label}: port ${port} is already used in entry ${first + 1}.`);
    }
  });
  return errors;
};

export const generateFlexUniConfig = (rows: FlexUniDraft[], options: FlexUniOptions): string => {
  const errors = validateFlexUni(rows, options);
  if (errors.length) throw new Error(errors.join('\n'));
  const lines: string[] = [];
  if (options.configureTerminal) lines.push('configure terminal');
  for (const row of rows) {
    const ports = parsePortList(row.ports).ports.join(',');
    if (options.disableAutoSense || options.enableFlexUni) {
      lines.push(`interface gigabit ${ports}`);
      if (options.disableAutoSense) lines.push('no auto-sense enable');
      if (options.enableFlexUni) lines.push('flex-uni enable');
      lines.push('exit');
    }
    if (options.setUntagged) {
      lines.push(`i-sid ${Number(row.isid.trim())} elan`, `untagged-traffic port ${ports}`, 'exit');
    }
    if (options.bouncePorts) {
      lines.push(`interface gigabit ${ports}`, 'shutdown', 'no shutdown', 'exit');
    }
  }
  return lines.join('\n');
};
