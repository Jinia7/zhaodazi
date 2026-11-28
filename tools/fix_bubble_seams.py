from pathlib import Path
base=Path(r'C:\Users\Lenovo\WorkBuddy\2026-11-27-19-39-49\outputs')
css='''
/* 连续叠色：下一张颜色向上补底，上张气泡与尖角整体压在上层。 */
.sq-feed{position:relative;isolation:isolate}
.sq-card{border:0!important;outline-offset:2px;box-shadow:none!important;filter:none!important}
.sq-card:not(:first-child)::before{content:"";position:absolute;left:0;right:0;top:-20%;height:65%;background:var(--sqbg);border:0;border-radius:50% 50% 0 0 / 22px 22px 0 0;z-index:-2;pointer-events:none}
.sq-card .sq-bubble-shape{border:0;outline:0;filter:none;overflow:visible}
.sq-card .sq-bubble-shape path{stroke:none!important}
'''
for name in ['兴趣搭子APP_首页UI.html','兴趣搭子APP_广场版.html','兴趣搭子APP_广场_按参考图排版.html']:
    p=base/name;s=p.read_text(encoding='utf-8')
    assert '连续叠色' not in s,'Already applied'
    old="  card.classList.add('sq-bubble-'+shape);"
    assert old in s
    s=s.replace(old,old+"\n  card.style.zIndex=String(items.length-index);")
    s=s.replace('</style>',css+'\n</style>')
    p.write_text(s,encoding='utf-8')
# A newly named deliverable prevents old preview caching.
s=(base/'兴趣搭子APP_广场_按参考图排版.html').read_text(encoding='utf-8')
(base/'兴趣搭子APP_广场_无缝叠色版.html').write_text(s,encoding='utf-8')
print('Updated 3 working pages; created seamless deliverable')
