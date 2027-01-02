"""products/*.json और categories.json से products.js बनाता है, और बड़ी फ़ोटो छोटी करता है।

चलाना: python3 scripts/publish.py   (Pillow चाहिए: pip install pillow)
"""
import json
import re
import sys
from pathlib import Path

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent.parent
PRODUCTS = ROOT / "products"
IMAGES = ROOT / "images"
MAX_SIDE = 1000
PHOTO_TYPES = {".jpg", ".jpeg", ".png", ".webp"}
errors = []


def shrink(path):
    """Return the photo's new path. Turns it upright, removes hidden details such as location."""
    with Image.open(path) as im:
        im.load()
        is_png = path.suffix.lower() == ".png"
        if max(im.size) <= MAX_SIDE and not im.getexif() and not is_png:
            return path
        photo = ImageOps.exif_transpose(im)
        photo.thumbnail((MAX_SIDE, MAX_SIDE), Image.LANCZOS)
        if photo.mode in ("RGBA", "LA", "P"):
            photo = photo.convert("RGBA")
            page = Image.new("RGB", photo.size, "white")
            page.paste(photo, mask=photo.getchannel("A"))
            photo = page
        photo = photo.convert("RGB")
    if path.suffix.lower() in (".jpg", ".jpeg"):
        target = path
    else:
        target, n = path.with_suffix(".jpg"), 1
        while target.exists():
            target, n = path.with_name(f"{path.stem}-{n}.jpg"), n + 1
    photo.info.clear()
    photo.save(target, "JPEG", quality=80, optimize=True, progressive=True)
    if target != path:
        path.unlink()
    print(f"photo: {path.name} -> {target.name} ({target.stat().st_size // 1024} KB)")
    return target


def read(path):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except ValueError as e:
        errors.append(f"{path.name}: file is damaged ({e})")
        return None


moved = {}
for photo in sorted(IMAGES.iterdir()):
    if photo.suffix.lower() in PHOTO_TYPES:
        try:
            new = shrink(photo)
        except OSError:
            errors.append(f"{photo.name}: this photo can't be opened. Upload it again.")
            continue
        if new != photo:
            moved[f"images/{photo.name}"] = f"images/{new.name}"

categories = [c["name"].strip() for c in read(ROOT / "categories.json") or [] if (c.get("name") or "").strip()]


def read_colors(p, label):
    """The colours of one product, as the website needs them."""
    colors, seen = [], set()
    for c in p.get("colors") or []:
        name, image = str(c.get("name") or "").strip(), c.get("image") or ""
        if not name and not image:
            continue
        if not name:
            errors.append(f"{label}: a colour has a photo but no name")
        elif name.lower() in seen:
            errors.append(f"{label}: the colour {name} is there twice")
        seen.add(name.lower())
        if image and not is_photo(image):
            errors.append(f"{label}: the photo of the colour {name} is missing")
        color = {"name": name}
        if image:
            color["image"] = image
        if c.get("soldOut") is True:
            color["soldOut"] = True
        colors.append(color)
    return colors


def is_photo(image):
    return bool(re.fullmatch(r"images/[^/]+", image)) and (ROOT / image).is_file()


items = []
for f in sorted(PRODUCTS.glob("*.json")):
    p = read(f)
    if p is None:
        continue
    with_photo = [x for x in [p, *(p.get("colors") or [])] if x.get("image") in moved]
    for x in with_photo:
        x["image"] = moved[x["image"]]
    if with_photo:
        f.write_text(json.dumps(p, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    name = (p.get("name") or "").strip()
    label = name or f.name
    price, image, category = p.get("price"), p.get("image") or "", (p.get("category") or "").strip()
    if not re.fullmatch(r"[A-Za-z0-9_-]+", f.stem):
        errors.append(f"{f.name}: file name may only have English letters, numbers and -")
    if not name:
        errors.append(f"{label}: name is missing")
    if isinstance(price, bool) or not isinstance(price, (int, float)) or price <= 0:
        errors.append(f"{label}: price is missing or wrong")
    if not category:
        errors.append(f"{label}: category is missing")
    if not is_photo(image):
        errors.append(f"{label}: photo is missing")
    item = {
        "id": f.stem, "category": category, "name": name,
        "nameEn": p.get("nameEn") or "", "price": price, "image": image,
    }
    pack_size = str(p.get("packSize") or "").strip()
    if pack_size:
        item["packSize"] = pack_size
    colors = read_colors(p, label)
    if colors:
        item["colors"] = colors
    if p.get("soldOut") is True:
        item["soldOut"] = True
    items.append((p.get("order") or 10**9, f.stem, item))

if errors:
    for e in errors:
        print(f"::error::{e}")
    sys.exit("Not published. Fix the products above and publish again.")

items.sort(key=lambda i: i[:2])
rows = ",\n".join("  " + json.dumps(i[2], ensure_ascii=False) for i in items)
(ROOT / "products.js").write_text(
    "// यह फ़ाइल अपने-आप बनती है (scripts/publish.py)। इसे हाथ से न बदलें।\n"
    "// सामान Pages CMS में या products/ फ़ोल्डर में बदलें।\n"
    f"window.CATEGORIES = {json.dumps(categories, ensure_ascii=False)};\n"
    f"window.PRODUCTS = [\n{rows}\n];\n",
    encoding="utf-8",
)
print(f"{len(items)} products ready")
