'use strict';

const fs = require('node:fs');
const path = require('node:path');
const esbuild = require('esbuild');

const projectRoot = path.resolve(__dirname, '..');
const outputDirectory = path.join(projectRoot, 'dist');
const publicDirectories = ['assets', 'models', 'newmodel'];

fs.rmSync(outputDirectory, { recursive: true, force: true });
fs.mkdirSync(outputDirectory, { recursive: true });
const sourceHtml = fs.readFileSync(path.join(projectRoot, 'index.html'), 'utf8');
if (!sourceHtml.includes('</body>')) throw new Error('Missing closing body tag in index.html.');
fs.writeFileSync(
  path.join(outputDirectory, 'index.html'),
  sourceHtml.replace('</body>', '  <script src="/botid.js"></script>\n</body>')
);

esbuild.buildSync({
  entryPoints: [path.join(projectRoot, 'tools', 'botid-client.js')],
  outfile: path.join(outputDirectory, 'botid.js'),
  bundle: true,
  platform: 'browser',
  format: 'iife',
  define: { 'process.env.NODE_ENV': '"production"' },
  target: ['es2020']
});
const botIdBundle = fs.readFileSync(path.join(outputDirectory, 'botid.js'), 'utf8');
if (!botIdBundle.includes('x-is-human') || !botIdBundle.includes('c.js')) {
  throw new Error('BotID client bundle is missing its browser challenge and request protection.');
}

for (const directory of publicDirectories) {
  const source = path.join(projectRoot, directory);
  if (!fs.statSync(source).isDirectory()) throw new Error('Missing Vercel asset directory: ' + directory);
  fs.cpSync(source, path.join(outputDirectory, directory), { recursive: true });
}

console.log('Built static Vercel site in dist/.');
