// Packt den Demo-Build in eine einzige HTML-Datei (dist-demo/essensplaner-demo.html)
import fs from 'node:fs';
import path from 'node:path';

const dir = 'dist-demo';
const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
const js = fs.readdirSync(path.join(dir, 'assets')).find((f) => f.endsWith('.js'));
const css = fs.readdirSync(path.join(dir, 'assets')).find((f) => f.endsWith('.css'));
const jsCode = fs.readFileSync(path.join(dir, 'assets', js), 'utf8').replace(/<\/script/gi, '<\\/script');
const cssCode = fs.readFileSync(path.join(dir, 'assets', css), 'utf8');
const out = `<title>Essensplaner Demo</title>
<meta name="theme-color" content="#EFE9E1">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap">
<style>${cssCode}</style>
<div id="root"></div>
<script type="module">${jsCode}</script>
`;
fs.writeFileSync(path.join(dir, 'essensplaner-demo.html'), out);
console.log('geschrieben:', path.join(dir, 'essensplaner-demo.html'), Math.round(out.length / 1024), 'KB');
