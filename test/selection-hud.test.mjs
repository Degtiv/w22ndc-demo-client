import {test} from "node:test";
import assert from "node:assert/strict";
import {inSight,locatorCoverage} from "../public/tactical-scene.js";
import {partLoadout} from "../public/selection-hud.js";

test("fog is the union of current optical ranges, including zero range and lost links",()=>{
    const view=(x,r,status="ONLINE")=>({locator:{position:{x,y:0},sightRadiusMeters:r,radioRadiusMeters:200,status},objects:[]});
    const a=view(0,10),b=view(16,10),off=view(100,0),lost=view(150,30,"OFFLINE");
    const visible=locatorCoverage([a,b,off,lost],44);
    for (const x of [0,8,16,26]) assert.ok(inSight({x,y:0},visible));
    for (const x of [-11,27,100,150]) assert.equal(inSight({x,y:0},visible),false);
    assert.equal(inSight({x:16,y:0},locatorCoverage([a],44)),false);
});

test("equipment prioritizes inspected instances and keeps identical parts and unknown condition",()=>{
    const marker={parts:["hull-m","manipulator","manipulator"]};
    assert.deepEqual(partLoadout(marker,null).map(p=>p.condition),[null,null,null]);
    const actor={systems:{parts:[{type:"HULL",condition:100}]},installedParts:[
        {type:"HULL",hullClass:"M",condition:83},{type:"MANIPULATOR",condition:0},{type:"MANIPULATOR",condition:62}]};
    assert.deepEqual(partLoadout(marker,actor).map(({key,condition})=>({key,condition})),[
        {key:"hull-m",condition:83},{key:"manipulator",condition:0},{key:"manipulator",condition:62}]);
});
