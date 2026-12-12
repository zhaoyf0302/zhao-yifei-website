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


def nearest_opaque(rgb, alpha, edge):
    y, x = np.where(edge)
    inside = minimum(alpha, 5) == 255
    colors = rgb[y, x].copy()
    found = np.zeros(len(y), dtype=bool)
    offsets = sorted(
        ((dy, dx) for dy in range(-8, 9) for dx in range(-8, 9)),
        key=lambda pair: sum(component * component for component in pair),
    )
    for dy, dx in offsets:
        if np.all(found):
            break
        yy = np.clip(y + dy, 0, inside.shape[0] - 1)
        xx = np.clip(x + dx, 0, inside.shape[1] - 1)
        match = inside[yy, xx] & ~found
        colors[match] = rgb[yy[match], xx[match]]
        found[match] = True
    return colors, found


def refine(before):
    alpha = before[:, :, 3]
    rgb = before[:, :, :3]
    edge = (alpha > 0) & (minimum(alpha, 7) < 255)

    cut = np.where(alpha < ALPHA_FLOOR, 0, alpha).astype(np.uint8)
    choked = Image.fromarray(cut).filter(ImageFilter.MinFilter(3))
    softened = as_alpha(choked.filter(ImageFilter.GaussianBlur(.5)))
    softened = np.minimum(softened, alpha)
    softened = np.where(softened < ALPHA_FLOOR, 0, softened)

    edge_rgb = rgb[edge].astype(np.float32)
    nearby, found = nearest_opaque(rgb, alpha, edge)
    green_excess = np.maximum(edge_rgb[:, 1] - np.maximum(edge_rgb[:, 0], edge_rgb[:, 2]), 0)
    mix = (.28 * (1 - alpha[edge] / 255) + .44 * np.clip(green_excess / 36, 0, 1)) * found
    edge_rgb = edge_rgb * (1 - mix[:, None]) + nearby * mix[:, None]
    edge_rgb[:, 1] = np.minimum(edge_rgb[:, 1], np.maximum(edge_rgb[:, 0], edge_rgb[:, 2]))

    result = before.copy()
    result[:, :, :3][edge] = np.rint(edge_rgb).astype(np.uint8)
    result[:, :, 3][edge] = softened[edge]

    assert np.array_equal(result[~edge], before[~edge]), "Unexpected edit outside the original edge band"
    return result, edge


def edge_stats(pixels, edge):
    alpha = pixels[:, :, 3]
    rgb = pixels[:, :, :3].astype(np.int16)
    green = rgb[:, :, 1] > np.maximum(rgb[:, :, 0], rgb[:, :, 2]) + 5
    return {
        "low": np.count_nonzero(edge & (alpha > 0) & (alpha < ALPHA_FLOOR)),
        "soft": np.count_nonzero(edge & (alpha > 0) & (alpha < 255)),
        "green": np.count_nonzero(edge & (alpha > 0) & green),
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
    print("角度｜尺寸｜低透明度像素（前→后）｜半透明边缘（前→后）｜溢绿边缘（前→后）｜边缘外变化")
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
        Image.fromarray(after).save(destination, optimize=True, **save_options)
        encoded[pose] = "data:image/png;base64," + base64.b64encode(destination.read_bytes()).decode("ascii")
        old, new = edge_stats(before, edge), edge_stats(after, edge)
        assert before.shape == after.shape
        height, width = after.shape[:2]
        print(f"{pose}｜{width}×{height}｜{old['low']}→{new['low']}｜{old['soft']}→{new['soft']}｜"
              f"{old['green']}→{new['green']}｜0")

    bundle = directory / "local-textures.js"
    bundle.write_text("// Generated by scripts/refine-avatar-edges.py for file:// previews.\n"
                      f"window.ClayAvatarLocalTextures = {json.dumps(encoded, indent=2)};\n")


if __name__ == "__main__":
    main()
