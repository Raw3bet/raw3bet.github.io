# fabrique la version d'une langue : python3 build_lang.py en|es
import sys,os,json,subprocess,shutil,re
L=sys.argv[1];LOC={'en':'en-US','es':'es-ES'}[L]
I=os.path.dirname(os.path.abspath(__file__));H='/home/user/headsup';B=f'{I}/b_{L}'
shutil.rmtree(B,ignore_errors=True)
shutil.copytree(H,B,ignore=shutil.ignore_patterns('sa','index.html','*.png'))
os.makedirs(B+'/sa',exist_ok=True)
print(subprocess.run(['node',I+'/apply.js',L,B],capture_output=True,text=True).stdout.strip())
# corrections du code (morceaux de phrases fabriqués par le programme)
FX=f'{I}/fix_{L}.json'
if os.path.exists(FX):
    for k,x in enumerate(json.load(open(FX,encoding='utf-8'))):
        p=f"{B}/{x['f']}";t=open(p,encoding='utf-8').read();n=t.count(x['old'])
        if n!=1:print(f"  correction {k} ({x['f']}) : trouvée {n} fois :",x['old'][:70]);continue
        open(p,'w',encoding='utf-8').write(t.replace(x['old'],x['new']))
# carte texte français → traduction (unités d'un seul segment)
TR={}
for n in '1234de':
    tj=f'{I}/todo_{n}.json'
    if not os.path.exists(tj):continue
    src=json.load(open(tj));m=json.load(open(f'{I}/{L}_{n}.json'))
    for u in src:
        v=m.get(str(u['id']))
        if v and len(v)==len(u['segs']):
            for a,b in zip(u['segs'],v):TR.setdefault(a,b)
# réglages de langue dans le code
for f in os.listdir(B):
    if not f.endswith(('.js','.html')):continue
    p=f'{B}/{f}';t=open(p,encoding='utf-8').read();o=t
    t=t.replace("'fr-FR'",f"'{LOC}'").replace('"fr-FR"',f'"{LOC}"')
    if f=='v2.html':t=t.replace('<html lang="fr">',f'<html lang="{L}">')
    if f=='progress.js':t=t.replace('/^fr/i',f'/^{L}/i')
    if t!=o:open(p,'w',encoding='utf-8').write(t)
for f in os.listdir(B+'/core'):
    p=f'{B}/core/{f}'
    if f.endswith('.js'):
        t=open(p).read();t2=t.replace("'fr-FR'",f"'{LOC}'")
        if t2!=t:open(p,'w').write(t2)
# scripts de fabrication : chemins vers la copie traduite
bp=open(H+'/build.py').read().replace('/home/user/headsup/',B+'/')
open(B+'/build.py','w').write(bp)
POST=json.load(open(I+'/post.json'))[L]
POST={k:re.sub(r"(?<=\w)'(?=\w)",'’',v) for k,v in POST.items()}
X={'en':{'Pas de connexion au serveur de jeu. Vérifiez votre connexion internet puis réessayez.':"Can't reach the game server. Check your internet connection, then try again.",
 '<b>Pas de connexion au serveur de jeu.</b> Vérifiez votre connexion internet, puis réessayez.':"<b>Can't reach the game server.</b> Check your internet connection, then try again.",
 '<b>Impossible de se connecter à la table.</b> Vérifiez votre connexion internet, puis rouvrez le lien.':"<b>Can't connect to the table.</b> Check your internet connection, then open the link again."},
 'es':{'Pas de connexion au serveur de jeu. Vérifiez votre connexion internet puis réessayez.':'No hay conexión con el servidor de juego. Comprueba tu conexión a internet y vuelve a intentarlo.',
 '<b>Pas de connexion au serveur de jeu.</b> Vérifiez votre connexion internet, puis réessayez.':'<b>No hay conexión con el servidor de juego.</b> Comprueba tu conexión a internet y vuelve a intentarlo.',
 '<b>Impossible de se connecter à la table.</b> Vérifiez votre connexion internet, puis rouvrez le lien.':'<b>No se puede conectar a la mesa.</b> Comprueba tu conexión a internet y vuelve a abrir el enlace.'}}[L]
sp=open(H+'/build_sa.py').read()
lines=sp.split('\n');PRE=[]
import ast
for i,ln in enumerate(lines):
    if ln.startswith('rep(') and re.search('[éèàçù]',ln):
        args=ast.literal_eval(ln[3:].strip());PRE.append(args[:2]);lines[i]='#'+ln
sp='\n'.join(lines).replace('/home/user/headsup/changes.json',f'/home/user/headsup/changes_{L}.json').replace("'/home/user/headsup/index.html'",f"'{B}/index.html'").replace("'/home/user/headsup/sa/",f"'{B}/sa/").replace("'/home/user/headsup/sa.js'",f"'{B}/sa.js'")
for fr in sorted(POST,key=len,reverse=True):sp=sp.replace(fr,POST[fr])
sp=sp.replace("assert t.count(a)>=1,a; ","if t.count(a)<1:print('  absent :',a[:70]);return\n    ")
open(B+'/build_sa.py','w').write(sp)
print(subprocess.run(['python3',B+'/build.py'],capture_output=True,text=True,cwd=B))
ix=open(B+'/index.html',encoding='utf-8').read()
def trx(s):
    for fr in sorted(TR,key=len,reverse=True):
        if len(fr)>20 and fr in s:s=s.replace(fr,TR[fr])
    return s
for a,b in PRE:
    q=a[0];inner=a[1:-1]
    cands=[q+trx(inner)+q,q+trx(inner).replace("'","\\'")+q] if q in '\'"' else [trx(a)]
    if a.startswith('const NOROOM='):cands=['const NOROOM="'+trx(a[len('const NOROOM="'):-2])+'";']
    hit=[c for c in cands if c in ix]
    bb=b
    for fr,tr in X.items():bb=bb.replace(fr,tr.replace("'","\\'") if b[0]=="'" else tr)
    if hit:ix=ix.replace(hit[0],bb,1)
    else:print('  introuvable :',a[:60])
open(B+'/index.html','w',encoding='utf-8').write(ix)
r=subprocess.run(['python3',B+'/build_sa.py'],capture_output=True,text=True,cwd=B);print(r.stdout[-2000:],r.stderr[-2000:])
_pf=f'{I}/post_{L}.json'
if os.path.exists(_pf):
    _ix=open(B+'/sa/index.html',encoding='utf-8').read()
    for _o,_n in json.load(open(_pf,encoding='utf-8')):
        _c=_ix.count(_o)
        if not _c:print('  post absent :',_o[:60])
        _ix=_ix.replace(_o,_n)
    open(B+'/sa/index.html','w',encoding='utf-8').write(_ix)
for f in ['icon.png','icon-192.png','icon-mask.png']:shutil.copy(f'{H}/brand/{f}',f'{B}/sa/{f}')
# manifeste de l'appli dans la langue
import json as _j
_mp=f'{B}/sa/manifest.webmanifest'
try:
    _m=_j.load(open(_mp));_m['lang']=L;_m['name']={'en':'RAW3BET – Poker with friends','es':'RAW3BET – Póker con amigos'}.get(L,_m['name']);_m['description']={'en':"Texas Hold'em with friends and against bots, with a coach. Play-money chips.",'es':"Texas Hold'em con amigos y contra bots, con un coach. Fichas ficticias."}.get(L,_m['description'])
    open(_mp,'w').write(_j.dumps(_m,ensure_ascii=False,indent=1));print('manifest',L)
except Exception as e:print('manifest ERR',e)
