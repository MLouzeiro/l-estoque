const fs = require('fs');
let css = fs.readFileSync('src/styles/mockup-v2.css', 'utf8');
const manual = [
  [/^\* \{ margin:0; padding:0; box-sizing:border-box; \}$/m, '.lsys-v2, .lsys-v2 *, .lsys-v2 *::before, .lsys-v2 *::after { box-sizing:border-box; }'],
  [/^body \{ font-family:var\(--font-ui\); background:var\(--bg\); color:var\(--text\); -webkit-font-smoothing:antialiased; font-size:14px; \}$/m, '.lsys-v2 { font-family:var(--font-ui); background:var(--bg); color:var(--text); -webkit-font-smoothing:antialiased; font-size:14px; min-height:100vh; }'],
  [/^button \{ font-family:inherit; cursor:pointer; color:inherit; \}$/m, '.lsys-v2 button { font-family:inherit; cursor:pointer; color:inherit; }'],
  [/^input, select, textarea \{ font-family:var\(--font-ui\); font-size:.85rem; color:var\(--text\); \}$/m, '.lsys-v2 input, .lsys-v2 select, .lsys-v2 textarea { font-family:var(--font-ui); font-size:.85rem; color:var(--text); }'],
  [/^::selection \{ background:var\(--accent\); color:#fff; \}$/m, '.lsys-v2 ::selection { background:var(--accent); color:#fff; }'],
  [/^h1,h2,h3,h4 \{ font-family:var\(--font-display\); letter-spacing:.01em; \}$/m, '.lsys-v2 h1, .lsys-v2 h2, .lsys-v2 h3, .lsys-v2 h4 { font-family:var(--font-display); letter-spacing:.01em; }'],
  [/^a \{ color:var\(--accent-2\); text-decoration:none; \}$/m, '.lsys-v2 a { color:var(--accent-2); text-decoration:none; }'],
  [/^::-webkit-scrollbar \{ width:9px; height:9px; \}$/m, '.lsys-v2 ::-webkit-scrollbar { width:9px; height:9px; }'],
  [/^::-webkit-scrollbar-track \{ background:transparent; \}$/m, '.lsys-v2 ::-webkit-scrollbar-track { background:transparent; }'],
  [/^::-webkit-scrollbar-thumb \{ background:#2a3550; border-radius:8px; \}$/m, '.lsys-v2 ::-webkit-scrollbar-thumb { background:#2a3550; border-radius:8px; }'],
];
for (const [re, rep] of manual) css = css.replace(re, rep);
css = css.split('\n').map(line => {
  const s = line.trim();
  if (!s || s.startsWith('@') || s.startsWith(':root') || s.startsWith('.lsys-v2') || s.startsWith('.hidden')) return line;
  const brace = s.indexOf('{');
  if (brace === -1) return line;
  const sel = s.slice(0, brace).trim();
  if (sel.startsWith('.')) {
    const prefixed = sel.split(',').map(p => '.lsys-v2 ' + p.trim()).join(', ');
    return line.replace(sel, prefixed);
  }
  return line;
}).join('\n');
css = css.replace('@media (max-width:1150px) { .kpi-grid', '@media (max-width:1150px) { .lsys-v2 .kpi-grid');
css = css.replace(' .grid-2 {', ' .lsys-v2 .grid-2 {');
css = css.replace(' .alert-strip {', ' .lsys-v2 .alert-strip {');
css = css.replace(' .pdv {', ' .lsys-v2 .pdv {');
const fonts = "@import url('https://fonts.googleapis.com/css2?family=Khand:wght@500;600;700&family=Lexend:wght@400;500;600;700&display=swap');";
css = fonts + '\n' + css;
fs.writeFileSync('src/styles/mockup-v2.css', css);
console.log('done, lines:', css.split('\n').length);
