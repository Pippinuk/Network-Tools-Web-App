import { isValidIsid } from './vossUtils';

// One row = a set of ports and the I-SID that receives their untagged traffic.
export interface FlexUniDraft {
  ports: string;
  isid: string;
  switchName?: string;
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

const switchKey = (name = '') => name.trim().toLowerCase().replace(/\.$/, '');
const validSwitchName = (name: string) => {
  const normalized = switchKey(name);
  return normalized.length > 0 && normalized.length <= 253 && normalized.split('.').every(
    label => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label));
};

export const generateFlexUniCsvTemplate = (): string =>
  'switch_name,ports,isid\nswitch-a.example.com,"1/1, 1/3-1/5",10101010\nswitch-b.example.com,1/1,10101020\nswitch-a.example.com,1/6,10101030\n';

// Quoted records may contain commas, escaped quotes and newlines. Keep physical line numbers for errors.
export const parseFlexUniCsv = (text: string, options: FlexUniOptions): { rows: FlexUniDraft[]; errors: string[] } => {
  const records: { cells: string[]; line: number }[] = [];
  let cells: string[] = [], cell = '', quoted = false, line = 1, startLine = 1;
  const finish = () => {
    cells.push(cell.trim());
    if (cells.some(Boolean)) records.push({ cells, line: startLine });
    cells = []; cell = '';
  };
  const input = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  for (let i = 0; i < input.length; i++) {
    const char = input[i];
    if (char === '"') {
      if (quoted && input[i + 1] === '"') { cell += '"'; i++; }
      else quoted = !quoted;
    } else if (char === ',' && !quoted) { cells.push(cell.trim()); cell = ''; }
    else if (char === '\n' && !quoted) { finish(); line++; startLine = line; }
    else { cell += char; if (char === '\n') line++; }
  }
  if (quoted) return { rows: [], errors: [`Line ${startLine}: unclosed quoted cell.`] };
  finish();
  if (!records.length) return { rows: [], errors: ['The CSV is empty. Use the template to get started.'] };
  const headers = records[0].cells.map(value => value.toLowerCase().replace(/[^a-z0-9]/g, ''));
  const required = ['switchname', 'ports', 'isid'];
  const errors = required.filter(header => !headers.includes(header)).map(header => `Missing CSV column: ${header === 'switchname' ? 'switch_name' : header}.`);
  if (new Set(headers).size !== headers.length) errors.push('CSV column headings must be unique.');
  if (errors.length) return { rows: [], errors };
  const rows: FlexUniDraft[] = [];
  const rowLines: number[] = [];
  for (const record of records.slice(1)) {
    if (record.cells.length !== headers.length) {
      errors.push(`Line ${record.line}: expected ${headers.length} cells. Put comma-separated ports inside double quotes.`);
      continue;
    }
    const get = (header: string) => record.cells[headers.indexOf(header)];
    rows.push({ switchName: get('switchname'), ports: get('ports'), isid: get('isid') });
    rowLines.push(record.line);
    if (!get('switchname')) errors.push(`Line ${record.line}: enter the switch DNS name.`);
  }
  for (const error of validateFlexUni(rows, options)) {
    errors.push(error.replace(/^Entry (\d+):/, (_, entry) => `Line ${rowLines[Number(entry) - 1]}:`));
  }
  if (!records.slice(1).length) errors.push('The CSV has no entries. Add one row per port group and I-SID.');
  return { rows, errors };
};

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
    if (row.switchName?.trim() && !validSwitchName(row.switchName)) {
      errors.push(`${label}: use a valid switch DNS name, e.g. switch-a.example.com.`);
    }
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
      const key = `${switchKey(row.switchName)}:${port}`;
      const first = seen.get(key);
      if (first === undefined) seen.set(key, index);
      else if (first !== index) errors.push(`${label}: port ${port} is already used in entry ${first + 1}.`);
    }
  });
  return errors;
};

const generateFlexUniBlock = (rows: FlexUniDraft[], options: FlexUniOptions): string => {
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

export const generateFlexUniConfig = (rows: FlexUniDraft[], options: FlexUniOptions): string => {
  const errors = validateFlexUni(rows, options);
  if (errors.length) throw new Error(errors.join('\n'));
  const groups = new Map<string, FlexUniDraft[]>();
  for (const row of rows) {
    const key = switchKey(row.switchName);
    const group = groups.get(key) ?? [];
    group.push(row);
    groups.set(key, group);
  }
  return [...groups.values()].map(group => {
    const name = group[0].switchName?.trim();
    const header = name ? `# ${name}\n` : groups.size > 1 ? '# Unnamed switch\n' : '';
    return header + generateFlexUniBlock(group, options);
  }).join('\n\n');
};
