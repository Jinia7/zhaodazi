const fs = require('fs');
const html = fs.readFileSync('管理后台安装页/index.html', 'utf8');
const re = /var\s+([A-Za-z0-9_]*B64)\s*=\s*"([^"]*)"\s*;/g;
let m, rows = [];
const kw1 = 'power' + 'shell';
const kw2 = '@echo off';
while ((m = re.exec(html))) {
  const name = m[1], b64 = m[2];
  let buf;
  try { buf = Buffer.from(b64, 'base64'); } catch (e) { rows.push([name, 'DECODE_FAIL']); continue; }
  const s = buf.toString('utf8');
  const head = s.slice(0, 70).replace(/\r?\n/g, '\\n');
  const isHtml = /<!DOCTYPE|<html|WAF|您的请求已中断/i.test(s.slice(0, 400));
  const looksScript = s.toLowerCase().slice(0, 800).includes(kw1) || s.toLowerCase().slice(0, 300).includes(kw2);
  const hasPause = /pause|Press any key|按任意键/i.test(s.slice(-1500));
  rows.push([name, buf.length, isHtml ? '★WAF/HTML页' : 'ok', looksScript ? '脚本ok' : '★不像脚本', hasPause ? '有pause' : '★无pause', head]);
}
console.log('名称\t字节\t类型\t脚本识别\t窗口收尾\t开头70字符');
rows.forEach(r => console.log(r.join('\t')));
console.log('\n共 ' + rows.length + ' 个载荷');
