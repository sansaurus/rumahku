"""Procedural paper textures (1080x1920) with subtle grain and vignette. Original, no third-party assets."""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from pathlib import Path

W, H = 1080, 1920
OUT = Path(__file__).resolve().parent.parent / "public" / "textures"
OUT.mkdir(parents=True, exist_ok=True)
rng = np.random.default_rng(7)


def base(color, grain=7.0, fibers=0):
    img = np.ones((H, W, 3), np.float32) * np.array(color, np.float32)
    # low-frequency blotches (paper unevenness)
    lo = rng.normal(0, 1, (H // 48 + 1, W // 48 + 1)).astype(np.float32)
    lo = np.array(Image.fromarray(((lo - lo.min()) / np.ptp(lo) * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC), np.float32) / 255 - 0.5
    img += lo[..., None] * 10
    # fine grain
    img += rng.normal(0, grain, (H, W, 1)).astype(np.float32)
    if fibers:
        layer = Image.new("L", (W, H), 0)
        d = ImageDraw.Draw(layer)
        for _ in range(fibers):
            x, y = rng.uniform(0, W), rng.uniform(0, H)
            a, l = rng.uniform(0, np.pi), rng.uniform(6, 26)
            d.line([(x, y), (x + np.cos(a) * l, y + np.sin(a) * l)], fill=int(rng.uniform(40, 110)), width=1)
        f = np.array(layer.filter(ImageFilter.GaussianBlur(0.6)), np.float32) / 255
        img -= f[..., None] * 38
        # flecks
        for _ in range(fibers // 6):
            x, y = int(rng.uniform(0, W - 3)), int(rng.uniform(0, H - 3))
            img[y:y + 2, x:x + 2] -= rng.uniform(25, 60)
    return img


def vignette(img, strength=0.22):
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    r = np.sqrt(((xx - W / 2) / (W / 2)) ** 2 + ((yy - H / 2) / (H / 2)) ** 2)
    v = 1 - strength * np.clip(r - 0.55, 0, None) ** 1.6
    return img * v[..., None]


def lines(img, color, step, alpha, horizontal=True, vertical=False, major=0, offset_y=0, width=2):
    over = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(over)
    def jitter():
        return rng.uniform(-0.6, 0.6)
    if horizontal:
        for i, y in enumerate(range(offset_y, H, step)):
            a = alpha * (1.7 if major and i % major == 0 else 1)
            d.line([(0, y + jitter()), (W, y + jitter())], fill=(*color, int(min(255, a))), width=width)
    if vertical:
        for i, x in enumerate(range(0, W, step)):
            a = alpha * (1.7 if major and i % major == 0 else 1)
            d.line([(x + jitter(), 0), (x + jitter(), H)], fill=(*color, int(min(255, a))), width=width)
    over = over.filter(ImageFilter.GaussianBlur(0.5))
    o = np.array(over, np.float32)
    al = o[..., 3:4] / 255
    return img * (1 - al) + o[..., :3] * al


def save(img, name):
    Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).save(OUT / name, quality=90)
    print("wrote", name)


# cream notebook: ruled lines + red margin
img = base((246, 240, 225))
img = lines(img, (128, 160, 205), 64, 95, offset_y=300)
over = np.zeros_like(img); img[:, 126:129] = img[:, 126:129] * 0.4 + np.array((222, 110, 100)) * 0.6
save(vignette(img), "notebook.jpg")

# graph paper (warm cream)
img = base((243, 238, 224))
img = lines(img, (150, 170, 190), 45, 70, vertical=True, major=4)
save(vignette(img), "graph.jpg")

# recycled beige (kraft-ish with fibers)
img = base((226, 211, 184), grain=9, fibers=2600)
save(vignette(img, 0.3), "recycled.jpg")

# pastel blue with faint grid
img = base((214, 228, 238))
img = lines(img, (150, 180, 205), 45, 60, vertical=True, major=4)
save(vignette(img), "blue.jpg")

# soft peach / muted orange with grid
img = base((246, 214, 190))
img = lines(img, (215, 160, 130), 45, 60, vertical=True, major=4)
save(vignette(img), "peach.jpg")

# sage (brand) grid for the app-intro
img = base((219, 230, 218))
img = lines(img, (150, 180, 155), 45, 60, vertical=True, major=4)
save(vignette(img), "sage.jpg")
