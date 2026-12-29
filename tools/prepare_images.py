"""Turn the Color Options photos into web images and write products.js.

Usage: python3 tools/prepare_images.py "<Color Options folder>" "<Blanks folder>"

Only needed when product photos change. It rewrites products.js, so change
names and prices in PRODUCTS below as well if you plan to run it again.
"""
import colorsys, csv, json, sys
from pathlib import Path
from PIL import Image, ImageChops

ROOT = Path(__file__).resolve().parent.parent
OPTIONS, BLANKS = Path(sys.argv[1]), Path(sys.argv[2])

# folder prefix, page name, price ("" shows none), first color, [extra photo, its color name]
PRODUCTS = [
    ("LG00", "Heavyweight long sleeve", "20", "graphite-black"),
    ("CLS00", "Cropped long sleeve", "12", "dark-grey-heather"),
    ("WJ00", "Canvas work jacket", "50", "black"),
    ("PT00CMB", "Fleece jogger", "25", "black-camo", "PT00CMB.jpg", "Black Camo"),
    ("DH00", "Hot dad hat", "12", "black"),
    ("FB00", "Flat brim hat", "10", "black-charcoal"),
    ("HD03", "Pigment dyed hoodie", "35", "pigment-black"),
    ("HD01", "Heavyweight hoodie", "35", "tree-camo", "HD00CMB.jpg", "Tree Camo"),
    ("BN00", "Rib knit beanie", "12", "light-gray"),
    ("CN00 Crewneck", "Heavyweight crewneck", "25", "athletic-heather"),
    ("CRT00", "Cropped ribbed tee", "15", "athletic-heather"),
    ("PO00", "Mesh polo", "20", "heather-steel"),
    ("HZ00", "Quarter zip", "30", "pigment-cement"),
    ("BU00", "Button-up windbreaker", "45", "classic-khaki"),
    ("CH00", "Cropped hoodie", "25", "bone"),
    ("CSL00", "Cropped box tee", "12", "vintage-white"),
    ("MHD00", "Midweight hoodie", "20", "bone"),
    ("HD02", "Boulevard hoodie", "25", "bone"),
    ("CN00 Pigment", "Pigment dyed crewneck", "40", "pigment-ivory"),
    ("PT00 Pigment", "Pigment dyed pant", "30", "pigment-sandstone"),
    ("TT02", "Zipper tote", "12", "natural-black"),
    ("TT00", "Boat tote", "", "natural-black"),
    ("PH00", "Performance mesh hat", "30", "camo", "PH00CM.jpg", "Camo"),
    ("DH01", "Pigment dyed hat", "10", "espresso-brown"),
    ("SS00", "Heavyweight tee", "20", "cocoa"),
    ("WB00", "Windbreaker", "30", "army-black"),
    ("CT00", "Cropped tee", "12", "heather-olive"),
    ("ZP00", "Zip up hoodie", "25", "army-heather"),
    ("WP00", "Women's polo", "12", "forest-green"),
    ("MH00", "Mesh hat", "15", "midnight-blue"),
    ("TT01", "Canvas tote", "12", "navy"),
]

rows = {r["File"]: r for r in csv.DictReader(open(OPTIONS / "Color list.csv", encoding="utf-8-sig")) if r["File"]}
slug = lambda s: "-".join("".join(c if c.isalnum() else " " for c in s.lower().replace("'", "")).split())


def bounds(im):
    diff = ImageChops.difference(im, Image.new("RGB", im.size, "white")).convert("L")
    return diff.point(lambda v: 255 if v > 14 else 0).getbbox()


def swatch(im, label):
    """The garment's main color, or its two main colors for two-tone items."""
    parts = label.lower().split("/")
    two_tone = len(set(parts)) > 1
    has_light = any(p in ("natural", "white", "stone") for p in parts)
    small = im.resize((160, 160))
    px = [p for p in small.get_flattened_data() if min(p) < 246] or [(240, 240, 240)]
    strip = Image.new("RGB", (len(px), 1))
    strip.putdata(px)
    if not two_tone:
        return ["#%02x%02x%02x" % tuple(sorted(p[i] for p in px)[len(px) // 2] for i in range(3))]
    q = strip.quantize(6, method=Image.Quantize.MEDIANCUT, kmeans=4)
    pal = q.getpalette()
    found = [(n, tuple(pal[i * 3:i * 3 + 3])) for n, i in sorted(q.getcolors(), reverse=True)]
    first = found[0][1]
    dist = lambda c: sum((a - b) ** 2 for a, b in zip(c, first)) ** 0.5
    rest = [f for f in found[1:] if has_light or min(f[1]) < 185] or found[1:]
    second = max(rest, key=lambda f: dist(f[1]) * (f[0] / len(px)) ** 0.5)[1]
    return ["#%02x%02x%02x" % c for c in (first, second)]


def order(color):
    """Neutrals from dark to light, then the rest around the color wheel."""
    r, g, b = (int(color["hex"][0][i:i + 2], 16) / 255 for i in (1, 3, 5))
    h, l, s = colorsys.rgb_to_hls(r, g, b)
    return (0, l) if max(r, g, b) - min(r, g, b) < 0.09 else (1, round(h * 12), l)


out = []
for prefix, name, price, first, *extra in PRODUCTS:
    folder = next((d for d in sorted(OPTIONS.iterdir()) if d.is_dir() and d.name.startswith(prefix)), None)
    photos = [(p, rows[p.name]["Color"]) for p in sorted(folder.glob("*.jpg"))] if folder else []
    if extra:
        photos.append((BLANKS / extra[0], extra[1]))
    pid = slug(name)
    dest = ROOT / "images" / pid
    dest.mkdir(parents=True, exist_ok=True)

    ims = [(Image.open(p).convert("RGB"), label) for p, label in photos]
    boxes = [bounds(im) for im, _ in ims]
    pad = 12
    box = (max(0, min(b[0] for b in boxes) - pad), max(0, min(b[1] for b in boxes) - pad),
           min(1080, max(b[2] for b in boxes) + pad), min(1080, max(b[3] for b in boxes) + pad))
    colors = []
    for im, label in ims:
        c = {"id": slug(label), "name": label, "hex": swatch(im, label)}
        im.crop(box).save(dest / f"{c['id']}.webp", quality=84, method=6)
        if c["id"] == first:
            im.resize((540, 540), Image.LANCZOS).save(dest / "thumb.webp", quality=84, method=6)
        colors.append(c)
    colors.sort(key=lambda c: (c["id"] != first, order(c)))
    assert colors[0]["id"] == first, (name, first)
    out.append({"id": pid, "name": name, "price": price, "size": [box[2] - box[0], box[3] - box[1]], "colors": colors})
    print(name, len(colors), box)

lines = ["// The products on the site, in the order they appear.",
         "// Change a name or price here. Leave price as \"\" to show no price.",
         "// The first color of each product is the one on the landing page.",
         "window.PRODUCTS = ["]
for p in out:
    lines.append(f'  {{\n    id: {json.dumps(p["id"])}, name: {json.dumps(p["name"])}, price: {json.dumps(p["price"])}, size: {json.dumps(p["size"])},\n    colors: [')
    lines += [f'      {{ id: {json.dumps(c["id"])}, name: {json.dumps(c["name"])}, hex: {json.dumps(c["hex"])} }},' for c in p["colors"]]
    lines.append("    ],\n  },")
lines.append("];\n")
(ROOT / "products.js").write_text("\n".join(lines))
