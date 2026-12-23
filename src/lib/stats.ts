import { getSigmaRules } from './sigma';
import { getWriteups } from './writeups';

export async function getSiteStats() {
  const writeups = await getWriteups();
  const rules = getSigmaRules();

  const logSources = new Set<string>();
  const techniques = new Set<string>();

  for (const writeup of writeups) {
    writeup.data.logSources.forEach((source) => logSources.add(source.toLowerCase()));
    writeup.data.mitreTechniques.forEach((technique) => techniques.add(technique.toUpperCase()));
  }

  for (const rule of rules) {
    logSources.add(rule.logSourceLabel);
    if (rule.category) logSources.add(rule.category.toLowerCase());
    rule.mitreTechniques.forEach((technique) => techniques.add(technique.toUpperCase()));
  }

  return {
    writeups: writeups.length,
    rules: rules.length,
    logSources: logSources.size,
    techniques: techniques.size,
  };
}
