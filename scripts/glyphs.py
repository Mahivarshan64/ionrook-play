# Traces A-Z, 0-9 and a few marks of Anybody (wght 900, wdth 125) into
# src/gl/glyphs.json for the 3D balloon letters. Run once:
#   python scripts/glyphs.py   (needs: pip install fonttools brotli)
import json
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.basePen import BasePen
f = TTFont('public/fonts/anybody.woff2')
axes = {a.axisTag: (a.minValue, a.maxValue) for a in f['fvar'].axes}
f = instantiateVariableFont(f, {'wght': axes['wght'][1], 'wdth': min(125, axes['wdth'][1])})
gs, cmap, upm = f.getGlyphSet(), f.getBestCmap(), f['head'].unitsPerEm
class P(BasePen):
    def __init__(s, g): super().__init__(g); s.o = []
    def r(s, *p): return [round(v / upm, 4) for q in p for v in q]
    def _moveTo(s, p): s.o.append(['M', *s.r(p)])
    def _lineTo(s, p): s.o.append(['L', *s.r(p)])
    def _curveToOne(s, a, b, c): s.o.append(['C', *s.r(a, b, c)])
    def _qCurveToOne(s, a, b): s.o.append(['Q', *s.r(a, b)])
    def _closePath(s): s.o.append(['Z'])
out = {}
for ch in 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!?&.-':
    n = cmap.get(ord(ch))
    if not n: print('missing', ch); continue
    p = P(gs); gs[n].draw(p); out[ch] = {'w': round(gs[n].width / upm, 4), 'd': p.o}
json.dump(out, open('src/gl/glyphs.json', 'w'), separators=(',', ':'))
print(len(out), axes)
