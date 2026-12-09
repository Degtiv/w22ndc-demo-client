import { test } from "node:test";
import assert from "node:assert/strict";
import { hitMarker } from "../public/map-controls.js";
import { worldFootprint,footprintScreenBounds,symbolScreenBounds,symbolSize,unitSymbol } from "../public/tactical-symbols.js";
import { withObservedObjects,rememberMapContacts,mapOrders } from "../public/tactical-scene.js";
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
    const memory=new Map();
    rememberMapContacts(markers,memory,1000);
    const lost=rememberMapContacts([],memory,3300);
    assert.ok(lost.every(marker=>marker.stale && !marker.unitId && !marker.targetUnitId));
    assert.deepEqual(rememberMapContacts([],memory,32000),[]);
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

test("unit symbols turn from observed movement and hold their direction while stopped", () => {
    const memory=new Map();
    const unit={x:1,y:2,unitId:"scout",kind:"scout"};
    rememberMapContacts([unit],memory,100);
    const [south]=rememberMapContacts([{...unit,y:3}],memory,200);
    const [stationary]=rememberMapContacts([{...unit,y:3}],memory,300);
    assert.equal(south.course,Math.PI/2);
    assert.equal(stationary.course,south.course);
});

test("pile target offers intentional actions based on reach, facing and held cargo", () => {
    const collector={x:9,y:0,unitId:"collector",hull:"m"};
    const marker={x:15,y:0,pileId:3,radius:1,kind:"pile"};
    const state={piles:[{id:3,canReach:true,canInteract:true}],heldPart:null};
    const possible=()=>["GO","TAKE","INSPECT","FACE_PILE"];
    const types=()=>objectActions(marker,[collector],state,possible).map(action=>action.orders[0].type);
    assert.deepEqual(types(),["FACE_PILE","INSPECT","TAKE","GO"]);
    state.heldPart={type:"LOCATOR"};
    assert.deepEqual(types(),["FACE_PILE","INSPECT","GO"]);
    state.piles[0].canInteract=false;
    state.piles[0].canReach=false;
    assert.deepEqual(types(),["GO"]);
});
