"""Render the four 40-second virtual-pet reels with Pillow and ffmpeg."""

import math
from pathlib import Path
import runpy
import subprocess

from PIL import Image, ImageDraw


SCRIPT = Path(__file__).resolve().parent
ASSETS = SCRIPT.parent / "dist" / "assets"
WIDTH, HEIGHT, FPS = 144, 96, 12
CHAPTER = FPS * 10
cat = runpy.run_path(str(SCRIPT / "render-cat-reactions.py"))
Brush = cat["Brush"]
INK, GOLD, SUN, CREAM = (cat[k] for k in ("INK", "TIGER", "SUN", "CREAM"))
WHITE, MINT, PLUM = "#fff0cc", "#92f6cc", "#493452"
TAU = 2 * math.pi

# Each window has its own hour of twilight. The desk and the cat stay familiar.
PALETTES = {
    "hk": ("#27234c", "#653a82", "#ab60a2", "#362d5b", "#231d43", "#ffd48d", "#ae86e9"),
    "mo": ("#49334e", "#ad6b74", "#f0a483", "#805763", "#543d54", "#ffe4ab", "#d79679"),
    "tw": ("#233f5e", "#498489", "#9fb99d", "#415e70", "#2c4758", "#ffe1a0", "#94c9b4"),
    "us": ("#26375c", "#506b9d", "#b297ac", "#4d5481", "#303a64", "#fcd8b0", "#9eaed1"),
}


def gradient(p, y0, y1, color0, color1):
    c0, c1 = (bytes.fromhex(color[1:]) for color in (color0, color1))
    for y in range(y0, y1 + 1):
        t = (y - y0) / (y1 - y0)
        p.block(0, y, WIDTH, 1, tuple(round(a + (b-a)*t) for a, b in zip(c0, c1)))


def skyline(p, color, lights, bottom=46):
    towers = [(3, 7, 7), (10, 7, 12), (16, 6, 16), (22, 9, 9),
              (31, 7, 13), (41, 9, 8), (49, 6, 16), (56, 9, 12),
              (64, 8, 7), (72, 7, 15), (81, 7, 12), (89, 6, 17),
              (96, 8, 6), (109, 7, 9), (118, 8, 14), (128, 7, 10), (134, 7, 17)]
    for i, (x, w, h) in enumerate(towers):
        p.block(x, bottom-h, w, h, color)
        for row, y in enumerate(range(bottom-h+2, bottom-1, 3)):
            for col in range(1, w-1, 3):
                if (3*i + row + col) % 5 < 2:
                    p.block(x+col, y, 1, 1, lights)


def harbour(p):
    # Bank of China Tower's triangular braces and twin antennae above the harbour.
    p.shape([(86, 47), (86, 24), (91, 27), (91, 16), (97, 20),
             (97, 10), (105, 16), (105, 47)], "#493a74", "#302446")
    p.line([(97, 11), (97, 5)], "#e6baef")
    p.line([(100, 13), (100, 8)], "#cca2e6")
    p.line([(86, 25), (104, 46), (104, 16), (97, 12), (97, 46)], "#d893e0")
    p.line([(91, 17), (104, 31), (92, 44), (92, 24), (103, 37)], "#8bc9e4")
    p.line([(86, 44), (103, 26)], "#c6a3e2")
    p.shape([(113, 46), (113, 21), (116, 18), (121, 18), (123, 21),
             (123, 47)], "#4c4478", "#392a52")
    for y in range(22, 43, 4):
        p.block(115, y, 6, 1, "#92a4cf")
    p.block(130, 35, 5, 10, "#332b55")
    p.block(131, 37, 4, 1, "#fe9bc8")
    p.block(4, 46, 136, 9, "#483b72")
    for x, y, w in [(9, 48, 12), (25, 51, 9), (42, 49, 6), (80, 49, 11),
                    (92, 52, 7), (104, 48, 7), (117, 50, 7), (127, 48, 8)]:
        p.block(x, y, w, 1, "#b184b3")


def st_pauls(p):
    # Three arcaded levels, scrolls, and the little cross on the upper pediment.
    sand, shade, hi, hole = "#d99b74", "#9e6b66", "#f1c390", "#6b5159"
    p.block(83, 50, 51, 3, shade)
    p.block(86, 48, 45, 2, hi)
    p.shape([(88, 48), (88, 34), (92, 34), (92, 29), (96, 28),
             (98, 22), (101, 21), (103, 16), (108, 13), (113, 16),
             (116, 22), (119, 23), (121, 28), (125, 30), (125, 34),
             (129, 34), (129, 48)], sand, shade)
    p.line([(102, 18), (108, 14), (114, 18)], hi)
    p.line([(108, 14), (108, 9)], "#f5cf95")
    p.block(106, 11, 5, 1, "#f5cf95")
    for y, x0, x1 in [(23, 97, 120), (29, 92, 125), (35, 87, 130)]:
        p.block(x0, y, x1-x0, 1, hi)
        p.block(x0, y+1, x1-x0, 1, shade)
    for x in (92, 103, 114, 125):
        p.block(x, 37, 2, 10, hi)
        p.block(x+2, 38, 1, 9, shade)
    for x in (97, 108, 119):
        p.shape([(x-2, 48), (x-2, 41), (x, 39), (x+2, 41), (x+2, 48)], hole)
    for x in (99, 108, 117):
        p.block(x-1, 31, 3, 3, hole)
        p.block(x, 30, 1, 1, hole)
    p.block(106, 25, 4, 3, hole)
    p.block(107, 17, 2, 3, hole)
    for x in (91, 95, 121, 125):
        p.block(x, 32 if x in (91, 125) else 27, 2, 2, hi)


def taipei(p):
    # Tapered, stacked bamboo-joint storeys and antenna of Taipei 101.
    p.shape([(99, 50), (100, 43), (101, 39), (112, 39), (115, 50)], "#42777c", "#335c68")
    for level in range(8):
        y = 42 - level*4
        w = 8 - level//3
        p.shape([(106-w, y-4), (106+w, y-4), (106+w-2, y), (108-w, y)],
                "#438a89", "#345c69")
        p.line([(106-w, y-4), (106-w, y-5), (107-w, y-4),
                (105+w, y-4), (106+w, y-5)], "#a6c5a6")
        p.block(104, y-3, 1, 2, "#9bc6aa")
        p.block(108, y-3, 1, 2, "#73a9a0")
    p.block(104, 6, 5, 4, "#63968c")
    p.line([(106, 7), (106, 2)], "#bfccb0")
    p.block(125, 33, 7, 15, "#467176")
    p.block(126, 35, 1, 8, "#bcbd99")


def liberty(p):
    patina, shade, light = "#78b6a7", "#4b7c82", "#aed3ba"
    p.shape([(97, 51), (100, 47), (100, 44), (104, 43), (104, 38),
             (116, 38), (116, 43), (119, 44), (119, 48), (123, 51)], "#a29492", "#706a7b")
    p.block(102, 43, 16, 2, "#c8af9c")
    p.block(100, 48, 20, 2, "#aa9995")
    p.shape([(101, 18), (104, 19), (108, 23), (110, 23), (111, 20),
             (115, 20), (116, 23), (114, 25), (118, 30), (116, 34),
             (116, 40), (103, 40), (106, 33), (108, 27), (103, 23)], patina, shade)
    p.line([(109, 26), (105, 36), (105, 39)], light)
    p.line([(113, 28), (110, 34), (109, 39)], shade)
    p.line([(113, 18), (109, 14)], patina)
    p.line([(113, 18), (113, 12)], patina)
    p.line([(114, 18), (117, 13)], patina)
    p.line([(115, 19), (120, 16)], patina)
    p.block(110, 18, 6, 2, light)
    p.block(111, 20, 4, 3, patina)
    p.shape([(115, 27), (120, 25), (121, 30), (117, 32)], "#89b6ab", shade)
    p.block(100, 13, 3, 8, light)
    p.block(98, 12, 7, 2, "#8ab9a8")
    p.shape([(100, 12), (99, 9), (102, 5), (102, 8), (104, 9),
             (103, 11)], "#ffd37a")


def plant(p):
    p.line([(13, 54), (12, 44), (16, 35)], "#455948", 2)
    for x, y, dx, dy in [(13, 46, -7, -4), (13, 47, 8, -5), (14, 41, -5, -6),
                         (15, 40, 6, -5), (16, 35, 2, -6)]:
        mid = (x+dx//2, y+dy//2)
        p.shape([(x, y), (mid[0]-1, mid[1]+2), (x+dx, y+dy),
                 (mid[0]+2, mid[1]-2)], "#709c76", "#3c675d")
        p.line([(x, y), (x+dx, y+dy)], "#91ae73")
    p.shape([(7, 52), (21, 52), (19, 61), (10, 61)], "#bb8168", "#654e5a")
    p.block(6, 51, 16, 3, "#e2a37c")
    p.block(10, 55, 2, 4, "#db9c75")


def room(region):
    im = Image.new("RGB", (WIDTH, HEIGHT))
    p = Brush(ImageDraw.Draw(im))
    top, mid, dusk, far, near, moon, lights = PALETTES[region]
    gradient(p, 0, 30, top, mid)
    gradient(p, 31, 60, mid, dusk)
    # Pixel crescent peeking over the skyline, with a few distant stars.
    p.shape([(29, 9), (32, 7), (36, 7), (34, 9), (33, 13), (35, 16),
             (30, 15), (28, 13)], moon)
    for x, y in [(12, 10), (22, 21), (41, 15), (50, 8), (58, 20),
                 (67, 10), (79, 17), (88, 7), (125, 11), (133, 23)]:
        p.block(x, y, 1, 1, lights)
    hills = [(3, 40), (13, 37), (22, 35), (35, 40), (46, 41), (58, 32),
             (67, 35), (82, 41), (95, 34), (105, 38), (116, 33),
             (133, 37), (143, 40), (143, 55), (3, 55)]
    p.shape(hills, far)
    skyline(p, near, lights, 49 if region != "hk" else 45)
    {"hk": harbour, "mo": st_pauls, "tw": taipei, "us": liberty}[region](p)
    # Window sill, warm wooden desk, and a calm dark band below for OS captions.
    p.block(0, 0, 3, 58, "#503c50")
    p.block(141, 0, 3, 58, "#503c50")
    p.block(3, 0, 1, 55, "#9e7382")
    p.block(140, 0, 1, 55, "#9e7382")
    p.block(3, 0, 138, 2, "#513e56")
    p.block(3, 54, 138, 3, "#664c5d")
    p.block(0, 56, WIDTH, 3, "#d59a87")
    p.block(0, 59, WIDTH, 1, "#7e5b66")
    gradient(p, 60, 78, "#c99782", "#b37f72")
    for x, y, w in [(0, 64, 10), (30, 63, 10), (122, 70, 13),
                    (4, 74, 15), (54, 76, 11), (97, 63, 6), (126, 76, 7)]:
        p.block(x, y, w, 1, "#ac7d76")
    p.block(0, 79, WIDTH, 2, "#e2b492")
    p.block(0, 81, WIDTH, 2, "#75505d")
    gradient(p, 83, 95, "#503e52", "#3b3046")
    plant(p)
    return im


def dot_shadow(p, cx, y, half):
    p.shape([(cx-half, y), (cx-half+4, y-1), (cx+half-4, y-1),
             (cx+half, y), (cx+half-4, y+1), (cx-half+3, y+1)], "#97717a")


def sit(im, x, y, n, lean=0, bob=0, happy=False):
    d = ImageDraw.Draw(im)
    p = Brush(d, x, y)
    cat["tail"](p, n//3 % 6)
    cat["torso"](p, lean//2)
    if happy:
        face = Image.new("RGBA", (42, 35))
        f = Brush(ImageDraw.Draw(face), 2, 2)
        cat["head"](f, "smile", n//4 % 6)
        f.line([(23, 22), (25, 24), (29, 25), (32, 23)], INK)
        f.block(15, 20, 4, 2, "#f9a48b")
        f.block(31, 20, 2, 1, "#f9a48b")
        face = face.rotate([1, 3, 6, 7, 6, 3][n//3 % 6], Image.Resampling.NEAREST)
        im.paste(face, (x+17+lean, y+3+bob), face)
    else:
        cat["head"](Brush(d, x+19+lean, y+5+bob), "smile", n//3 % 6)
    return p


def keyboard(im, n):
    p = Brush(ImageDraw.Draw(im))
    dot_shadow(p, 61, 74, 29)
    # Little violet CRT and keyboard. Keys light up under alternating paws.
    p.block(101, 65, 14, 3, "#705973")
    p.block(106, 58, 5, 7, "#a782ab")
    p.shape([(99, 44), (117, 44), (120, 47), (120, 60), (118, 62),
             (99, 62), (96, 60), (96, 47)], "#ba97ce", INK)
    p.block(98, 47, 19, 12, "#463956")
    p.block(100, 48, 15, 9, "#305e61")
    p.block(101, 50, 7, 1, "#91dac1")
    p.block(101, 52, 3+n//4 % 8, 1, "#79b8aa")
    if n//5 % 2 == 0:
        p.block(102+n//4 % 7, 54, 2, 1, "#b8f0c9")
    p.block(116, 60, 1, 1, MINT)
    p.shape([(71, 66), (102, 64), (109, 71), (107, 74), (73, 76),
             (68, 72)], "#8f75b0", INK)
    p.shape([(72, 66), (101, 65), (106, 70), (73, 73), (70, 71)], "#cfb3dd")
    for row in range(2):
        for i in range(8):
            p.block(73+i*4+row, 68+row*2-i//4, 3, 1,
                    MINT if (i+n//2) % 8 == row else "#705982")
    beat = n % 8
    lift = [0, 1, 3, 4, 3, 1, 0, 0]
    body = sit(im, 29, 21, n, beat//4, int(beat in (2, 3)))
    cat["forepaw"](body, (42, 37), (56, 46-lift[(beat+4) % 8]))
    cat["forepaw"](body, (30, 39), (47, 48-lift[beat]))


def rock(p, cracked):
    p.shape([(93, 73), (90, 68), (94, 60), (98, 57), (101, 52),
             (110, 53), (116, 57), (120, 67), (118, 72), (110, 75)],
            "#77677d", "#463e58")
    p.shape([(92, 67), (97, 61), (103, 60), (107, 54), (111, 55),
             (109, 63), (101, 68)], "#aa93a1")
    p.shape([(103, 70), (110, 64), (115, 63), (119, 69), (115, 72)], "#645b74")
    p.shape([(94, 63), (96, 60), (100, 60), (102, 62), (98, 65)], "#e7ac4e", "#a57540")
    p.line([(95, 62), (97, 61), (100, 61)], "#ffe4a2")
    p.shape([(107, 64), (110, 60), (115, 59), (115, 62), (112, 65)], "#e7aa4e")
    p.block(112, 60, 2, 1, "#ffedaf")
    if cracked:
        p.line([(95, 60), (99, 63), (98, 65), (102, 67), (100, 71)], "#4b435d")


def coin(p, x, y):
    p.shape([(x-2, y), (x-1, y-2), (x+2, y-2), (x+3, y),
             (x+1, y+2), (x-1, y+2)], "#e3a34d", "#976844")
    p.block(x-1, y-1, 3, 1, "#ffe69d")


def pickaxe(p, hand, degrees):
    angle = math.radians(degrees)
    vx, vy = math.cos(angle), math.sin(angle)
    def at(length, offset=0):
        return (round(hand[0]+vx*length-vy*offset), round(hand[1]+vy*length+vx*offset))
    p.line([at(-6), at(18)], INK, 4)
    p.line([at(-6), at(18)], "#b57d56", 2)
    p.line([at(-4), at(12)], "#ddaf77")
    p.shape([at(10,-10), at(16,-7), at(20,-3), at(21,1), at(19,6),
             at(15,10), at(17,4), at(16,0), at(14,-4)], "#a7c9c3", INK)
    p.line([at(14,-7), at(19,-3), at(20,0)], "#e5f0ce")


def mine(im, n):
    p = Brush(ImageDraw.Draw(im))
    k = n % 24
    dot_shadow(p, 61, 74, 28)
    rock(p, 10 <= k < 21)
    # A small mine cart catches a freshly knocked nugget.
    p.block(121, 75, 18, 1, "#795b63")
    p.block(124, 70, 3, 4, INK); p.block(132, 70, 3, 4, INK)
    p.shape([(120, 65), (138, 65), (135, 72), (124, 72)], "#888497", INK)
    p.line([(122, 66), (136, 66)], "#d3bfd0")
    coin(p, 129, 65); coin(p, 133, 64)
    # Choreograph a wind-up, quick strike, a held impact and a slower recovery.
    angles = [-27,-36,-49,-63,-79,-93,-97,-80,-49,-13,11,18,
              18,16,13,10,7,4,0,-4,-8,-12,-16,-21]
    reaches = [0,0,-1,-2,-3,-3,-3,-2,0,2,5,6,6,6,5,5,4,3,2,1,0,0,0,0]
    reach = reaches[k]
    body = sit(im, 26, 21, n, reach//2, reach//3)
    hx = 44+reach
    hy = 32+round(reach*.7)
    pickaxe(p, (26+hx, 21+hy), angles[k])
    cat["forepaw"](body, (40, 35), (hx+3, hy-2))
    cat["forepaw"](body, (30, 39), (hx, hy))
    if 10 <= k <= 14:
        r = k-10
        for dx, dy in [(-2,-4), (1,-6), (4,-3)]:
            x, y = 95+dx*(r+1)//2, 60+dy*(r+1)//2
            p.line([(x, y), (x+dx//2, y+dy//2)], "#ffe3a0")
    if 10 <= k <= 21:
        t = (k-10)/11
        coin(p, round(97+32*t), round(60+5*t-15*math.sin(math.pi*t)))


def along(keys, frame):
    """Linear in-betweens for strictly ordered artist-placed key poses."""
    for (a, v), (b, w) in zip(keys, keys[1:]):
        if frame <= b:
            return v+(w-v)*(frame-a)/(b-a)
    return keys[-1][1]


def walking_cat(n, stretch, swipe):
    im = Image.new("RGBA", (78, 61))
    d = ImageDraw.Draw(im)
    p = Brush(d)
    trot = [0, 1, 3, 3, 1, 0, -2, -3, -2, -1][n % 10]
    upswing = 2 if trot < 0 else 0
    # The fore and hind legs on the far side alternate with the near pair.
    def leg(hip, toe, far):
        x, y = hip
        tx, ty = toe
        p.line([(x, y), (x-2, y+4), (tx, ty-1), (tx+2, ty)], INK, 5)
        p.line([(x, y), (x-2, y+4), (tx, ty-1), (tx+2, ty)],
               "#cc793c" if far else GOLD, 3)
        p.block(tx, ty-1, 5, 2, "#edbd85" if far else CREAM)
    leg((23,41), (23-trot*2,51-upswing), True)
    leg((44,41), (42+trot*2,50-(2-upswing)), True)
    # An upright striped tail unfurls behind the cat mid-leap.
    tip = (8-stretch, 23+trot)
    tail = [(22,40), (16,39), (12,34), (12-stretch,29),
            (tip[0]+1,tip[1]+2), tip]
    p.line(tail, INK, 7)
    p.line(tail, GOLD, 5)
    p.line([(11-stretch,29), (14-stretch,29)], "#a75734", 2)
    p.block(tip[0]-1, tip[1]-1, 4, 3, CREAM)
    p.shape([(17,40), (18,34), (24,30), (36,30), (48,28), (54,31),
             (54,37), (48,44), (37,46), (23,45)], GOLD, INK)
    p.line([(20,37), (26,34), (28,34)], "#a85732", 2)
    p.line([(20,41), (24,39)], "#a85732", 2)
    p.shape([(30,31), (43,29), (49,26), (54,29), (53,36), (48,43),
             (41,44), (37,41), (32,42)], "#fff0d6", INK)
    p.shape([(47,33), (52,30), (54,33), (52,39), (49,38)],
            "#9b63c1", INK)
    p.block(32, 33, 1, 6, "#c3abd4")
    leg((23,42), (21+trot*2-stretch*2,52-(2-upswing)), False)
    reach = swipe+stretch*2
    leg((46,41), (45-trot*2+reach,52-upswing-swipe//2), False)
    cat["head"](Brush(d, 31+stretch, 7+int(trot>1)), "smile", n//3 % 6)
    return im


def yarn_ball(p, x, y, roll, right):
    direction = 1 if right else -1
    thread = [(x-direction*d, y+dy) for d, dy in
              [(3,3),(6,6),(10,8),(14,7),(16,5),(19,6),(21,8)]]
    p.line(thread, "#875871")
    shape = [(x-6,y-1), (x-5,y-4), (x-2,y-6), (x+2,y-6),
             (x+5,y-4), (x+6,y-1), (x+6,y+2), (x+3,y+5),
             (x-2,y+6), (x-5,y+4), (x-6,y+2)]
    p.shape(shape, "#d67d98", "#79516f")
    # Curved stitches rotate inside the ball independently of the rolling path.
    angle = roll*TAU/12
    def turn(a, b):
        return (x+round(a*math.cos(angle)-b*math.sin(angle)),
                y+round(a*math.sin(angle)+b*math.cos(angle)))
    for d in (-3, 0, 3):
        p.line([turn(-3,d-1),turn(-1,d+1),turn(2,d),turn(4,d-2)], "#ffbfad")
    p.block(x-3, y-4, 2, 1, "#ffe0c4")


def chase(im, n):
    p = Brush(ImageDraw.Draw(im))
    k = n % 60
    right = n < 60
    cx = along([(0,39),(7,39),(12,43),(18,50),(28,69),
                (38,92),(47,101),(54,105),(59,105)], k)
    ball = along([(0,67),(7,67),(12,83),(23,112),(34,131),
                  (38,135),(43,130),(50,111),(59,78)], k)
    if not right:
        cx, ball = WIDTH-cx, WIDTH-ball
    bx = round(ball)
    leap = math.sin((k-27)*math.pi/16) if 27 <= k <= 43 else 0
    by = 66 - (round(6*math.sin(math.pi*(k-8)/17)) if 8 <= k <= 25 else 0)
    # Short paw taps lift the ball before it rolls to the other side of the desk.
    dot_shadow(p, bx, 73, 7)
    dot_shadow(p, round(cx), 74, round(22-7*leap))
    stretch = round(3*leap)
    swipe = round(8*math.sin(math.pi*(k-4)/10)) if 4 <= k <= 14 else 0
    actor = walking_cat(n, stretch, swipe)
    anchor = 34
    if not right:
        actor = actor.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
        anchor = actor.width-1-anchor
    jog = int(13 <= k <= 28 and n % 5 < 2)
    im.paste(actor, (round(cx)-anchor, 20-round(9*leap)-jog), actor)
    yarn_ball(p, bx, by, (n if right else -n), right)
    if 8 <= k < 11:
        for d in (0,4):
            p.line([(bx+(-5 if right else 5), by-8-d),
                    (bx+(-3 if right else 3), by-6-d)], "#ffe7be")


def heart(p, x, y, size, fill):
    coords = [(0,1), (1,0), (2,0), (3,1), (4,0), (5,0), (6,1),
              (6,3), (3,6), (0,3)]
    p.shape([(x+round((a-3)*size), y+round((b-3)*size)) for a,b in coords],
            fill, "#9b5f80" if size >= 1 else None)
    if size >= 1:
        p.block(x-2, y-2, 2, 1, "#ffe1cc")


def hand(p, x, y):
    # A mitten-like open hand with individually outlined fingers and a knitted cuff.
    p.shape([(x+13,y-6),(x+17,y-5),(x+20,y-2),(x+18,y+2),(x+14,y+3),
             (x+10,y+5),(x+6,y+5),(x+3,y+4),(x+2,y+6),(x,y+6),
             (x-1,y+5),(x-3,y+6),(x-5,y+5),(x-6,y+4),(x-6,y+2),
             (x-8,y+3),(x-10,y+2),(x-10,y),(x-8,y-2),(x-3,y-3),
             (x,y-5),(x+6,y-6)], "#f8c394", "#81585e")
    p.line([(x-7,y+1),(x-4,y-1),(x-1,y-1)], "#d88e77")
    p.line([(x-3,y+4),(x,y+1),(x+2,y+1)], "#d88e77")
    p.line([(x+2,y+4),(x+4,y+2),(x+6,y+2)], "#d88e77")
    p.line([(x-1,y-4),(x+4,y-5),(x+8,y-5)], "#ffe1b0")
    p.shape([(x+12,y-7),(x+17,y-8),(x+22,y-4),(x+23,y-1),
             (x+20,y+4),(x+16,y+5),(x+13,y+2)], "#88b8b0", "#506a78")
    p.line([(x+15,y-5),(x+17,y+2)], "#c1e3ca")
    p.line([(x+18,y-5),(x+20,y+1)], "#66969b")


def purr(im, n):
    p = Brush(ImageDraw.Draw(im))
    # Soft button-tufted cushion under the kneading paws.
    p.shape([(38,70),(43,66),(88,64),(98,67),(100,71),
             (95,75),(55,78),(40,76)], "#937ba8", "#67536f")
    p.line([(42,71),(53,74),(87,72),(97,69)], "#d2afc4", 2)
    p.block(92, 68, 3, 1, "#715d83")
    cycle = n % 30
    stroke = (1-math.cos(TAU*cycle/30))/2
    arch = round(3*stroke)
    body = sit(im, 31, 20, n, 3-arch, -arch, happy=True)
    # Two paws knead out of phase while the cat leans into the moving hand.
    k = n % 12
    knead = [0,0,1,2,3,3,2,2,1,0,0,0]
    cat["forepaw"](body, (42,37), (50,48-knead[(k+6) % 12]))
    cat["forepaw"](body, (31,39), (43,49-knead[k]))
    hand(p, 79-round(12*stroke), 20-round(2*stroke)-int(cycle>=17 and cycle<26))
    for delay, ox, wave in [(0,83,0), (10,95,3), (21,87,8)]:
        age = (n+delay) % 36
        if 2 <= age <= 28:
            px = ox+round(2*math.sin((age+wave)*TAU/32))
            py = 44-round(age*.8)
            scale = .6 if age < 6 or age > 23 else 1
            heart(p, px, py, scale, "#f5a6ac" if delay else "#f28aa2")
    if cycle in (12,13,14,15,16):
        p.line([(54,24),(52,23),(51,21)], "#f4cca5")
        p.line([(52,27),(49,26)], "#f4cca5")


def render(region):
    bg = room(region)
    target = ASSETS / f"pet-{region}.mp4"
    command = [
        "ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-f", "rawvideo",
        "-pixel_format", "rgb24", "-video_size", f"{WIDTH}x{HEIGHT}",
        "-framerate", str(FPS), "-i", "-", "-an", "-vf", "scale=576:384:flags=neighbor",
        "-c:v", "libx264", "-profile:v", "baseline", "-level", "3.0", "-preset", "slow",
        "-crf", "22", "-pix_fmt", "yuv420p", "-g", str(FPS), "-keyint_min", str(FPS),
        "-sc_threshold", "0", "-video_track_timescale", "12000", "-tag:v", "avc1",
        "-movflags", "+faststart", str(target),
    ]
    with subprocess.Popen(command, stdin=subprocess.PIPE) as encoder:
        for action in (keyboard, mine, chase, purr):
            for n in range(CHAPTER):
                im = bg.copy()
                action(im, n)
                encoder.stdin.write(im.tobytes())
        encoder.stdin.close()
        if encoder.wait():
            raise RuntimeError(f"Encoding failed for {region}")
    print(f"{target.name}: {target.stat().st_size:,} bytes", flush=True)


if __name__ == "__main__":
    for place in PALETTES:
        render(place)
