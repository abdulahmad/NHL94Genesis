"""Pad script for musicstall.py: START through the boot pages, EA logo, title and license to the setup screen, optional
presses there, START into the game, then random play (skate, pass, shoot) with an occasional START (pause screens,
skipping the between-period screens).
usage: stallscript.py SEED OUT.json END_FRAME DOWNS PRESSES BUTTON START_CHANCE
  e.g. stallscript.py 1 full.json 150000 0 0 LEFT 0.003   (a whole game with 10 minute periods)"""
import json, random, sys
ev = []
def press(f, b): ev.append([f, b]); ev.append([f + 6, []])
seed = int(sys.argv[1]); out = sys.argv[2]; end = int(sys.argv[3]); rng = random.Random(seed)
f = 900
for k in range(4): press(f, ['START']); f += 600     # free page, EA, title, license -> setup (~3000)
f += 200
for k in range(int(sys.argv[4])): press(f, ['DOWN']); f += 40   # to Per. Length
for k in range(int(sys.argv[5])): press(f, [sys.argv[6]]); f += 60
f += 200
for k in range(6): press(f, ['START']); f += 600
while f < end:
    k = rng.random()
    ev.append([f, [rng.choice(['UP', 'DOWN', 'LEFT', 'RIGHT', 'UP', 'DOWN'])] + (['C'] if k < .08 else ['B'] if k < .2 else [])])
    if rng.random() < float(sys.argv[7]): ev.append([f + 10, ['START']]); ev.append([f + 16, []])   # skip screens, pause on/off
    f += 20
json.dump(sorted(ev, key=lambda e: e[0]), open(out, 'w'))
