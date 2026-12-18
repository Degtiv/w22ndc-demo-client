import { test } from "node:test";
import assert from "node:assert/strict";
import { hitMarker } from "../public/map-controls.js";
import { worldFootprint,footprintScreenBounds,symbolScreenBounds,symbolSize,unitSymbol,walkingXS,separateContacts } from "../public/tactical-symbols.js";
import { withObservedObjects,mapOrders } from "../public/tactical-scene.js";
import { objectActions } from "../public/map-actions.js";

test("unit contours use measured metres when zoomed and stay legible in overview", () => {
    const unit = {unitId:"heavy",kind:"built",hull:"l",airborne:false,width:7,depth:3.5,heading:Math.PI/2};
    const light = {unitId:"drone",kind:"scout",xsHull:true};
    const pile = {kind:"pile",radius:2};
    assert.ok(symbolSize(unit,.25).width > symbolSize(light,.25).width);
    assert.deepEqual(symbolSize(unit,10),{width:70,height:35});
    assert.deepEqual(symbolSize(unit,20),{width:140,height:70});
    const rotated=symbolScreenBounds(unit,10);
    assert.ok(Math.abs(rotated.x-17.5)<.001 && Math.abs(rotated.y-35)<.001);
    assert.deepEqual(symbolSize({...light,radius:.35},64),{width:44.8,height:44.8});
    assert.deepEqual(symbolSize(pile,1),symbolSize(pile,64));
    const a=footprintScreenBounds(unit,2), b=footprintScreenBounds(unit,12);
    assert.ok(Math.abs(a.x-3.5)<.001 && Math.abs(a.y-7)<.001);
    assert.ok(Math.abs(b.x-6*a.x)<.001 && Math.abs(b.y-6*a.y)<.001);
    assert.equal(worldFootprint(light),null);
});

test("hit testing follows the rotated body and the marker but skips lost contacts", () => {
    const unit = {x:10,y:10,unitId:"carrier",kind:"collector",airborne:false,width:8,depth:2,heading:Math.PI/2};
    const view = {scale:10,minX:0,minY:0};
    assert.equal(hitMarker([unit],{x:100,y:136},view),unit);
    assert.equal(hitMarker([unit],{x:136,y:100},view),undefined);
    assert.equal(hitMarker([unit],{x:108,y:105},view),unit);
    assert.equal(hitMarker([{...unit,stale:true}],{x:100,y:100},view),undefined);
});

test("installed roles compose independently of the size and chassis", () => {
    const symbol = unitSymbol({kind:"built",parts:["hull-l","left-large","manipulator","locator","wave","gun-light"]});
    assert.deepEqual(symbol,{hull:"l",air:false,grip:true,locator:true,wave:true,weapon:true});
});

test("matches the latest measurement by object id and draws newly spotted objects", () => {
    const scene={markers:[{x:10,y:5,kind:"scout",unitId:"scout"}]};
    const state={objects:[{id:"unit:scout",kind:"DRONE",position:{x:9,y:5},widthMeters:.7,depthMeters:.6},
        {id:"drone:unknown",kind:"DRONE",position:{x:10,y:5},widthMeters:7,depthMeters:3.5},
        {id:"base:RED",kind:"CENTER",position:{x:12,y:5},widthMeters:8,depthMeters:8}]};
    const {markers}=withObservedObjects(scene,state);
    assert.deepEqual(markers.map(marker=>marker.width),[.7,7,8]);
    assert.equal(markers[2].team,"RED");
    assert.deepEqual(withObservedObjects({markers:[]},{objects:[]}).markers,[]);
});

test("orders show current destinations only when known, and drop completed receipts", () => {
    const receipts=new Map([[7,{unitId:"scout",type:"GO",target:{x:15,y:12},createdAt:1000}]]);
    const state={phase:"RUNNING",arena:{units:[{id:"scout",activeOrderId:7},{id:"carrier",activeOrderId:14}]}};
    const orders=mapOrders(state,receipts,new Set(),5000);
    assert.deepEqual(orders.map(order=>[order.active,order.type,order.target]),[[true,"GO",{x:15,y:12}],[true,"BUSY",undefined]]);
    state.arena.units=[];
    assert.deepEqual(mapOrders(state,receipts,new Set(),5100),[]);
    assert.equal(receipts.size,0);
});

test("workshop remains distinct from the main center and inherits its own team",()=>{
    const {markers}=withObservedObjects({markers:[{kind:"center",x:12,y:6}]},{objects:[
        {kind:"CENTER",id:"base:BLUE",position:{x:12,y:6}},
        {kind:"WORKSHOP",id:"workshop:BLUE",position:{x:1,y:6}}]});
    assert.deepEqual(markers.map(m=>m.kind),["center","workshop"]);
    assert.equal(markers[1].team,"BLUE");
});

test("pile target offers intentional actions based on reach, facing and held cargo", () => {
    const collector={x:9,y:0,unitId:"collector",hull:"m"};
    const marker={x:15,y:0,pileId:3,radius:1,kind:"pile"};
    const state={piles:[{id:3,canReach:true,canInteract:true}],heldPart:null};
    const possible=()=>["GO","TAKE","INSPECT","FACE_PILE"];
    const actions=()=>objectActions(marker,[collector],state,possible);
    const primary=()=>actions().find(a=>a.primary)?.orders.map(o=>o.type);
    collector.x=11;
    assert.deepEqual(primary(),["TAKE"]);
    state.piles[0].canInteract=false;
    assert.deepEqual(primary(),["FACE_PILE","TAKE"]);
    state.piles[0].canReach=false;
    assert.deepEqual(primary(),["GO","FACE_PILE"]);
    assert.deepEqual(actions().find(a=>a.type==="TAKE").orders.map(o=>o.type),["GO","FACE_PILE","TAKE"]);
    state.heldPart={type:"LOCATOR"};
    assert.ok(!actions().some(a=>a.type==="TAKE"));
});

test("spider silhouette comes only from the visible XS build and not the controller", () => {
    const ffaParts=["hull-xs","wave","tool","cell","cpu"];
    const own={kind:"built",unitId:"x",ffaParts,airborne:false,parts:ffaParts};
    const observed={kind:"evader",targetUnitId:"unit:x",ffaParts};
    assert.ok(walkingXS(own));
    assert.ok(walkingXS({...observed,team:"RED",paint:"BLUE"}));
    assert.equal(walkingXS({...observed,ffaParts:undefined}),false);
    assert.equal(walkingXS({...own,airborne:true}),false);
    assert.equal(walkingXS({...own,kind:"wreck"}),false);
    for(const extra of ["jet","motor-light","left-light","right-light"])
        assert.equal(walkingXS({...observed,ffaParts:[...ffaParts,extra]}),false);
    assert.equal(walkingXS({...own,ffaParts:["hull-s","tool"]}),false);
    const near={...own,width:.65,depth:.5};
    assert.deepEqual(symbolSize(near,100),{width:65,height:65});
    assert.deepEqual(symbolScreenBounds({...near,heading:.7},100),{x:32.5,y:32.5});
    assert.ok(symbolSize(observed,1).width>=24);
    const visible={...observed,x:2,y:2,heading:Math.PI/4};
    const view={scale:10,minX:0,minY:0};
    assert.equal(hitMarker([visible],{x:34,y:34},view),visible);
});

test("a visible spider on a chassis can be selected independently without changing world coordinates",()=>{
    const ground={kind:"built",unitId:"guard",airborne:false,x:12,y:14};
    const rider={kind:"evader",targetUnitId:"unit:z",objectId:"unit:z",isDrone:true,x:12,y:14,
        ffaParts:["hull-xs","cpu","wave","cpu","tool","cell"]};
    const projection={scale:10,minX:0,minY:0};
    separateContacts([rider]);
    assert.equal(rider.symbolOffsetY,undefined);
    separateContacts([{...ground,stale:true},rider]);
    assert.equal(rider.symbolOffsetY,undefined);
    const markers=[ground,rider];
    separateContacts(markers);
    assert.equal(hitMarker(markers,{x:120,y:140},projection),ground);
    assert.equal(hitMarker(markers,{x:120,y:115},projection),rider);
    assert.equal(rider.x,12);
    assert.equal(rider.y,14);
});
