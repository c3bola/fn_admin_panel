import { describe, expect, it } from 'vitest';
import { extractYoutubeId, slugify, youtubeEmbedUrl } from './awards.helpers';

describe('awards helpers', () => {
  it('extracts YouTube video IDs from common URL formats', () => {
    expect(extractYoutubeId('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
    expect(extractYoutubeId('https://youtu.be/dQw4w9WgXcQ?t=12')).toBe('dQw4w9WgXcQ');
    expect(extractYoutubeId('https://www.youtube.com/shorts/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
    expect(extractYoutubeId('https://example.com/watch?v=dQw4w9WgXcQ')).toBeNull();
  });

  it('builds privacy-enhanced embed URLs', () => {
    expect(youtubeEmbedUrl('https://youtu.be/dQw4w9WgXcQ')).toBe('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ');
    expect(youtubeEmbedUrl('invalid')).toBeNull();
  });

  it('normalizes Portuguese slugs', () => {
    expect(slugify('Melhor Temporada — Capítulo 7!')).toBe('melhor-temporada-capitulo-7');
  });
});
