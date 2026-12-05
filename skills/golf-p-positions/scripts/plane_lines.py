"""Deterministic swing plane lines for exported P1-P10 frames.

Everything is measured once on P1 (address) and the same lines are drawn on
all ten frames, so the lines are a fixed reference the swing moves against.

Down-the-line view:
  red    = shaft plane: the club shaft at address, extended across the frame
  yellow = shoulder plane: from the ball through the base of the neck
           (midpoint of the two shoulder landmarks)
Face-on view:
  white vertical lines through the ball and the centre of the head at address

Needs: pip install -r requirements-lines.txt  (mediapipe, opencv-python-headless)
The pose model (~30 MB) is downloaded once to ~/.cache/golf-p-positions/.
"""
import json
import math
import os
import urllib.request
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

MODEL_URL = ('https://storage.googleapis.com/mediapipe-models/pose_landmarker/'
             'pose_landmarker_heavy/float16/latest/pose_landmarker_heavy.task')
MODEL_PATH = Path.home() / '.cache' / 'golf-p-positions' / 'pose_landmarker_heavy.task'
DETECT_WIDTH = 1080          # detection runs on a copy of P1 at this width
RED = (235, 30, 30)
YELLOW = (255, 214, 0)
WHITE = (255, 255, 255)

# MediaPipe pose landmark numbers
NOSE, L_EAR, R_EAR, L_SHO, R_SHO = 0, 7, 8, 11, 12
L_WRIST, R_WRIST, L_HIP, R_HIP, L_ANKLE, R_ANKLE = 15, 16, 23, 24, 27, 28


def _model():
    if not MODEL_PATH.exists():
        MODEL_PATH.parent.mkdir(parents=True, exist_ok=True)
        print('Downloading pose model (one time, ~30 MB)...')
        tmp = MODEL_PATH.with_suffix('.part')
        urllib.request.urlretrieve(MODEL_URL, tmp)
        tmp.rename(MODEL_PATH)
    return MODEL_PATH


def detect_pose(rgb):
    """Return {landmark: (x, y, visibility)} in pixels of rgb, or None."""
    os.environ.setdefault('GLOG_minloglevel', '2')   # hide MediaPipe start-up chatter
    os.environ.setdefault('TF_CPP_MIN_LOG_LEVEL', '2')
    import mediapipe as mp
    from mediapipe.tasks.python import BaseOptions, vision
    opts = vision.PoseLandmarkerOptions(base_options=BaseOptions(model_asset_path=str(_model())))
    with vision.PoseLandmarker.create_from_options(opts) as lm:
        r = lm.detect(mp.Image(image_format=mp.ImageFormat.SRGB, data=np.ascontiguousarray(rgb)))
    if not r.pose_landmarks:
        return None
    h, w = rgb.shape[:2]
    return {i: (q.x * w, q.y * h, q.visibility) for i, q in enumerate(r.pose_landmarks[0])}


def _pt(pose, *ids):
    return np.mean([pose[i][:2] for i in ids], axis=0)


def body_size(pose):
    """Nose-to-ankles distance in pixels; every threshold scales with it."""
    return float(np.linalg.norm(_pt(pose, NOSE) - _pt(pose, L_ANKLE, R_ANKLE)))


def classify_view(pose):
    """Shoulders overlap when filmed down the line and spread wide face-on."""
    spread = abs(pose[L_SHO][0] - pose[R_SHO][0])
    torso = abs(_pt(pose, L_HIP, R_HIP)[1] - _pt(pose, L_SHO, R_SHO)[1])
    ratio = spread / max(torso, 1.0)
    if ratio < 0.45:
        return 'down-the-line', ratio
    if ratio > 0.7:
        return 'face-on', ratio
    return 'unclear', ratio


def find_ball(bgr, pose):
    """Small, round, bright blob below the hands and in front of the feet."""
    import cv2
    body = body_size(pose)
    wrist, ankle = _pt(pose, L_WRIST, R_WRIST), _pt(pose, L_ANKLE, R_ANKLE)
    side = np.sign(wrist[0] - ankle[0]) or 1.0
    hsv = cv2.cvtColor(bgr, cv2.COLOR_BGR2HSV)
    k = int(0.07 * body) | 1
    # top-hat keeps things brighter than their surroundings and smaller than k,
    # so the ball survives coloured screen light while shoes are suppressed
    tophat = cv2.morphologyEx(hsv[..., 2], cv2.MORPH_TOPHAT,
                              cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k)))
    mask = ((tophat > 60) & (hsv[..., 1] < 130)).astype(np.uint8)
    n, _, stats, cents = cv2.connectedComponentsWithStats(mask)
    best = None
    for i in range(1, n):
        x, y, w, h, area = stats[i]
        d = (w + h) / 2
        c = cents[i]
        if not 0.012 * body < d < 0.06 * body:
            continue
        if c[1] < wrist[1] + 0.15 * body or (c[0] - ankle[0]) * side < 0.1 * body:
            continue
        roundness = area / (math.pi * (d / 2) ** 2)
        aspect = min(w, h) / max(w, h)
        if aspect > 0.7 and roundness > 0.6:
            score = roundness * aspect
            if best is None or score > best[0]:
                best = (score, c, d)
    if best is None:
        return None
    return {'xy': [float(best[1][0]), float(best[1][1])], 'diameter': float(best[2]),
            'score': round(float(best[0]), 2)}


def find_shaft(bgr, pose, ball_xy):
    """Longest straight edge between the hands and the ball that runs through the hands."""
    import cv2
    body = body_size(pose)
    wrist = _pt(pose, L_WRIST, R_WRIST)
    edges = cv2.Canny(cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY), 40, 120)
    x0 = int(min(wrist[0], ball_xy[0]) - 0.15 * body)
    x1 = int(max(wrist[0], ball_xy[0]) + 0.15 * body)
    y0, y1 = int(wrist[1]), int(ball_xy[1] + 0.12 * body)
    roi = np.zeros_like(edges)
    roi[max(0, y0):max(0, y1), max(0, x0):max(0, x1)] = 1
    segs = cv2.HoughLinesP(edges * roi, 1, np.pi / 360, 40,
                           minLineLength=int(0.12 * body), maxLineGap=8)
    if segs is None:
        return None
    best = None
    for x_a, y_a, x_b, y_b in segs.reshape(-1, 4):
        p, q = np.array([x_a, y_a], float), np.array([x_b, y_b], float)
        length = np.linalg.norm(q - p)
        v = (q - p) / length
        normal = np.array([-v[1], v[0]])
        miss = abs((wrist - p) @ normal)          # how far the hands are off this line
        tilt = abs(math.degrees(math.atan2(v[1], v[0]))) % 180
        tilt = min(tilt, 180 - tilt)
        if 15 < tilt < 85 and miss < 0.06 * body:
            score = length - 3 * miss
            if best is None or score > best[0]:
                best = (score, p, q, miss)
    if best is None:
        return None
    _, p, q, miss = best
    lo, hi = (p, q) if p[1] > q[1] else (q, p)   # lo = clubhead end (lower in frame)
    return {'clubhead_end': lo.tolist(), 'grip_end': hi.tolist(),
            'hands_offset_px': round(float(miss), 1)}


def measure_p1(p1_path, view='auto', ball=None, shaft=None):
    """Measure P1. ball=(x,y) / shaft=(x1,y1,x2,y2) in P1 pixels override detection."""
    import cv2
    with Image.open(p1_path) as im:
        full = im.convert('RGB')
    scale = DETECT_WIDTH / full.width
    small = full.resize((DETECT_WIDTH, round(full.height * scale)), Image.Resampling.LANCZOS)
    rgb = np.asarray(small)
    bgr = cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR)
    warnings = []
    pose = detect_pose(rgb)
    if pose is None:
        raise SystemExit('No golfer found in P1. Check the address frame.')
    weak = [n for n, i in (('shoulders', L_SHO), ('shoulders', R_SHO), ('hips', L_HIP), ('hips', R_HIP))
            if pose[i][2] < 0.5]
    if weak:
        warnings.append(f'Body tracking is unsure about the {", ".join(sorted(set(weak)))} at address.')
    auto_view, ratio = classify_view(pose)
    if view == 'auto':
        view = auto_view if auto_view != 'unclear' else 'down-the-line'
        if auto_view == 'unclear':
            warnings.append('Camera is between down-the-line and face-on '
                            f'(shoulder spread ratio {ratio:.2f}); treated as down-the-line. '
                            'Lines are most reliable with the camera square to the golfer.')
    if view == 'down-the-line' and 0.2 < ratio < 0.45:
        warnings.append(f'Camera looks a little off to the side (shoulder spread ratio {ratio:.2f}). '
                        'For the most comparable lines, film from directly behind the hands, '
                        'in line with the target.')
    up = 1 / scale  # detection pixels -> P1 pixels

    if ball is not None:
        ball_m = {'xy': list(map(float, ball)), 'source': 'manual'}
    else:
        b = find_ball(bgr, pose)
        if b is None:
            raise SystemExit('Could not find the ball in P1. Re-run with --ball X Y '
                             '(pixel position of the ball in P01.jpg).')
        ball_m = {'xy': [b['xy'][0] * up, b['xy'][1] * up], 'source': 'auto', 'score': b['score']}

    m = {'view': view, 'view_detected': auto_view, 'shoulder_spread_ratio': round(ratio, 3),
         'image_size': [full.width, full.height], 'ball': ball_m,
         'body': {name: [pose[i][0] * up, pose[i][1] * up, round(pose[i][2], 2)]
                  for name, i in (('nose', NOSE), ('left_ear', L_EAR), ('right_ear', R_EAR),
                                  ('left_shoulder', L_SHO), ('right_shoulder', R_SHO),
                                  ('left_wrist', L_WRIST), ('right_wrist', R_WRIST),
                                  ('left_hip', L_HIP), ('right_hip', R_HIP),
                                  ('left_ankle', L_ANKLE), ('right_ankle', R_ANKLE))}}

    if view == 'down-the-line':
        if shaft is not None:
            a, b2 = np.array(shaft[:2], float), np.array(shaft[2:], float)
            lo, hi = (a, b2) if a[1] > b2[1] else (b2, a)
            m['shaft'] = {'clubhead_end': lo.tolist(), 'grip_end': hi.tolist(), 'source': 'manual'}
        else:
            s = find_shaft(bgr, pose, np.array(ball_m['xy']) / up)
            if s is None:
                raise SystemExit('Could not find the club shaft in P1. Re-run with '
                                 '--shaft X1 Y1 X2 Y2 (two points on the shaft in P01.jpg).')
            m['shaft'] = {'clubhead_end': [c * up for c in s['clubhead_end']],
                          'grip_end': [c * up for c in s['grip_end']], 'source': 'auto',
                          'hands_offset_px': round(s['hands_offset_px'] * up, 1)}
        neck = (_pt(pose, L_SHO, R_SHO) * up).tolist()
        m['lines'] = {
            'shaft_plane': {'color': 'red', 'through': [m['shaft']['clubhead_end'], m['shaft']['grip_end']]},
            'shoulder_plane': {'color': 'yellow', 'through': [ball_m['xy'], neck]},
        }
        for name, line in m['lines'].items():
            (xa, ya), (xb, yb) = line['through']
            line['angle_in_image_deg'] = round(abs(math.degrees(math.atan2(ya - yb, xb - xa))) % 180, 1)
            if line['angle_in_image_deg'] > 90:
                line['angle_in_image_deg'] = round(180 - line['angle_in_image_deg'], 1)
    else:
        head_x = float(_pt(pose, L_EAR, R_EAR)[0] * up)
        m['lines'] = {
            'ball_vertical': {'color': 'white', 'through': [[ball_m['xy'][0], 0], [ball_m['xy'][0], full.height]]},
            'head_vertical': {'color': 'white', 'through': [[head_x, 0], [head_x, full.height]]},
        }
    m['warnings'] = warnings
    return m


def _clip_to_frame(p, q, w, h):
    """Extend the line through p and q to the edges of a w x h frame."""
    (x1, y1), (x2, y2) = p, q
    dx, dy = x2 - x1, y2 - y1
    ts = []
    if dx:
        ts += [(0 - x1) / dx, (w - x1) / dx]
    if dy:
        ts += [(0 - y1) / dy, (h - y1) / dy]
    pts = [(x1 + t * dx, y1 + t * dy) for t in ts]
    pts = [pt for pt in pts if -1 <= pt[0] <= w + 1 and -1 <= pt[1] <= h + 1]
    pts.sort(key=lambda pt: (pt[1], pt[0]))
    return pts[0], pts[-1]


def draw(image, m):
    out = image.convert('RGB').copy()
    d = ImageDraw.Draw(out)
    width = max(3, round(out.width * 0.004))
    colors = {'red': RED, 'yellow': YELLOW, 'white': WHITE}
    for line in m['lines'].values():
        a, b = _clip_to_frame(*line['through'], out.width, out.height)
        d.line([a, b], fill=colors[line['color']], width=width)
    return out


def draw_detection(image, m):
    """P1 with what was measured marked, for a quick visual check."""
    out = draw(image, m)
    d = ImageDraw.Draw(out)
    r = max(6, round(out.width * 0.008))
    bx, by = m['ball']['xy']
    d.ellipse((bx - 2 * r, by - 2 * r, bx + 2 * r, by + 2 * r), outline=(0, 255, 255), width=max(2, r // 3))
    for x, y, _ in m['body'].values():
        d.ellipse((x - r, y - r, x + r, y + r), fill=(0, 255, 255))
    if 'shaft' in m:
        for x, y in (m['shaft']['clubhead_end'], m['shaft']['grip_end']):
            d.rectangle((x - r, y - r, x + r, y + r), outline=(255, 0, 255), width=max(2, r // 3))
    return out
