#!/usr/bin/env python3
"""Paper-doll do Bola na Rede — extrai partes 512x1024 alinhadas em (0,0).

Cada parte é um WebP transparente do tamanho total do canvas; compor é só
desenhar todas em (0,0) na ordem do manifest. Partes tingíveis são
grayscale (base ~205-218, sombra ~150-170, brilho ~245): o runtime aplica
multiply tint (rgb = cinza/255 * cor), preservando a sombra desenhada.
Tatuagem vai em camada própria p/ multiply + alpha sobre a pele.
Olhos abertos/fechados são camadas separadas (piscar = trocar a camada).

Saída: public/paper-doll/*.webp + manifest.json (âncoras, ordem, estado).
Arte 100% original; cabelo/barba reusam a geometria auditada de
generate-visual-v3-clean.py reescalada p/ a cabeça do paper-doll.
"""
import base64, importlib.util, io, json, math, os
from PIL import Image, ImageDraw

W, H = 512, 1024
ROOT = os.path.expanduser('~/workspace/bola-melhorias')
OUT = os.path.join(ROOT, 'public/paper-doll')
os.makedirs(OUT, exist_ok=True)

# Geometria do boneco (frente, parado): cabeça grande, pés em y~980.
CX = 256
HEAD_W, HEAD_H, NECK_Y = 210, 230, 340   # topo da cabeça y=110, queixo ~348
SH_Y, HIP_Y = 385, 625
EYE_Y = NECK_Y - int(HEAD_H * 0.58)      # 207, igual ao gerador v3

spec = importlib.util.spec_from_file_location('gen', os.path.join(ROOT, 'scripts/generate-visual-v3-clean.py'))
gen = importlib.util.module_from_spec(spec); spec.loader.exec_module(gen)
# cabelo/barba desenhados na geometria v3 auditada (62x70) e escalados p/ a cabeça 210x230

def layer():
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    return im, ImageDraw.Draw(im, 'RGBA')

def capsule(d, p1, p2, w1, w2, fill):
    dx, dy = p2[0] - p1[0], p2[1] - p1[1]; L = math.hypot(dx, dy) or 1; nx, ny = -dy / L, dx / L
    d.polygon([(p1[0] + nx * w1 / 2, p1[1] + ny * w1 / 2), (p2[0] + nx * w2 / 2, p2[1] + ny * w2 / 2),
               (p2[0] - nx * w2 / 2, p2[1] - ny * w2 / 2), (p1[0] - nx * w1 / 2, p1[1] - ny * w1 / 2)], fill=fill)
    d.ellipse([p1[0] - w1 / 2, p1[1] - w1 / 2, p1[0] + w1 / 2, p1[1] + w1 / 2], fill=fill)
    d.ellipse([p2[0] - w2 / 2, p2[1] - w2 / 2, p2[0] + w2 / 2, p2[1] + w2 / 2], fill=fill)

def shade(im, draw_fn):
    """Sombra/brilho recortados pela silhueta da parte (multiply preserva)."""
    ov = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    draw_fn(ImageDraw.Draw(ov, 'RGBA'))
    mask = im.split()[3]
    ov.putalpha(Image.composite(ov.split()[3], Image.new('L', (W, H), 0), mask))
    im.alpha_composite(ov)
    return im

GRAY = lambda v, a=255: (v, v, v, a)

# Braços/pernas (âncoras compartilhadas por pele, manga, tatuagem)
ARM = {s: ((CX + s * 108, SH_Y + 25), (CX + s * 152, 565), (CX + s * 140, 715)) for s in (-1, 1)}
LEG = {s: ((CX + s * 62, HIP_Y + 40), (CX + s * 78, 790), (CX + s * 84, 945)) for s in (-1, 1)}

def skin_part():
    im, d = layer(); base, dark, light = GRAY(218), GRAY(168), GRAY(248)
    for s in (-1, 1):
        sh, el, hand = ARM[s]
        capsule(d, sh, el, 74, 60, base); capsule(d, el, hand, 60, 48, base)
        d.ellipse([hand[0] - 30, hand[1] - 26, hand[0] + 30, hand[1] + 38], fill=base)
        hip, knee, ank = LEG[s]
        capsule(d, hip, knee, 86, 70, base); capsule(d, knee, ank, 70, 54, base)
    d.rounded_rectangle([CX - 38, NECK_Y - 55, CX + 38, SH_Y + 30], 26, fill=dark)  # pescoço
    for s in (-1, 1):  # orelhas
        d.ellipse([CX + s * HEAD_W / 2 - 16, EYE_Y + 28, CX + s * HEAD_W / 2 + 16, EYE_Y + 92], fill=base)
    d.ellipse([CX - HEAD_W / 2, NECK_Y - HEAD_H, CX + HEAD_W / 2, NECK_Y + 26], fill=base)
    def sh(d2):
        d2.ellipse([CX + 28, NECK_Y - HEAD_H + 26, CX + HEAD_W / 2, NECK_Y + 26], fill=GRAY(172, 95))
        d2.ellipse([CX - HEAD_W / 2, NECK_Y - HEAD_H + 10, CX - 30, NECK_Y - 40], fill=GRAY(248, 110))
        for s in (-1, 1):
            sh_, el, hand = ARM[s]
            capsule(d2, (el[0] + s * 16, el[1]), (hand[0] + s * 14, hand[1]), 30, 24, GRAY(172, 130))
            hip, knee, ank = LEG[s]
            capsule(d2, (knee[0] + s * 20, knee[1]), (ank[0] + s * 16, ank[1]), 34, 26, GRAY(172, 130))
    return shade(im, sh)

def shirt_part():
    im, d = layer(); base = GRAY(206)
    d.polygon([(CX - 122, SH_Y), (CX + 122, SH_Y), (CX + 106, HIP_Y + 18), (CX - 106, HIP_Y + 18)], fill=base)
    for s in (-1, 1):
        d.ellipse([CX + s * 122 - 52, SH_Y - 26, CX + s * 122 + 52, SH_Y + 78], fill=base)
        sh, el, _ = ARM[s]
        capsule(d, sh, (sh[0] + s * 34, sh[1] + 96), 104, 92, base)  # manga
    def sh(d2):
        d2.polygon([(CX + 52, SH_Y), (CX + 122, SH_Y), (CX + 106, HIP_Y + 18), (CX + 44, HIP_Y + 18)], fill=GRAY(150, 160))
        d2.polygon([(CX - 122, SH_Y), (CX - 58, SH_Y), (CX - 50, HIP_Y + 18), (CX - 106, HIP_Y + 18)], fill=GRAY(246, 100))
        d2.rectangle([CX - 106, HIP_Y - 6, CX + 106, HIP_Y + 18], fill=GRAY(150, 120))
    return shade(im, sh)

def shirt_pattern(kind):
    """Padrão em branco p/ tingir com a cor da faixa (multiply)."""
    im, d = layer(); white = (255, 255, 255, 255)
    if kind == 'faixa':
        d.polygon([(CX - 116, SH_Y + 128), (CX + 116, SH_Y + 128), (CX + 112, SH_Y + 178), (CX - 112, SH_Y + 178)], fill=white)
    elif kind == 'listras':
        for x in range(CX - 108, CX + 100, 48):
            d.rectangle([x, SH_Y, x + 24, HIP_Y + 18], fill=white)
    elif kind == 'metade':
        d.polygon([(CX, SH_Y), (CX + 122, SH_Y), (CX + 106, HIP_Y + 18), (CX, HIP_Y + 18)], fill=white)
    # recorta pelo contorno da camisa
    mask = shirt_part().split()[3]
    im.putalpha(Image.composite(im.split()[3], Image.new('L', (W, H), 0), mask))
    return im

def shorts_part():
    im, d = layer(); base = GRAY(200)
    d.polygon([(CX - 118, HIP_Y - 8), (CX + 118, HIP_Y - 8), (CX + 126, HIP_Y + 118),
               (CX + 34, HIP_Y + 118), (CX, HIP_Y + 42), (CX - 34, HIP_Y + 118), (CX - 126, HIP_Y + 118)], fill=base)
    def sh(d2):
        d2.polygon([(CX + 50, HIP_Y), (CX + 118, HIP_Y - 8), (CX + 126, HIP_Y + 118), (CX + 60, HIP_Y + 118)], fill=GRAY(148, 150))
    return shade(im, sh)

def socks_part():
    im, d = layer(); base = GRAY(210)
    for s in (-1, 1):
        hip, knee, ank = LEG[s]
        top = (knee[0] + (ank[0] - knee[0]) * 0.38, knee[1] + (ank[1] - knee[1]) * 0.38)
        capsule(d, top, ank, 66, 54, base)
        d.line([(top[0] - 32, top[1] + 20), (top[0] + 32, top[1] + 20)], width=12, fill=GRAY(150))
    return im

def boots_part():
    im, d = layer(); base = GRAY(196)
    for s in (-1, 1):
        ank = LEG[s][2]; x, y = ank[0], 978
        d.polygon([(x - 52, y), (x - 46, y - 34), (x - 8, y - 42), (x + 34, y - 24), (x + 62, y - 8), (x + 62, y)], fill=base)
        d.rectangle([x - 54, y, x + 64, y + 10], fill=GRAY(140))
    def sh(d2):
        for s in (-1, 1):
            x = LEG[s][2][0]
            d2.polygon([(x + 18, 978), (x + 34, 954), (x + 62, 970), (x + 62, 978)], fill=GRAY(140, 160))
    return shade(im, sh)

def details_part():
    """Não tingível: gola/faixa da manga brancas, escudo BN, faixa da chuteira."""
    im, d = layer(); white = (250, 250, 246, 255)
    d.arc([CX - 58, SH_Y - 40, CX + 58, SH_Y + 52], 0, 180, fill=(253, 224, 71, 255), width=13)
    for s in (-1, 1):
        sh, _, _ = ARM[s]
        d.line([(sh[0] + s * 2, sh[1] + 92), (sh[0] + s * 66, sh[1] + 78)], width=14, fill=(253, 224, 71, 255))
        x = LEG[s][2][0]
        d.line([(x - 26, 946), (x + 14, 970)], width=10, fill=white)
    d.ellipse([CX + 52, SH_Y + 52, CX + 104, SH_Y + 104], fill=white, outline=(253, 224, 71, 255), width=6)
    return im

def eyes_part(closed=False):
    im, d = layer()
    for s in (-1, 1):
        x = CX + s * 48
        if closed:
            d.arc([x - 34, EYE_Y - 30, x + 34, EYE_Y + 34], 15, 165, fill=(20, 26, 34, 255), width=9)
        else:
            d.ellipse([x - 33, EYE_Y - 38, x + 33, EYE_Y + 38], fill=(250, 250, 246, 255))
            d.ellipse([x - 17, EYE_Y - 24, x + 17, EYE_Y + 24], fill=(37, 99, 235, 255))  # íris azul
            d.ellipse([x - 8, EYE_Y - 12, x + 8, EYE_Y + 12], fill=(15, 15, 20, 255))
            d.ellipse([x - 7, EYE_Y - 19, x + 4, EYE_Y - 8], fill=(255, 255, 255, 255))
    return im

def face_part():
    im, d = layer(); dark = (20, 26, 34, 255)
    for s in (-1, 1):  # sobrancelhas
        x = CX + s * 48
        d.line([(x - 36, EYE_Y - 52), (x + 32, EYE_Y - 58)], width=15, fill=dark)
    d.line([(CX + 6, EYE_Y + 42), (CX - 6, EYE_Y + 78), (CX + 12, EYE_Y + 84)], width=7, fill=(120, 76, 44, 255))
    my = NECK_Y - 52
    d.arc([CX - 36, my - 16, CX + 36, my + 36], 20, 160, fill=(105, 48, 38, 255), width=9)
    return im

def to_gray(im, root_out=None):
    """Placeholder do gerador -> grayscale multiply; raiz do platinado sai
    p/ camada própria sem tint (root_out)."""
    px = im.load(); root = Image.new('RGBA', (W, H), (0, 0, 0, 0)); rp = root.load()
    mapping = {gen.HAIR: GRAY(202), gen.HAIR_HL: GRAY(246), gen.BEARD: GRAY(196), gen.SKIN: GRAY(218)}
    for y in range(H):
        for x in range(W):
            r, g, b, a = px[x, y]
            if not a: continue
            if (r, g, b) == (58, 44, 32):
                rp[x, y] = (58, 44, 32, a); px[x, y] = (0, 0, 0, 0); continue
            if (r, g, b) in mapping:
                v = mapping[(r, g, b)][0]; px[x, y] = (v, v, v, a)
            elif (r, g, b) == gen.STRIPE:
                px[x, y] = (253, 224, 71, a)  # amarrilho/conta dourada fica
    return im, root

def scale_from_v3(im):
    """Camada v3 240x320 (cabeça 62x70, centro 120, pescoço 108) ->
    512x1024 alinhada: cabeça 210x230, centro CX, pescoço NECK_Y."""
    k = HEAD_W / 62
    big = im.resize((round(240 * k), round(320 * k)), Image.LANCZOS)
    out = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    out.alpha_composite(big, (round(CX - 120 * k), round(NECK_Y - 108 * k)))
    return out

def hair_part(style):
    native = gen.draw_body(0, f'hair:{style}')
    # separa raiz antes de escalar (cor exata), depois grayscale + escala
    px = native.load(); root = Image.new('RGBA', native.size, (0, 0, 0, 0)); rp = root.load()
    for y in range(native.height):
        for x in range(native.width):
            if px[x, y][:3] == (58, 44, 32) and px[x, y][3]:
                rp[x, y] = px[x, y]; px[x, y] = (0, 0, 0, 0)
    gray, _ = to_gray_small(native)
    return scale_from_v3(gray), scale_from_v3(root)

def to_gray_small(im):
    px = im.load()
    mapping = {gen.HAIR: 202, gen.HAIR_HL: 246, gen.BEARD: 196, gen.SKIN: 218}
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if a and (r, g, b) in mapping:
                v = mapping[(r, g, b)]; px[x, y] = (v, v, v, a)
    return im, None

def beard_part(style):
    return scale_from_v3(to_gray_small(gen.draw_body(0, f'beard:{style}'))[0])

TATTOO_ANCHORS = {'braco': (ARM[1][1][0] + 6, 640), 'pescoco': (CX - 72, NECK_Y + 16), 'perna': (LEG[-1][1][0], 850)}
def tattoo_part(place):
    """Desenho original em preto c/ alpha — runtime: multiply + alpha .85."""
    im, d = layer(); ink = (24, 28, 38, 235); x, y = TATTOO_ANCHORS[place]
    if place == 'pescoco':
        d.polygon([(x, y - 34), (x + 10, y - 10), (x + 36, y - 10), (x + 16, y + 8),
                   (x + 24, y + 34), (x, y + 18), (x - 24, y + 34), (x - 16, y + 8),
                   (x - 36, y - 10), (x - 10, y - 10)], fill=ink)
    elif place == 'perna':
        d.ellipse([x - 34, y - 34, x + 34, y + 34], outline=ink, width=9)
        d.polygon([(x + math.cos(math.radians(a)) * 19, y + math.sin(math.radians(a)) * 19)
                   for a in range(-90, 271, 72)], fill=ink)
        d.line([(x - 40, y + 46), (x + 40, y + 46)], width=9, fill=ink)
    else:
        d.line([(x - 26, y - 44), (x + 28, y - 24)], width=17, fill=ink)
        d.line([(x - 28, y - 12), (x + 24, y + 8)], width=17, fill=ink)
        d.polygon([(x - 2, y + 16), (x + 26, y + 52), (x - 22, y + 52)], fill=ink)
    return im

HAIR_STYLES = ['curto', 'fade', 'cacheado', 'platinado', 'moicano', 'coque', 'tranca', 'tranca-nago',
               'dread', 'mullet', 'risco', 'longo', 'careca', 'black-power', 'topete', 'raspado', 'franja']
BEARD_STYLES = ['aparada', 'cheia', 'cavanhaque', 'bigode', 'costeletas', 'sombreada']

def main():
    parts = {}
    parts['skin'] = skin_part(); parts['shirt'] = shirt_part(); parts['shorts'] = shorts_part()
    parts['socks'] = socks_part(); parts['boots'] = boots_part(); parts['details'] = details_part()
    parts['eyes-open'] = eyes_part(); parts['eyes-closed'] = eyes_part(closed=True); parts['face'] = face_part()
    for kind in ['faixa', 'listras', 'metade']:
        parts[f'shirt-pattern-{kind}'] = shirt_pattern(kind)
    for style in HAIR_STYLES:
        hair, root = hair_part(style)
        parts[f'hair-{style}'] = hair
        if root.getbbox(): parts[f'hair-{style}-root'] = root
    for style in BEARD_STYLES:
        parts[f'beard-{style}'] = beard_part(style)
    for place in TATTOO_ANCHORS:
        parts[f'tattoo-{place}'] = tattoo_part(place)
    manifest = {
        'canvas': {'width': W, 'height': H, 'align': [0, 0]},
        'order': ['skin', 'tattoo', 'socks', 'boots', 'shorts', 'shirt', 'shirtPattern', 'details',
                  'face', 'eyes', 'beard', 'hairRoot', 'hair'],
        'tint': {'mode': 'multiply', 'note': 'rgb = cinza/255 * cor; sombra grayscale preservada'},
        'tattoo': {'mode': 'multiply', 'alpha': 0.85, 'anchors': TATTOO_ANCHORS},
        'eyes': {'open': 'eyes-open', 'closed': 'eyes-closed', 'centerY': EYE_Y},
        'breath': {'periodMs': 3400, 'headLiftPx': 3, 'scaleY': 0.004, 'anchorY': 988},
        'blink': {'periodMs': 3600, 'closedMs': 130},
        'parts': {},
    }
    total = 0
    ts_lines = ['// Partes paper-doll 512x1024 (scripts/extract_parts.py) — data URI WebP,',
                '// import dinâmico no PaperDoll (chunk lazy). Alinhadas em (0,0).',
                'export const PAPER_DOLL_PARTS: Record<string, string> = {']
    for name, im in parts.items():
        assert im.size == (W, H), name
        path = os.path.join(OUT, f'{name}.webp')
        im.save(path, 'WEBP', quality=92, method=6)
        size = os.path.getsize(path); total += size
        manifest['parts'][name] = {'file': f'/paper-doll/{name}.webp', 'bbox': im.getbbox(), 'bytes': size}
        buf = io.BytesIO(); im.save(buf, 'WEBP', quality=92, method=6)
        ts_lines.append(f"  '{name}': 'data:image/webp;base64,{base64.b64encode(buf.getvalue()).decode()}',")
        print(name, im.getbbox(), f'{size // 1024} KB')
    ts_lines.append('};')
    with open(os.path.join(ROOT, 'src/engine/paperDollAssets.ts'), 'w') as fh:
        fh.write('\n'.join(ts_lines) + '\n')
    with open(os.path.join(OUT, 'manifest.json'), 'w') as fh:
        json.dump(manifest, fh, ensure_ascii=False, indent=1)
    print('TOTAL', total // 1024, 'KB em', len(parts), 'partes ->', OUT)

if __name__ == '__main__':
    main()
