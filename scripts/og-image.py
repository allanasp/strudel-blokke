"""Draws the share image (public/og.png, 1200x630) and the app icon (public/apple-touch-icon.png)
in the site's own look: dark, Staatliches and Alata, the code in blue. Run: python3 scripts/og-image.py"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
FONTS = ROOT / 'node_modules/@fontsource'
BG, INK, INK2, INK3, NOTE = '#0a0a09', '#f2ede0', '#c9c3b4', '#9a9486', '#6b99ff'

display = lambda size: ImageFont.truetype(str(FONTS / 'staatliches/files/staatliches-latin-400-normal.woff'), size)
body = lambda size: ImageFont.truetype(str(FONTS / 'alata/files/alata-latin-400-normal.woff'), size)
mono = lambda size: ImageFont.truetype('/System/Library/Fonts/Menlo.ttc', size)


def share_image():
    W, H = 1200, 630
    img = Image.new('RGB', (W, H), BG)
    d = ImageDraw.Draw(img)

    d.text((72, 64), 'STRUDEL-', font=display(150), fill=INK)
    d.text((72, 196), 'BLOKKE', font=display(150), fill=INK)
    d.multiline_text((76, 372), 'Byg lyd med blokke.\nSe Strudel-koden\nskrive sig selv.', font=body(36), fill=INK2, spacing=10)
    d.text((76, 546), 'strudel-blok.allanasp.dk', font=body(26), fill=INK3)

    # The code, as it stands beside the rack, with the line just changed lit up
    x0, y0, x1, y1 = 640, 72, 1128, 470
    d.rounded_rectangle((x0, y0, x1, y1), radius=18, fill='#141412', outline='#2a2925', width=2)
    lines = [
        ('setcpm(120/4)', False),
        ('', False),
        ('$: note("c3@2 [e3 g3] a#2@3 ~")', False),
        ('  .s("sawtooth")', False),
        ('  .attack(0.01)', False),
        ('  .lpf(1200)', True),
        ('  .gain(0.7)', False),
        ('  ._scope()', False),
        ('  ._pianoroll()', False),
    ]
    f = mono(22)
    y = y0 + 30
    for text, lit in lines:
        if lit:
            d.rectangle((x0 + 2, y - 6, x1 - 2, y + 32), fill='#1c2742')
        if text:
            head, _, rest = text.partition('(')
            d.text((x0 + 28, y), head, font=f, fill=NOTE if head.strip().lstrip('.$: ') else INK)
            if rest:
                w = d.textlength(head, font=f)
                d.text((x0 + 28 + w, y), '(' + rest, font=f, fill=INK)
        y += 40

    # A strip of pianoroll under the code
    notes = [(0, 3, 2), (2, 1, 5), (3, 1, 6), (4, 1, 4), (5, 3, 1), (8, 2, 2), (10, 1, 5), (11, 1, 6), (12, 4, 0)]
    cell, top = (x1 - x0) / 16, 500
    for start, length, row in notes:
        bx = x0 + start * cell
        by = top + (6 - row) * 13
        d.rounded_rectangle((bx + 2, by, bx + length * cell - 2, by + 10), radius=3, fill=NOTE if start == 5 else INK3)
    img.save(ROOT / 'public/og.png', optimize=True)


def touch_icon():
    S = 180
    img = Image.new('RGB', (S, S), BG)
    d = ImageDraw.Draw(img)
    pts = [(28, 124), (70, 56), (70, 124), (112, 56), (112, 124), (152, 56)]
    d.line(pts, fill=NOTE, width=12, joint='curve')
    img.save(ROOT / 'public/apple-touch-icon.png', optimize=True)


share_image()
touch_icon()
