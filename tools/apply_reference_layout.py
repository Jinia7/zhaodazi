from pathlib import Path
import re
base=Path(r'C:\Users\Lenovo\WorkBuddy\2026-11-27-19-39-49\outputs')
p=base/'兴趣搭子APP_广场版.html'
s=p.read_text(encoding='utf-8')
start=s.index('    <div class="sq-head">',s.index('id="squareView"'))
end=s.index('\n  </main>',start)
s=s[:start]+'''    <div class="sq-reference-head">
      <h1>广场</h1>
      <span id="sqCount">11 条动态</span>
      <button class="sq-reference-write" onclick="openComposer()" aria-label="发布帖子"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="m14 5 5 5M5 19l4-1L20 7a2.8 2.8 0 0 0-4-4L5 14z"/></svg></button>
    </div>
    <div hidden aria-hidden="true"><div id="sqFilters"></div><button id="sqOrder" tabindex="-1"></button><input id="sqSearch" tabindex="-1"><p id="sqNote"></p><div id="sqEnd"></div></div>
    <section class="sq-feed" id="sqFeed" aria-label="广场帖子列表" aria-live="polite"></section>'''+s[end:]
# Replace the square card markup while retaining safe data rendering and details.
start=s.index('  card.innerHTML=',s.index('function renderSquare()'))
end=s.index('\n  feed.appendChild(card);',start)
s=s[:start]+'''  const index=items.indexOf(p),shape=index%5;
  card.classList.add('sq-bubble-'+shape);
  card.innerHTML='<svg class="sq-bubble-shape" viewBox="0 0 168 80" preserveAspectRatio="none" aria-hidden="true"><path d="'+SQ_BUBBLES[shape]+'" fill="'+bg+'"/></svg><div class="sq-bubble-inner"><div class="sq-portrait">'+squarePortrait(p,index)+'</div><div class="sq-copy"><h2>'+sqEscape(p.title)+'</h2><p class="sq-line">'+sqEscape(p.isActivity?p.meta:p.content)+'</p><p class="sq-line sq-line-secondary">'+sqEscape(p.isActivity?p.join:p.author+' · '+sqTime(p.created))+'</p><p class="sq-line sq-line-last">'+sqEscape(p.isActivity?'活动资料 · '+p.cat:p.cat+' · '+(p.place||'地点待商议'))+'</p></div>'+(index===0||index===2?'<span class="sq-mini-badge" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M7 6h10v14l-5-3-5 3z"/></svg></span>':'')+'</div>';
'''+s[end:]
s=s.replace(" const feed=document.getElementById('sqFeed');"," document.getElementById('sqCount').textContent=items.length+' 条动态';\n const feed=document.getElementById('sqFeed');")
s=s.replace("const SQ_COLORS=[['#FC635A','#3A2520'],['#FFCE00','#3F3115'],['#FEA000','#3D2B18'],['#3486F5','#FFFFFF'],['#CDB6E2','#382D43']];","const SQ_COLORS=[['#FD635A','#27231E'],['#FFCE00','#27231E'],['#FEA000','#27231E'],['#3486F5','#27231E'],['#CDB6E2','#27231E']];")
s=s.replace("  const [bg,ink]=SQ_COLORS[p.color%5]||SQ_COLORS[0];","  const [bg,ink]=SQ_COLORS[items.indexOf(p)%5];")
s=s.replace(" const kw=document.getElementById('sqSearch').value.trim().toLowerCase();"," const kw=document.getElementById('sqSearch').value.trim().toLowerCase();")
# Clear legacy hidden filters when returning to the reference-layout feed.
s=s.replace(" updateTopNav('square');renderSquare();window.scrollTo(0,0);"," updateTopNav('square');sqTab='all';sqCat='全部';document.getElementById('sqSearch').value='';renderSquare();window.scrollTo(0,0);")
# Constants must initialize before renderSquare runs.
extra='''
const SQ_BUBBLES=[
 'M28 1C39 1 43 5 54 5C66 5 70 1 83 1C97 1 101 5 113 5C125 5 128 1 140 1C156 1 168 14 168 32C168 51 156 65 140 65H129C123 65 124 73 124 78C119 70 116 64 107 63C99 63 96 66 84 66C70 66 68 62 55 62C43 62 40 66 28 66C12 66 0 52 0 33C0 15 12 1 28 1Z',
 'M18 1H110C121 1 121 12 125 19L126 4H150C161 4 168 12 168 23V47C168 59 161 66 149 66H64C56 66 51 73 45 80L46 67H20C7 67 0 59 0 47V21C0 8 7 1 18 1Z',
 'M13 0H45V9L57 0H154Q168 0 168 14V54Q168 67 155 67H89Q79 67 73 78L72 67H13Q0 67 0 54V13Q0 0 13 0Z',
 'M32 1H67L73 15L84 1H136C154 1 168 15 168 33C168 50 160 60 151 64L155 78C148 70 141 67 131 67H32C14 67 0 52 0 34C0 16 14 1 32 1Z',
 'M18 4H143L155 17L154 5C164 5 168 13 168 23V52C168 64 161 69 153 69H143L138 79L135 69H18C6 69 0 62 0 51V23C0 11 6 4 18 4Z'
];
function squarePortrait(p,i){
 // Local SVG topic portraits keep the avatar column visible without remote image requests.
 const symbols=[
 '<path d="M9 27V10h22v17M12 23l6-7 5 6 3-4 5 9M14 13h2"/>',
 '<path d="M12 28V12l17-3v16M12 15l17-3"/><ellipse cx="8" cy="28" rx="4" ry="3"/><ellipse cx="25" cy="25" rx="4" ry="3"/>',
 '<path d="M11 10v16m4-20v20m4-16v16m4-22v22m4-13v13m4-19v19M8 30h26"/>',
 '<path d="M9 12c3-3 7-3 10 0v14c-5 5-9 0-10-5zM21 8c4-3 8-3 11 0v14c-4 6-9 3-11-2zM12 16h2m2 0h1m7-4h1m3 0h1M12 21l4 1m8-6 5 2"/>',
 '<path d="M10 27l5-16h11l6 16M14 19h14M14 29h14M18 9V6h5v3"/>'
 ];
 const bgs=['#7492B6','#C0A27F','#BDAB96','#A1A8BD','#C7C1A4'];
 const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" rx="20" fill="'+bgs[i%5]+'"/><g fill="none" stroke="#302F2A" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">'+symbols[i%5]+'</g></svg>';
 if(!p.isActivity)return '<span>'+sqEscape((p.author||'我').slice(0,1))+'</span>';
 return '<img src="data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)+'" alt="" draggable="false">';
}
'''
s=s.replace("const SQ_KEY='samefreq_square_v1';",extra+"\nconst SQ_KEY='samefreq_square_v1';")
css='''
/* 精确参考结构覆盖：标题+数量，头像左/文字右，五色气泡连续堆叠。 */
body.square-mode{background:#F9F5EF}
body.square-mode .topbar{display:none}
#squareView{max-width:1280px;padding:38px 24px 120px;overflow:visible}
.sq-reference-head{display:flex;align-items:center;height:45px;gap:12px;margin-bottom:33px}
.sq-reference-head h1{font-size:36px;line-height:1;font-weight:700;letter-spacing:-1.7px;margin-right:auto;color:#27231E}
#sqCount{font-size:10px;color:#8C8479;white-space:nowrap}
.sq-reference-write{width:42px;height:42px;flex:none;border:0;border-radius:50%;background:#EEE6DA;color:#423B32;display:grid;place-items:center;cursor:pointer}
.sq-feed{gap:0;display:flex;flex-direction:column}
.sq-card{background:none!important;border-radius:0;padding:0;height:158px;min-height:0;margin:0 0 -28px;color:#27231E!important;overflow:visible;isolation:isolate;transition:none}
.sq-card:hover{transform:none}
.sq-bubble-shape{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:-1}
.sq-bubble-inner{position:relative;display:flex;align-items:center;gap:14px;height:130px;padding:21px 25px 18px 22px}
.sq-portrait{position:relative;width:66px;height:66px;flex:none;border-radius:50%;overflow:hidden;display:grid;place-items:center;background:#E6DACA;align-self:center;font-size:25px;font-weight:700}
.sq-portrait img{width:100%;height:100%;object-fit:cover}
.sq-copy{flex:1;min-width:0;align-self:center}
.sq-card .sq-copy h2{font-size:17px;font-weight:700;line-height:1.3;letter-spacing:-.6px;max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin:0 0 9px}
.sq-line{font-size:10px;line-height:1.5;margin:0 0 3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;opacity:.85}
.sq-line-secondary{font-size:10px;opacity:.8}
.sq-line-last{font-size:9px;margin-top:4px;opacity:.65}
.sq-mini-badge{width:19px;height:22px;position:absolute;right:18px;top:58px;color:#28251F;display:grid;place-items:center}
.sq-mini-badge svg{width:18px;height:18px}
.sq-bubble-0 .sq-copy,.sq-bubble-2 .sq-copy{padding-right:12px}
.sq-bubble-1{z-index:1}.sq-bubble-0{z-index:2}.sq-bubble-2{z-index:0}.sq-bubble-3{z-index:1}.sq-bubble-4{z-index:0}
body.square-mode .tabbar{display:flex;z-index:20}
.sq-empty{margin:10px 0 24px}
@media(max-width:360px){
 #squareView{padding:30px 19px 115px}.sq-reference-head{margin-bottom:28px}.sq-reference-head h1{font-size:32px}
 .sq-card{height:140px;margin-bottom:-24px}.sq-bubble-inner{height:116px;padding:17px 22px 16px 17px;gap:11px}
 .sq-portrait{width:57px;height:57px}.sq-card .sq-copy h2{font-size:15px}.sq-line,.sq-line-secondary{font-size:9px}.sq-line-last{font-size:8px}.sq-mini-badge{right:12px;top:50px}
}
@media(min-width:768px){
 #squareView{padding:48px 45px 140px}.sq-reference-head{height:58px;margin-bottom:42px}.sq-reference-head h1{font-size:47px}#sqCount{font-size:13px}.sq-reference-write{width:54px;height:54px}
 .sq-card{height:204px;margin-bottom:-35px}.sq-bubble-inner{height:169px;padding:26px 52px;gap:27px}.sq-portrait{width:92px;height:92px}
 .sq-card .sq-copy h2{font-size:24px;margin-bottom:12px}.sq-line,.sq-line-secondary{font-size:13px}.sq-line-last{font-size:12px}.sq-mini-badge{top:75px;right:33px}
}
@media(min-width:1100px){
 #squareView{padding:48px 74px 145px}.sq-reference-head{margin-bottom:38px}
 .sq-card{height:220px;margin-bottom:-38px}.sq-bubble-inner{height:182px;padding:30px 66px;gap:34px}.sq-portrait{width:100px;height:100px}.sq-card .sq-copy h2{font-size:28px}.sq-line,.sq-line-secondary{font-size:15px}.sq-line-last{font-size:13px}
 body.square-mode .tabbar{bottom:22px;width:340px;left:50%;transform:translateX(-50%)}
}
'''
s=s.replace('</style>',css+'\n</style>')
# Preserve source's home default; deliverable opens square immediately.
s=s.replace("if(location.hash!=='#home')openSquare();","if(location.hash==='#square')openSquare();")
(base/'兴趣搭子APP_首页UI.html').write_text(s,encoding='utf-8')
s=s.replace("if(location.hash==='#square')openSquare();","if(location.hash!=='#home')openSquare();")
p.write_text(s,encoding='utf-8')
(base/'兴趣搭子APP_广场_按参考图排版.html').write_text(s,encoding='utf-8')
print('Applied reference layout to all 3 local HTML files')
