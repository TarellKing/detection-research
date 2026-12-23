import { getSigmaRules } from './sigma';
import { getWriteups, writeupSlug } from './writeups';
import { withBase } from './paths';

export interface SearchDocument {
  id: string;
  type: 'writeup' | 'rule';
  title: string;
  summary: string;
  url: string;
  tags: string[];
  threatActor: string;
  mitre: string[];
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
    .replace(/[#>*_~]/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export async function buildSearchIndex(): Promise<SearchDocument[]> {
  const writeups = await getWriteups();
  const rules = getSigmaRules();

  const writeupDocs: SearchDocument[] = writeups.map((entry) => ({
    id: `writeup:${writeupSlug(entry)}`,
    type: 'writeup',
    title: entry.data.title,
    summary: entry.data.summary,
    url: withBase(`writeups/${writeupSlug(entry)}/`),
    tags: [...entry.data.logSources, ...entry.data.mitreTechniques, entry.data.status],
    threatActor: entry.data.threatActor,
    mitre: entry.data.mitreTechniques,
    logSources: entry.data.logSources,
    body: stripMarkdown(entry.body ?? ''),
    status: entry.data.status,
    severity: '',
  }));

  const ruleDocs: SearchDocument[] = rules.map((rule) => ({
    id: `rule:${rule.slug}`,
    type: 'rule',
    title: rule.title,
    summary: rule.description,
    url: withBase(`detections/${rule.slug}/`),
    tags: [...rule.tags, rule.status, rule.level, rule.logSourceLabel, rule.category],
    threatActor: '',
    mitre: [...rule.mitreTechniques, ...rule.mitreTactics],
    logSources: [rule.logSourceLabel, rule.category, rule.logsource.service ?? ''].filter(Boolean),
    body: [
      rule.description,
      rule.raw,
      rule.detectionFields.join(' '),
      Object.entries(rule.logsource)
        .map(([key, value]) => `${key} ${value}`)
        .join(' '),
      rule.falsepositives.join(' '),
    ].join(' '),
    status: rule.status,
    severity: rule.level,
  }));

  return [...writeupDocs, ...ruleDocs];
}
