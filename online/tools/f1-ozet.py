import yaml,glob,collections,json,re,os
L=getattr(yaml,"CSafeLoader",yaml.SafeLoader); Y=lambda p:yaml.load(open(p,encoding="utf-8"),L); R="/tmp/k3/f1/src/data/"
W=collections.Counter();P=collections.Counter();T=collections.Counter();CW=collections.Counter();DC=collections.defaultdict(list);CC=collections.defaultdict(list);S={};SW=collections.Counter();first={}
for y in sorted(os.listdir(R+"seasons")):
    y=int(y)
    if y>2026: continue
    rs=0
    for d in sorted(glob.glob(f"{R}seasons/{y}/races/*")):
        f=d+"/race-results.yml"
        if not os.path.exists(f): continue
        rs+=1; seen=set()
        for r in Y(f) or []:
            if r.get("driverId") in seen: continue
            if r.get("position") not in ("DNS","DNQ","DNPQ","EX","WD","DNP"): seen.add(r["driverId"]); T[r["driverId"]]+=1
            if r.get("position")==1: 
                W[r["driverId"]]+=1; SW[y,r["driverId"]]+=1; first.setdefault(r["driverId"],y)
                if CW[(r["constructorId"],d)]==0: CW[(r["constructorId"],d)]=1
            if r.get("position") in(1,2,3): P[r["driverId"]]+=1
    S[y]=rs
    for nm,D in(("driver",DC),("constructor",CC)):
        f=f"{R}seasons/{y}/{nm}-standings.yml"
        if os.path.exists(f): 
            for r in Y(f):
                if r.get("position")==1 and (r.get("championshipWon") or y<2026 or True): D[r[nm+"Id"]].append((y,r["points"]))
cw=collections.Counter(k[0] for k in CW)
C=[Y(f) for f in glob.glob(R+"circuits/*.yml")]
json.dump(dict(W=W,P=P,T=T,cw=cw,DC=DC,CC=CC,S=S,SW=[(y,d,n) for (y,d),n in SW.items()],C=[{k:c[k] for k in("id","name","length","turns","placeName")} for c in C]),open("/tmp/k3/f1.json","w"),default=str)
print("W",W.most_common(45)); print("P",P.most_common(12)); print("T",T.most_common(16)); print("cw",cw.most_common(12)); print("DC",dict(DC)); print("CC",{k:len(v) for k,v in CC.items()}); print("S",S); print("SW",SW.most_common(12))
print([(c["id"],c["length"],c["turns"]) for c in C])
