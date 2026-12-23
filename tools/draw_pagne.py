# Draws src/assets/pagne.svg and rose.svg, after the fabric on the paper invitation. Run from the project folder: python3 tools/draw_pagne.py (needs scipy)
import random,math,sys
from scipy.spatial import Voronoi
random.seed(4)
W,H=600,200; wine='#5e0a16'
def dia(cx,cy,k=1): return f'M{cx-150*k} {cy}L{cx} {cy-100*k}L{cx+150*k} {cy}L{cx} {cy+100*k}Z'
def giraffe(cx,cy):
    pts=[]
    for a in range(-6,7):
        for b in range(-5,6): pts.append((cx+a*37+(b%2)*18+random.uniform(-10,10),cy+b*31+random.uniform(-9,9)))
    v=Voronoi(pts);o=f'<path d="{dia(cx,cy)}" fill="#fff"/><g fill="#7a2f14" stroke="#7a2f14" stroke-width="3" stroke-linejoin="round">'
    for r in v.point_region:
        R=v.regions[r]
        if not R or -1 in R: continue
        P=[v.vertices[i] for i in R];mx=sum(p[0] for p in P)/len(P);my=sum(p[1] for p in P)/len(P)
        o+='<path d="M'+'L'.join(f'{mx+(x-mx)*.8:.0f} {my+(y-my)*.8:.0f}' for x,y in P)+'Z"/>'
    return o+'</g>'
def pink(cx,cy):
    o=f'<path d="{dia(cx,cy)}" fill="#fff"/><g stroke="#e2245f" stroke-width="7">'
    for i in range(-14,15): o+=f'<path d="M{cx} {cy+i*15}l150 -70M{cx} {cy+i*15}l-150 -70"/>'
    return o+'</g>'
def blue(cx,cy):
    o=f'<path d="{dia(cx,cy)}" fill="#fff"/>'
    for i in range(-6,7):
        y=cy+i*26;o+=f'<rect x="{cx-150}" y="{y-7}" width="300" height="14" fill="#1b6a8c"/><path d="M{cx-146} {y+13}h300" stroke="#1b6a8c" stroke-width="7" stroke-linecap="round" stroke-dasharray="0 14"/>'
    return o
def stripe(cx,cy):
    o=f'<path d="{dia(cx,cy)}" fill="#fff"/>'
    for i in range(-6,7):
        x=cx+i*28;o+=f'<rect x="{x-8}" y="{cy-100}" width="16" height="200" fill="{wine}"/><path d="M{x+14} {cy-96}v200" stroke="{wine}" stroke-width="7" stroke-linecap="round" stroke-dasharray="0 14"/>'
    return o
def fl(x,y,s=1):
    return f'<g transform="translate({x} {y}) scale({s})"><g fill="#f6b60d" stroke="{wine}" stroke-width="1.2">'+''.join(f'<ellipse cy="-12" rx="5.6" ry="9" transform="rotate({a})"/>' for a in range(0,360,45))+f'</g><circle r="5" fill="#7a2f14"/></g>'
cells=[(giraffe,150,100),(blue,450,100)]+[(f,x,y) for f,x in((pink,0),(pink,600),(stripe,300)) for y in(0,200)]
s=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}"><rect width="{W}" height="{H}" fill="#fff"/>'
for i,(f,x,y) in enumerate(cells):
    s+=f'<clipPath id="c{i}"><path d="{dia(x,y)}"/></clipPath><g clip-path="url(#c{i})">{f(x,y)}</g>'
z='M-150 200L150 0L450 200L750 0M-150 0L150 200L450 0L750 200'
for w,c,d in((20,'#fff',''),(15,wine,''),(1.6,'#fff',' stroke-dasharray="9 6"')): s+=f'<path d="{z}" fill="none" stroke="{c}" stroke-width="{w}"{d}/>'
for t in(.14,.32,.5,.68,.86): s+=fl(300+150*t,100-100*t,1.05)+fl(0+150*t,100+100*t,1.05)
open('src/assets/pagne.svg','w').write(s+'</svg>')
# rose
random.seed(9)
def petal(a,r,w,l,c1,c2,k):
    o=f'<g transform="rotate({a})"><path d="M0 4C{-w*.7} {-r*.15} {-w*1.05} {-r*.75} {-w*.45} {-r*.98}C{-w*.15} {-r*1.08} {w*.2} {-r*.98} {w*.5} {-r*.96}C{w*1.05} {-r*.72} {w*.7} {-r*.15} 0 4Z" fill="{c1}" stroke="#3d060a" stroke-width="1.6"/>'
    o+=f'<path d="M{-w*.72} {-r*.72}C{-w*.5} {-r*.93} {w*.4} {-r*.98} {w*.74} {-r*.7}C{w*.4} {-r*.82} {-w*.4} {-r*.8} {-w*.72} {-r*.72}Z" fill="{c2}"/><g fill="none" stroke="#3d060a" stroke-width=".8" opacity=".75">'
    for i in range(-k,k+1): 
        x=i*w*.62/max(k,1); o+=f'<path d="M{x*.35:.1f} {-r*.3:.1f}Q{x*1.15:.1f} {-r*.6:.1f} {x:.1f} {-r*.9:.1f}M{x*.7:.1f} {-r*.55:.1f}l{w*.16:.1f} {-r*.09:.1f}M{x*.95:.1f} {-r*.7:.1f}l{-w*.14:.1f} {-r*.08:.1f}"/>'
    return o+'</g></g>'
R='#a80f1c';R2='#d22b33';O='#e8722c';O2='#f7a04b'
r='<svg xmlns="http://www.w3.org/2000/svg" viewBox="-70 -70 140 140">'
for a in(25,140,255): r+=f'<g transform="rotate({a})"><path d="M0-30C-24-44-20-62 0-69C20-62 24-44 0-30Z" fill="#66751f" stroke="#2c3408" stroke-width="1.4"/><path d="M0-32V-66M0-42l-9-7M0-42l9-7M0-51l-8-6M0-51l8-6" fill="none" stroke="#2c3408" stroke-width=".9"/></g>'
for i in range(5): r+=petal(i*72+8,55,34,0,(R,O)[i%2],(R2,O2)[i%2],3)
for i in range(5): r+=petal(i*72+44,42,27,0,(O,R)[i%2] if i<4 else R,(O2,R2)[i%2] if i<4 else R2,2)
for i in range(4): r+=petal(i*90+20,29,20,0,(R,'#8a060b')[i%2],R2,1)
r+='<circle r="13" fill="#8a060b" stroke="#3d060a" stroke-width="1.4"/><path d="M-2 0C-2-3 3-3 3 1C3 6-6 6-6-1C-6-8 6-9 8-1C9 8-3 11-8 6" fill="none" stroke="#f7a04b" stroke-width="1.8" stroke-linecap="round"/></svg>'
open('src/assets/rose.svg','w').write(r)
