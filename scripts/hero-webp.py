"""hero.py natijasini (PNG) saytga mos WebP ga aylantiradi: python scripts/hero-webp.py <papka>"""
import sys
from pathlib import Path
from PIL import Image
out = Path(__file__).resolve().parent.parent / "public" / "media" / "editorial"
out.mkdir(parents=True, exist_ok=True)
for file in sorted(Path(sys.argv[1]).glob("*.png")):
    Image.open(file).convert("RGB").save(out / (file.stem + ".webp"), quality=86, method=6)
