"""TS のテスト用の答えを作る（crosscheck.py と同じ 200局を、並列で）。使い方：python sim/make_fixtures.py → tests/fixtures/crosscheck-200.json"""
import json, os, random
from multiprocessing import Pool
from rules import *
here = os.path.dirname(os.path.abspath(__file__))

def play(c):
    lv, seed = c; st = play_cpu_game(lv, seed)
    return {'lv': ['strong7' if x == 'strong' else x for x in lv], 'seed': seed, 'B': ''.join(map(str, st['B'])), 'tries': st['tries'], 'log': [list(x) for x in st['log']],
            'winner': st['winner'], 'reason': st['reason'], 'seat': st['seat_side']}

if __name__ == '__main__':
    rr = random.Random(64); cases = []
    for g in range(200):
        lv = [rr.choice(['easy', 'normal']), rr.choice(['easy', 'normal'])]
        if g < 10: lv = [rr.choice(['easy', 'normal']), 'strong']
        cases.append((lv, rr.randrange(1, 10**9)))
    with Pool(max(2, (os.cpu_count() or 4) // 2)) as pool: out = pool.map(play, cases, chunksize=1)
    with open(os.path.join(here, '..', 'tests', 'fixtures', 'crosscheck-200.json'), 'w', encoding='utf-8') as f: json.dump(out, f, separators=(',', ':'))
    print(f'{len(out)} games')
