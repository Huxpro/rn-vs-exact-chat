# floor.py <prefix>: tap to first frame of the app itself, from frames.py CSVs of `simctl launch` recordings (see ../results/sim/launch-floor.txt)
import csv, glob, statistics, sys
for f in sorted(glob.glob(sys.argv[1]+"-*.csv")):
    rows=[(float(r["t"]),float(r["diff"]),float(r["lum"]),float(r["edge"]),float(r["green"])) for r in csv.DictReader(open(f))]
    res=[]; i=1
    while i<len(rows):
        j=i
        while j<len(rows) and rows[j][1]<2 and rows[j][4]<0.003 and rows[j][3]>1: j+=1
        if j>=len(rows): break
        if rows[j-1][0]-rows[i][0]>=1.5:
            t0=rows[j][0]; seg=[r for r in rows if t0<r[0]<=t0+7]
            w=next((r[0] for r in seg if r[2]>=245 and r[3]<0.05),None)
            c=next((r[0] for r in seg if w and r[0]>w and r[3]>=0.1),None)
            if w and c: res.append((round((w-t0)*1000),round((c-t0)*1000)))
            while j<len(rows) and rows[j][0]<t0+3: j+=1
        i=j+1
    print(f"{f.split('-',1)[1][:-4]:28s} placeholder {[r[0] for r in res]}  first content {[r[1] for r in res]}  median {statistics.median([r[1] for r in res]) if res else '-'} ms")
