"""試作のルール・盤づくり・CPU（core.js）が rules.py と同じかを照合。種を変えて盤を作り（必勝の盤を捨てる検査も含む）、
やさしい・ふつうの CPU 対局で、盤・指した手・勝った側・終わり方を比べる。「つよい」は時間で区切るので、時間の区切りなしの7手読み（strong7）を少しだけ比べる。
使い方：python3 crosscheck.py（node が必要）"""
import json, os, random, subprocess, sys
here = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, here)
from rules import *
rr = random.Random(64); cases = []
for g in range(200):
    lv = [rr.choice(['easy', 'normal']), rr.choice(['easy', 'normal'])]
    if g < 10: lv = [rr.choice(['easy', 'normal']), 'strong']
    seed = rr.randrange(1, 10**9); st = play_cpu_game(lv, seed)
    cases.append({'lv': [x if x != 'strong' else 'strong7' for x in lv], 'seed': seed, 'B': st['B'], 'tries': st['tries'], 'log': [list(x) for x in st['log']], 'winner': st['winner'], 'reason': st['reason'], 'seat': st['seat_side']})
js = r"""const R=require(process.argv[1]+'/core.js');let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{const cs=JSON.parse(s);let bad=0,first='',reasons={},tries=0;
for(const c of cs){const st=R.playCpuGame(c.lv,c.seed);reasons[st.reason]=(reasons[st.reason]||0)+1;tries+=st.tries;const got={B:st.B,tries:st.tries,log:st.log,winner:st.winner,reason:st.reason,seat:st.seatSide};
for(const k of ['B','tries','log','winner','reason','seat'])if(JSON.stringify(got[k])!==JSON.stringify(c[k])){bad++;if(!first)first=k+' seed '+c.seed;}}
console.log(`照合 ${cs.length}局（やさしい・ふつう190局＋時間の区切りなしのつよい10局）：盤（作り直しの回数も）・指した手・勝った側・終わり方・先手後手、食い違い ${bad}件 ${first} 終わり方の内訳 ${JSON.stringify(reasons)} 盤1枚あたりの作り直し 平均${(tries/cs.length).toFixed(1)}回`)})"""
p = subprocess.run(['node', '-e', js, here], input=json.dumps(cases), capture_output=True, text=True)
print(p.stdout.strip() or p.stderr[:800])
