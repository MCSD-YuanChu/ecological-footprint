#!/usr/bin/env python3
"""Build the classroom animation derived from assets/ecological-footprint-diagram.png.

Every scene reuses the original diagram pixels (lightly scaled), adds a soft
spotlight on one label box and puts its verbatim definition in a caption band
below the picture, so no original text is covered or redrawn.

    cd calculator && python3 tools/build_footprint_animation.py [--contact-sheet [PATH]]

Dependencies: Python 3 standard library and Pillow with WebP support.
"""

import argparse
import glob
import hashlib
import os
import sys
import tempfile

from PIL import Image, ImageDraw, ImageFilter, ImageFont, features

CALCULATOR_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS_DIR = os.path.join(CALCULATOR_DIR, "assets")
SOURCE_PATH = os.path.join(ASSETS_DIR, "ecological-footprint-diagram.png")
SOURCE_SHA256 = "2379eb0fd2243c3e1860665de07452b02fbab3d59cb812f47b361a39f3cc4ea7"
SOURCE_SIZE = (1536, 1024)
ANIMATION_PATH = os.path.join(ASSETS_DIR, "ecological-footprint-diagram-animation.webp")
POSTER_PATH = os.path.join(ASSETS_DIR, "ecological-footprint-diagram-animation-poster.png")
CONTACT_SHEET_NAME = "ef-animation-contact-sheet.png"

CANVAS_SIZE = (1536, 1024)
IMAGE_SCALE = 1260 / 1536
IMAGE_RECT = (138, 14, 138 + 1260, 14 + 840)
IMAGE_CORNER_RADIUS = 20
BAND_TOP = 864
BAND_RECT = (36, 874, 1500, 1010)

PAPER = (0xF7, 0xFA, 0xF8)
FOREST = (0x1B, 0x7A, 0x50)
INK = (0x1F, 0x2D, 0x27)
MUTED = (0x4F, 0x66, 0x5A)
HAIRLINE = (0xCF, 0xE3, 0xD7)
MINT = (0xE4, 0xF2, 0xEA)
WHITE = (0xFF, 0xFF, 0xFF)
DIM_TINT = (0x10, 0x30, 0x22)
DIM_STRENGTH = 0.28

OVERVIEW_HOLD_MS = 2600
CATEGORY_HOLD_MS = 2400
ENDING_HOLD_MS = 3400
TRANSITION_FRAMES = 8
TRANSITION_FRAME_MS = 60
WEBP_QUALITY = 82
WEBP_METHOD = 6
MAX_ANIMATION_BYTES = 10 * 1024 * 1024
MIN_TOTAL_MS = 15000
MAX_TOTAL_MS = 25000
MIN_FRAMES = 20
MIN_CATEGORY_HOLD_MS = 2000

OVERVIEW_TITLE = "生态足迹的六类组成"
OVERVIEW_DISCLAIMER = "示意图·区域大小不代表比例·不是你的可核算足迹"
ENDING_TAG = "教材思考题"
ENDING_QUESTION = "为什么食用牛肉会比食用蔬菜产生的生态足迹要大？"
ENDING_HINT = "提示：顺着食物链往回想，牛长出1千克肉要吃掉多少植物，这些植物又占用了图中哪几类土地？"

# `definition` is split only where the caption band breaks lines; the joined text is the
# verbatim wording of the label box. Geometry is in source-image pixels: `box` is the
# label box and `pointer` is the leader line ending at the dot on the illustrated land.
CATEGORIES = [
    {
        "name": "建设用地",
        "definition": ("表示交通设施、住房、工业建筑物、水电库区等", "人类基础设施所占用的土地面积。"),
        "box": (42, 107, 410, 323),
        "pointer": [(325, 323), (325, 442)],
    },
    {
        "name": "碳足迹",
        "definition": ("表示扣除海洋对碳的吸收量之后，", "吸收化石燃料排放的二氧化碳等所需的森林面积。"),
        "box": (458, 38, 874, 224),
        "pointer": [(673, 224), (673, 291), (745, 324)],
    },
    {
        "name": "林地",
        "definition": ("表示生产木材、纸浆、薪柴等林木产品所需的林地面积。",),
        "box": (1078, 17, 1475, 192),
        "pointer": [(1227, 192), (1227, 312)],
    },
    {
        "name": "草地",
        "definition": ("表示生产肉、奶、毛、皮等畜牧产品所需的草地面积。",),
        "box": (1094, 613, 1484, 749),
        "pointer": [(1136, 613), (1136, 501)],
    },
    {
        "name": "耕地",
        "definition": ("表示用来种植人类消费的作物、油料、橡胶以及", "生产牲畜饲料等农产品所需的农田面积。"),
        "box": (758, 766, 1139, 969),
        "pointer": [(820, 766), (820, 595)],
    },
    {
        "name": "渔业用地",
        "definition": ("表示支持水产品生产所需的水域面积。",),
        "box": (318, 873, 696, 1002),
        "pointer": [(366, 873), (366, 775)],
    },
]

SPOT_BOX_PADDING = 14
SPOT_CORRIDOR_WIDTH = 22
SPOT_ANCHOR_RADIUS = 84
SPOT_FEATHER = 9
RING_PADDING = 10

FONT_FAMILY = "Noto Sans CJK SC"
FONT_DIRS = [
    os.environ.get("FOOTPRINT_FONT_DIR", ""),
    os.path.expanduser("~/.local/share/fonts"),
    os.path.expanduser("~/.fonts"),
    "/usr/local/share/fonts",
    "/usr/share/fonts",
]


def sha256_of(path):
    digest = hashlib.sha256()
    with open(path, "rb") as handle:
        for chunk in iter(lambda: handle.read(1 << 20), b""):
            digest.update(chunk)
    return digest.hexdigest()


def load_source():
    actual = sha256_of(SOURCE_PATH)
    if actual != SOURCE_SHA256:
        sys.exit(
            "source diagram changed (sha256 %s, expected %s); "
            "re-measure the label geometry before rebuilding" % (actual, SOURCE_SHA256)
        )
    with Image.open(SOURCE_PATH) as source:
        image = source.convert("RGB")
    if image.size != SOURCE_SIZE:
        sys.exit("unexpected source size %s" % (image.size,))
    return image


_font_files = {}
_font_cache = {}


def font_file(style):
    if style in _font_files:
        return _font_files[style]
    for directory in FONT_DIRS:
        if not directory or not os.path.isdir(directory):
            continue
        pattern = os.path.join(directory, "**", "NotoSansCJK*")
        for path in sorted(glob.glob(pattern, recursive=True)):
            for index in range(16):
                try:
                    face = ImageFont.truetype(path, 12, index=index)
                except OSError:
                    break
                if face.getname() == (FONT_FAMILY, style):
                    _font_files[style] = (path, index)
                    return _font_files[style]
    sys.exit("font %s %s not found; set FOOTPRINT_FONT_DIR" % (FONT_FAMILY, style))


def font(style, size):
    key = (style, size)
    if key not in _font_cache:
        path, index = font_file(style)
        _font_cache[key] = ImageFont.truetype(path, size, index=index)
    return _font_cache[key]


def text_width(face, text):
    left, _, right, _ = face.getbbox(text)
    return right - left


def to_canvas(point):
    x, y = point
    return (IMAGE_RECT[0] + x * IMAGE_SCALE, IMAGE_RECT[1] + y * IMAGE_SCALE)


def canvas_box(box, padding):
    left, top = to_canvas((box[0] - padding, box[1] - padding))
    right, bottom = to_canvas((box[2] + padding, box[3] + padding))
    return (left, top, right, bottom)


def rounded_mask(size, radius):
    mask = Image.new("L", size, 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, size[0] - 1, size[1] - 1), radius, fill=255)
    return mask


def blank_stage():
    stage = Image.new("RGB", CANVAS_SIZE, PAPER)
    shadow = Image.new("L", CANVAS_SIZE, 0)
    shadow_draw = ImageDraw.Draw(shadow)
    left, top, right, bottom = IMAGE_RECT
    shadow_draw.rounded_rectangle((left, top + 4, right, bottom + 4), IMAGE_CORNER_RADIUS, fill=46)
    shadow_draw.rounded_rectangle(BAND_RECT[:1] + (BAND_RECT[1] + 3,) + BAND_RECT[2:3] + (BAND_RECT[3] + 3,), 18, fill=34)
    shadow = shadow.filter(ImageFilter.GaussianBlur(8))
    stage.paste(Image.new("RGB", CANVAS_SIZE, (0x9D, 0xB8, 0xAA)), (0, 0), shadow)
    draw = ImageDraw.Draw(stage)
    draw.rounded_rectangle(BAND_RECT, 18, fill=WHITE, outline=HAIRLINE, width=2)
    return stage


def spotlight_mask(category):
    mask = Image.new("L", CANVAS_SIZE, 0)
    draw = ImageDraw.Draw(mask)
    radius = 24 * IMAGE_SCALE
    draw.rounded_rectangle(canvas_box(category["box"], SPOT_BOX_PADDING), radius, fill=255)
    pointer = [to_canvas(point) for point in category["pointer"]]
    draw.line(pointer, fill=255, width=round(SPOT_CORRIDOR_WIDTH * IMAGE_SCALE), joint="curve")
    anchor_x, anchor_y = pointer[-1]
    anchor_radius = SPOT_ANCHOR_RADIUS * IMAGE_SCALE
    draw.ellipse((anchor_x - anchor_radius, anchor_y - anchor_radius, anchor_x + anchor_radius, anchor_y + anchor_radius), fill=255)
    return mask.filter(ImageFilter.GaussianBlur(SPOT_FEATHER))


def focus_ring_overlay(category):
    overlay = Image.new("RGBA", CANVAS_SIZE, (0, 0, 0, 0))
    halo = Image.new("L", CANVAS_SIZE, 0)
    halo_draw = ImageDraw.Draw(halo)
    ring_box = canvas_box(category["box"], RING_PADDING)
    ring_radius = 26 * IMAGE_SCALE
    halo_draw.rounded_rectangle(ring_box, ring_radius, outline=210, width=12)
    anchor_x, anchor_y = to_canvas(category["pointer"][-1])
    dot_radius = 22
    dot_box = (anchor_x - dot_radius, anchor_y - dot_radius, anchor_x + dot_radius, anchor_y + dot_radius)
    halo_draw.ellipse(dot_box, outline=120, width=8)
    halo = halo.filter(ImageFilter.GaussianBlur(5))
    overlay.paste(Image.new("RGBA", CANVAS_SIZE, WHITE + (255,)), (0, 0), halo)
    draw = ImageDraw.Draw(overlay)
    draw.rounded_rectangle(ring_box, ring_radius, outline=FOREST + (235,), width=4)
    draw.ellipse(dot_box, outline=FOREST + (220,), width=3)
    return overlay


def compose_stage(blank, picture, dimmed, category):
    stage = blank.copy()
    width = IMAGE_RECT[2] - IMAGE_RECT[0]
    height = IMAGE_RECT[3] - IMAGE_RECT[1]
    if category is None:
        content = picture
    else:
        mask = spotlight_mask(category).crop(IMAGE_RECT)
        content = Image.composite(picture, dimmed, mask)
    stage.paste(content, IMAGE_RECT[:2], rounded_mask((width, height), IMAGE_CORNER_RADIUS))
    draw = ImageDraw.Draw(stage)
    draw.rounded_rectangle(
        (IMAGE_RECT[0] - 1, IMAGE_RECT[1] - 1, IMAGE_RECT[2], IMAGE_RECT[3]),
        IMAGE_CORNER_RADIUS, outline=HAIRLINE, width=2,
    )
    if category is not None:
        stage = Image.alpha_composite(stage.convert("RGBA"), focus_ring_overlay(category)).convert("RGB")
    return stage


def draw_pill(draw, left, center_y, text, face, fill, color, pad_x, pad_y):
    width = text_width(face, text)
    ascent, descent = face.getmetrics()
    height = ascent + descent
    box = (left, center_y - height / 2 - pad_y, left + width + 2 * pad_x, center_y + height / 2 + pad_y)
    draw.rounded_rectangle(box, (box[3] - box[1]) / 2, fill=fill)
    draw.text((left + pad_x, center_y), text, font=face, fill=color, anchor="lm")
    return box[2]


def draw_overview_caption(draw):
    center_x = (BAND_RECT[0] + BAND_RECT[2]) / 2
    draw.text((center_x, 918), OVERVIEW_TITLE, font=font("Bold", 46), fill=FOREST, anchor="mm")
    face = font("Medium", 27)
    pill_width = text_width(face, OVERVIEW_DISCLAIMER) + 2 * 22
    draw_pill(draw, center_x - pill_width / 2, 973, OVERVIEW_DISCLAIMER, face, MINT, MUTED, 22, 5)


def draw_category_caption(draw, number, category):
    center_y = (BAND_RECT[1] + BAND_RECT[3]) / 2
    draw.rounded_rectangle((BAND_RECT[0] + 16, BAND_RECT[1] + 22, BAND_RECT[0] + 24, BAND_RECT[3] - 22), 4, fill=FOREST)
    badge_right = draw_pill(draw, BAND_RECT[0] + 44, center_y, "%d/%d" % (number, len(CATEGORIES)), font("Bold", 28), FOREST, WHITE, 16, 6)
    draw.text((badge_right + 18, center_y), category["name"], font=font("Bold", 44), fill=FOREST, anchor="lm")
    divider_x = 430
    draw.line((divider_x, BAND_RECT[1] + 24, divider_x, BAND_RECT[3] - 24), fill=HAIRLINE, width=2)
    face = font("Regular", 31)
    text_left = divider_x + 30
    lines = category["definition"]
    max_width = BAND_RECT[2] - 32 - text_left
    if any(text_width(face, line) > max_width for line in lines):
        sys.exit("caption for %s overflows the band" % category["name"])
    line_height = 46
    first_y = center_y - (len(lines) - 1) * line_height / 2
    for index, line in enumerate(lines):
        draw.text((text_left, first_y + index * line_height), line, font=face, fill=INK, anchor="lm")


def draw_ending_caption(draw):
    question_face = font("Bold", 38)
    tag_face = font("Bold", 24)
    tag_width = text_width(tag_face, ENDING_TAG) + 2 * 14
    group_width = tag_width + 18 + text_width(question_face, ENDING_QUESTION)
    left = (BAND_RECT[0] + BAND_RECT[2] - group_width) / 2
    tag_right = draw_pill(draw, left, 916, ENDING_TAG, tag_face, FOREST, WHITE, 14, 5)
    draw.text((tag_right + 18, 916), ENDING_QUESTION, font=question_face, fill=INK, anchor="lm")
    center_x = (BAND_RECT[0] + BAND_RECT[2]) / 2
    draw.text((center_x, 970), ENDING_HINT, font=font("Regular", 27), fill=MUTED, anchor="mm")


def caption_band(blank, scene):
    band = blank.crop((0, BAND_TOP, CANVAS_SIZE[0], CANVAS_SIZE[1]))
    canvas = Image.new("RGB", CANVAS_SIZE, PAPER)
    canvas.paste(band, (0, BAND_TOP))
    draw = ImageDraw.Draw(canvas)
    if scene["kind"] == "overview":
        draw_overview_caption(draw)
    elif scene["kind"] == "category":
        draw_category_caption(draw, scene["number"], scene["category"])
    else:
        draw_ending_caption(draw)
    return canvas.crop((0, BAND_TOP, CANVAS_SIZE[0], CANVAS_SIZE[1]))


def build_scenes():
    scenes = [{"kind": "overview", "label": "总览", "category": None, "hold": OVERVIEW_HOLD_MS}]
    for number, category in enumerate(CATEGORIES, start=1):
        scenes.append({
            "kind": "category", "label": "%d/6 %s" % (number, category["name"]),
            "number": number, "category": category, "hold": CATEGORY_HOLD_MS,
        })
    scenes.append({"kind": "ending", "label": "结尾提问", "category": None, "hold": ENDING_HOLD_MS})
    return scenes


def ease_in_out(t):
    return t * t * (3 - 2 * t)


def with_band(stage, band):
    frame = stage.copy()
    frame.paste(band, (0, BAND_TOP))
    return frame


def render_frames(source):
    width = IMAGE_RECT[2] - IMAGE_RECT[0]
    height = IMAGE_RECT[3] - IMAGE_RECT[1]
    picture = source.resize((width, height), Image.LANCZOS)
    dimmed = Image.blend(picture, Image.new("RGB", picture.size, DIM_TINT), DIM_STRENGTH)
    blank = blank_stage()
    blank_band = blank.crop((0, BAND_TOP, CANVAS_SIZE[0], CANVAS_SIZE[1]))
    scenes = build_scenes()
    stages = [compose_stage(blank, picture, dimmed, scene["category"]) for scene in scenes]
    bands = [caption_band(blank, scene) for scene in scenes]

    frames, durations = [], []
    for index, scene in enumerate(scenes):
        following = (index + 1) % len(scenes)
        frames.append(with_band(stages[index], bands[index]))
        durations.append(scene["hold"])
        for step in range(1, TRANSITION_FRAMES + 1):
            progress = ease_in_out(step / (TRANSITION_FRAMES + 1))
            stage = Image.blend(stages[index], stages[following], progress)
            if progress < 0.5:
                band = Image.blend(blank_band, bands[index], 1 - 2 * progress)
            else:
                band = Image.blend(blank_band, bands[following], 2 * progress - 1)
            frames.append(with_band(stage, band))
            durations.append(TRANSITION_FRAME_MS)
    return scenes, frames, durations


def save_outputs(frames, durations):
    frames[0].save(POSTER_PATH, format="PNG", optimize=True)
    frames[0].save(
        ANIMATION_PATH, format="WEBP", save_all=True, append_images=frames[1:],
        duration=durations, loop=0, lossless=False, quality=WEBP_QUALITY,
        method=WEBP_METHOD, minimize_size=True, allow_mixed=False,
    )


def decoded_frames(path):
    with Image.open(path) as animation:
        for index in range(animation.n_frames):
            animation.seek(index)
            animation.load()
            yield index, animation.info.get("duration", 0), animation.convert("RGB")


def verify_outputs(scenes):
    with Image.open(ANIMATION_PATH) as animation:
        assert animation.format == "WEBP", animation.format
        assert animation.is_animated, "animation is not animated"
        assert animation.size == CANVAS_SIZE, animation.size
        frame_count = animation.n_frames
    durations = [duration for _, duration, _ in decoded_frames(ANIMATION_PATH)]
    total_ms = sum(durations)
    holds = [duration for duration in durations if duration >= MIN_CATEGORY_HOLD_MS]
    byte_size = os.path.getsize(ANIMATION_PATH)
    assert frame_count >= MIN_FRAMES, frame_count
    assert MIN_TOTAL_MS <= total_ms <= MAX_TOTAL_MS, total_ms
    assert len(holds) == len(scenes), holds
    assert byte_size <= MAX_ANIMATION_BYTES, byte_size
    with Image.open(POSTER_PATH) as poster:
        assert poster.size == CANVAS_SIZE, poster.size
    return {
        "animation": os.path.relpath(ANIMATION_PATH, CALCULATOR_DIR),
        "bytes": byte_size,
        "sha256": sha256_of(ANIMATION_PATH),
        "frames": frame_count,
        "total_ms": total_ms,
        "hold_ms": holds,
        "size": "%dx%d" % CANVAS_SIZE,
        "poster": os.path.relpath(POSTER_PATH, CALCULATOR_DIR),
        "poster_bytes": os.path.getsize(POSTER_PATH),
        "poster_sha256": sha256_of(POSTER_PATH),
    }


def write_contact_sheet(path, scenes):
    holds = [frame for _, duration, frame in decoded_frames(ANIMATION_PATH) if duration >= MIN_CATEGORY_HOLD_MS]
    columns, cell_width = 2, CANVAS_SIZE[0] // 2
    cell_height = CANVAS_SIZE[1] // 2
    label_height, gap = 44, 12
    rows = -(-len(holds) // columns)
    sheet = Image.new(
        "RGB",
        (columns * cell_width + (columns + 1) * gap, rows * (cell_height + label_height) + (rows + 1) * gap),
        WHITE,
    )
    draw = ImageDraw.Draw(sheet)
    for index, (frame, scene) in enumerate(zip(holds, scenes)):
        left = gap + (index % columns) * (cell_width + gap)
        top = gap + (index // columns) * (cell_height + label_height + gap)
        draw.text((left, top + label_height / 2), "%d. %s" % (index + 1, scene["label"]), font=font("Bold", 26), fill=INK, anchor="lm")
        sheet.paste(frame.resize((cell_width, cell_height), Image.LANCZOS), (left, top + label_height))
    sheet.save(path, format="PNG", optimize=True)
    return path


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument(
        "--contact-sheet", nargs="?", metavar="PATH",
        const=os.path.join(tempfile.gettempdir(), CONTACT_SHEET_NAME),
        help="also write one cell per scene for visual review (default: %(const)s)",
    )
    args = parser.parse_args()
    if not features.check("webp_anim"):
        sys.exit("Pillow was built without animated WebP support")

    scenes, frames, durations = render_frames(load_source())
    save_outputs(frames, durations)
    report = verify_outputs(scenes)
    if args.contact_sheet:
        report["contact_sheet"] = write_contact_sheet(args.contact_sheet, scenes)
    for key, value in report.items():
        print("%s: %s" % (key, value))


if __name__ == "__main__":
    main()
