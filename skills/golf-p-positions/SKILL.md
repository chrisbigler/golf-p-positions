---
name: golf-p-positions
description: Extract the ten golf swing checkpoints P1–P10 from a user-provided swing video, using numbered contact sheets and multimodal visual reasoning, then export consistent, sharpened, upscaled stills and a labeled swing collage. Use for requests to extract or share golf swing positions, not for swing coaching or generated swing imagery.
---

# Golf P-position extraction

Use this skill for a short video containing one complete golf swing. Preserve the actual captured body, club, camera angle and sequence. The agent selects frames visually; scripts do the deterministic processing. Do not use generative image tools, automatic swing segmentation, or 3D viewpoint reconstruction for this workflow. Pose estimation is used only by the optional plane-lines step (3b), never to select frames.

## Requirements

Python 3 with Pillow (`python -m pip install Pillow`), FFmpeg and FFprobe on PATH, and an agent that can inspect images. Run commands using the path to this skill's `scripts/swing.py`. Use a fresh working directory for each video; do not overwrite the source.

## 1. Decode and index

Run:

```sh
python scripts/swing.py prepare /path/to/swing.mp4 /path/to/workdir
```

The script probes the video, decodes the first video stream to lossless PNGs in presentation order (one per decoded frame), creates numbered contact sheets, and records frame indices and presentation timestamps where available in `manifest.json`. Frame numbering starts at 1. The original experiment was a 30 FPS, 58-frame clip. For long or multi-swing videos, request a trimmed single-swing clip or an explicit time range before proceeding; automatic segmentation is outside this skill.

## 2. Visually identify the P positions

Open the actual `contact_*.jpg` images using the available image-inspection capability. Do not merely read filenames or assume equal spacing between checkpoints. Follow the chronological motion of the golfer, hands and club. Use the definitions below; check adjacent original PNG frames at full resolution, especially near transition and impact. If uncertain, inspect a larger contact sheet or individual neighboring frames. Do not select positions using elapsed time alone. Do not invent a frame when the position is missing or obscured; disclose the limitation and ask for a better clip if necessary. A checkpoint may be approximate when it falls between recorded frames.

| Position | Visual checkpoint |
|---|---|
| P1 | Address, stable setup before takeaway |
| P2 | Club shaft approximately parallel to ground, backswing |
| P3 | Lead arm approximately parallel to ground, backswing |
| P4 | Top of backswing / transition |
| P5 | Lead arm approximately parallel to ground, downswing |
| P6 | Club shaft approximately parallel to ground, downswing |
| P7 | Impact, or closest captured frame to ball contact |
| P8 | Club shaft approximately parallel to ground, follow-through |
| P9 | Lead arm approximately parallel to ground, follow-through |
| P10 | Established finish |

The lead arm is the left arm for a right-handed golfer and right arm for a left-handed golfer. Perspective and occlusion may make exact angles ambiguous. Verify the swing phase as well as apparent alignment. Use visible club motion and ball movement for impact where possible. Select ten strictly increasing source frame indices, with P1 before P2 and so on. If the footage cannot support all ten, do not silently substitute misleading frames.

Write the selections as `selections.json` in the working directory, using the shape below (numbers are illustrative only, never reuse them without inspecting the current clip):

```json
{"P1":10,"P2":20,"P3":23,"P4":30,"P5":33,"P6":35,"P7":36,"P8":38,"P9":39,"P10":54}
```

## 3. Format, enhance and export

```sh
python scripts/swing.py export /path/to/workdir /path/to/workdir/selections.json /path/to/output
```

By default, preserve the entire source frame with identical dimensions across all positions. If the clip has unnecessary borders, choose a single crop in source pixels that works for every selected frame; supply `--crop left top right bottom`. Inspect all ten before applying it; do not cut off the club or body. Never independently zoom or move each frame unless the user explicitly requests it.

The script exports ten individual JPEGs (`P01.jpg`–`P10.jpg`) at 3× source/cropped width and height, using Lanczos resampling and moderate unsharp masking, matching the original enhancement approach. It creates a vertical two-column, five-row collage with only P1–P10 labels, minimal gutters, no header or descriptions. The collage keeps the common frame aspect ratio by default. For the original square-tile social layout, use `--square-grid` only after verifying that a common centered square crop retains important swing geometry. `--grid-tile-width 816` matches the original collage tile width. Upscaling increases pixel count (9× by default), not captured detail.

## 3b. Plane lines (optional, recommended)

Requires the extra packages in `requirements-lines.txt` (`python -m pip install -r requirements-lines.txt`). The pose model downloads once to `~/.cache/golf-p-positions/`.

```sh
python scripts/swing.py lines /path/to/output
```

The script measures P1 (address) only, then draws the identical lines on all ten frames, so the lines are a fixed reference that the swing moves against. Do not draw or adjust lines by hand. The view is detected automatically; override with `--view down-the-line` or `--view face-on` if it is wrong.

- Down-the-line: red = shaft plane (the club shaft at address, extended across the frame); yellow = shoulder plane (from the ball through the base of the neck, the midpoint of the two shoulders).
- Face-on: white vertical lines through the ball and the centre of the head at address.

It writes `plane-lines/P01.jpg`-`P10.jpg`, `plane-lines/P1-P10-plane-lines.jpg`, `plane-lines/P01-detection.jpg` and `plane-lines/lines.json` (every measured point, line angles and warnings).

Always open `P01-detection.jpg` and check that the cyan ring is on the ball, the magenta squares are on the shaft and the cyan dots are on the body. If the ball or shaft is wrong or not found, re-run into a fresh output copy with manual points in `P01.jpg` pixels: `--ball X Y` and/or `--shaft X1 Y1 X2 Y2` (any two points along the shaft). Report every `WARNING:` line to the user, for example when the camera is off to the side.

## 4. Verify and deliver

Open the final collage and inspect every position for ordering, consistent crop, and clipped body/club. Confirm ten files and the selected timestamps in `selection_manifest.json`. If a selection is wrong, revise the JSON and re-export into a fresh directory. Return the individual images and collage using the delivery mode below. Mention source frame rate/resolution, output resolution, and any approximate positions. Do not claim that visual selection is mathematically verified or that the enhanced images are native higher-resolution captures. Do not use generated swing images as substitutes.

### Mobile ChatGPT delivery (required; execute this step, do not just describe it)

For the phone workflow (or any request to save directly to Photos), the primary output is a sequence of **11 actual user-visible image outputs**: P1 through P10 individually, then the collage. A table of "Save JPEG" links, Markdown image syntax, a ZIP, or files created on disk does not satisfy this requirement. An image inspected privately by the agent is not necessarily visible to the user.

**Before doing the rest of the workflow, identify whether the current environment provides a user-visible Python image-display capability.** If available, use that capability for the delivery step after export. Do not use a shell process or private analysis-only Python tool for this step. Do not use generative image tools.

#### Render one image first, then render the remainder

Use the existing exported JPEGs. Run the following in a user-visible Python notebook or equivalent tool that actually emits image outputs to the conversation. Adapt the output directory and filenames to the actual files. This example uses the standard export names.

```python
from pathlib import Path
from PIL import Image
from IPython.display import display

out = Path("/path/to/output")

def render_photo(path, max_width=820, max_height=2052):
    with Image.open(path) as source:
        preview = source.convert("RGB")
        preview.thumbnail((max_width, max_height), Image.Resampling.LANCZOS)
        display(preview)

# First execution: prove that an image output is emitted.
print("P1")
render_photo(out / "P01.jpg")
```

Check the returned execution result. It must contain actual image output, not just the label P1, a path, a file attachment, or a successful exit status. If the result is empty or text-only, retry in the user-visible image-display tool with a smaller preview, e.g. 640 px wide and 1600 px tall. If possible, use an alternative user-visible image display method. Do not mistake successful file creation for successful rendering.

Once the first image output succeeds, execute separate calls for the remaining images. Small batches are acceptable only if every image in the batch appears in the output; otherwise retry individually.

```python
# Separate execution after P1 has rendered:
for i in range(2, 6):
    print(f"P{i}")
    render_photo(out / f"P{i:02d}.jpg")
```

```python
# Separate execution:
for i in range(6, 11):
    print(f"P{i}")
    render_photo(out / f"P{i:02d}.jpg")
```

```python
# Separate execution for the tall collage:
print("P1–P10 collage")
render_photo(out / "P1-P10.jpg", max_width=820, max_height=2052)
```

If using separate notebook sessions, repeat the imports, path, and render function as needed. Keep the full-resolution exports unchanged. The smaller previews are deliberately used to avoid image-output size failures; a saved preview may have fewer pixels than the original JPEG.

#### Completion criteria

- Confirm the tool responses contain all ten individual image outputs and the collage before saying that the images have been displayed. Retry missing outputs only; no need to reprocess the video.
- Finish with a short instruction to tap or press and hold the rendered photos and choose Save Image / Save to Photos, if available. Include full-resolution file links separately as secondary backups, not as the image-rendering step.
- The model cannot inspect the user's iPhone interface or guarantee a particular save menu. If the client suppresses tool images, or no user-visible rendering tool is available, state that direct inline rendering could not be confirmed in this session. Provide the existing JPEG links and explain the share-menu or Files-to-Photos fallback. Never claim that direct saving succeeded merely because a file was exported.

#### Recovery without reprocessing

If the user says they only see file links, immediately attempt the rendering procedure above on the previously exported JPEGs. Start with P1 alone at a display-friendly size, check its actual image output, and continue with the remaining images. Do not regenerate images, re-extract frames, or simply repeat the links.

### Desktop / Codex delivery

Return the output directory and individual image paths, the collage, and the selection manifest. Include image previews when supported or requested. The mandatory mobile rendering procedure above does not apply to ordinary desktop file-based delivery.
