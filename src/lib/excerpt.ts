// src/lib/excerpt.ts
// ─────────────────────────────────────────────────────────────────────────────
// Genera una descripción útil para meta/OG/RSS cuando el campo `description`
// del post está vacío o es solo un subtítulo corto. No modifica lo que se ve
// en la página: el subtítulo sigue mostrándose bajo el título.
// ─────────────────────────────────────────────────────────────────────────────

const MIN_DESCRIPTION_LENGTH = 70;
const MAX_DESCRIPTION_LENGTH = 160;

function truncate(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
}

function stripMarkdown(markdown: string): string {
  return markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/^\s{0,3}#{1,6}\s+.*$/gm, ' ')
    .replace(/^\s{0,3}>\s?/gm, '')
    .replace(/^\s*[-*_]{3,}\s*$/gm, ' ')
    .replace(/(\*\*|__|\*|_|~~|`)/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Primer texto con sustancia del contenido, en texto plano y recortado. */
export function plainExcerpt(
  content: string | null | undefined,
  max: number = MAX_DESCRIPTION_LENGTH,
): string {
  if (!content) return '';

  const paragraphs = content
    .split(/\n\s*\n/)
    .map(stripMarkdown)
    .filter((p) => p.length > 0);

  let excerpt = '';
  for (const paragraph of paragraphs) {
    excerpt = excerpt ? `${excerpt} ${paragraph}` : paragraph;
    if (excerpt.length >= MIN_DESCRIPTION_LENGTH) break;
  }

  return truncate(excerpt, max);
}

/**
 * Descripción para buscadores, redes sociales y RSS.
 * Una descripción editorial de 70+ caracteres manda; si es un subtítulo
 * corto o está vacía, se genera desde el contenido.
 */
export function metaDescription(
  description: string | null | undefined,
  content: string | null | undefined,
): string {
  const editorial = (description ?? '').trim();
  if (editorial.length >= MIN_DESCRIPTION_LENGTH) {
    return truncate(editorial, MAX_DESCRIPTION_LENGTH);
  }
  return plainExcerpt(content) || editorial;
}
