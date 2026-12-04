import { registerHooks } from 'node:module';
import { createRequire } from 'node:module';
import { existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join, resolve } from 'node:path';

/** Load repository TypeScript sources for tests without requiring a full build. */
export function registerTypeScriptSourceLoader(sourceDirectory) {
  const sourceRoot = resolve(sourceDirectory);
  const require = createRequire(join(sourceRoot, '..', 'package.json'));
  const ts = require('typescript');

  registerHooks({
    resolve(specifier, context, nextResolve) {
      if (specifier.startsWith('.') && specifier.endsWith('.js') && context.parentURL?.startsWith('file:')) {
        const parentPath = fileURLToPath(context.parentURL);
        if (parentPath.startsWith(`${sourceRoot}/`)) {
          const tsPath = resolve(dirname(parentPath), `${specifier.slice(0, -3)}.ts`);
          if (tsPath.startsWith(`${sourceRoot}/`) && existsSync(tsPath)) {
            return { url: pathToFileURL(tsPath).href, shortCircuit: true };
          }
        }
      }
      return nextResolve(specifier, context);
    },
    load(url, context, nextLoad) {
      if (url.startsWith('file:') && url.endsWith('.ts')) {
        const filename = fileURLToPath(url);
        if (filename.startsWith(`${sourceRoot}/`)) {
          const source = ts.sys.readFile(filename);
          const output = ts.transpileModule(source, {
            fileName: filename,
            compilerOptions: {
              target: ts.ScriptTarget.ES2022,
              module: ts.ModuleKind.ESNext,
              moduleResolution: ts.ModuleResolutionKind.Bundler,
              esModuleInterop: true,
              sourceMap: false,
            },
          });
          return { format: 'module', source: output.outputText, shortCircuit: true };
        }
      }
      return nextLoad(url, context);
    },
  });
}