#!/usr/bin/env python3
"""Visual v3 limpo do Bola na Rede — arte original, vetor flat sem ruído.

Personagem v3 refeito (aprovado por Davi na prévia v5-limpo) em atlas de
24 frames: 0-11 corrida, 12-15 truque, 16-19 chute, 20-23 comemoração.
Cores placeholder planas recoloridas em runtime pela personalização
(pele/cabelo/barba/camisa/calção/meião/chuteira) + overlays de cabelo
(7 estilos), barba e tatuagem + máscara da camisa p/ padrão.
Cenários em camadas far/mid (praia, terra, quadra, grama=estádio, rua).
WebP lossless p/ placeholder não borrar. Saída: src/engine/visualAssetsV3.ts
(data URI, chunk lazy) + prévias em ~/workspace/your_files/bola-visual-v3-final/.
"""
import base64, io, math, os
from PIL import Image, ImageDraw, ImageFont

S = 2  # supersampling
FW, FH, FRAMES = 240, 320, 24
ROOT = os.path.expanduser('~/workspace/bola-melhorias')
PREVIEW = os.path.expanduser('~/workspace/your_files/bola-visual-v3-final')
os.makedirs(PREVIEW, exist_ok=True)
FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
FONT2 = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'

# Placeholders (recoloridos em runtime — ver visualV3.ts PLACEHOLDERS)
SKIN = (198, 134, 66); SKIN2 = (166, 106, 50)
HAIR = (32, 36, 46); HAIR_HL = (96, 108, 132); BEARD = (42, 46, 56)
SHIRT = (22, 163, 74); SHIRT2 = (15, 122, 56); STRIPE = (253, 224, 71)
SHORTS = (17, 24, 39); SOCKS = (250, 204, 21); BOOTS = (249, 115, 22)
WHITE = (250, 250, 246); DARK = (20, 26, 34)

def ell(d, b, **k): d.ellipse([x * S for x in b], **k)
def rrect(d, b, r, **k): d.rounded_rectangle([x * S for x in b], radius=r * S, **k)
def poly(d, p, **k): d.polygon([(x * S, y * S) for x, y in p], **k)
def line(d, p, w, **k): d.line([(x * S, y * S) for x, y in p], width=int(w * S), joint='curve', **k)
def capsule(d, p1, p2, w1, w2, fill):
    dx, dy = p2[0] - p1[0], p2[1] - p1[1]; L = math.hypot(dx, dy) or 1; nx, ny = -dy / L, dx / L
    poly(d, [(p1[0] + nx * w1 / 2, p1[1] + ny * w1 / 2), (p2[0] + nx * w2 / 2, p2[1] + ny * w2 / 2),
             (p2[0] - nx * w2 / 2, p2[1] - ny * w2 / 2), (p1[0] - nx * w1 / 2, p1[1] - ny * w1 / 2)], fill=fill)
    ell(d, [p1[0] - w1 / 2, p1[1] - w1 / 2, p1[0] + w1 / 2, p1[1] + w1 / 2], fill=fill)
    ell(d, [p2[0] - w2 / 2, p2[1] - w2 / 2, p2[0] + w2 / 2, p2[1] + w2 / 2], fill=fill)

def shoe(d, x, y, flip=1):
    poly(d, [(x - 17 * flip, y), (x - 15 * flip, y - 10), (x - 3 * flip, y - 12),
             (x + 10 * flip, y - 7), (x + 20 * flip, y - 3), (x + 20 * flip, y)], fill=BOOTS)
    line(d, [(x - 19 * flip, y + 2), (x + 21 * flip, y + 2)], 4, fill=WHITE)
    for i in range(3):
        line(d, [(x + (-8 + i * 6) * flip, y - 10), (x + (-4 + i * 6) * flip, y - 5)], 2, fill=WHITE)

# Geometria v3 (proporção da prévia aprovada, frame 240x320)
CX = 120; HEADW, HEADH, NECK_Y, SH_Y, HIP_Y = 62, 70, 108, 122, 205
TORSO_W = 80; LEGW, ARMW = 23, 20

def pose(frame):
    """Retorna dict de pose por frame: balanço de perna/braço, bob, expressão."""
    if frame < 12:  # corrida
        t = frame / 12 * math.tau
        return dict(legL=math.sin(t), legR=math.sin(t + math.pi), armL=math.sin(t + math.pi),
                    armR=math.sin(t), bob=-abs(math.sin(t)) * 4, expr='focus', lean=math.sin(t) * 2)
    if frame < 16:  # truque: joelho sobe alternando
        up = (frame - 12) % 2 == 0
        return dict(legL=0.2 if up else -0.3, legR=-0.3 if up else 0.2, kneeR=1 if up else 0,
                    kneeL=0 if up else 1, armL=0.7, armR=-0.7, bob=-3, expr='grin', lean=3 if up else -3)
    if frame < 20:  # chute: armado -> impacto -> follow
        k = frame - 16
        return dict(legL=0.1, legR=[-0.9, -0.4, 0.9, 0.5][k], kick=[0, 0.4, 1, 0.7][k],
                    armL=-0.8, armR=0.8, bob=[0, -2, -5, -3][k], expr='effort', lean=[-4, -2, 5, 3][k])
    k = frame - 20  # comemoração: braços pra cima, pulinho
    return dict(legL=0.35, legR=-0.35, armL=2.6, armR=2.6, bob=[0, -14, -4, -14][k],
                expr='joy', lean=0, armsUp=True)

def draw_body(frame, layer='body'):
    """layer: body | shirtmask | beard | tattoo | hair:<estilo>"""
    im = Image.new('RGBA', (FW * S, FH * S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im, 'RGBA')
    p = pose(frame); cx = CX + p.get('lean', 0); bob = p['bob']
    sh_y, hip_y, neck_y = SH_Y + bob, HIP_Y + bob, NECK_Y + bob
    # Pernas: quadril -> joelho -> tornozelo (balanço + joelho alto + chute)
    def leg(side, swing, knee_up=0, kick=0):
        hip = (cx + side * 20, hip_y + 18)
        knee = (cx + side * 26 + swing * 16, hip_y + 58 - knee_up * 34 - kick * 22)
        ankle = (cx + side * 28 + swing * 30, 292 - knee_up * 52 - kick * 58)
        return hip, knee, ankle
    hipL, kneeL, ankL = leg(-1, p['legL'], p.get('kneeL', 0))
    hipR, kneeR, ankR = leg(1, p['legR'], p.get('kneeR', 0), p.get('kick', 0))
    # Braços
    def arm(side, swing):
        sh = (cx + side * (TORSO_W / 2 - 4), sh_y + 12)
        if p.get('armsUp'):
            el = (cx + side * (TORSO_W / 2 + 16), sh_y - 34)
            hand = (cx + side * (TORSO_W / 2 + 8), sh_y - 72)
        else:
            el = (cx + side * (TORSO_W / 2 + 14), sh_y + 52 + swing * 10)
            hand = (cx + side * (TORSO_W / 2 + 8), sh_y + 96 + swing * 20)
        return sh, el, hand
    shL, elL, handL = arm(-1, p['armL']); shR, elR, handR = arm(1, p['armR'])

    if layer.startswith('tattoo:'):
        # Desenhos originais genéricos; cor placeholder recolorida em runtime.
        ink = (45, 55, 70); place = layer.split(':')[1]
        if place == 'pescoco':
            ax, ay = cx - 20, neck_y - 16
            poly(d, [(ax, ay - 11), (ax + 4, ay - 3), (ax + 12, ay - 3), (ax + 6, ay + 3),
                     (ax + 8, ay + 11), (ax, ay + 6), (ax - 8, ay + 11), (ax - 6, ay + 3),
                     (ax - 12, ay - 3), (ax - 4, ay - 3)], fill=ink)
        elif place == 'perna':
            ax, ay = (kneeL[0] + ankL[0]) / 2, (kneeL[1] + ankL[1]) / 2
            ell(d, [ax - 11, ay - 11, ax + 11, ay + 11], outline=ink, width=3 * S)
            poly(d, [(ax + math.cos(math.radians(a)) * 6, ay + math.sin(math.radians(a)) * 6)
                     for a in range(-90, 271, 72)], fill=ink)
            line(d, [(ax - 13, ay + 15), (ax + 13, ay + 15)], 3, fill=ink)
        else:  # braço: tribal original + faixa
            line(d, [(elR[0] - 5, elR[1] + 10), (elR[0] + 9, elR[1] + 17)], 5, fill=ink)
            line(d, [(elR[0] - 7, elR[1] + 21), (elR[0] + 7, elR[1] + 28)], 5, fill=ink)
            poly(d, [(elR[0] + 1, elR[1] + 30), (elR[0] + 10, elR[1] + 40), (elR[0] - 4, elR[1] + 40)], fill=ink)
        return im.resize((FW, FH), Image.LANCZOS)
    if layer == 'shade3d':
        # Volume pré-renderizado (opção 3D Ultra): luz esquerda, sombra direita,
        # rim dourado — shapes translúcidos compostos com 'overlay' no canvas.
        ell(d, [cx - HEADW / 2, neck_y - HEADH, cx + 6, neck_y + 8], fill=(255, 255, 255, 52))
        ell(d, [cx + 10, neck_y - HEADH + 8, cx + HEADW / 2, neck_y + 8], fill=(0, 0, 0, 58))
        poly(d, [(cx - TORSO_W / 2, sh_y), (cx - 6, sh_y), (cx - 10, hip_y), (cx - TORSO_W / 2 + 6, hip_y)], fill=(255, 255, 255, 44))
        poly(d, [(cx + 14, sh_y), (cx + TORSO_W / 2, sh_y), (cx + TORSO_W / 2 - 6, hip_y), (cx + 10, hip_y)], fill=(0, 0, 0, 64))
        d.arc([(cx - HEADW / 2 - 3) * S, (neck_y - HEADH - 5) * S, (cx + HEADW / 2 + 3) * S, (neck_y - HEADH + 26) * S],
              300, 60, fill=(251, 191, 36, 150), width=3 * S)
        return im.resize((FW, FH), Image.LANCZOS)
    if layer.startswith('beard:'):
        style = layer.split(':')[1]; my = neck_y - 20
        if style == 'bigode':
            line(d, [(cx - 15, my + 3), (cx, my - 2)], 7, fill=BEARD)
            line(d, [(cx, my - 2), (cx + 15, my + 3)], 7, fill=BEARD)
        elif style == 'costeletas':
            for sgn in (-1, 1):
                capsule(d, (cx + sgn * (HEADW / 2 - 6), neck_y - HEADH * .46), (cx + sgn * (HEADW / 2 - 8), neck_y - 16), 8, 7, BEARD)
            d.arc([(cx - HEADW / 2 + 3) * S, (neck_y - HEADH + 14) * S, (cx + HEADW / 2 - 3) * S, (neck_y + 9) * S],
                  30, 150, fill=BEARD, width=int(5 * S))
        elif style == 'sombreada':
            d.arc([(cx - HEADW / 2 + 3) * S, (neck_y - HEADH + 14) * S, (cx + HEADW / 2 - 3) * S, (neck_y + 9) * S],
                  18, 162, fill=BEARD + (115,), width=int(13 * S))
            line(d, [(cx - 13, my + 2), (cx, my - 1)], 4, fill=BEARD + (140,))
            line(d, [(cx, my - 1), (cx + 13, my + 2)], 4, fill=BEARD + (140,))
        elif style == 'cavanhaque':
            ell(d, [cx - 13, neck_y - 16, cx + 13, neck_y + 10], fill=BEARD)
            line(d, [(cx - 13, my + 2), (cx, my - 1)], 5, fill=BEARD)
            line(d, [(cx, my - 1), (cx + 13, my + 2)], 5, fill=BEARD)
            ell(d, [cx - 8, my + 2, cx + 8, my + 10], fill=(0, 0, 0, 0))
        else:
            width = 16 if style == 'cheia' else 8
            d.arc([(cx - HEADW / 2 + 3) * S, (neck_y - HEADH + 14) * S, (cx + HEADW / 2 - 3) * S, (neck_y + 9) * S],
                  18, 162, fill=BEARD, width=int(width * S))
            line(d, [(cx - 13, my + 2), (cx, my - 1)], 5 if style == 'cheia' else 4, fill=BEARD)
            line(d, [(cx, my - 1), (cx + 13, my + 2)], 5 if style == 'cheia' else 4, fill=BEARD)
        return im.resize((FW, FH), Image.LANCZOS)
    if layer.startswith('brow:'):
        # Risco(s) na sobrancelha: falha de pele sobre a sobrancelha.
        kind = layer.split(':')[1]
        ey = neck_y - HEADH * .58
        def slit(side, offset):
            x = cx + side * 14 + offset
            line(d, [(x, ey - 17), (x + side * 5, ey - 5)], 7, fill=SKIN)
        if kind in ('1-esquerda', '2-esquerda', '1-cada-lado'): slit(-1, 0)
        if kind in ('2-esquerda',): slit(-1, -8)
        if kind in ('1-direita', '2-direita', '1-cada-lado'): slit(1, 0)
        if kind in ('2-direita',): slit(1, 8)
        return im.resize((FW, FH), Image.LANCZOS)
    if layer.startswith('hair:'):
        draw_hair(d, layer[5:], cx, neck_y)
        return im.resize((FW, FH), Image.LANCZOS)

    mask = layer == 'shirtmask'
    # Pernas + meiões + chuteiras (não na máscara)
    if not mask:
        for hip, knee, ank in [(hipL, kneeL, ankL), (hipR, kneeR, ankR)]:
            capsule(d, hip, knee, LEGW, LEGW - 4, SKIN)
            capsule(d, knee, ank, LEGW - 4, LEGW - 7, SKIN)
            sock_top = (knee[0] + (ank[0] - knee[0]) * 0.45, knee[1] + (ank[1] - knee[1]) * 0.45)
            capsule(d, sock_top, ank, LEGW - 5, LEGW - 7, SOCKS)
            line(d, [(sock_top[0] - 9, sock_top[1] + 6), (sock_top[0] + 9, sock_top[1] + 6)], 3, fill=SHIRT2)
            shoe(d, ank[0] + 2, ank[1] + 12)
        # Braços + mãos
        for sh, el, hand in [(shL, elL, handL), (shR, elR, handR)]:
            capsule(d, sh, el, ARMW, ARMW - 4, SKIN)
            capsule(d, el, hand, ARMW - 4, ARMW - 7, SKIN)
            ell(d, [hand[0] - 9, hand[1] - 8, hand[0] + 9, hand[1] + 11], fill=SKIN)
        # Calção
        poly(d, [(cx - TORSO_W / 2 - 2, hip_y - 10), (cx + TORSO_W / 2 + 2, hip_y - 10),
                 (cx + TORSO_W / 2 + 7, hip_y + 42), (cx + 11, hip_y + 42), (cx, hip_y + 14),
                 (cx - 11, hip_y + 42), (cx - TORSO_W / 2 - 7, hip_y + 42)], fill=SHORTS)
        line(d, [(cx - TORSO_W / 2 - 4, hip_y + 37), (cx - 13, hip_y + 37)], 4, fill=STRIPE)
        line(d, [(cx + 13, hip_y + 37), (cx + TORSO_W / 2 + 4, hip_y + 37)], 4, fill=STRIPE)
    # Camisa (corpo e máscara)
    shirt_fill = WHITE if mask else SHIRT
    poly(d, [(cx - TORSO_W / 2, sh_y), (cx + TORSO_W / 2, sh_y),
             (cx + TORSO_W / 2 - 6, hip_y), (cx - TORSO_W / 2 + 6, hip_y)], fill=shirt_fill)
    ell(d, [cx - TORSO_W / 2 - 4, sh_y - 9, cx - TORSO_W / 2 + 30, sh_y + 24], fill=shirt_fill)
    ell(d, [cx + TORSO_W / 2 - 30, sh_y - 9, cx + TORSO_W / 2 + 4, sh_y + 24], fill=shirt_fill)
    capsule(d, shL, (shL[0] - 10, shL[1] + 30), ARMW + 12, ARMW + 8, shirt_fill)
    capsule(d, shR, (shR[0] + 10, shR[1] + 30), ARMW + 12, ARMW + 8, shirt_fill)
    if mask:
        return im.resize((FW, FH), Image.LANCZOS)
    # Sombra lateral limpa + faixa + gola + escudo genérico BN
    poly(d, [(cx + TORSO_W / 2 - 18, sh_y + 4), (cx + TORSO_W / 2, sh_y),
             (cx + TORSO_W / 2 - 6, hip_y), (cx + TORSO_W / 2 - 22, hip_y)], fill=SHIRT2)
    stripe_y = sh_y + 46
    poly(d, [(cx - TORSO_W / 2 + 2, stripe_y), (cx + TORSO_W / 2 - 2, stripe_y),
             (cx + TORSO_W / 2 - 3, stripe_y + 17), (cx - TORSO_W / 2 + 3, stripe_y + 17)], fill=STRIPE)
    line(d, [(shL[0] - 22, shL[1] + 28), (shL[0] + 2, shL[1] + 36)], 5, fill=STRIPE)
    line(d, [(shR[0] - 2, shR[1] + 36), (shR[0] + 22, shR[1] + 28)], 5, fill=STRIPE)
    d.arc([(cx - 19) * S, (sh_y - 13) * S, (cx + 19) * S, (sh_y + 17) * S], 0, 180, fill=STRIPE, width=4 * S)
    ell(d, [cx + 18, sh_y + 18, cx + 36, sh_y + 36], fill=WHITE, outline=STRIPE, width=2 * S)
    d.text(((cx + 27) * S, (sh_y + 27) * S), 'BN', font=ImageFont.truetype(FONT, 8 * S), fill=SHIRT2, anchor='mm')
    # Pescoço, orelhas, rosto
    rrect(d, [cx - 12, neck_y - 18, cx + 12, sh_y + 10], 8, fill=SKIN2)
    ell(d, [cx - HEADW / 2 - 5, neck_y - HEADH * .46, cx - HEADW / 2 + 5, neck_y - HEADH * .46 + 18], fill=SKIN)
    ell(d, [cx + HEADW / 2 - 5, neck_y - HEADH * .46, cx + HEADW / 2 + 5, neck_y - HEADH * .46 + 18], fill=SKIN)
    ell(d, [cx - HEADW / 2, neck_y - HEADH, cx + HEADW / 2, neck_y + 8], fill=SKIN)
    expr = p['expr']; my = neck_y - 18
    if expr == 'joy':
        d.arc([(cx - 13) * S, (my - 8) * S, (cx + 13) * S, (my + 14) * S], 15, 165, fill=(105, 48, 38), width=3 * S)
        poly(d, [(cx - 10, my + 3), (cx + 10, my + 3), (cx, my + 13)], fill=(150, 70, 55))
    elif expr == 'grin':
        d.arc([(cx - 12) * S, (my - 6) * S, (cx + 12) * S, (my + 12) * S], 20, 160, fill=(105, 48, 38), width=3 * S)
        line(d, [(cx - 8, my + 4), (cx + 8, my + 4)], 3, fill=WHITE)
    elif expr == 'effort':
        ell(d, [cx - 7, my - 2, cx + 7, my + 9], fill=(105, 48, 38))
    else:
        d.arc([(cx - 11) * S, (my - 4) * S, (cx + 11) * S, (my + 12) * S], 25, 155, fill=(105, 48, 38), width=3 * S)
    line(d, [(cx + 2, neck_y - HEADH * .42), (cx - 2, neck_y - HEADH * .30), (cx + 4, neck_y - HEADH * .28)], 2, fill=SKIN2)
    ey = neck_y - HEADH * .58; ex = HEADW * .23; ew = HEADW * .15; eh = HEADW * .17
    for sgn in (-1, 1):
        x = cx + sgn * ex
        if expr == 'joy':  # olho fechado feliz
            d.arc([(x - ew) * S, (ey - eh) * S, (x + ew) * S, (ey + eh) * S], 200, 340, fill=DARK, width=3 * S)
        else:
            ell(d, [x - ew, ey - eh, x + ew, ey + eh], fill=WHITE)
            ell(d, [x - ew * .48, ey - eh * .62, x + ew * .48, ey + eh * .62], fill=(74, 42, 24))
            ell(d, [x - ew * .24, ey - eh * .34, x + ew * .24, ey + eh * .34], fill=(18, 18, 22))
            ell(d, [x - ew * .18, ey - eh * .48, x + ew * .08, ey - eh * .18], fill=WHITE)
        brow_dy = 4 if expr == 'effort' else 0
        line(d, [(x - ew * 1.05, ey - eh - 7 + (brow_dy if sgn < 0 else 0)),
                 (x + ew * .9, ey - eh - 9 + (0 if sgn < 0 else brow_dy))], 5, fill=HAIR)
    return im.resize((FW, FH), Image.LANCZOS)

def draw_hair(d, style, cx, neck_y):
    top = neck_y - HEADH
    if style == 'careca':
        d.arc([(cx - HEADW * .34) * S, (top + 2) * S, (cx + HEADW * .2) * S, (top + HEADH * .3) * S],
              210, 320, fill=HAIR_HL, width=3 * S)
        return
    if style == 'curto':
        ell(d, [cx - HEADW / 2 - 2, top - 6, cx + HEADW / 2 + 2, top + HEADH * .42], fill=HAIR)
        ell(d, [cx - HEADW / 2 + 4, top + HEADH * .18, cx + HEADW / 2 - 4, top + HEADH * .5], fill=(0, 0, 0, 0))
        # recorta testa redesenhando arco inferior com pele? overlay: usa máscara via polígono de cabelo só no topo
        return
    if style == 'moicano':
        poly(d, [(cx - 16, top + 12), (cx - 11, top - 24), (cx + 1, top - 34), (cx + 13, top - 22), (cx + 16, top + 12)], fill=HAIR)
        line(d, [(cx - 4, top - 28), (cx + 3, top + 8)], 4, fill=HAIR_HL)
        return
    if style == 'coque':
        ell(d, [cx - HEADW / 2 - 2, top - 4, cx + HEADW / 2 + 2, top + HEADH * .33], fill=HAIR)
        ell(d, [cx - 14, top - 30, cx + 14, top - 2], fill=HAIR)
        d.arc([(cx - 10) * S, (top - 27) * S, (cx + 8) * S, (top - 8) * S], 200, 330, fill=HAIR_HL, width=3 * S)
        return
    if style == 'tranca':
        ell(d, [cx - HEADW / 2 - 2, top - 5, cx + HEADW / 2 + 2, top + HEADH * .33], fill=HAIR)
        for i in range(5):  # trança lateral segmentada
            y = top + 22 + i * 17; x = cx + HEADW / 2 + 4 - (i % 2) * 5
            ell(d, [x - 8, y - 9, x + 8, y + 9], fill=HAIR)
        line(d, [(cx - 20, top + 2), (cx + 18, top - 2)], 3, fill=HAIR_HL)
        return
    if style == 'longo':
        # Topo + painéis laterais caindo nos ombros; rosto e barba livres
        # (elipse única virava capuz sobre o rosto — bug corrigido).
        for sgn in (-1, 1):
            capsule(d, (cx + sgn * (HEADW / 2 + 3), top + 14), (cx + sgn * (HEADW / 2 + 8), neck_y + 44), 19, 13, HAIR)
            line(d, [(cx + sgn * (HEADW / 2 + 6), top + 22), (cx + sgn * (HEADW / 2 + 10), neck_y + 34)], 3, fill=HAIR_HL)
        ell(d, [cx - HEADW / 2 - 4, top - 7, cx + HEADW / 2 + 4, top + HEADH * .34], fill=HAIR)
        line(d, [(cx, top - 5), (cx, top + 12)], 3, fill=HAIR_HL)  # repartido no meio
        return
    if style == 'fade':
        ell(d, [cx - HEADW / 2 - 2, top - 8, cx + HEADW / 2 + 2, top + HEADH * .4], fill=HAIR)
        ell(d, [cx - HEADW / 2 + 5, top + HEADH * .2, cx + HEADW / 2 - 5, top + HEADH * .52], fill=(0, 0, 0, 0))
        d.arc([(cx - HEADW * .36) * S, (top - 5) * S, (cx + HEADW * .3) * S, (top + HEADH * .32) * S],
              205, 325, fill=HAIR_HL, width=3 * S)
        return
    if style == 'platinado':
        draw_hair(d, 'cacheado', cx, neck_y)
        return
    if style == 'tranca-nago':
        ell(d, [cx - HEADW / 2 - 2, top - 6, cx + HEADW / 2 + 2, top + HEADH * .44], fill=HAIR)
        ell(d, [cx - HEADW / 2 + 4, top + HEADH * .24, cx + HEADW / 2 - 4, top + HEADH * .56], fill=(0, 0, 0, 0))
        for i in range(-3, 4):  # fileiras da nagô
            line(d, [(cx + i * 8, top - 2), (cx + i * 10, top + 22)], 3, fill=HAIR_HL)
        for sgn in (-1, 1):
            for i in range(3):
                ell(d, [cx + sgn * (HEADW / 2 + 2) - 6, top + 26 + i * 15 - 7, cx + sgn * (HEADW / 2 + 2) + 6, top + 26 + i * 15 + 7], fill=HAIR)
        return
    if style == 'dread':
        ell(d, [cx - HEADW / 2 - 4, top - 8, cx + HEADW / 2 + 4, top + HEADH * .42], fill=HAIR)
        ell(d, [cx - HEADW / 2 + 4, top + HEADH * .22, cx + HEADW / 2 - 4, top + HEADH * .54], fill=(0, 0, 0, 0))
        for sgn in (-1, 1):
            for j in range(3):
                x = cx + sgn * (HEADW / 2 - 2 + j * 7)
                capsule(d, (x, top + 18), (x + sgn * 3, neck_y + 26 - j * 8), 9, 7, HAIR)
        return
    if style == 'mullet':
        ell(d, [cx - HEADW / 2 - 3, top - 7, cx + HEADW / 2 + 3, top + HEADH * .42], fill=HAIR)
        ell(d, [cx - HEADW / 2 + 4, top + HEADH * .2, cx + HEADW / 2 - 4, top + HEADH * .52], fill=(0, 0, 0, 0))
        for sgn in (-1, 1):
            capsule(d, (cx + sgn * (HEADW / 2 - 2), top + 20), (cx + sgn * (HEADW / 2 + 4), neck_y + 30), 13, 10, HAIR)
        return
    if style == 'risco':
        draw_hair(d, 'fade', cx, neck_y)
        # risco na sobrancelha: falha limpa (pele) sobre a sobrancelha direita
        ey = neck_y - HEADH * .58
        line(d, [(cx + 12, ey - 14), (cx + 17, ey - 6)], 4, fill=SKIN)
        return
    if style == 'black power':
        # Anel de cachos ao redor da cabeça; centro do rosto livre.
        for i in range(13):
            a = math.pi + i * math.pi / 12
            x = cx + math.cos(a) * HEADW * .66; y = top + HEADH * .34 + math.sin(a) * HEADH * .58
            r = 15 if i % 2 else 18
            ell(d, [x - r, y - r * .85, x + r, y + r * .85], fill=HAIR)
        d.arc([(cx - HEADW * .5) * S, (top - 16) * S, (cx + HEADW * .42) * S, (top + HEADH * .3) * S],
              205, 325, fill=HAIR_HL, width=3 * S)
        return
    if style == 'topete':
        ell(d, [cx - HEADW / 2 - 2, top - 4, cx + HEADW / 2 + 2, top + HEADH * .38], fill=HAIR)
        poly(d, [(cx - 28, top + 14), (cx - 27, top - 2), (cx - 10, top - 15), (cx + 16, top - 14), (cx + 29, top - 2), (cx + 26, top + 12), (cx + 8, top + 6), (cx - 12, top + 8)], fill=HAIR)
        line(d, [(cx - 18, top - 6), (cx + 16, top - 9)], 4, fill=HAIR_HL)
        return
    if style == 'raspado':
        ell(d, [cx - HEADW / 2 - 1, top - 3, cx + HEADW / 2 + 1, top + HEADH * .3], fill=HAIR + (175,))
        return
    if style == 'franja':
        ell(d, [cx - HEADW / 2 - 3, top - 6, cx + HEADW / 2 + 3, top + HEADH * .36], fill=HAIR)
        rrect(d, [cx - HEADW / 2 + 1, top + 6, cx + HEADW / 2 - 1, top + 20], 7, fill=HAIR)
        for i in range(5):
            x = cx - 24 + i * 12
            ell(d, [x - 7, top + 14, x + 7, top + 26], fill=HAIR)
        return
    # cacheado (padrão aprovado): cachos limpos, testa visível
    curls = [(-.42, .16, .30), (-.24, .02, .34), (-.02, -.04, .38), (.22, .02, .34),
             (.42, .16, .30), (-.34, .28, .26), (.34, .28, .26), (0, .14, .34)]
    for fx, fy, fr in curls:
        r = HEADW * fr / 1.55; x = cx + fx * HEADW; y = top + fy * HEADH
        ell(d, [x - r, y - r * .78, x + r, y + r * .78], fill=HAIR)
    d.arc([(cx - HEADW * .34) * S, (top - 4) * S, (cx + HEADW * .28) * S, (top + HEADH * .34) * S],
          205, 325, fill=HAIR_HL, width=3 * S)

# --- Cenários em camadas (far/mid) 1120x400, flat limpo ---
SW, SH = 1120, 400
def scene_base(sky_top, sky_bot):
    im = Image.new('RGBA', (SW * S, SH * S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im, 'RGBA')
    for i in range(SH):
        t = i / SH
        c = tuple(int(sky_top[j] + (sky_bot[j] - sky_top[j]) * t) for j in range(3))
        d.line([(0, i * S), (SW * S, i * S)], fill=c + (255,))
    return im, d

def houses(d, y_base, colors, seed=7, n=16, hmin=40, hmax=120):
    x = -10
    for i in range(n):
        w = 58 + ((i * 37 + seed) % 40); h = hmin + ((i * 53 + seed * 3) % (hmax - hmin))
        c = colors[i % len(colors)]
        d.rectangle([x * S, (y_base - h) * S, (x + w) * S, y_base * S], fill=c)
        poly(d, [(x - 4, y_base - h), (x + w / 2, y_base - h - 16), (x + w + 4, y_base - h)], fill=(90, 60, 45))
        for wy in range(y_base - h + 14, y_base - 16, 26):
            for wx in range(x + 10, x + w - 12, 24):
                if (wx + wy + i) % 3: d.rectangle([wx * S, wy * S, (wx + 10) * S, (wy + 13) * S], fill=(253, 224, 71))
        x += w + 6

def crowd(d, y0, y1, colors=((22, 163, 74), (250, 204, 21), (248, 250, 252), (37, 99, 235))):
    skins = [(92, 56, 54), (141, 85, 36), (198, 134, 66), (224, 172, 105), (241, 194, 125)]
    row = 0; y = y0
    while y < y1:
        for i, x in enumerate(range(14 + (row % 2) * 16, SW - 10, 32)):
            ell(d, [x - 7, y - 7, x + 7, y + 7], fill=skins[(i + row) % len(skins)])
            rrect(d, [x - 10, y + 6, x + 10, y + 22], 5, fill=colors[(i + row * 2) % len(colors)])
        y += 30; row += 1

def flags(d, y, n=14):
    for i in range(n):
        x = 30 + i * (SW - 60) / (n - 1)
        line(d, [(x, y), (x, y + 44)], 3, fill=(100, 116, 139))
        c = (22, 163, 74) if i % 2 else (250, 204, 21)
        poly(d, [(x, y), (x + 34, y + 8), (x, y + 18)], fill=c)

def scenarios():
    out = {}
    # Praia: mar + farol + morro / guarda-sóis + gente
    im, d = scene_base((125, 211, 252), (254, 243, 199))
    d.rectangle([0, 210 * S, SW * S, 300 * S], fill=(14, 165, 233))
    for i in range(9): line(d, [(60 + i * 120, 238 + (i % 3) * 16), (130 + i * 120, 238 + (i % 3) * 16)], 4, fill=(224, 242, 254))
    poly(d, [(0, 215), (0, 120), (150, 70), (320, 130), (380, 215)], fill=(74, 140, 90))
    houses(d, 205, [(251, 191, 36), (248, 113, 113), (125, 211, 252), (253, 224, 71)], seed=3, n=6, hmin=30, hmax=70)
    d.rectangle([940 * S, 60 * S, 978 * S, 215 * S], fill=(248, 250, 252))
    for i in range(3): d.rectangle([940 * S, (86 + i * 44) * S, 978 * S, (108 + i * 44) * S], fill=(17, 24, 39))
    ell(d, [946, 38, 972, 64], fill=(251, 191, 36))
    out['praia-itapua-far'] = im.resize((SW, SH), Image.LANCZOS)
    im = Image.new('RGBA', (SW * S, SH * S), (0, 0, 0, 0)); d = ImageDraw.Draw(im, 'RGBA')
    for i, x in enumerate(range(90, SW - 60, 190)):
        c = [(220, 38, 38), (250, 204, 21), (22, 163, 74), (37, 99, 235)][i % 4]
        poly(d, [(x - 62, 300), (x, 238), (x + 62, 300)], fill=c)
        line(d, [(x, 300), (x + 6, 356)], 5, fill=(120, 80, 50))
    crowd(d, 322, 372)
    out['praia-itapua-mid'] = im.resize((SW, SH), Image.LANCZOS)
    # Terra: cerca + árvores + casas / torcida na cerca
    im, d = scene_base((186, 230, 253), (254, 243, 199))
    houses(d, 230, [(217, 180, 140), (190, 150, 110), (230, 200, 160)], seed=11, n=13, hmin=36, hmax=84)
    for x in range(70, SW, 210):
        d.rectangle([(x - 6) * S, 190 * S, (x + 6) * S, 250 * S], fill=(101, 67, 33))
        ell(d, [x - 52, 96, x + 52, 196], fill=(34, 139, 74)); ell(d, [x - 34, 76, x + 34, 150], fill=(46, 160, 90))
    out['campo-terra-far'] = im.resize((SW, SH), Image.LANCZOS)
    im = Image.new('RGBA', (SW * S, SH * S), (0, 0, 0, 0)); d = ImageDraw.Draw(im, 'RGBA')
    crowd(d, 268, 330)
    for x in range(0, SW, 56): d.rectangle([x * S, 300 * S, (x + 10) * S, 384 * S], fill=(146, 96, 54))
    d.rectangle([0, 316 * S, SW * S, 330 * S], fill=(120, 76, 42)); d.rectangle([0, 352 * S, SW * S, 366 * S], fill=(120, 76, 42))
    out['campo-terra-mid'] = im.resize((SW, SH), Image.LANCZOS)
    # Quadra comunidade: morro de casas hora dourada / grade + caixa de som + bandeirinhas
    im, d = scene_base((253, 164, 175), (254, 215, 170))
    ell(d, [880, 30, 970, 120], fill=(251, 191, 36))
    houses(d, 300, [(251, 191, 36), (248, 113, 113), (96, 165, 250), (52, 211, 153), (251, 146, 60)], seed=5, n=15, hmin=70, hmax=190)
    out['quadra-favela-far'] = im.resize((SW, SH), Image.LANCZOS)
    im = Image.new('RGBA', (SW * S, SH * S), (0, 0, 0, 0)); d = ImageDraw.Draw(im, 'RGBA')
    flags(d, 190)
    crowd(d, 292, 344)
    for x in range(0, SW, 44): line(d, [(x, 268), (x, 388)], 4, fill=(71, 85, 105))
    line(d, [(0, 268), (SW, 268)], 6, fill=(51, 65, 85)); line(d, [(0, 388), (SW, 388)], 6, fill=(51, 65, 85))
    rrect(d, [990, 272, 1070, 372], 10, fill=(30, 30, 36))
    ell(d, [1008, 288, 1052, 332], fill=(70, 70, 84)); ell(d, [1016, 334, 1044, 362], fill=(70, 70, 84))
    out['quadra-favela-mid'] = im.resize((SW, SH), Image.LANCZOS)
    # Grama = estádio: arquibancada + refletores / faixas + torcida
    im, d = scene_base((30, 58, 95), (96, 140, 190))
    for x in (90, SW - 150):
        d.rectangle([(x + 22) * S, 110 * S, (x + 34) * S, 250 * S], fill=(51, 65, 85))
        rrect(d, [x, 44, x + 58, 112], 8, fill=(15, 23, 42))
        for r in range(3):
            for c in range(3): ell(d, [x + 8 + c * 17, 54 + r * 19, x + 21 + c * 17, 67 + r * 19], fill=(254, 249, 195))
    d.rectangle([0, 150 * S, SW * S, 330 * S], fill=(20, 83, 45))
    crowd(d, 172, 318)
    out['campo-grama-far'] = im.resize((SW, SH), Image.LANCZOS)
    im = Image.new('RGBA', (SW * S, SH * S), (0, 0, 0, 0)); d = ImageDraw.Draw(im, 'RGBA')
    flags(d, 236, n=12)
    rrect(d, [330, 300, 790, 352], 12, fill=(7, 42, 32))
    d.text(((SW / 2) * S, 326 * S), 'BOLA NA REDE', font=ImageFont.truetype(FONT, 34 * S), fill=(250, 204, 21), anchor='mm')
    crowd(d, 356, 392)
    out['campo-grama-mid'] = im.resize((SW, SH), Image.LANCZOS)
    # Rua: casas + fios / chinelo-gol + gente na calçada
    im, d = scene_base((253, 186, 116), (254, 243, 199))
    houses(d, 290, [(253, 224, 171), (252, 211, 160), (240, 200, 170)], seed=9, n=12, hmin=80, hmax=160)
    for x in range(120, SW, 260):
        d.rectangle([(x - 5) * S, 120 * S, (x + 5) * S, 300 * S], fill=(80, 60, 45))
        line(d, [(x - 44, 132), (x + 44, 132)], 6, fill=(80, 60, 45))
    for yy in (132, 148):
        pts = [(x, yy + 26 * math.sin(x / SW * math.pi * 4)) for x in range(0, SW + 1, 40)]
        line(d, pts, 3, fill=(40, 40, 48))
    out['rua-far'] = im.resize((SW, SH), Image.LANCZOS)
    im = Image.new('RGBA', (SW * S, SH * S), (0, 0, 0, 0)); d = ImageDraw.Draw(im, 'RGBA')
    crowd(d, 318, 368)
    for x in (180, 900):  # chinelo de trave
        poly(d, [(x, 372), (x + 16, 340), (x + 34, 372)], fill=(220, 38, 38))
        line(d, [(x + 4, 360), (x + 30, 360)], 5, fill=(248, 250, 252))
    out['rua-mid'] = im.resize((SW, SH), Image.LANCZOS)
    return out

def atlas(layer):
    im = Image.new('RGBA', (FW * FRAMES, FH), (0, 0, 0, 0))
    for f in range(FRAMES):
        im.paste(draw_body(f, layer), (f * FW, 0))
    return im

def data_uri(im):
    buf = io.BytesIO(); im.save(buf, 'WEBP', lossless=True)
    return 'data:image/webp;base64,' + base64.b64encode(buf.getvalue()).decode(), len(buf.getvalue())

def main():
    assets = {}
    assets['PLAYER_ATLAS_V3'] = atlas('body')
    assets['PLAYER_SHIRT_MASK_V3'] = atlas('shirtmask')
    for bstyle in ['cheia', 'aparada', 'cavanhaque', 'bigode', 'costeletas', 'sombreada']:
        assets[f'PLAYER_BEARD_{bstyle.upper()}_V3'] = atlas(f'beard:{bstyle}')
    for place in ['braco', 'pescoco', 'perna']:
        assets[f'PLAYER_TATTOO_{place.upper()}_V3'] = atlas(f'tattoo:{place}')
    assets['PLAYER_SHADE3D_V3'] = atlas('shade3d')
    for brow in ['1-esquerda', '1-direita', '2-esquerda', '2-direita', '1-cada-lado']:
        assets[f"PLAYER_BROW_{brow.upper().replace('-', '_')}_V3"] = atlas(f'brow:{brow}')
    for style in ['curto', 'fade', 'cacheado', 'platinado', 'moicano', 'coque', 'tranca', 'tranca-nago', 'dread', 'mullet', 'risco', 'longo', 'careca', 'black power', 'topete', 'raspado', 'franja']:
        assets[f"PLAYER_HAIR_{style.upper().replace('-', '_').replace(' ', '_')}_V3"] = atlas(f'hair:{style}')
    for name, im in scenarios().items():
        assets['SCENARIO_' + name.upper().replace('-', '_') + '_V3'] = im
    lines = ['// Assets visuais v3 limpos (arte original, scripts/generate-visual-v3-clean.py).',
             '// Data URI lossless; import dinâmico (chunk lazy) só Alto/Ultra. Básico não baixa isto.']
    total = 0
    for name, im in assets.items():
        uri, size = data_uri(im); total += size
        lines.append(f"export const {name} = '{uri}';")
        print(name, im.size, f'{size // 1024} KB')
    print('TOTAL', total // 1024, 'KB')
    with open(os.path.join(ROOT, 'src/engine/visualAssetsV3.ts'), 'w') as fh:
        fh.write('\n'.join(lines) + '\n')
    # Prévias auditáveis
    body = assets['PLAYER_ATLAS_V3']
    board = Image.new('RGB', (1440, 760), (7, 42, 32)); d = ImageDraw.Draw(board)
    d.text((40, 28), 'Atlas v3 limpo — 24 frames (corrida/truque/chute/comemoração)', font=ImageFont.truetype(FONT, 30), fill='white')
    for f in range(FRAMES):
        fr = body.crop((f * FW, 0, (f + 1) * FW, FH)).resize((108, 144), Image.LANCZOS)
        hair = assets['PLAYER_HAIR_CACHEADO_V3'].crop((f * FW, 0, (f + 1) * FW, FH)).resize((108, 144), Image.LANCZOS)
        beard = assets['PLAYER_BEARD_CHEIA_V3'].crop((f * FW, 0, (f + 1) * FW, FH)).resize((108, 144), Image.LANCZOS)
        x, y = 40 + (f % 12) * 114, 90 + (f // 12) * 300
        board.paste(fr, (x, y), fr); board.paste(hair, (x, y), hair); board.paste(beard, (x, y), beard)
        d.text((x + 54, y + 160), str(f), font=ImageFont.truetype(FONT2, 18), fill=(190, 220, 205), anchor='mm')
    board.save(f'{PREVIEW}/01-atlas-24-frames.png')
    # Zoom rosto frame 0 e 22
    zoom = Image.new('RGB', (1200, 640), (245, 247, 244)); d = ImageDraw.Draw(zoom)
    d.text((40, 26), 'Auditoria zoom — rosto/expressão v3', font=ImageFont.truetype(FONT, 32), fill=(15, 45, 35))
    for i, f in enumerate([0, 12, 18, 22]):
        comp = Image.new('RGBA', (FW, FH), (0, 0, 0, 0))
        for layer in ['PLAYER_ATLAS_V3', 'PLAYER_HAIR_CACHEADO_V3', 'PLAYER_BEARD_CHEIA_V3']:
            comp.alpha_composite(assets[layer].crop((f * FW, 0, (f + 1) * FW, FH)))
        face = comp.crop((62, 18, 178, 150)).resize((260, 296), Image.LANCZOS)
        zoom.paste(face, (40 + i * 290, 100), face)
        full = comp.resize((180, 240), Image.LANCZOS)
        zoom.paste(full, (80 + i * 290, 390), full)
    zoom.save(f'{PREVIEW}/02-auditoria-zoom.png')
    # Cenários
    sc = Image.new('RGB', (1120, 1250), (10, 30, 24)); d = ImageDraw.Draw(sc)
    d.text((30, 20), 'Cenários v3 em camadas (far+mid)', font=ImageFont.truetype(FONT, 30), fill='white')
    names = ['praia-itapua', 'campo-terra', 'quadra-favela', 'campo-grama', 'rua']
    for i, n in enumerate(names):
        y = 70 + i * 232
        far = assets['SCENARIO_' + n.upper().replace('-', '_') + '_FAR_V3'].resize((700, 250), Image.LANCZOS)
        mid = assets['SCENARIO_' + n.upper().replace('-', '_') + '_MID_V3'].resize((700, 250), Image.LANCZOS)
        comp = Image.new('RGBA', (700, 250)); comp.alpha_composite(far); comp.alpha_composite(mid)
        sc.paste(comp, (30, y), comp)
        d.text((760, y + 100), n, font=ImageFont.truetype(FONT, 26), fill=(250, 204, 21))
    sc.save(f'{PREVIEW}/03-cenarios-camadas.png')
    print(PREVIEW)

if __name__ == '__main__':
    main()
