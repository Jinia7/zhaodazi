const fs = require('fs');
const vm = require('vm');
const path = require('path');
const D = path.join(__dirname, '管理后台安装页');
const idx = fs.readFileSync(path.join(D, 'index.html'), 'utf8');
const guide = fs.readFileSync(path.join(D, '不用下载_照着做.html'), 'utf8');
const fix = fs.readFileSync(path.join(D, 'fix502.html'), 'utf8').trim();
const cmd = fs.readFileSync(path.join(__dirname, '_fix502_cmd.txt'), 'utf8');

function compileScripts(html, label) {
  const re = /<script[^>]*>([\s\S]*?)<\/script>/g;
  let m, n = 0, bad = 0;
  while ((m = re.exec(html))) {
    n++;
    try { new vm.Script(m[1]); } catch (e) { bad++; console.log(label + ' script#' + n + ' 语法错误: ' + e.message); }
  }
  console.log(label + ' script 数: ' + n + ' / 语法错误: ' + bad);
  return bad === 0;
}

let pass = true;
pass &= compileScripts(idx, '下载页');
pass &= compileScripts(guide, '引导页');

const checks = [
  ['下载页含复制按钮', idx.includes('id="cpfix"')],
  ['下载页含命令框', idx.includes('id="fixcmd"')],
  ['下载页含新卡片', idx.includes('⓪ 下载之后打不开文件')],
  ['下载页含引导页链接', idx.includes('不用下载_照着做.html')],
  ['引导页含一键复制', guide.includes("getElementById('cp')")],
  ['载荷引用 fix502.html', idx.includes('fix502.html?sharecode=56FDF7M63C') && guide.includes('fix502.html?sharecode=56FDF7M63C')],
  ['三处命令完全一致', idx.includes(cmd.trim().replace(/"/g, '\\"')) && guide.includes(cmd.trim().replace(/"/g, '\\"'))],
];
checks.forEach(c => { console.log((c[1] ? '[OK]   ' : '[FAIL] ') + c[0]); if (!c[1]) pass = false; });

const body = Buffer.from(fix, 'base64').toString('utf8');
const bodyChecks = [
  ['载荷解码后含停旧进程', body.includes('Stop-Process')],
  ['载荷解码后含启动服务', body.includes('Start-Process -FilePath $node')],
  ['载荷解码后含 200 校验', body.includes('$c1 -eq 200')],
  ['载荷解码后含守护任务', body.includes('SameFreqGuard')],
  ['载荷解码后含窗口停留', body.includes('Read-Host')],
  ['载荷无未替换占位符', !body.includes('__GUARD_B64__')],
  ['载荷无 BOM', !fix.startsWith('\uFEFF')],
];
bodyChecks.forEach(c => { console.log((c[1] ? '[OK]   ' : '[FAIL] ') + c[0]); if (!c[1]) pass = false; });
console.log('\nindex.html 字节: ' + Buffer.byteLength(idx, 'utf8'));
console.log('结果: ' + (pass ? 'ALL PASS' : '有失败项'));
process.exit(pass ? 0 : 1);
