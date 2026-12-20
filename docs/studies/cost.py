EGP=54.22; SAR=3.75
# ---- current architecture, Gemini list prices from 2027-01-01 (launch); flash 3.8: in 1.5 out 7.5; tts 3.8 flash: 18/1M audio, 25 tok/s
TTS_MIN=25*60*18e-6           # $ per minute of teacher speech
def reply_cur():   # one AI teaching reply: answer (default thinking) + independent review (low) ; 10% retry
    a=3000*1.5e-6+(300+1500)*7.5e-6; r=3500*1.5e-6+(150+400)*7.5e-6
    return (a+r)*1.10 + 15/60*TTS_MIN          # + its unique speech (15 s)
LISTEN_CUR=(150+400)*1.5e-6+(40+300)*7.5e-6     # one utterance heard by the flash model
# ---- hybrid (compliant): router 70% small model / 30% strong; deterministic checks + small review; STT mini-transcribe; same TTS voice prerendered
def reply_hyb():
    small=3000*0.10e-6+300*0.50e-6 + 3000*0.10e-6+100*0.5e-6   # haiku-class reply + haiku-class review
    strong=3000*2e-6+800*10e-6 + 3000*0.10e-6+100*0.5e-6       # sonnet-class reply + small review
    return (0.7*small+0.3*strong)*1.10 + 15/60*0.015            # TTS ~$0.015/min (estimate)
LISTEN_HYB=6/60*0.003
# scenario per 30 min: scripted speech minutes, AI replies, utterances
SC={'قليل':(13,2,10),'متوسط':(11,6,20),'كثير':(8,14,35)}
OVER=1.15   # failed sessions, retries outside replies, reports/homework AI, logging
INFRA=0.01  # $ per 30 min (db, bandwidth with compressed audio, app server share) - assumption
def cost(mins, sc, arch, cached):
    k=mins/30; s,rp,ut=SC[sc]
    if arch=='cur': v=(0 if cached else s*TTS_MIN)+rp*reply_cur()+ut*LISTEN_CUR
    else: v=rp*reply_hyb()+ut*LISTEN_HYB
    return (v*OVER+INFRA)*k
print("per-reply cur %.4f hyb %.4f listen cur %.4f hyb %.5f ttsmin %.4f"%(reply_cur(),reply_hyb(),LISTEN_CUR,LISTEN_HYB,TTS_MIN))
for arch,cached,name in [('cur',False,'الحالي بدون كاش'),('cur',True,'الحالي مع صوت مسجل مسبقا'),('hyb',True,'الهجين المقترح')]:
    print("\n##",name)
    for sc in SC:
        row=[]
        for m in (15,30,45,60):
            c=cost(m,sc,arch,cached); row.append("$%.3f / %.1f ج / %.2f ر"%(c,c*EGP,c*SAR))
        print(sc,"|"," | ".join(row))
# realtime per 30 min (teacher speaks 13 min, connected 30)
def rt(inp,out,cached,in_tok_min=600,out_tok_min=1200,ctx=600_000):
    return 30*in_tok_min*inp/1e6+13*out_tok_min*out/1e6+ctx*cached/1e6
for n,v in [('OpenAI realtime mini',rt(10,20,0.30)),('OpenAI realtime',rt(32,64,0.40)),('Gemini 4 Live',30*0.005+13*0.018+0.2),('Gemini Live Duplex',30*0.09)]:
    print(n,"30د: $%.2f = %.0f ج"%(v,v*EGP))
