/**
 * Compile src/client.jsx into the browser module format DSH's Client module
 * loader expects: a CJS factory registered under the exact package name.
 * React (and nothing else) is left to the shared browser module table.
 */
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const pkg = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'));

const { transform } = await import('esbuild');
const source = await readFile(path.join(root, 'src', 'client.jsx'), 'utf8');
const { code } = await transform(source, {
  loader: 'jsx',
  jsxFactory: 'React.createElement',
  jsxFragment: 'React.Fragment',
  target: 'es2022',
  minify: false,
  legalComments: 'none',
  sourcefile: 'client.jsx',
});

const banner = `window.__ModuleLoader__.load({id:${JSON.stringify(pkg.name)},factory:(require)=>{var module={exports:{}};var exports=module.exports;`;
const footer = `return module.exports;}});`;
const out = `// Built from src/client.jsx by scripts/build-client.mjs. Do not edit by hand.\n${banner}\n${code}\n${footer}\n`;
await (await import('node:fs/promises')).writeFile(path.join(root, 'lib', 'client.js'), out, 'utf8');
console.log(`built lib/client.js for ${pkg.name} (${out.length} bytes)`);
