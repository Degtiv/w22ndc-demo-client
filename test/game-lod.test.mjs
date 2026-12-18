import {test} from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import * as three from "../public/drone-three.js";
import {cameraModel,markerModel,partNames,makeAsset} from "../public/world-models.js";
import {modelMounts,starter,worldNames} from "../public/model-layout.js";

class LocalLoader extends three.GLTFLoader {
    async loadAsync(path) {
        const bytes=await readFile(new URL(path));
        return this.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),"");
    }
}
const local={...three,GLTFLoader:LocalLoader};

// FFA modules have measured placeholder envelopes until final art is approved.
// GLB compression and LOD reduction still apply to all 45 original models.
const temporary=new Set(["gun-precision","ammo-ap","tool","plate","plate-light","anti-air","ammo-aa",
    "contact","drop","art","ammo-art","press","rotor","regulator","bearing"]);
test("All 15 schematic modules have a nonempty stable envelope in both views",async()=>{
    assert.equal(temporary.size,15);
    for(const id of temporary) {
        assert.ok(Object.hasOwn(partNames,id),id);
        let reference;
        for(const tier of ["game","distant"]) {
            const root=await makeAsset(local,id,"BLUE","native",tier);
            let faces=0;
            root.traverse(node=>{
                if(!node.isMesh)return;
                const g=node.geometry;
                assert.equal(g.getAttribute("normal").count,g.getAttribute("position").count,id);
                assert.ok(g.index.count%3===0,id);
                faces+=g.index.count/3;
            });
            assert.equal(faces,12,id);
            const dims=new three.Box3().setFromObject(root,true).getSize(new three.Vector3());
            assert.ok(dims.toArray().every(v=>v>0&&Number.isFinite(v)),id);
            if(reference)assert.ok(reference.distanceTo(dims)<.0001,id);
            reference=dims;
        }
    }
});

test("Every part and field model loads at both distances with the same envelope",async()=>{
    const names=[...Object.keys(partNames),...Object.keys(worldNames)].filter(k=>!temporary.has(k));
    assert.equal(names.length,45);
    let near=0,far=0;
    for(const id of names){
        let size,previous;
        for(const tier of ["game","distant"]){
            const root=await makeAsset(local,id,"BLUE","native",tier);
            let triangles=0,batches=0;
            root.traverse(node=>{
                if(!node.isMesh)return;
                const g=node.geometry;
                assert.ok(g.getAttribute("normal").normalized,id);
                assert.ok(g.getAttribute("color").normalized,id);
                assert.ok(g.index.count%3===0,id);
                triangles+=g.index.count/3;batches++;
            });
            assert.ok(batches>0&&batches<=(id==="manipulator"?42:6),id);
            assert.ok(triangles>0&&triangles<=(tier==="game"?16000:4800),id);
            const dims=new three.Box3().setFromObject(root,true).getSize(new three.Vector3());
            assert.ok(dims.toArray().every(v=>v>0&&Number.isFinite(v)),id);
            if(tier==="game"){
                size=dims;previous=triangles;near+=triangles;
            }else{
                assert.ok(triangles<previous,id);
                assert.ok(size.distanceTo(dims)<.0001,id);
                far+=triangles;
            }
        }
    }
    assert.ok(near<280000&&far<60000);
});

test("FFA layouts place repeated components independently of packet order",async()=>{
    const kits=[
        ["hull-xs","jet","cell","cpu","wave","locator"],
        ["hull-s","motor-light","left-light","right-light","cell","cpu","wave","manipulator","manipulator"],
        ["hull-s","jet","cell","cpu","wave","locator","gun-light","ammo-light"],
        ["hull-m","motor-heavy","motor-heavy","left-medium","right-medium","traction-cell","cpu","wave",
            "locator","gun-medium","ammo-medium","manipulator","manipulator"],
        ["hull-l",...Array(8).fill("motor-heavy"),"left-large","left-large","right-large","right-large",
            "traction-cell","traction-cell","cpu","wave","locator","gun-heavy","ammo-heavy"]
    ];
    for(const parts of kits){
        const reversed=parts.slice().reverse();
        const layout=modelMounts(reversed);
        assert.deepEqual(layout.map(m=>m.key),reversed);
        assert.equal(new Set(layout.map(m=>m.at.join(","))).size,parts.length);
        const a=await makeAsset(local,parts,"BLUE","native","game");
        const b=await makeAsset(local,reversed,"RED","native","distant");
        for(const model of [a,b])assert.equal(model.children[0].children.length,parts.length);
        assert.ok(a.userData.dimensions.distanceTo(b.userData.dimensions)<.0001,parts[0]);
    }
    assert.equal(modelMounts(["hull-s","camera-photo"]),null);
});

test("Model selection respects identification, obstacles and the three pile variants",()=>{
    for(const [w,d,h,expected] of [[5,5,4,"workshop"],[6,1,1.5,"barrier"],[8,6,9,"outcrop"],[3,9,4,"wall"]]){
        assert.equal(cameraModel({kind:"WALL",widthMeters:w,depthMeters:d,heightMeters:h}),expected);
    }
    for(let i=0;i<3;i++){
        const key="pile-"+(i+1);
        assert.equal(cameraModel({kind:"PILE",id:"pile:"+i}),key);
        assert.equal(markerModel({kind:"pile",pileId:i}),key);
    }
    assert.equal(markerModel({kind:"collector",unitId:"collector"}),starter);
    assert.equal(markerModel({kind:"collector",unitId:"collector",stale:true}),null);
    assert.equal(markerModel({kind:"reported",parts:starter}),null);
    assert.equal(markerModel({kind:"evader"}),null);
    assert.equal(cameraModel({kind:"DRONE"},{}),null);
    assert.equal(markerModel({kind:"wagon"}),"trailer");
    assert.deepEqual(markerModel({parts:["hull-xs","unknown"]}),["hull-xs"]);
});
