EGP=54.22
mix={'Basic':(0.35,4,149),'Plus':(0.40,12,399),'Pro':(0.18,24,699),'Premium':(0.07,40,1099)}
arpu=sum(w*p for w,c,p in mix.values()); cls=sum(w*c for w,c,p in mix.values())
net=arpu/1.14*0.97            # VAT 14%, payment 3% (web; app-store 15-30% would be worse)
print("ARPU %.1f EGP gross, %.1f net; classes/month allotted %.1f"%(arpu,net,cls))
COST={'هجين':0.080*EGP,'الحالي+صوت مسجل':0.342*EGP,'الحالي':0.684*EGP}   # EGP per 30-min class (medium)
def infra(n): return (8000+ n*2.5)          # EGP/month: base servers+monitoring + per-student (db, storage, bandwidth) assumption
def content(n): return 150000 if n<5000 else 300000 if n<50000 else 600000   # EGP/month: reviewers + updates (assumption)
trial=lambda n,c: n*0.05*5*(20/30)*c   # 5% new students/month, 5 trials per paying (20% conversion), 20-min class
guar=lambda n: n*net*0.03
print("| طلاب | استهلاك | معمارية | إيراد شهري صافي | تكلفة AI | بنية | محتوى | تجارب+ضمان | هامش إجمالي | ربح تشغيلي | تزامن ذروة |")
for n in (100,1000,5000,10000,50000,100000):
  for u in (0.3,0.6,1.0):
    for a,c in COST.items():
      rev=n*net; ai=n*cls*u*c; inf=infra(n); con=content(n); tg=trial(n,c)+guar(n)
      gm=(rev-ai-inf-tg)/rev; op=rev-ai-inf-con-tg
      conc=n*cls*u/30*0.25*0.5
      if u==0.6 or a=='هجين':
        print(f"| {n:,} | {int(u*100)}% | {a} | {rev:,.0f} | {ai:,.0f} | {inf:,.0f} | {con:,.0f} | {tg:,.0f} | {gm*100:.0f}% | {op:,.0f} | {conc:,.0f} |")
# break-even students (hybrid, 60%)
for a,c in COST.items():
  for n in range(50,200000,50):
    rev=n*net; op=rev-n*cls*0.6*c-infra(n)-content(n)-trial(n,c)-guar(n)
    if op>0: print("break-even",a,n); break
# price shock on hybrid & current at 100% usage, premium-only heavy user
for shock in (1.0,1.25,1.5):
  for a,c in COST.items():
    print(f"shock {shock} {a}: premium 40 classes cost {40*c*shock:.0f} EGP vs price net {1099/1.14*0.97:.0f}")
