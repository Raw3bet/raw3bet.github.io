# usage: python3 scan.py LANG → littéraux qui ressemblent à du français dans b_LANG
import re,sys
L=sys.argv[1] if len(sys.argv)>1 else 'en';B=f'b_{L}/'
files=['v2.html','brain.js','progress.js','hands.js','exo.js','calc.js','cloud.js','multi.js','club.js','fun.js','faces.js']
W=re.compile(r"\b(vous|votre|vos|les|des|une|avec|pour|joueurs?|parties?|mains?|chances|cartes?|et|en|au|aux|du|de|la|le|sur|pas|ne|parle|parlent|tapis|adversaires?|bouton|gagne|remporte|partagent|hauteur|paire|couleur|quinte|brelan|carré|robots?|blindes?|relance|suit|couché|mise|sans|plus|très|déjà|ici|ou)\b",re.I)
lit=re.compile(r"'((?:[^'\\\n]|\\.){1,80})'|\"((?:[^\"\\\n]|\\.){1,80})\"|`((?:[^`\\]|\\.){1,80})`")
seen=set()
for f in files:
    t=open(B+f).read()
    if f=='club.js':t=t[:t.index('// ================= talkie-walkie')]
    for n,ln in enumerate(t.split('\n'),1):
        if ln.lstrip().startswith('//'):continue
        for m in lit.finditer(ln):
            s=m.group(1) or m.group(2) or m.group(3)
            if (re.search(r'[a-zA-Zé]',s) and (W.search(s) or re.search('[éèàçùêâ]',s)) and not re.search(r'^[\w.-]+$',s)) or s in('nt','s',' pas','e','er','ent'):
                if (f,s) in seen:continue
                seen.add((f,s));print(f,n,repr(s)[:90])
