import { describe, expect, it } from 'vitest';

import { EXAMPLE5_CODE } from '../components/board/testHelpers';
import { parseImportCode } from './parseImportCode';

describe('parseImportCode', () => {
  it.each([
    ['a bare code', EXAMPLE5_CODE],
    ['a bare code with spaces around it', `  ${EXAMPLE5_CODE}\n`],
    ['a hash link', `/#/p/${EXAMPLE5_CODE}`],
    ['a full URL', `https://example.com/play/#/p/${EXAMPLE5_CODE}`],
    ['a full URL with a query', `http://localhost:5173/?x=1#/p/${EXAMPLE5_CODE}`],
  ])('finds the code in %s', (_name, text) => {
    expect(parseImportCode(text)).toEqual({ ok: true, code: EXAMPLE5_CODE });
  });

  it.each([
    ['empty input', ''],
    ['garbage', 'hello world!'],
    ['a link without a code', 'https://example.com/#/stats'],
    ['a code-shaped string that does not decode', 'AAAA'],
  ])('rejects %s', (_name, text) => {
    const result = parseImportCode(text);

    expect(result).toEqual({ ok: false, message: "That isn't a puzzle code or share link." });
  });
});
