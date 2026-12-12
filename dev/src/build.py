S='/home/user/headsup/core/'
t=open('/home/user/headsup/v2.html').read()
ev=open(S+'eval.js').read().split('module.exports')[0]
en=open(S+'engine.js').read().split('if(typeof module')[0]
br=open('/home/user/headsup/brain.js').read().split('if(typeof module')[0]
fa=open('/home/user/headsup/faces.js').read()+'\n'+open('/home/user/headsup/pics.js').read()
mu=open('/home/user/headsup/progress.js').read()+'\n'+open('/home/user/headsup/hands.js').read()+'\n'+open('/home/user/headsup/exo.js').read()+'\n'+open('/home/user/headsup/calc.js').read()+'\n'+open('/home/user/headsup/cloud.js').read()+'\n'+open('/home/user/headsup/multi.js').read()+'\n'+open('/home/user/headsup/club.js').read()+'\n'+open('/home/user/headsup/mtt.js').read()+'\n'+open('/home/user/headsup/fun.js').read()+'\n'+open('/home/user/headsup/home.js').read()+'\n'+open('/home/user/headsup/extra.js').read()+'\n'+open('/home/user/headsup/friends.js').read()
eq=open(S+'eq.b64').read().strip()
pr='ffffffffffffffffc90fdaa22168c234c4c6628b80dc1cd129024e088a67cc74020bbea63b139b22514a08798e3404ddef9519b3cd3a431b302b0a6df25f14374fe1356d6d51c245e485b576625e7ec6f44c42e9a63a3620ffffffffffffffff'
for a,b in [('/*__EVAL__*/',ev),('/*__ENGINE__*/',en),('/*__BRAIN__*/',br),('/*__FACES__*/',fa),('/*__MULTI__*/',mu),('__EQ__',eq),('__PRIME__',pr),('__LOGO__',__import__('base64').b64encode(open('/home/user/headsup/brand/logo360.jpg','rb').read()).decode())]:
    assert t.count(a)==1,a; t=t.replace(a,b)
open('/home/user/headsup/index.html','w').write(t)
