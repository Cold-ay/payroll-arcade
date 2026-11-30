"""Paint the six poses of each office-cat reaction. Run with Python and Pillow."""

from pathlib import Path
from PIL import Image, ImageDraw


WIDTH, HEIGHT, FRAMES = 80, 56, 6
OUT = Path(__file__).resolve().parents[1] / "dist" / "assets" / "cat-reactions.png"
INK = "#281b36"
TIGER = "#f4a138"
SUN = "#ffc056"
STRIPE = "#ae562d"
CREAM = "#ffdfa8"
PAPER = "#fff1db"
LILAC = "#c2a6dd"
PURPLE = "#8d4dd2"
MINT = "#94f4d0"


class Brush:
    """Integer pixel primitives in a local coordinate system."""

    def __init__(self, draw, x=0, y=0):
        self.draw, self.x, self.y = draw, x, y

    def points(self, points):
        return [(self.x + x, self.y + y) for x, y in points]

    def shape(self, points, fill, edge=None):
        self.draw.polygon(self.points(points), fill, outline=edge)

    def line(self, points, fill, width=1):
        self.draw.line(self.points(points), fill, width=width)

    def block(self, x, y, w, h, fill):
        self.draw.rectangle((self.x + x, self.y + y, self.x + x + w - 1, self.y + y + h - 1), fill)


def tail(p, phase):
    # Curl changes at the tip while the base remains behind the haunch.
    top = [0, -2, -3, -1, 1, 2][phase]
    path = [(29, 46), (19, 46), (13, 44), (10, 40),
            (10, 35 + top), (12, 32 + top), (15, 32 + top)]
    p.line(path, INK, 7)
    p.line(path, TIGER, 5)
    p.line([(20, 45), (18, 47)], STRIPE, 2)
    p.line([(11, 38 + top), (8, 38 + top)], STRIPE, 2)
    p.block(12, 30 + top, 5, 3, CREAM)


def torso(p, sway):
    # Sitting haunch and sneaker-shaped back paw, followed by the office shirt.
    p.shape([(19, 50), (18, 46), (19, 39), (23, 34), (30, 33),
             (36, 38), (38, 44), (43, 46), (44, 50), (42, 52),
             (23, 52)], TIGER, INK)
    p.line([(20, 45), (24, 42), (28, 42)], STRIPE, 2)
    p.shape([(27, 50), (28, 47), (33, 46), (40, 46), (43, 48),
             (43, 50), (40, 51), (29, 51)], CREAM, INK)
    p.block(37, 49, 1, 2, STRIPE)
    p.block(40, 48, 1, 2, STRIPE)
    x = sway
    p.shape([(23+x, 40), (23+x, 34), (27+x, 28), (40+x, 26),
             (47+x, 30), (49+x, 38), (48+x, 47), (44+x, 49),
             (31+x, 48), (27+x, 44)], PAPER, INK)
    p.shape([(24+x, 37), (27+x, 33), (29+x, 32), (28+x, 39),
             (32+x, 44), (38+x, 46), (43+x, 47), (32+x, 47),
             (27+x, 43)], LILAC)
    p.shape([(31+x, 30), (39+x, 31), (42+x, 34), (37+x, 37)],
            "#f6dbf3", INK)
    p.shape([(40+x, 31), (45+x, 29), (47+x, 33), (44+x, 35)],
            "#f6dbf3", INK)
    p.shape([(40+x, 34), (43+x, 34), (45+x, 36), (43+x, 38),
             (46+x, 43), (44+x, 47), (41+x, 44), (41+x, 38),
             (39+x, 36)], PURPLE, INK)
    p.block(43+x, 40, 1, 3, "#c89aff")


def head(p, mouth, phase):
    # Off-centre muzzle and second lens suggest a three-quarter right-facing pose.
    p.shape([(1, 18), (3, 12), (3, 2), (5, 1), (12, 6), (16, 5),
             (21, 5), (28, 1), (30, 2), (31, 10), (34, 14),
             (35, 20), (33, 24), (29, 26), (23, 28), (13, 28),
             (6, 26), (2, 23)], TIGER, INK)
    p.shape([(4, 11), (4, 3), (6, 3), (11, 7)], "#ff977e", STRIPE)
    p.shape([(24, 6), (28, 3), (29, 8)], "#ff977e")
    p.shape([(6, 11), (10, 8), (17, 6), (25, 7), (28, 10),
             (24, 13), (10, 16), (3, 20)], SUN)
    for x, y in [(13, 7), (18, 6), (23, 6)]:
        p.line([(x, y), (x+1, y+1), (x+2, y+3)], STRIPE, 2)
    p.line([(2, 20), (5, 18), (10, 17)], STRIPE, 2)
    p.line([(5, 24), (7, 22), (11, 21)], STRIPE, 2)
    p.shape([(10, 24), (13, 21), (18, 20), (22, 18), (25, 19),
             (28, 18), (32, 19), (34, 21), (31, 24), (24, 26),
             (15, 26)], CREAM)
    p.block(27, 19, 3, 1, "#8f4957")
    if mouth == "chew":
        p.shape([(27, 22), (31, 21), (31, 24), (29, 25), (27, 24)], INK)
        p.block(29, 24, 2, 1, "#fd9987")
    else:
        p.line([(28, 20), (28, 21), (30, 22), (32, 21)], INK)
        if mouth == "sip":
            p.block(31, 22, 2, 1, INK)
    # Wayfarer shades and cool reflections, matching the keyboard cat.
    p.line([(2, 14), (7, 12), (16, 11), (27, 11), (33, 10)], INK, 2)
    p.shape([(8, 11), (20, 11), (21, 12), (19, 16), (17, 17),
             (11, 17), (9, 15)], INK)
    p.shape([(22, 11), (33, 10), (33, 14), (31, 16), (25, 16),
             (23, 14)], INK)
    p.block(20, 12, 4, 2, INK)
    gleam = 1 if phase == 3 else 0
    p.line([(12+gleam, 15), (15+gleam, 12)], "#e8ffed")
    p.block(16+gleam, 12, 2, 1, "#8aabc0")
    p.line([(26+gleam, 14), (28+gleam, 12)], "#e8ffed")
    p.line([(33, 21), (36, 21)], "#9e6546")
    p.line([(32, 23), (35, 24)], "#9e6546")


def forepaw(p, start, tip):
    x, y = start
    tx, ty = tip
    elbow = (x+3, max(y, ty)+1)
    path = [(x, y), elbow, (tx-2, ty+1), (tx, ty)]
    p.line(path, INK, 6)
    p.line(path, TIGER, 4)
    p.line([(elbow[0], elbow[1]-1), (elbow[0]+1, elbow[1]+1)], STRIPE, 1)
    p.shape([(tx-3, ty), (tx-1, ty-2), (tx+2, ty-2), (tx+4, ty),
             (tx+3, ty+2), (tx, ty+3), (tx-3, ty+2)], CREAM, INK)
    p.block(tx+1, ty, 2, 1, "#c48459")


def bowl(p):
    p.shape([(47, 45), (65, 45), (64, 48), (61, 51), (52, 51),
             (49, 49)], "#7860a5", INK)
    p.line([(50, 47), (54, 49), (59, 49)], LILAC)
    p.shape([(46, 44), (48, 42), (63, 42), (66, 43), (66, 45),
             (63, 46), (49, 46), (46, 45)], "#ded0ef", INK)
    p.line([(49, 44), (63, 44)], "#967239", 2)
    p.block(53, 42, 3, 2, SUN)
    p.block(59, 43, 2, 1, CREAM)


def cup(p, lift):
    y = 37-lift
    p.line([(52, y+1), (52, y-4), (49, y-6)], INK, 2)
    p.line([(52, y), (52, y-4), (49, y-6)], "#f795a9")
    p.shape([(49, y), (60, y), (59, y+9), (57, y+11), (51, y+11)],
            "#439b9e", INK)
    p.line([(51, y+2), (52, y+7)], MINT, 2)
    p.block(48, y-1, 13, 3, INK)
    p.block(49, y-1, 11, 2, "#c5f5de")
    p.block(55, y+5, 3, 2, "#ece2ac")


def sparkle(p, x, y, size, color):
    p.line([(x-size, y), (x+size, y)], color)
    p.line([(x, y-size), (x, y+size)], color)
    p.block(x, y, 1, 1, PAPER)


def frame(action, n):
    im = Image.new("RGBA", (WIDTH, HEIGHT))
    d = ImageDraw.Draw(im)
    p = Brush(d)
    # A translucent contact shadow grounds the cat on any scene colour.
    p.shape([(14, 51), (20, 49), (52, 49), (64, 51), (60, 53),
             (21, 53)], (30, 16, 45, 85))
    tail(p, (n + action) % FRAMES)
    if action == 0:
        dx, dy = [(0, 0), (1, 1), (3, 3), (4, 4), (2, 2), (0, 1)][n]
        torso(p, dx//2)
        head(Brush(d, 19+dx, 5+dy), "chew" if n in (2, 3, 5) else "smile", n)
        bowl(p)
        tip = [(45, 39), (47, 37), (49, 34), (51, 33), (49, 34), (46, 37)][n]
        forepaw(p, (30+dx//2, 39), tip)
        if n in (2, 3, 4):
            p.block(55+(n-2)*2, 33-(n-2)*2, 2, 2, SUN)
            p.block(56+n, 38-n, 1, 1, CREAM)
    elif action == 1:
        lift = [0, 2, 5, 6, 5, 2][n]
        torso(p, 0)
        head(Brush(d, 19, 5-lift//3), "sip", n)
        cup(p, lift)
        forepaw(p, (30, 39), (50, 43-lift))
        if n in (2, 3):
            p.block(60, 32-lift, 2, 1, "#ded0ef")
            p.block(62, 30-lift, 1, 2, MINT)
    else:
        dx, dy = [(0, 0), (0, -2), (2, -3), (4, -2), (2, -1), (1, 0)][n]
        torso(p, dx//2)
        head(Brush(d, 19+dx, 5+dy), "smile", n)
        tip = [(42, 40), (41, 35), (46, 31), (59, 30), (51, 34), (45, 38)][n]
        forepaw(p, (30+dx//2, 38), tip)
        if n in (2, 3, 4):
            sparkle(p, 63+(n-2)*2, 27-(n-2), [1, 3, 2][n-2], SUN)
            sparkle(p, 60+n, 34+(n-2), 1, MINT)
    return im


if __name__ == "__main__":
    atlas = Image.new("RGBA", (WIDTH*FRAMES, HEIGHT*3))
    for action in range(3):
        for pose in range(FRAMES):
            atlas.paste(frame(action, pose), (WIDTH*pose, HEIGHT*action))
    atlas.save(OUT, optimize=True)
