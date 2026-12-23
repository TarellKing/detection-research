import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const writeups = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/writeups' }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
    status: z.enum(['published', 'draft', 'planned']),
    hidden: z.boolean().default(false),
    summary: z.string(),
    threatActor: z.string().optional(),
    logSources: z.array(z.string()),
    mitreTechniques: z.array(z.string()),
    detectionGroup: z.string().optional(),
    sections: z
      .array(z.enum(['research', 'detections', 'ai', 'about']))
      .default(['research']),
    relatedRules: z.array(z.string()).default([]),
    references: z
      .array(
        z.object({
          title: z.string(),
          url: z.url(),
        }),
      )
      .default([]),
  }),
});

export const collections = { writeups };
