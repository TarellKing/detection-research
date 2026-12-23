import { getDetectionGroups } from './sigma';
import { getWriteups, writeupSlug } from './writeups';
import { detectionsGroupUrl, writeupPath } from './paths';

export interface SearchDocument {
  id: string;
  type: 'writeup' | 'rule';
  title: string;
  summary: string;
  url: string;
  tags: string[];
  threatActor: string;
  logSources: string[];
  body: string;
  status: string;
  severity: string;
}

function stripMarkdown(value: string): string {
  return value
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/!\[[^\]]*\]\([^)]+\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[#>*_~]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export async function buildSearchIndex(): Promise<SearchDocument[]> {
  const writeups = await getWriteups();
  const groups = getDetectionGroups();

  const writeupDocs: SearchDocument[] = writeups.map((entry) => ({
    id: `writeup:${writeupSlug(entry)}`,
    type: 'writeup',
    title: entry.data.title,
    summary: entry.data.summary,
    url: writeupPath(writeupSlug(entry)),
    tags: [...entry.data.logSources, ...entry.data.sections, entry.data.status, entry.data.detectionGroup ?? ''].filter(Boolean),
    threatActor: entry.data.threatActor ?? '',
    logSources: entry.data.logSources,
    body: stripMarkdown(entry.body ?? ''),
    status: entry.data.status,
    severity: '',
  }));

  const groupDocs: SearchDocument[] = groups.map((group) => ({
    id: `group:${group.name}`,
    type: 'rule',
    title: group.name,
    summary: group.rules.map((rule) => rule.title).join(' · ') || `Full detection report for ${group.name}.`,
    url: detectionsGroupUrl(group.name),
    tags: [group.name, ...group.rules.map((rule) => rule.logSourceLabel)],
    threatActor: '',
    logSources: [...new Set(group.rules.map((rule) => rule.logSourceLabel))],
    body: group.rules
      .map((rule) => [rule.title, rule.description, rule.raw, rule.falsepositives.join(' ')].join(' '))
      .join(' '),
    status: '',
    severity: '',
  }));

  return [...writeupDocs, ...groupDocs];
}
