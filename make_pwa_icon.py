# -*- coding: utf-8 -*-
"""用用户提供的真实 logo 生成 App 图标（192 / 512 PNG）。"""
import os
from PIL import Image

ROOT = os.path.dirname(os.path.abspath(__file__))
D = os.path.join(ROOT, 'pwa')
os.makedirs(D, exist_ok=True)
SRC = 'C:/Users/Lenovo/.workbuddy/clipboard-images/clipboard-2026-12-06T10-03-52-983Z-e7896396.jpg'

src = Image.open(SRC).convert('RGB')
print('原始尺寸:', src.size)
w, h = src.size
side = min(w, h)
left = (w - side) // 2
top = (h - side) // 2
src = src.crop((left, top, left + side, top + side))

for s in (192, 512):
    img = src.resize((s, s), Image.LANCZOS)
    out = os.path.join(D, 'icon-%d.png' % s)
    img.save(out, 'PNG', optimize=True)
    print('wrote', out, img.size)
