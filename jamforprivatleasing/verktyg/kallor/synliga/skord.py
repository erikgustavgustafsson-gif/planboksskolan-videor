"""Hämtar privatleasingerbjudanden direkt från sju bilhandlares egna sidor -> data.json och kontroll.txt.
Kör varje natt:  NODE_PATH=$(npm root -g) python3 skord.py            (alla, ca 15-20 min; kör i bakgrunden)
En källa:        python3 skord.py toveks tovkamp                       (volvo toveks tovkamp bilkompani bendt bildeve nybergs deluxe)
Delar: nat.py (hämtning, högst 2 anrop/s och 3 samtidigt per sajt, stannar vid 401/403/429), hamta.py + hamta_deluxe.js (sidtexter),
tolka.py (regler), kontroll.py + kontroll_deluxe.js (öppnar 25+ annonser per källa på nytt).
Bilia ingår INTE: deras villkor förbjuder kopiering av information från webbplatsen utan skriftligt medgivande."""
import subprocess,sys,os
H=os.path.dirname(os.path.abspath(__file__)); A=["volvo","toveks","tovkamp","bilkompani","bendt","bildeve","nybergs","deluxe"]
V=[x for x in sys.argv[1:] if x in A] or A
P=[]
for n in V:
    f=f"{H}/ra_{n}.json"
    if os.path.exists(f): os.remove(f)     # gammal data får aldrig följa med om en källa inte svarar
    P.append((n,subprocess.Popen(["node",H+"/hamta_deluxe.js"] if n=="deluxe" else [sys.executable,H+"/hamta.py",n,"--ny"],stdout=open(f"{H}/h_{n}.log","w"),stderr=subprocess.STDOUT)))
for n,p in P:
    if p.wait(): print("FEL:",n,"kunde inte hämtas helt, se h_%s.log"%n)
for c in([sys.executable,H+"/tolka.py"],[sys.executable,H+"/kontroll.py","30"],["node",H+"/kontroll_deluxe.js"]): subprocess.run(c)
