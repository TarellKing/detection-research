import fs from 'node:fs';
import path from 'node:path';
import { loadAll } from 'js-yaml';
import { normalizeTechniqueId, tacticFromTag } from './mitre';

export type SigmaLevel = 'critical' | 'high' | 'medium' | 'low' | 'informational';
export type SigmaStatus = 'stable' | 'test' | 'experimental' | 'deprecated' | 'unsupported';

export interface SigmaRule {
  slug: string;
  title: string;
  id?: string;
  status: string;
  description: string;
  author?: string;
  date?: string;
  modified?: string;
  references: string[];
  logsource: Record<string, string>;
  logSourceLabel: string;
  category: string;
  tags: string[];
  mitreTechniques: string[];
  mitreTactics: string[];
  detection: Record<string, unknown>;
  detectionFields: string[];
  falsepositives: string[];
  level: string;
  raw: string;
  relativePath: string;
  fileName: string;
}

const RULES_ROOT = path.join(process.cwd(), 'rules');

function walkYamlFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...walkYamlFiles(full));
    } else if (/\.ya?ml$/i.test(entry.name)) {
      files.push(full);
    }
  }
  return files.sort();
}

function asString(value: unknown): string | undefined {
  if (value == null) return undefined;
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value);
}

function asStringArray(value: unknown): string[] {
  if (value == null) return [];
  if (Array.isArray(value)) return value.map((item) => String(item));
  return [String(value)];
}

function asRecord(value: unknown): Record<string, unknown> {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return {};
}

function collectDetectionFields(value: unknown, fields = new Set<string>()): Set<string> {
  if (Array.isArray(value)) {
    for (const item of value) collectDetectionFields(item, fields);
    return fields;
  }
  if (value && typeof value === 'object') {
    for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
      if (key !== 'condition') {
        fields.add(key.split('|')[0] ?? key);
      }
      collectDetectionFields(nested, fields);
    }
  }
  return fields;
}

function logSourceLabel(logsource: Record<string, string>, category: string): string {
  return (
    logsource.product ||
    logsource.category ||
    logsource.service ||
    category ||
    'unknown'
  ).toLowerCase();
}

function parseRuleFile(filePath: string): SigmaRule[] {
  const raw = fs.readFileSync(filePath, 'utf8');
  const relativePath = path.relative(process.cwd(), filePath).split(path.sep).join('/');
  const category = path.basename(path.dirname(filePath));
  const fileName = path.basename(filePath);
  const baseSlug = fileName.replace(/\.ya?ml$/i, '');

  let documents: unknown[] = [];
  try {
    documents = loadAll(raw);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`Failed to parse Sigma rule ${relativePath}: ${message}`);
  }

  const rules: SigmaRule[] = [];
  documents.forEach((doc, index) => {
    const data = asRecord(doc);
    if (!data.title && !data.detection && !data.correlation) return;

    const logsourceRaw = asRecord(data.logsource);
    const logsource: Record<string, string> = {};
    for (const [key, value] of Object.entries(logsourceRaw)) {
      if (value != null) logsource[key] = String(value);
    }

    const tags = asStringArray(data.tags);
    const mitreTechniques = [
      ...new Set(
        tags
          .map((tag) => {
            const match = tag.match(/^attack\.(t\d{4}(?:\.\d{3})?)$/i);
            return match ? normalizeTechniqueId(match[1]) : null;
          })
          .filter((value): value is string => Boolean(value)),
      ),
    ];
    const mitreTactics = [
      ...new Set(tags.map(tacticFromTag).filter((value): value is string => Boolean(value))),
    ];

    const detection = asRecord(data.detection ?? data.correlation);
    const slug = documents.length > 1 && index > 0 ? `${baseSlug}-${index + 1}` : baseSlug;

    rules.push({
      slug,
      title: asString(data.title) ?? slug,
      id: asString(data.id),
      status: (asString(data.status) ?? 'experimental').toLowerCase(),
      description: asString(data.description) ?? '',
      author: asString(data.author),
      date: asString(data.date),
      modified: asString(data.modified),
      references: asStringArray(data.references),
      logsource,
      logSourceLabel: logSourceLabel(logsource, category),
      category,
      tags,
      mitreTechniques,
      mitreTactics,
      detection,
      detectionFields: [...collectDetectionFields(detection)].sort(),
      falsepositives: asStringArray(data.falsepositives),
      level: (asString(data.level) ?? 'medium').toLowerCase(),
      raw,
      relativePath,
      fileName,
    });
  });

  return rules;
}

let cache: SigmaRule[] | null = null;

export function getSigmaRules(): SigmaRule[] {
  if (cache) return cache;
  cache = walkYamlFiles(RULES_ROOT).flatMap(parseRuleFile);
  return cache;
}

export function getSigmaRule(slug: string): SigmaRule | undefined {
  return getSigmaRules().find((rule) => rule.slug === slug);
}

export function getSigmaRulesBySlugs(slugs: string[]): SigmaRule[] {
  const wanted = new Set(slugs.map((slug) => slug.replace(/\.ya?ml$/i, '').split('/').pop() ?? slug));
  return getSigmaRules().filter((rule) => wanted.has(rule.slug) || wanted.has(rule.fileName.replace(/\.ya?ml$/i, '')));
}

export interface DetectionGroup {
  name: string;
  rules: SigmaRule[];
}

export function getDetectionGroups(): DetectionGroup[] {
  const groups = new Map<string, SigmaRule[]>();
  for (const rule of getSigmaRules()) {
    const name = rule.category || 'ungrouped';
    const list = groups.get(name) ?? [];
    list.push(rule);
    groups.set(name, list);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([name, rules]) => ({ name, rules }));
}

export function getDetectionGroup(name: string): DetectionGroup | undefined {
  return getDetectionGroups().find((group) => group.name === name);
}
