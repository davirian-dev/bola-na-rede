#!/usr/bin/env python3
"""Atlas visual v2 original do Bola na Rede (sem asset externo).
Gera corpo+expressao e mascara do kit (tingivel) + camadas de cenario.
Uso: python scripts/generate-visual-v2.py [pasta_saida]
"""
import math, os, random, sys
from PIL import Image, ImageDraw, ImageFilter

OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), '..', 'public', 'images')
os.makedirs(OUT, exist_ok=True)
SS = 2  # supersampling
FW, FH, FRAMES = 192, 240, 12
SKIN = (198, 134, 66, 255); SKIN_D = (150, 96, 44, 255); SKIN_L = (232, 178, 120, 255)
HAIR = (17, 24, 39, 255); SHORTS = (17, 24, 39, 255); SOCKS = (250, 204, 21, 255); BOOTS = (249, 115, 22, 255)

def limb(d, pts, width, color, hi=None):
    d.line([(x*SS, y*SS) for x, y in pts], fill=color, width=int(width*SS), joint='curve')
    for x, y in pts:
        r = width*SS/2; d.ellipse([x*SS-r, y*SS-r, x*SS+r, y*SS+r], fill=color)
    if hi:
        d.line([((x-2)*SS, (y-2)*SS) for x, y in pts], fill=hi, width=max(2, int(width*SS*0.28)), joint='curve')

def speckle(img, box, n, alpha, seed):
    rng = random.Random(seed); d = ImageDraw.Draw(img, 'RGBA')
    for _ in range(n):
        x = rng.uniform(box[0], box[2])*SS; y = rng.uniform(box[1], box[3])*SS; r = rng.uniform(0.6, 1.8)*SS
        c = (255, 255, 255, alpha) if rng.random() < .5 else (0, 0, 0, alpha)
        d.ellipse([x-r, y-r, x+r, y+r], fill=c)

def frame_pose(i):
    # 0-7 corrida, 8-9 truque, 10-11 comemoracao
    if i < 8:
        ph = i/8*math.tau
        return dict(lean=6, bob=abs(math.sin(ph))*-4, legL=math.sin(ph), legR=math.sin(ph+math.pi),
                    armL=math.sin(ph+math.pi), armR=math.sin(ph), expr='focus', arms_up=0)
    if i < 10:
        return dict(lean=10, bob=-2, legL=-0.4, legR=1.0, armL=0.7, armR=-0.7, expr='grin', arms_up=0)
    return dict(lean=-3, bob=-10 if i == 10 else -4, legL=0.5, legR=-0.5, armL=0, armR=0, expr='joy', arms_up=1)

def draw_frame(i):
    p = frame_pose(i)
    body = Image.new('RGBA', (FW*SS, FH*SS), (0, 0, 0, 0))
    kit = Image.new('RGBA', (FW*SS, FH*SS), (0, 0, 0, 0))
    d = ImageDraw.Draw(body); k = ImageDraw.Draw(kit)
    cx, hip_y = 96 + p['lean'], 138 + p['bob']
    sh_y = 78 + p['bob']; head = (cx + 8, 52 + p['bob'])
    # pernas: coxa, canela (meiao), chuteira
    for leg, side in [(p['legL'], -1), (p['legR'], 1)]:
        hip = (cx + side*11, hip_y)
        knee = (cx + side*14 + leg*20, hip_y + 34 - max(0, leg)*10)
        foot = (cx + side*12 + leg*34, 222 - max(0, -leg)*16 + (p['bob'] if p['arms_up'] else 0))
        limb(d, [hip, knee], 17, SKIN_D if side < 0 else SKIN, SKIN_L)
        mid_shin = (knee[0]+(foot[0]-knee[0])*0.45, knee[1]+(foot[1]-8-knee[1])*0.45)
        limb(d, [knee, mid_shin], 14, SKIN_D if side < 0 else SKIN, SKIN_L)
        limb(d, [mid_shin, (foot[0], foot[1]-8)], 13, SOCKS)
        d.rounded_rectangle([(foot[0]-6)*SS, (foot[1]-9)*SS, (foot[0]+20)*SS, (foot[1]+1)*SS], 5*SS, fill=BOOTS)
        d.rectangle([(foot[0]-6)*SS, (foot[1]-2)*SS, (foot[0]+20)*SS, (foot[1]+1)*SS], fill=(255, 255, 255, 255))
    # bracos (pele) + mangas vao na mascara do kit
    for arm, side in [(p['armL'], -1), (p['armR'], 1)]:
        sh = (cx + side*24, sh_y + 6)
        if p['arms_up']:
            el = (cx + side*42, sh_y - 26); hand = (cx + side*52, sh_y - 58)
        else:
            el = (cx + side*34, sh_y + 30 + arm*8); hand = (cx + side*30, sh_y + 56 - arm*16)
        limb(d, [sh, el, hand], 16, SKIN_D if side < 0 else SKIN, SKIN_L)
        k.line([(sh[0]*SS, sh[1]*SS), ((sh[0]+el[0])/2*SS, (sh[1]+el[1])/2*SS)], fill=(255, 255, 255, 255), width=19*SS)
    # calcao com dobra/sombra
    d.polygon([((cx-27)*SS, (hip_y-16)*SS), ((cx+27)*SS, (hip_y-16)*SS), ((cx+30)*SS, (hip_y+22)*SS),
               ((cx+8)*SS, (hip_y+22)*SS), (cx*SS, (hip_y+4)*SS), ((cx-8)*SS, (hip_y+22)*SS), ((cx-30)*SS, (hip_y+22)*SS)], fill=SHORTS)
    d.line([((cx-24)*SS, (hip_y-12)*SS), ((cx+24)*SS, (hip_y-12)*SS)], fill=(250, 204, 21, 255), width=3*SS)
    # torso = mascara do kit (branco p/ tingir; cinza = sombra/tecido)
    torso = [(cx-26, sh_y), (cx+26, sh_y), (cx+22, hip_y-12), (cx-22, hip_y-12)]
    k.polygon([(x*SS, y*SS) for x, y in torso], fill=(255, 255, 255, 255))
    for t in range(9):  # gradiente lateral + dobras do tecido
        x = cx - 26 + t*3
        k.polygon([(x*SS, sh_y*SS), ((x+3)*SS, sh_y*SS), ((x+1)*SS, (hip_y-12)*SS), ((x-2)*SS, (hip_y-12)*SS)],
                  fill=(190+t*7, 190+t*7, 190+t*7, 255))
    rng = random.Random(40+i)
    for _ in range(7):
        x = rng.uniform(cx-20, cx+20); y = rng.uniform(sh_y+8, hip_y-20)
        k.line([(x*SS, y*SS), ((x+rng.uniform(-6, 6))*SS, (y+rng.uniform(8, 18))*SS)], fill=(205, 205, 205, 160), width=2*SS)
    # pescoco + cabeca 3/4 com expressao
    limb(d, [(cx+4, sh_y+4), (head[0]-2, head[1]+16)], 15, SKIN_D)
    hx, hy = head
    d.ellipse([(hx-21)*SS, (hy-25)*SS, (hx+21)*SS, (hy+25)*SS], fill=SKIN)
    d.pieslice([(hx-21)*SS, (hy-25)*SS, (hx+21)*SS, (hy+25)*SS], 300, 90, fill=SKIN_L)  # luz lateral
    d.ellipse([(hx-23)*SS, (hy-4)*SS, (hx-15)*SS, (hy+8)*SS], fill=SKIN_D)  # orelha
    # barba curta + boca por expressao
    d.pieslice([(hx-19)*SS, (hy-8)*SS, (hx+21)*SS, (hy+27)*SS], 15, 165, fill=(30, 24, 20, 235))
    d.ellipse([(hx-12)*SS, (hy+4)*SS, (hx+14)*SS, (hy+20)*SS], fill=SKIN)
    if p['expr'] == 'joy':
        d.pieslice([(hx-2)*SS, (hy+6)*SS, (hx+16)*SS, (hy+20)*SS], 0, 180, fill=(90, 30, 25, 255))
        d.rectangle([(hx)*SS, (hy+7)*SS, (hx+14)*SS, (hy+11)*SS], fill=(255, 255, 255, 255))
    elif p['expr'] == 'grin':
        d.arc([(hx-2)*SS, (hy+4)*SS, (hx+16)*SS, (hy+18)*SS], 10, 170, fill=(70, 35, 25, 255), width=3*SS)
    else:
        d.line([((hx+2)*SS, (hy+14)*SS), ((hx+13)*SS, (hy+13)*SS)], fill=(70, 35, 25, 255), width=3*SS)
    # nariz, olhos, sobrancelha (foco x alegria)
    d.line([((hx+13)*SS, (hy-2)*SS), ((hx+17)*SS, (hy+5)*SS), ((hx+12)*SS, (hy+7)*SS)], fill=SKIN_D, width=3*SS)
    for ex in (hx+2, hx+13):
        if p['expr'] == 'joy':
            d.arc([(ex-4)*SS, (hy-9)*SS, (ex+4)*SS, (hy-1)*SS], 180, 360, fill=(20, 16, 14, 255), width=3*SS)
        else:
            d.ellipse([(ex-3)*SS, (hy-7)*SS, (ex+3)*SS, (hy+1)*SS], fill=(255, 255, 255, 255))
            d.ellipse([(ex-1)*SS, (hy-6)*SS, (ex+3)*SS, (hy)*SS], fill=(25, 18, 14, 255))
    brow = -13 if p['expr'] == 'focus' else -15
    d.line([((hx-3)*SS, (hy+brow+2)*SS), ((hx+6)*SS, (hy+brow)*SS)], fill=HAIR, width=4*SS)
    d.line([((hx+9)*SS, (hy+brow)*SS), ((hx+17)*SS, (hy+brow+2)*SS)], fill=HAIR, width=4*SS)
    # cabelo cacheado: cachos com luz de contorno dourada
    rng = random.Random(7)
    for _ in range(46):
        a = rng.uniform(math.pi*0.95, math.pi*2.05); r = rng.uniform(13, 21)
        x, y = hx + math.cos(a)*r*0.95, hy - 8 + math.sin(a)*r*0.72
        cr = rng.uniform(5, 8.5)
        d.ellipse([(x-cr)*SS, (y-cr)*SS, (x+cr)*SS, (y+cr)*SS], fill=HAIR)
        d.arc([(x-cr)*SS, (y-cr)*SS, (x+cr)*SS, (y+cr)*SS], 200, 320, fill=(250, 204, 21, 90), width=2*SS)
    speckle(body, (cx-34, sh_y, cx+34, 226), 70, 12, 100+i)
    return body, kit

body_atlas = Image.new('RGBA', (FW*FRAMES, FH), (0, 0, 0, 0))
kit_atlas = Image.new('RGBA', (FW*FRAMES, FH), (0, 0, 0, 0))
for i in range(FRAMES):
    b, k = draw_frame(i)
    body_atlas.paste(b.resize((FW, FH), Image.LANCZOS), (i*FW, 0))
    kit_atlas.paste(k.resize((FW, FH), Image.LANCZOS), (i*FW, 0))
body_atlas.save(os.path.join(OUT, 'player-atlas-v2.webp'), quality=92)
kit_atlas.save(os.path.join(OUT, 'player-kit-mask-v2.webp'), quality=92)

# ---- Camadas de cenario: fundo (morro/casas/fios) e meio (grade/torcida) ----
W, H = 1120, 360
def backdrop():
    far = Image.new('RGBA', (W*SS//2, H*SS//2), (0, 0, 0, 0)); d = ImageDraw.Draw(far)
    rng = random.Random(99)
    # morro com casinhas texturizadas e janelas acesas (hora dourada)
    d.polygon([(0, 250), (260, 120), (560, 170), (860, 95), (1120, 190), (1120, 360), (0, 360)], fill=(74, 52, 42, 235))
    palette = [(180, 96, 60), (196, 140, 84), (150, 110, 96), (120, 130, 140), (200, 170, 120)]
    for _ in range(150):
        x = rng.uniform(0, 1080); base = 250 - 130*math.exp(-((x-300)/420)**2) - 90*math.exp(-((x-880)/380)**2)
        y = base + rng.uniform(-6, 95); w, h = rng.uniform(26, 52), rng.uniform(24, 58)
        c = palette[rng.randrange(len(palette))]
        d.rectangle([x, y, x+w, y+h], fill=c+(255,))
        d.rectangle([x, y, x+w, y+5], fill=(60, 42, 34, 255))
        for _ in range(rng.randrange(1, 5)):
            wx, wy = x+rng.uniform(4, w-9), y+rng.uniform(8, h-10)
            d.rectangle([wx, wy, wx+5, wy+7], fill=(253, 224, 71, 255) if rng.random() < .7 else (40, 34, 30, 255))
    for fy in (58, 84, 112):  # fios com postes
        pts = [(x, fy + 16*math.sin(x/180 + fy)) for x in range(0, 1121, 40)]
        d.line(pts, fill=(25, 22, 28, 200), width=2)
    for px in (120, 520, 940):
        d.rectangle([px, 40, px+7, 250], fill=(52, 40, 34, 255)); d.rectangle([px-26, 52, px+33, 58], fill=(52, 40, 34, 255))
    speckle(far, (0, 90, 1120, 360), 900, 20, 5)
    mid = Image.new('RGBA', (W, H), (0, 0, 0, 0)); m = ImageDraw.Draw(mid)
    # grade da quadra + torcida (cabecas/ombros variados, bandeiras)
    for x in range(0, W, 26): m.line([(x, 238), (x-14, 360)], fill=(210, 220, 228, 90), width=2)
    for y in range(244, 361, 22): m.line([(0, y), (W, y)], fill=(210, 220, 228, 70), width=2)
    skins = [(92, 56, 54), (141, 85, 36), (198, 134, 66), (224, 172, 105), (241, 194, 125)]
    shirts = [(22, 163, 74), (250, 204, 21), (248, 250, 252), (37, 99, 235), (220, 38, 38)]
    for row in range(3):
        for i in range(46):
            x = 12 + i*24 + (row % 2)*11 + rng.uniform(-3, 3); y = 292 + row*24 + rng.uniform(-2, 2)
            m.ellipse([x-7, y-16, x+7, y-2], fill=skins[rng.randrange(5)]+(255,))
            m.rounded_rectangle([x-10, y-3, x+10, y+16], 6, fill=shirts[rng.randrange(5)]+(255,))
    for i in range(16):  # bandeirinhas
        x = i*72; y = 226 + 8*math.sin(i)
        m.polygon([(x, y), (x+34, y+3), (x+17, y+24)], fill=(22, 163, 74, 255) if i % 2 else (250, 204, 21, 255))
    m.line([(0, 226), (W, 232)], fill=(30, 28, 34, 220), width=3)
    return far, mid

far, mid = backdrop()
far.save(os.path.join(OUT, 'scenario-far-v2.webp'), quality=88)
mid.save(os.path.join(OUT, 'scenario-mid-v2.webp'), quality=88)
print('ok', sorted(os.listdir(OUT)))
