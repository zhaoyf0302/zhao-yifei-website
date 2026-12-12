"""Rebuild the avatar PNG poses from the original JPGs and silhouette atlas."""
import argparse
import base64
import io
import json
import re
import shutil
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

ALPHA_FLOOR = 40


def as_alpha(image):
    return np.asarray(image, dtype=np.uint8)


def minimum(alpha, size):
    return as_alpha(Image.fromarray(alpha).filter(ImageFilter.MinFilter(size)))


def original_pose(directory, pose, tile):
    with Image.open(directory / f"{pose}.jpg") as source:
        rgb = np.asarray(source.convert("RGB"))
        profile = source.info.get("icc_profile")
    size = (rgb.shape[1], rgb.shape[0])
    distance = np.asarray(tile.resize(size, Image.Resampling.BILINEAR), dtype=np.float32) / 255
    position = np.clip((distance - .481) / (.519 - .481), 0, 1)
    alpha = np.uint8(np.rint(255 * position * position * (3 - 2 * position)))
    return np.dstack((rgb, alpha)), profile


def nearest_color(rgb, valid, y, x):
    colors = rgb[y, x].astype(np.float32)
    found = np.zeros(len(y), dtype=bool)
    offsets = sorted(
        ((dy, dx) for dy in range(-8, 9) for dx in range(-8, 9)),
        key=lambda pair: sum(component * component for component in pair),
    )
    for dy, dx in offsets:
        if np.all(found):
            break
        yy = np.clip(y + dy, 0, valid.shape[0] - 1)
        xx = np.clip(x + dx, 0, valid.shape[1] - 1)
        match = valid[yy, xx] & ~found
        colors[match] = rgb[yy[match], xx[match]]
        found[match] = True
    return colors, found


def green_axis(colors):
    return colors[..., 1] - .5 * (colors[..., 0] + colors[..., 2])


def rim_reference(rgb, alpha, edge):
    y, x = np.where(edge)
    foreground, has_foreground = nearest_color(rgb, minimum(alpha, 5) == 255, y, x)
    background, has_background = nearest_color(rgb, minimum(255 - alpha, 5) == 255, y, x)
    return foreground, background, has_foreground & has_background


def remove_backdrop(colors, foreground, background, supported):
    # Compare chroma independently of brightness so olive spill is found even when R > G.
    difference = background - foreground
    chroma_direction = difference - difference.mean(axis=1, keepdims=True)
    relative = colors - foreground
    chroma_relative = relative - relative.mean(axis=1, keepdims=True)
    energy = np.sum(chroma_direction * chroma_direction, axis=1)
    projection = np.sum(chroma_relative * chroma_direction, axis=1) / np.maximum(energy, 1)
    spill = np.clip(projection, 0, .86)

    residual = np.linalg.norm(chroma_relative - spill[:, None] * chroma_direction, axis=1)
    backdrop_green = green_axis(background) - green_axis(foreground)
    extra_green = green_axis(colors) - green_axis(foreground)
    backdrop_match = np.clip((23 - residual) / 17, 0, 1)
    green_match = np.clip((extra_green - 2) / 6, 0, 1)
    confidence = supported & (backdrop_green > 7) & (energy > 42)

    cleanup = spill * backdrop_match * green_match * confidence
    neutral = colors - difference * cleanup[:, None]

    # A small residual green correction is applied only where the original has overt spill.
    green_excess = np.maximum(neutral[:, 1] - np.maximum(neutral[:, 0], neutral[:, 2]), 0)
    balanced_green = .45 * neutral[:, 0] + .55 * neutral[:, 2]
    chroma_cap = np.maximum(neutral[:, 0], neutral[:, 2])
    despill = np.clip(green_excess / 25, 0, 1)
    neutral[:, 1] = np.minimum(neutral[:, 1] * (1 - despill) + balanced_green * despill, chroma_cap)
    return np.clip(neutral, 0, 255)


def refine(before):
    alpha = before[:, :, 3]
    rgb = before[:, :, :3]
    edge = (alpha > 0) & (minimum(alpha, 7) < 255)

    cut = np.where(alpha < ALPHA_FLOOR, 0, alpha).astype(np.uint8)
    choked = Image.fromarray(cut).filter(ImageFilter.MinFilter(3))
    softened = as_alpha(choked.filter(ImageFilter.GaussianBlur(.8)))
    softened = np.minimum(softened, alpha)
    softened = np.where(softened < ALPHA_FLOOR, 0, softened)

    foreground, background, supported = rim_reference(rgb, alpha, edge)
    result = before.copy()
    colors = rgb[edge].astype(np.float32)
    result[:, :, :3][edge] = np.rint(remove_backdrop(colors, foreground, background, supported)).astype(np.uint8)
    result[:, :, 3][edge] = softened[edge]

    assert np.array_equal(result[~edge], before[~edge]), "Unexpected edit outside the original edge band"
    return result, edge


def edge_stats(pixels, edge, foreground, background, supported):
    alpha = pixels[:, :, 3][edge]
    rgb = pixels[:, :, :3][edge].astype(np.float32)
    tinted = supported & (green_axis(background) - green_axis(foreground) > 7)
    olive = tinted & (green_axis(rgb) - green_axis(foreground) > 5)
    green = rgb[:, 1] > np.maximum(rgb[:, 0], rgb[:, 2]) + 5
    return {
        "low": np.count_nonzero((alpha > 0) & (alpha < ALPHA_FLOOR)),
        "soft": np.count_nonzero((alpha > 0) & (alpha < 255)),
        "green": np.count_nonzero((alpha > 0) & green),
        "olive": np.count_nonzero((alpha > 0) & olive),
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", nargs="?", type=Path,
                        default=Path(__file__).resolve().parents[1] / "assets/avatar/original-eyes")
    directory = parser.parse_args().directory
    script = (directory / "pose-mesh.js").read_text()
    mesh = json.loads(re.search(r"window\.ClayAvatarMeshes = (\{.*\});\s*$", script, flags=re.S)[1])
    mask_data = base64.b64decode(mesh["mask"].split(",", 1)[1])
    atlas = Image.open(io.BytesIO(mask_data)).convert("L")
    columns, rows = mesh.get("maskGrid", (3, 2))
    tile_w, tile_h = atlas.width // columns, atlas.height // rows
    encoded = {}
    print("角度｜尺寸｜低透明度像素（前→后）｜半透明边缘（前→后）｜溢绿边缘（前→后）｜偏橄榄色边缘（上版→本版）｜边缘外变化")
    for index, pose in enumerate(mesh["maskPoses"]):
        left = (index % columns) * tile_w
        top = (index // columns) * tile_h
        tile = atlas.crop((left, top, left + tile_w, top + tile_h))
        destination = directory / f"{pose}.png"
        backup = directory / f"{pose}_backup.png"
        original, profile = original_pose(directory, pose, tile)
        save_options = {"icc_profile": profile} if profile else {}
        if not backup.exists():
            if not destination.exists():
                Image.fromarray(original).save(destination, **save_options)
            shutil.copy2(destination, backup)
        with Image.open(backup) as source:
            before = np.asarray(source.convert("RGBA"))
        if not np.array_equal(before, original):
            raise ValueError(f"{backup.name} differs from the source portrait; backup left intact")
        after, edge = refine(before)
        with Image.open(destination) as source:
            previous = np.asarray(source.convert("RGBA"))
        Image.fromarray(after).save(destination, optimize=True, **save_options)
        encoded[pose] = "data:image/png;base64," + base64.b64encode(destination.read_bytes()).decode("ascii")
        refs = rim_reference(before[:, :, :3], before[:, :, 3], edge)
        old, prev, new = (edge_stats(pixels, edge, *refs) for pixels in (before, previous, after))
        assert before.shape == after.shape
        height, width = after.shape[:2]
        print(f"{pose}｜{width}×{height}｜{old['low']}→{new['low']}｜{old['soft']}→{new['soft']}｜"
              f"{old['green']}→{new['green']}｜{prev['olive']}→{new['olive']}｜0")

    bundle = directory / "local-textures.js"
    bundle.write_text("// Generated by scripts/refine-avatar-edges.py for file:// previews.\n"
                      f"window.ClayAvatarLocalTextures = {json.dumps(encoded, indent=2)};\n")
    print(f"成功处理 {len(encoded)} 个角度，透明 PNG 和离线贴图库均已更新。")


if __name__ == "__main__":
    main()
