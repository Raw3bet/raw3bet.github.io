(async()=>{const {Aedes}=require('aedes');const aedes=await Aedes.createBroker();const {WebSocketServer,createWebSocketStream}=require('ws');
const wss=new WebSocketServer({port:8883});wss.on('connection',ws=>aedes.handle(createWebSocketStream(ws)));let n=0;aedes.on('publish',()=>n++);setInterval(()=>console.log('msgs',n),10000);console.log('broker up');})();
