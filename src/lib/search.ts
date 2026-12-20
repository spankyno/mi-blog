// src/lib/search.ts
// ─────────────────────────────────────────────────────────────────────────────
// Convierte el texto libre del buscador en una consulta FTS5 segura.
// Antes el texto llegaba casi crudo a MATCH y búsquedas como «(», «AND» o
// «title:» devolvían un 500. Ahora cada término va entrecomillado como frase
// FTS con prefijo, y los términos se combinan con AND.
// ─────────────────────────────────────────────────────────────────────────────

const MAX_TERMS = 8;

/**
 * Devuelve la consulta FTS5, o null si el texto no contiene ningún término
 * buscable (solo símbolos), caso en el que no hay resultados que buscar.
 */
export function buildFtsQuery(input: string): string | null {
  const terms = input.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  const unique = [...new Set(terms)].slice(0, MAX_TERMS);
  if (unique.length === 0) return null;
  return unique.map((term) => `"${term.replace(/"/g, '""')}"*`).join(' AND ');
}
