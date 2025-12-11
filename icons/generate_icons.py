from pathlib import Path

from PIL import Image, ImageDraw, ImageFont


def pick_font(size: int) -> ImageFont.ImageFont:
    font_paths = [
        "C:/Windows/Fonts/segoeuib.ttf",
        "C:/Windows/Fonts/arialbd.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    ]
    for p in font_paths:
        path = Path(p)
        if path.exists():
            return ImageFont.truetype(str(path), size)
    return ImageFont.load_default()


def create_icon(size: int, bg, text="SC"):
    img = Image.new("RGBA", (size, size), bg)
    draw = ImageDraw.Draw(img)
    font = pick_font(int(size * 0.55))
    tw, th = draw.textsize(text, font=font)
    draw.text(((size - tw) / 2, (size - th) / 2 - 1), text, font=font, fill=(255, 255, 255))
    # accent dot
    r0, r1 = size * 0.72, size * 0.92
    draw.ellipse((r0, r0, r1, r1), fill=(74, 222, 128))
    return img


def main():
    icons_dir = Path(__file__).parent
    icons_dir.mkdir(exist_ok=True, parents=True)
    colors = {16: (37, 99, 235), 48: (30, 64, 175), 128: (17, 24, 39)}
    for size, bg in colors.items():
        img = create_icon(size, bg)
        out = icons_dir / f"icon{size}.png"
        img.save(out)
        print(f"generated {out}")


if __name__ == "__main__":
    main()


