"""Small picture maker for checks: draws a body in flat light, no browser needed. Colours by group if given."""

import numpy as np
from PIL import Image, ImageDraw


def paint(V, F, yaw=180, box=(-75, 75, 40, 235), px=520, col=None, light=(-0.35, 0.55, 0.75)):
    a = np.radians(yaw)
    R = np.array([[np.cos(a), 0, -np.sin(a)], [0, 1, 0], [np.sin(a), 0, np.cos(a)]])
    X = np.asarray(V, float) @ R.T
    T = X[F]
    N = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0])
    N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
    on = N[:, 2] > 0
    T, N = T[on], N[on]
    z = T[:, :, 2].mean(1)
    o = np.argsort(z)
    L = np.array(light) / np.linalg.norm(light)
    s = 0.22 + 0.78 * np.clip(N @ L, 0, 1)
    c = np.full((len(F), 3), 190.0) if col is None else np.asarray(col, float)
    c = c[on] * s[:, None]
    k = px / (box[1] - box[0])
    H = int((box[3] - box[2]) * k)
    im = Image.new("RGB", (px, H), (22, 24, 28))
    d = ImageDraw.Draw(im)
    P = np.stack([(T[:, :, 0] - box[0]) * k, (box[3] - T[:, :, 1]) * k], -1)
    c = c.astype(int)
    for i in o:
        d.polygon([tuple(q) for q in P[i]], fill=tuple(c[i]))
    return im
