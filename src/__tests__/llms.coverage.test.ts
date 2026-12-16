/**
 * Guards llms.txt — the AI-agent cheat sheet shipped in the npm package —
 * against drift: every public runtime export, management/upload method,
 * imperative ref command and component prop must be mentioned in it. A new
 * API that is missing from llms.txt fails here until the cheat sheet is
 * updated (see the `bunny-docs` skill).
 */
import { describe, expect, it } from '@jest/globals';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const root = path.resolve(__dirname, '../..');
const llms = readFileSync(path.join(root, 'llms.txt'), 'utf8');
const srcDir = `${path.join(root, 'src')}${path.sep}`;

/**
 * Names intentionally left out of llms.txt, with the reason. Keep this empty
 * unless an export truly must not be advertised to AI agents.
 */
const INTENTIONALLY_UNDOCUMENTED = new Map<string, string>([]);

function loadPublicApi() {
  const configPath = path.join(root, 'tsconfig.json');
  const { config } = ts.readConfigFile(configPath, ts.sys.readFile);
  const { options } = ts.parseJsonConfigFileContent(config, ts.sys, root);
  const indexPath = path.join(root, 'src/index.ts');
  const program = ts.createProgram([indexPath], { ...options, noEmit: true });
  const checker = program.getTypeChecker();
  const indexFile = program.getSourceFile(indexPath);
  const moduleSymbol = indexFile && checker.getSymbolAtLocation(indexFile);
  if (!indexFile || !moduleSymbol) {
    throw new Error('Cannot load src/index.ts');
  }
  const exports = checker.getExportsOfModule(moduleSymbol);
  const resolve = (symbol: ts.Symbol) =>
    symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol;
  const exported = (name: string) => {
    const symbol = exports.find((candidate) => candidate.name === name);
    if (!symbol) {
      throw new Error(`${name} is not exported from src/index.ts`);
    }
    return resolve(symbol);
  };
  // Members declared in this package only: props inherited from ViewProps are not ours to document.
  const ownMembers = (type: ts.Type) =>
    checker
      .getPropertiesOfType(type)
      .filter((member) =>
        (member.declarations ?? []).some((declaration) =>
          declaration.getSourceFile().fileName.startsWith(srcDir),
        ),
      )
      .map((member) => member.name);

  return {
    runtimeExports: () =>
      exports
        .filter((symbol) => resolve(symbol).flags & ts.SymbolFlags.Value)
        .map((symbol) => symbol.name),
    valueMembers: (name: string) =>
      ownMembers(checker.getTypeOfSymbolAtLocation(exported(name), indexFile)),
    typeMembers: (name: string) => ownMembers(checker.getDeclaredTypeOfSymbol(exported(name))),
  };
}

function missingFromLlms(names: string[]): string[] {
  return names
    .filter((name) => !INTENTIONALLY_UNDOCUMENTED.has(name))
    .filter((name) => !new RegExp(`\\b${name}\\b`).test(llms))
    .sort();
}

describe('llms.txt coverage', () => {
  const api = loadPublicApi();

  it('mentions every runtime export of src/index.ts', () => {
    const names = api.runtimeExports();
    expect(names.length).toBeGreaterThan(10);
    expect(missingFromLlms(names)).toEqual([]);
  });

  it.each(['BunnyStreamApi', 'BunnyStreamUpload'])('mentions every %s method', (name) => {
    const methods = api.valueMembers(name);
    expect(methods.length).toBeGreaterThan(0);
    expect(missingFromLlms(methods)).toEqual([]);
  });

  it.each([
    'BunnyVodPlayerRef',
    'BunnyStreamBroadcasterRef',
    'UseBunnyStreamPlayerResult',
    'BunnyStreamPlayerProps',
    'BunnyStreamBroadcasterProps',
  ])('mentions every member of %s', (name) => {
    const members = api.typeMembers(name);
    expect(members.length).toBeGreaterThan(0);
    expect(missingFromLlms(members)).toEqual([]);
  });

  it('keeps the allow-list limited to real exports', () => {
    const known = new Set(api.runtimeExports());
    for (const name of INTENTIONALLY_UNDOCUMENTED.keys()) {
      expect(known.has(name)).toBe(true);
    }
  });
});
