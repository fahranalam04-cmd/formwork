# Nobody shouts, grunts or blows a whistle here (his word, 23 December: too much, and silly). Effort is a short breath out. PUFF: one man breathing out hard, picked for having no voice and no note in them
MOMENTS |= dict(
    puff_a=("exhale__718967", 24.76, 0.28),
    puff_b=("exhale__718967", 2.72, 0.28),
    puff_c=("exhale__718967", 14.66, 0.28),
    puff_d=("exhale__718967", 13.39, 0.28),
)
# ================ American football. The pads are from one tape of players on a field
F_ = "Football_grunts_and_hits_on_field"
MOMENTS |= dict(
    fb_hit_a=(F_, 15.44, 1.0),
    fb_hit_b=(F_, 16.76, 0.8),
    fb_hit_c=(F_, 19.90, 0.9),
    fb_helmet=("collision__322927", 6.45, 0.4),
    fb_slam_a=("collision__662107", 18.0, 1.2),
    fb_slam_b=("collision__662107", 23.5, 1.2),
    fb_turf_a=("cleats__328932", 0.38, 0.4),
    fb_turf_b=("cleats__328932", 1.79, 0.4),
    fb_turf_c=("cleats__127955", 0.56, 0.4),
    fb_crowd=("CRWDSprt_Football_crowd", 60, 16),
    fb_roar=("Football_cheers_huge", 5.0, 14),
)
# a tackle is struck once and then it is over: the real pads (a practice, with a sack in it), a body behind them, the second man's pads a moment later, and a little cloth. The first try was three quarters of a second of level crackle (check/heard.py measures it now)
MOMENTS |= dict(
    fb_sack=("collision__322927", 20.86, 0.6),
    fb_pad_a=("collision__322927", 6.46, 0.35),
    fb_pad_b=("collision__322927", 4.89, 0.45),
    fb_pad_c=("collision__322927", 4.065, 0.40),
    fb_pad_d=("collision__322927", 3.795, 0.25),
    fb_body_a=("R15_20_Padded_Hits", 3.11, 0.5),
    fb_body_b=("R15_20_Padded_Hits", 5.745, 0.5),
    fb_body_c=("R15_20_Padded_Hits", 8.705, 0.5),
)


# "The football grunt sounds weird" (24 December). It was the tackle itself: the pads and the sack ring at one note of 150 to 320 Hz for 0.2 s, just where a man's voice lies, a layer came from a tape with real grunts on it, and a breath followed. Now that tape and the breath are gone, and no layer may hold a note: dry() keeps how a sound rises and falls and its colour, but not its pitch
def dry(
    x, keep=0.008, w=256, seed=3
):  # the first instant is the real recording: a click has no note. What rings after it becomes the same noise without one
    y = breathy(np.r_[np.zeros(w), x, np.zeros(w)], w, seed)[w : w + len(x)]
    y = np.r_[y, np.zeros(max(0, len(x) - len(y)))]
    e = lambda v: np.sqrt(uniform_filter1d(v**2, 240, mode="constant") + 1e-9)
    y = y * e(x) / e(y)
    k = np.clip((np.arange(len(x)) / SR - keep) / 0.006, 0, 1)
    return x * np.cos(k * np.pi / 2) + y * np.sin(k * np.pi / 2)


for i, (one, two, body, gear, late, r) in enumerate(
    (
        ("fb_pad_a", "fb_pad_b", "fb_body_a", "fb_slam_a", 0.044, 0.92),
        ("fb_pad_b", "fb_pad_a", "fb_body_b", "fb_slam_b", 0.056, 0.90),
        ("fb_helmet", "fb_pad_b", "fb_body_c", "fb_slam_a", 0.036, 0.86),
    )
):
    put(
        "gridiron",
        f"crash_{i + 1}",
        over(
            (dry(blow(one, 0.26, 160, 9000, r, 0.15, 1.8), seed=i), 0, 0),
            (dry(blow(one, 0.12, 1000, 9500, r, 0.1, 1.5), seed=10 + i), 2, 0),
            (dry(blow(body, 0.34, 85, 1200, 0.86, 0.2, 1.6), 0.004, 512, 20 + i), -1, 0.001),
            (dry(blow(two, 0.20, 250, 8000, r * 1.04, 0.12, 1.8), seed=30 + i), -6, late),
            (dry(blow(two, 0.10, 1200, 9000, r * 1.04, 0.1, 1.6), seed=40 + i), -5, late),
            (blow(gear, 0.34, 900, 8000, 1.1, 0.08, 2.2), -13, 0.012),
        ),
        -12,
    )
for i, n in enumerate("abc"):
    put("gridiron", f"cleat_{i + 1}", blow(f"fb_turf_{n}", 0.26, 120, 11000, 1, 0.3), -22)
for i, n in enumerate("ab"):
    put(
        "gridiron",
        f"fall_{i + 1}",
        over(
            (blow(f"fb_slam_{n}", 0.7, 85, 6000, 0.88, 0.3), 0, 0),
            (blow("designers-choice/bodyfall_grass.flac", 0.5, 110, 9000, 1, 0.3), -3, 0.01),
        ),
        -15,
    )
for i, a in enumerate((0, 5.5)):
    put(
        "gridiron",
        f"roar_{i + 1}",
        shape(band(piece("fb_roar"), 150, 9000)[int(a * SR) :], 3.6, 1, 0.45, 1, 0.9),
        -18,
    )
place("gridiron", [("fb_crowd", 0)], 13)

# ================ boxing: leather on leather, his breath with every punch, one bell, and a gym at work around him
MOMENTS |= dict(
    bx_bell=("CU_Fight_Rings", 0, 3.0),
    bx_jab_a=("heavybag__192589", 1.63, 0.5),
    bx_jab_b=("heavybag__192589", 26.32, 0.5),
    bx_jab_c=("heavybag__655327", 6.41, 0.5),
    bx_big_a=("heavybag__637254", 22.44, 0.6),
    bx_big_b=("heavybag__766864", 0.43, 0.5),
    bx_big_c=("heavybag__637254", 7.32, 0.6),
    bx_room_a=("Hitting_punching_bag", 31.75, 1.0),
    bx_room_b=("Hitting_punching_bag", 33.78, 0.5),
    bx_breath_a=("exhale__718967", 8.76, 0.4),
    bx_breath_b=("exhale__718967", 20.83, 0.4),
    bx_breath_c=("exhale__718967", 19.66, 0.3),
    bx_step_a=("shoes__178887", 16.0, 0.4),
    bx_step_b=("shoes__178887", 12.04, 0.4),
    bx_gym=("gym__637247", 2.0, 22),
)
put("boxing", "bell_1", voice("bx_bell", 2.2, 200, 7000, late=0.12, rise=0.001), -17)
for i, n in enumerate("abc"):
    put(
        "boxing",
        f"jab_{i + 1}",
        even(
            over(
                (blow(f"bx_jab_{n}", 0.30, 85, 12000, 1, 0.3), 0, 0),
                (blow("bx_room_b", 0.35, 120, 8000, 1.05, 0.3), -7, 0.002),
            )
        ),
        -12.5,
    )
for i, n in enumerate("abc"):
    put(
        "boxing",
        f"cross_{i + 1}",
        even(
            over(
                (blow(f"bx_big_{n}", 0.42, 80, 11000, 0.96, 0.18, 1.4), 0, 0),
                (blow(f"bx_jab_{'bca'[i]}", 0.25, 200, 12000, 0.92, 0.3), -3, 0),
                (blow("bx_room_a", 0.55, 100, 8000, 0.95, 0.12, 1.7), -10, 0.002),
            )
        ),
        -11.5,
    )
for i, n in enumerate("abc"):
    put(
        "boxing", f"breath_{i + 1}", voice(f"bx_breath_{n}", (0.32, 0.32, 0.22)[i], 250, 11000, late=0.5), -19
    )
for i in range(2):
    put(
        "boxing",
        f"chain_{i + 1}",
        shape(
            band(read(HERE / "raw/usc-tapes/chain_rattle.flac"), 300, 7000), 0.5, (0.8, 0.72)[i], 0.3, 1, 0.03
        ),
        -27,
    )
for i, n in enumerate("ab"):
    put("boxing", f"step_{i + 1}", blow(f"bx_step_{n}", 0.22, 110, 8000, 1, 0.3), -26)
place("boxing", [("bx_gym", 0)], 14)

# ================ baseball: a real bat, then the stadium that heard it. The crack and the crowd that jumps up are from the same tape of a big league game
MOMENTS |= dict(
    bb_crowd=("Baseball_walla_from_high", 14.0, 18),
    bb_up_a=("Big_League_baseball_game", 30.55, 5.2),
    bb_up_b=("Big_League_baseball_game", 6.6, 5.2),
    bb_park=("Big_League_baseball_game", 29.98, 0.7),
    bb_step_a=("cleats__328934", 12.86, 0.4),
    bb_step_b=("cleats__328934", 16.35, 0.4),
)
for i, n in enumerate("abc"):
    put(
        "baseball",
        f"bat_{i + 1}",
        over(
            (blow(f"freesound/bat_{n}.flac", 0.38, 120, 13000, (1, 1, 0.96)[i], 0.3), 0, 0),
            (blow("bb_park", 0.5, 200, 9000, 1, 0.3), -13, 0.012),
        ),
        -12.5,
    )
for i, n in enumerate("ab"):
    put("baseball", f"roar_{i + 1}", voice(f"bb_up_{n}", 4.2, 160, 9000, late=0.45, rise=0.5), -16)
for i, n in enumerate("ab"):
    put("baseball", f"step_{i + 1}", blow(f"bb_step_{n}", 0.15, 120, 9000, 1, 0.2, 1.5), -24)
place("baseball", [("bb_crowd", 0)], 13)

# ================ golf: birds, the club coming through the air, one clean crack off the face, and the ball rattling into the cup
MOMENTS |= dict(
    gf_air_a=("Golf_swings", 41.90, 0.60),
    gf_air_b=("Golf_swings", 36.80, 0.60),
    gf_air_c=("Golf_swings", 28.92, 0.60),
    gf_drive_a=("golf__driver__622415", 5.84, 0.4),
    gf_drive_b=("golf__driver__622415", 7.42, 0.4),
    gf_drive_c=("golf__driver__593483", 0.65, 0.4),
    gf_cup_a=("golf__cup__593482", 4.30, 0.7),
    gf_cup_b=("golf__cup__512505", 0.06, 1.6),
    gf_course=("golf__course__855957", 0, 28),
)
for i, n in enumerate("abc"):
    put("golf", f"air_{i + 1}", breathy(voice(f"gf_air_{n}", 0.42, 170, 9000, late=0.5)), -21)
    put(
        "baseball",
        f"air_{i + 1}",
        breathy(voice(f"gf_air_{n}", 0.40, 160, 8000, 0.88, late=0.5), seed=9),
        -21,
    )
for i, n in enumerate("abc"):
    put(
        "golf",
        f"drive_{i + 1}",
        over(
            (blow(f"gf_drive_{n}", 0.34, 170, 14000, 1, 0.3), 0, 0),
            (blow(f"freesound/golf_{n}.flac", 0.22, 150, 12000, 1, 0.3), -5, 0),
        ),
        -11,
    )
for i, n in enumerate("ab"):
    put("golf", f"cup_{i + 1}", blow(f"gf_cup_{n}", (0.6, 1.4)[i], 180, 10000, 1, 0.5), -17)
MOMENTS |= dict(gf_clap=("CU_Crowd_Applause", 105.5, 4.5))
put("golf", "clap_1", voice("gf_clap", 3.6, 250, 9000, late=0.35, rise=0.5), -22)
for i, n in enumerate("cab"):
    put("golf", f"turf_{i + 1}", blow(f"fb_turf_{n}", 0.24, 140, 7000, 0.9, 0.3), -26)
place(
    "golf", [("gf_course", 0)], 14, lo=250, hi=2200
)  # the birds are far off: what is over 2 kHz is them, and they stood in front of the club

# ================ basketball: rubber soles crying on a wooden floor, the ball in his palms, the net, and the ball coming down on the boards
C_ = "Basketball_dribbling_and_shooting"
MOMENTS |= dict(
    bk_ball_a=(C_, 11.18, 0.55),
    bk_ball_b=(C_, 13.15, 0.42),
    bk_ball_c=(C_, 27.59, 0.7),
    bk_near_a=("basketball__dribble__396309", 4.37, 0.4),
    bk_near_b=("basketball__ballhand__88499", 18.51, 0.4),
    bk_near_c=("basketball__dribble__461118", 2.97, 0.4),
    bk_hand=("basketball__ballhand__442575", 0, 0.3),
    bk_squeak_a=("basketball__squeak__68247", 16.22, 0.34),
    bk_squeak_b=("basketball__squeak__68247", 49.02, 0.34),
    bk_squeak_c=("basketball__squeak__88502", 4.59, 0.36),
    bk_hall=("basketball__squeak__68247", 0.5, 40),
)
for i, n in enumerate("abc"):
    put(
        "basketball",
        f"ball_{i + 1}",
        even(
            over(
                (blow(f"bk_near_{n}", 0.30, 85, 11000, 1, 0.3), 0, 0),
                (blow(f"bk_ball_{n}", (0.5, 0.40, 0.6)[i], 90, 10000, 1, 0.3), -2, 0.001),
            )
        ),
        -11,
    )
for i, n in enumerate("abc"):
    put(
        "basketball",
        f"squeak_{i + 1}",
        voice(f"bk_squeak_{n}", (0.30, 0.30, 0.32)[i], 500, 11000, late=0.5, rise=0.006),
        -19,
    )
for i, r in enumerate((1, 0.92, 1.08)):
    put("basketball", f"hand_{i + 1}", blow("bk_hand", 0.24, 120, 9000, r, 0.3), -20)
for i, n in enumerate("ab"):
    put("basketball", f"net_{i + 1}", blow(f"freesound/swish_net_{n}.flac", 0.48, 250, 13000, 1, 0.35), -13)
for i, n in enumerate("ab"):
    put(
        "basketball",
        f"land_{i + 1}",
        blow(f"freesound/sneaker_wood_{n}.flac", 0.30, 90, 9000, 0.95, 0.3),
        -20,
    )
place("basketball", [("bk_hall", 0)], 15, lo=120, flat=0.55, steady=0.85)

# ================ volleyball: a hand flat on the ball in a big sports hall, shoes that squeak, one whistle before the serve
V_ = "spike__379337"
MOMENTS |= dict(
    vb_hit_a=(V_, 1.24, 0.60),
    vb_hit_b=(V_, 0.05, 0.75),
    vb_hit_c=(V_, 3.94, 0.58),
    vb_close_a=("spike__497968", 4.12, 0.35),
    vb_close_b=("hall__384659", 44.16, 0.35),
    vb_close_c=("hall__384659", 90.25, 0.35),
    vb_floor_a=("hall__655469", 31.82, 0.75),
    vb_floor_b=("hall__655469", 22.05, 0.55),
    vb_hall=("volleyball__hall__343159", 44, 24),
)
for i, n in enumerate("abc"):
    put(
        "volleyball",
        f"spike_{i + 1}",
        even(
            over(
                (blow(f"vb_close_{n}", 0.26, 95, 11000, 1, 0.3), 0, 0),
                (blow(f"vb_hit_{n}", 0.55, 90, 10000, 1, 0.3), -2, 0),
            )
        ),
        -10,
    )
for i, n in enumerate("ab"):
    put("volleyball", f"floor_{i + 1}", blow(f"vb_floor_{n}", (0.70, 0.5)[i], 85, 9000, 1, 0.3), -14)
for i, n in enumerate("bc"):
    put(
        "volleyball",
        f"squeak_{i + 1}",
        voice(f"bk_squeak_{n}", (0.28, 0.30)[i], 900, 10000, 0.94, late=0.5, rise=0.01),
        -23,
    )
for i, n in enumerate("ab"):
    put(
        "volleyball",
        f"step_{i + 1}",
        blow(f"freesound/sneaker_wood_{n}.flac", 0.30, 90, 9000, 1.05, 0.3),
        -21,
    )
place("volleyball", [("vb_hall", 0)], 14, flat=0.4)

# ================ martial arts: a bare shin into a bag, bare feet on straw, and a short breath
MOMENTS |= dict(
    ma_kick_a=("martial__kick__753427", 8.95, 0.5),
    ma_kick_b=("martial__kick__334229", 2.35, 0.5),
    ma_kick_c=("martial__kick__390644", 22.0, 0.6),
    ma_kick_d=("martial__kick__753427", 1.27, 0.5),
    ma_foot_a=("martial__step__245938", 0.66, 0.4),
    ma_foot_b=("martial__step__245938", 1.29, 0.4),
    ma_foot_c=("martial__step__51145", 4.15, 0.4),
    ma_room=("boxing__gym__338289", 20, 24),
)
for i, n in enumerate("abcd"):
    put(
        "martial-arts",
        f"kick_{i + 1}",
        even(
            band(
                over(
                    (blow(f"ma_kick_{n}", 0.42, 135, 12000, (0.95, 1, 0.95, 0.9)[i], 0.2, 1.4), 0, 0),
                    (blow(f"ma_kick_{'badc'[i]}", 0.30, 140, 5000, 0.9, 0.3), -4, 0),
                ),
                105,
                None,
                4,
            )
        ),
        -12.5,
    )
for i, n in enumerate("abcd"):
    put(
        "martial-arts", f"breath_{i + 1}", breathy(voice(f"puff_{n}", 0.22, 200, 7000, 0.92, late=0.4)), -19
    )  # the first ones had a steady note at 4 kHz in the shout and a golf club for the leg: he heard a whistle
for i, n in enumerate("abc"):
    put(
        "martial-arts",
        f"foot_{i + 1}",
        band(blow(f"ma_foot_{n}", 0.24, 160, 8000, 1, 0.3), 170, None, 4),
        -22,
    )
place("martial-arts", [("ma_room", 0)], 13, lo=150, hi=3600, steady=0.9)

# ================ tennis: the serve as the strings say it, the ball on a hard court, a game two courts away
MOMENTS |= dict(
    tn_serve_a=("tennis__serve__338122", 7.80, 0.5),
    tn_serve_b=("tennis__serve__338122", 11.68, 0.5),
    tn_court_a=("tennis__bounce__533410", 0.68, 0.4),
    tn_court_b=("tennis__bounce__533410", 6.47, 0.4),
    tn_court_c=("tennis__bounce__533410", 2.51, 0.4),
)
MOMENTS |= dict(tn_game=("tennis__ambience__856774", 45, 20), tn_birds=("tennis__ambience__574767", 0, 24))
place("tennis", [("tn_game", 0), ("tn_birds", -12)], 13, hi=2600)
for i, (n, m) in enumerate((("tn_serve_a", "a"), ("tn_serve_b", "b"), ("tn_serve_a", "c"))):
    put(
        "tennis",
        f"serve_{i + 1}",
        even(
            over(
                (blow(n, 0.36, 110, 13000, (1, 1, 0.97)[i], 0.3), 0, 0),
                (blow(f"freesound/racket_{m}.flac", 0.28, 110, 12000, 1, 0.3), -2, 0),
            )
        ),
        -12,
    )
for i, n in enumerate("abc"):
    put("tennis", f"court_{i + 1}", blow(f"tn_court_{n}", 0.30, 110, 11000, 1, 0.3), -14)
for i, n in enumerate("cd"):
    put("tennis", f"out_{i + 1}", breathy(voice(f"puff_{n}", 0.24, 200, 7000, 1, late=0.45)), -22)
for i, n in enumerate("ab"):
    put("tennis", f"step_{i + 1}", blow(f"freesound/dirt_{n}.flac", 0.26, 160, 9000, 1.1, 0.3), -24)

# ================ badminton: a tight high crack in a hall, and shoes that never stop squeaking
MOMENTS |= dict(
    bd_smash_a=("badminton__shuttle__499399", 9.36, 0.5),
    bd_smash_b=("badminton__smash__379325", 4.92, 0.7),
    bd_smash_c=("badminton__smash__497962", 7.68, 0.35),
    bd_squeak=("badminton__squeak__479963", 4.98, 0.5),
    bd_hall=("hall__655469", 1, 28),
    bd_drop=("badminton__shuttle__499399", 4.39, 0.4),
)
for i, n in enumerate("abc"):
    put(
        "badminton",
        f"smash_{i + 1}",
        over(
            (blow(f"bd_smash_{n}", (0.40, 0.60, 0.30)[i], 220, 14000, 1, 0.3), 0, 0),
            *([(blow("bd_smash_b", 0.55, 220, 9000, 1.04, 0.3), -9, 0.004)] if n == "c" else []),
        ),
        -12,
    )
put("badminton", "squeak_1", voice("bd_squeak", 0.34, 700, 10000, late=0.5), -24)
for i, n in enumerate("bc"):
    put(
        "badminton",
        f"squeak_{i + 2}",
        voice(f"bk_squeak_{n}", (0.28, 0.30)[i], 900, 10000, 1.08, late=0.5, rise=0.01),
        -24,
    )
for i, n in enumerate("ab"):
    put(
        "badminton",
        f"step_{i + 1}",
        blow(f"freesound/sneaker_wood_{n}.flac", 0.26, 110, 9000, 1.12, 0.3),
        -23,
    )
for i, r in enumerate((1.1, 1.0, 1.2)):
    put("badminton", f"drop_{i + 1}", blow("bd_drop", 0.20, 500, 9000, r, 0.3), -27)
place("badminton", [("bd_hall", 0)], 13)

# ================ soccer: a boot through the ball, the net it stretches, and a whole ground on its feet
MOMENTS |= dict(
    sc_kick_a=("soccer__kick__261267", 0.02, 0.4),
    sc_kick_b=("soccer__kick__813402", 0.55, 0.4),
    sc_kick_c=("soccer__kick__521825", 1.92, 0.4),
    sc_net_a=("soccer__net__543167", 0.24, 0.6),
    sc_net_b=("soccer__net__543167", 0.85, 0.65),
    sc_goal_a=("soccer__goalroar__829455", 15.1, 6.5),
    sc_goal_b=("soccer__goalroar__130568", 1.6, 6.5),
    sc_ground=("soccer__bed__424354", 1, 20),
)
for i, n in enumerate("abc"):
    put(
        "football",
        f"boot_{i + 1}",
        even(
            over(
                (blow(f"sc_kick_{n}", 0.30, 120, 11000, (1, 0.96, 0.96)[i], 0.3), 0, 0),
                (blow(f"freesound/soccer_{n}.flac", 0.30, 115, 9000, 1, 0.3), -4, 0),
            )
        ),
        -12,
    )
for i, n in enumerate("ab"):
    put(
        "football",
        f"net_{i + 1}",
        over(
            (blow(f"sc_net_{n}", 0.5, 130, 11000, 0.92, 0.35), 0, 0),
            (blow(f"freesound/swish_net_{n}.flac", 0.45, 200, 8000, 0.7, 0.3), -5, 0.02),
        ),
        -16,
    )
for i, n in enumerate("ab"):
    put("football", f"goal_{i + 1}", voice(f"sc_goal_{n}", 5.2, 150, 9000, late=0.5, rise=0.45), -13)
for i, n in enumerate("ab"):
    put("football", f"step_{i + 1}", blow(f"fb_turf_{n}", 0.24, 120, 11000, 1.08, 0.3), -24)
for i, n in enumerate("cab"):
    put("football", f"roll_{i + 1}", blow(f"fb_turf_{n}", 0.24, 120, 7000, 0.8, 0.3), -26)
place("football", [("sc_ground", 0)], 14)

# ================ swimming: legs that never stop kicking, a hand going in, one gulp of air
MOMENTS |= dict(
    sw_in_a=("swimming__stroke__530158", 3.44, 0.7),
    sw_in_b=("swimming__stroke__530158", 5.42, 0.7),
    sw_in_c=("swimming__stroke__530158", 8.66, 0.7),
    sw_in_d=("swimming__splash__637823", 0.52, 1.2),
    sw_pull_a=("swimming__stroke__675570", 0.70, 1.0),
    sw_pull_b=("swimming__stroke__675570", 5.15, 1.0),
    sw_air_a=("swimming__breath__401333", 0.24, 0.62),
    sw_air_b=("swimming__breath__389996", 1.08, 0.60),
    sw_kick=("swimming__kick__450816", 28, 17),
)
# a hand going in: a short clean splash that is over in a third of a second, the drops that fall back, and under it the soft push of the pull, felt more than heard. The first try was nearly a second of level hiss
for i, n in enumerate("abc"):
    put(
        "swimming",
        f"stroke_{i + 1}",
        over(
            (blow(f"sw_in_{n}", 0.42, 140, 9000, 0.90, 0.10, 2.2), 0, 0),
            (blow("sw_in_d", 0.36, 300, 9500, (1, 0.93, 1.07)[i], 0.10, 2.2), -2, 0.012),
            (
                voice(
                    f"sw_pull_{'aba'[i]}", 0.75, 120, 900, (0.9, 0.85, 0.8)[i], late=0.25, calm=1.6, rise=0.12
                ),
                -17,
                0.08,
            ),
        ),
        -14,
    )
for i, n in enumerate("ab"):
    put(
        "swimming",
        f"air_{i + 1}",
        breathy(voice(f"sw_air_{n}", (0.42, 0.40)[i], 300, 8000, (1.15, 1.1)[i], late=0.5, rise=0.05)),
        -24,
    )
place("swimming", [("sw_kick", 0)], 14, lo=130, flat=0.4)

# ================ climbing: chalk and skin on every hold, rubber on the footholds, and how hard he is breathing
MOMENTS |= dict(
    cl_hold_a=("climbing__slap__802602", 19.15, 0.4),
    cl_hold_b=("climbing__slap__802602", 20.31, 0.4),
    cl_hold_c=("climbing__slap__862895", 6.93, 0.4),
    cl_chalk_a=("climbing__clap__125406", 9.18, 0.4),
    cl_chalk_b=("climbing__clap__125406", 6.70, 0.4),
    cl_air_a=("climbing__breath__776564", 10.70, 1.1),
    cl_air_b=("climbing__breath__776564", 12.90, 1.1),
    cl_hall=("basketball__hall__188215", 0, 20),
)
for i, n in enumerate("abc"):
    put(
        "climbing",
        f"hold_{i + 1}",
        over(
            (blow(f"cl_hold_{n}", 0.30, 110, 9000, 0.94, 0.3), 0, 0),
            (blow(f"cl_chalk_{'aba'[i]}", 0.26, 500, 12000, 1, 0.3), -5, 0.002),
            (blow("fsd50k/430599.wav", 0.30, 300, 9000, (1, 0.95, 1.05)[i], 0.3), -9, 0.06),
        ),
        -15,
    )
for i, n in enumerate("ab"):
    put("climbing", f"air_{i + 1}", voice(f"cl_air_{n}", 0.95, 250, 9000, late=0.5, rise=0.12), -23)
for i, n in enumerate(("32635", "32646")):
    put("climbing", f"toe_{i + 1}", blow(f"fsd50k/{n}.wav", 0.22, 200, 9000, 0.9, 0.3), -24)
place("climbing", [("cl_hall", 0)], 14, lo=140, hi=6000, steady=0.95)

# ================ running: spikes and rubber on a track, and breath in time with the stride
MOMENTS |= dict(
    rn_step_a=("running__steps__170505", 6.42, 0.4),
    rn_step_b=("running__steps__170501", 8.32, 0.4),
    rn_step_c=("running__steps__170505", 8.78, 0.4),
    rn_step_d=("running__steps__170501", 9.10, 0.4),
    rn_in=("running__breath__260187", 3.55, 0.34),
    rn_out=("running__breath__260187", 3.24, 0.31),
    rn_in2=("running__breath__260187", 4.20, 0.36),
    rn_out2=("running__breath__260187", 4.57, 0.30),
    rn_open=("tennis__ambience__490341", 6, 26),
)
for i, n in enumerate("abcd"):
    put(
        "running",
        f"step_{i + 1}",
        even(
            over(
                (blow(f"rn_step_{n}", 0.26, 95, 11000, 0.95, 0.3), 0, 0),
                (blow(f"freesound/jog_{'abca'[i]}.flac", 0.22, 90, 6000, 0.92, 0.3), -5, 0),
            )
        ),
        -15,
    )
for i, n in enumerate(("in", "in2")):
    put("running", f"in_{i + 1}", voice(f"rn_{n}", 0.36, 300, 9000, 0.84, late=0.5, rise=0.04), -25)
for i, n in enumerate(("out", "out2")):
    put("running", f"out_{i + 1}", voice(f"rn_{n}", 0.34, 210, 8000, 0.84, late=0.45, rise=0.02), -22)
place("running", [("rn_open", 0)], 14, lo=200, hi=2200)
