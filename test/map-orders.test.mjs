import {test} from "node:test";
import assert from "node:assert/strict";
import {afterQueue,plannedGrip,objectActions,onlyMove,OrderDispatcher,putBeside,routeApproach} from "../public/map-actions.js";
import {orderFrame,WaveOrders} from "../public/speedlink.js";
import {selectionFacts} from "../public/selection-hud.js";

const collector={unitId:"collector",x:10,y:32,hull:"m",heading:0,airborne:false};
const go={type:"GO",id:12,target:{x:50,y:24}};
const turn={type:"TURN",id:13,headingRadians:1};
test("redirect only the sole move, including a move awaiting its first tick",()=>{
    assert.equal(onlyMove({current:go,queue:[]}),go);
    assert.equal(onlyMove({current:null,queue:[go]}),go);
    for(const book of [{current:turn},{current:go,queue:[turn]},{current:go,queue:[go]},{}])assert.equal(onlyMove(book),null);
});
test("each drone has its own FIFO and clearing it aborts the remaining steps",async()=>{
    const dispatcher=new OrderDispatcher(),sent=[];
    let release;
    const wait=new Promise(resolve=>release=resolve);
    const first=dispatcher.enqueue("a",async signal=>{sent.push(1);await wait;signal.throwIfAborted();});
    const second=dispatcher.enqueue("a",()=>sent.push(2));
    await dispatcher.enqueue("b",()=>sent.push(3));
    dispatcher.clear("a");
    release();
    const done=await Promise.allSettled([first,second]);
    assert.ok(done.every(r=>r.reason?.name==="AbortError"));
    await dispatcher.enqueue("a",()=>sent.push(4));
    assert.deepEqual(sent,[1,3,4]);
});
test("the assembly approach goes around the wall, then faces and takes, with no server macro",()=>{
    const pile={kind:"pile",x:54,y:24,pileId:1,radius:2.4};
    const options=objectActions(pile,[collector],{piles:[{id:1,radiusMeters:2.4}]},()=>["GO","FACE_PILE","TAKE"]);
    const orders=options.find(action=>action.type==="TAKE").orders;
    assert.deepEqual(orders.map(o=>o.type),["GO","FACE_PILE","TAKE"]);
    const route=routeApproach(orders,collector,{walls:[{x:35,y:24,width:4,height:8}],markers:[pile]});
    assert.ok(route.length>3 && route[0].target.y>30);
    assert.deepEqual(route.slice(-3),orders);
    assert.deepEqual(routeApproach([go],collector,{}),[go]);
});
test("repair specifies target and spares, and put beside turns back even near a boundary",()=>{
    const target={kind:"recovered",x:59,y:31};
    const actions=objectActions(target,[collector],{spares:[{id:"track"},{id:"cell"}],repairRangeMeters:5.2},()=>["GO","TURN","REPAIR"]);
    const steps=actions.find(a=>a.primary).orders;
    assert.deepEqual(steps.map(o=>o.type),["GO","TURN","REPAIR"]);
    assert.deepEqual(orderFrame(5,"collector",steps[2]),[32,5,"collector",16,["recovered","track","cell"]]);
    const drop=putBeside(collector,[],{left:0,right:60,top:0,bottom:34});
    assert.deepEqual(drop.map(o=>o.type),["TURN","PUT_GROUND","TURN"]);
    assert.equal(drop[0].headingRadians,-Math.PI/2);
    assert.equal(drop[2].headingRadians,collector.heading);
});
test("queued interactions use the previous destination and return to the planned heading",()=>{
    const pile={id:1,canInteract:true,canReach:true,position:{x:14,y:32},radiusMeters:1};
    const marker={...pile.position,pileId:1,kind:"pile"};
    const future=afterQueue(collector,{current:go,queue:[turn]},[pile]);
    assert.deepEqual([future.x,future.y],[50,24]);
    assert.equal(putBeside(future)[2].headingRadians,1);
    const commands=()=>["GO","TAKE","FACE_PILE","HITCH"];
    const actions=objectActions(marker,[future],{piles:[pile]},commands);
    assert.deepEqual(actions.find(a=>a.type==="TAKE").orders.map(o=>o.type),["GO","FACE_PILE","TAKE"]);
    assert.equal(objectActions(marker,[collector],{piles:[pile],heldPart:{towOnly:true}},commands).find(a=>a.primary).type,"HITCH");
    assert.deepEqual(objectActions(collector,[collector],{},commands),[]);
    assert.equal(collector.heading,0);
});
test("a future take and release change available actions without changing observed cargo",()=>{
    const top={type:"LOCATOR"},piles=[{id:2,top}];
    const current={type:"TAKE",pileId:2};
    assert.equal(plannedGrip(null,{current},piles),top);
    assert.equal(plannedGrip(top,{current,queue:[{type:"PUT_CARGO"}]},piles),null);
    assert.equal(plannedGrip(top,{current:turn},piles),top);
});
test("WaveSpeedlink acknowledges an order once after a pacing response",async()=>{
    const socket=new EventTarget();
    let sends=0;
    const channel=new WaveOrders(socket);
    socket.readyState=1;
    socket.send=packet=>{
        const [,id]=JSON.parse(packet);
        channel.receive(++sends===1?[127,id,11,1]:[34,id,77]);
    };
    channel.receive([2,1]);
    assert.deepEqual(await channel.send("collector",go,new AbortController().signal),{orderId:77});
    assert.equal(sends,2);
});
test("the top is always distinct from scanned layers and the two cargo locations",()=>{
    const top={type:"WAVESPEEDLINK_MODULE",condition:92},other={type:"LOCATOR",condition:80};
    const pile={id:1,top},marker={x:2,y:4,pileId:1};
    const rows=()=>Object.fromEntries(selectionFacts(marker,null,{piles:[pile]},false));
    assert.match(rows()["Верхняя деталь"],/WaveSpeedlink/);
    assert.equal(rows()["Слой 2"],undefined);
    pile.contents=[top,other];
    assert.match(rows()["Слой 2"],/Локатор/);
    const cargo=Object.fromEntries(selectionFacts(collector,{cargo:[other],heldPart:top},{},false));
    assert.match(cargo["Манипулятор"],/WaveSpeedlink/);
    assert.match(cargo["Кузов"],/Локатор/);
});
