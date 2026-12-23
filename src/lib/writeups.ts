import { getCollection, type CollectionEntry } from 'astro:content';

export type Writeup = CollectionEntry<'writeups'>;

export async function getWriteups(): Promise<Writeup[]> {
  const entries = await getCollection(
    'writeups',
    ({ data }) => import.meta.env.DEV || !data.hidden,
  );
  return entries.sort((a, b) => b.data.date.getTime() - a.data.date.getTime());
}

export function writeupSlug(entry: Writeup): string {
  return entry.id.replace(/\.md$/, '');
}
