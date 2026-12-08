"""Scripted play for the speed rig: boot, START through the menus into an exhibition game, then
player 1 skates about, passes and shoots at random (a different game per seed).
Genesis Plus GX through the C port's libretro host (NHL94Genesis-C-Port/tools/oracle/retro.py)."""
import os, random, sys
CPORT = os.environ.get('NHL94_CPORT', os.path.abspath(os.path.join(os.path.dirname(__file__), '../../../NHL94Genesis-C-Port')))
sys.path.insert(0, os.path.join(CPORT, 'tools', 'oracle'))
from retro import Core  # noqa: E402

PRESSES = [900 + 600 * k for k in range(int(os.environ.get('SPEEDRIG_PRESSES', '5')))]   # (6 for a ROM with boot pages)
PLAY = PRESSES[-1] + 600             # frame where random play starts


def buttons(f, rng):
    """The pad for frame f (call once per frame, in order: the rng advances every 20 frames)."""
    if f in PRESSES:
        return ['START']
    if f < PLAY:
        return [] if any(0 <= f - p < 10 for p in PRESSES) or f > PRESSES[0] else None
    if (f - PLAY) % 20 == 0:
        k = rng.random()
        return [rng.choice(['UP', 'DOWN', 'LEFT', 'RIGHT', 'UP', 'DOWN'])] + (['C'] if k < .08 else ['B'] if k < .2 else [])
    return None                       # unchanged


def play(core, frames, seed, every=None):
    """Run PLAY + frames frames; every(f) is called after each frame."""
    rng = random.Random(seed)
    for _ in range(seed * 7):         # a seed also shifts the boot a few frames: other teams/rng
        core.run()
    for f in range(PLAY + frames):
        b = buttons(f, rng)
        if b is not None:
            core.set_buttons(0, b)
        core.run()
        if every:
            every(f)
