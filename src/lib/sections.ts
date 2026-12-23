export const SECTIONS = [
  { id: 'research', label: 'Research', key: '1' },
  { id: 'detections', label: 'Detections', key: '2' },
  { id: 'ai', label: 'AI', key: '3' },
  { id: 'about', label: 'About', key: '4' },
] as const;

export type SectionId = (typeof SECTIONS)[number]['id'];
