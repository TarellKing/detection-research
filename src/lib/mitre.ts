const TACTIC_IDS: Record<string, string> = {
  reconnaissance: 'TA0043',
  'resource-development': 'TA0042',
  'resource_development': 'TA0042',
  'initial-access': 'TA0001',
  initial_access: 'TA0001',
  execution: 'TA0002',
  persistence: 'TA0003',
  'privilege-escalation': 'TA0004',
  privilege_escalation: 'TA0004',
  'defense-evasion': 'TA0005',
  defense_evasion: 'TA0005',
  'credential-access': 'TA0006',
  credential_access: 'TA0006',
  discovery: 'TA0007',
  'lateral-movement': 'TA0008',
  lateral_movement: 'TA0008',
  collection: 'TA0009',
  'command-and-control': 'TA0011',
  command_and_control: 'TA0011',
  exfiltration: 'TA0010',
  impact: 'TA0040',
};

export function normalizeTechniqueId(value: string): string {
  const trimmed = value.trim();
  const tagged = trimmed.match(/^attack\.(t\d{4}(?:\.\d{3})?)$/i);
  if (tagged) return tagged[1].toUpperCase();
  const direct = trimmed.match(/^(T\d{4}(?:\.\d{3})?)$/i);
  if (direct) return direct[1].toUpperCase();
  return trimmed.toUpperCase();
}

export function techniqueUrl(id: string): string {
  const normalized = normalizeTechniqueId(id);
  const match = normalized.match(/^T(\d{4})(?:\.(\d{3}))?$/);
  if (!match) return 'https://attack.mitre.org/techniques/';
  return match[2]
    ? `https://attack.mitre.org/techniques/T${match[1]}/${match[2]}/`
    : `https://attack.mitre.org/techniques/T${match[1]}/`;
}

export function tacticFromTag(tag: string): string | null {
  const match = tag.trim().toLowerCase().match(/^attack\.([a-z0-9_-]+)$/);
  if (!match) return null;
  const name = match[1];
  if (/^t\d{4}/.test(name) || /^g\d{4}/.test(name) || /^s\d{4}/.test(name)) {
    return null;
  }
  return name.replace(/_/g, '-');
}

export function tacticUrl(tactic: string): string {
  const key = tactic.trim().toLowerCase().replace(/_/g, '-');
  const id = TACTIC_IDS[key] ?? TACTIC_IDS[key.replace(/-/g, '_')];
  return id
    ? `https://attack.mitre.org/tactics/${id}/`
    : 'https://attack.mitre.org/tactics/enterprise/';
}

export function formatTactic(tactic: string): string {
  return tactic
    .replace(/[_-]/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase());
}
