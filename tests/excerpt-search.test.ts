import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { metaDescription, plainExcerpt } from '../src/lib/excerpt';
import { buildFtsQuery } from '../src/lib/search';

describe('metaDescription', () => {
  test('una descripción editorial suficiente manda', () => {
    const editorial = 'Una descripción editorial larga y suficiente para buscadores y redes sociales.';
    assert.equal(metaDescription(editorial, 'Contenido que no debe usarse.'), editorial);
  });

  test('descripción vacía: extracto del contenido sin Markdown', () => {
    const content = '## El billete no pide permiso\n\nEuropa ha acordado crear el **euro digital** y también proteger el efectivo. Las dos cosas a la vez, y ahí está la primera pista.';
    const result = metaDescription('', content);
    assert.match(result, /^Europa ha acordado crear el euro digital/);
    assert.doesNotMatch(result, /[*#]/);
  });

  test('subtítulo corto: también se genera desde el contenido', () => {
    const content = 'Porque un billete no pide permiso. Lo entregas, lo reciben y se acabó: no deja rastro ni necesita cobertura.';
    const result = metaDescription('El billete no pide permiso', content);
    assert.match(result, /^Porque un billete no pide permiso/);
  });

  test('sin descripción ni contenido devuelve cadena vacía', () => {
    assert.equal(metaDescription(null, null), '');
    assert.equal(metaDescription('  ', ''), '');
  });

  test('recorta a 160 caracteres por palabra completa', () => {
    const long = 'palabra '.repeat(60);
    const result = plainExcerpt(long);
    assert.ok(result.length <= 160);
    assert.ok(result.endsWith('…'));
  });

  test('ignora imágenes, enlaces y código al extraer', () => {
    const content = '![foto](https://example.com/foto.webp)\n\nTexto con [un enlace](https://example.com) y sustancia suficiente para superar el mínimo exigido sin problema.';
    const result = plainExcerpt(content);
    assert.match(result, /Texto con un enlace/);
    assert.doesNotMatch(result, /example\.com/);
  });
});

describe('buildFtsQuery', () => {
  test('términos normales con prefijo y AND', () => {
    assert.equal(buildFtsQuery('euro digital'), '"euro"* AND "digital"*');
  });

  test('la sintaxis FTS del visitante no llega cruda', () => {
    assert.equal(buildFtsQuery('('), null);
    assert.equal(buildFtsQuery('AND'), '"and"*');
    assert.equal(buildFtsQuery('title:'), '"title"*');
    assert.equal(buildFtsQuery('a OR'), '"a"* AND "or"*');
    assert.equal(buildFtsQuery('"sin cerrar'), '"sin"* AND "cerrar"*');
  });

  test('acentos y eñes se conservan como término', () => {
    assert.equal(buildFtsQuery('administración pública'), '"administración"* AND "pública"*');
  });

  test('solo símbolos: sin consulta', () => {
    assert.equal(buildFtsQuery('*** --- ///'), null);
    assert.equal(buildFtsQuery(''), null);
  });

  test('deduplica y limita el número de términos', () => {
    assert.equal(buildFtsQuery('euro euro EURO'), '"euro"*');
    const many = buildFtsQuery('a b c d e f g h i j');
    assert.equal(many?.split(' AND ').length, 8);
  });
});
