import {test} from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import * as three from "../public/drone-three.js";
import {makeAsset} from "../public/world-models.js";

const starter=["hull-m","motor-heavy","motor-heavy","left-medium","right-medium",
    "cell","cpu","radio","manipulator","manipulator"];
const dimensions={
    "hull-m":[4,1.28,2],"left-medium":[3.6,1.1,.56],"right-medium":[3.6,1.1,.56],
    "motor-heavy":[.7,.56,.48],cell:[.33,.155,.147],cpu:[.19,.044,.152],
    radio:[.25,.127,.151],locator:[.27,.304,.333],manipulator:[3.05,.98,.51]
};

// Exercise the client's GLTFLoader, material replacement, caching and assembly without a server.
class LocalLoader extends three.GLTFLoader {
    async loadAsync(path) {
        const bytes=await readFile(new URL("../public"+path,import.meta.url));
        return this.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),"");
    }
}
const local={...three,GLTFLoader:LocalLoader};
function bounds(model) {
    return new three.Box3().setFromObject(model,true);
}
function close(a,b) {
    assert.ok(Math.abs(a-b)<.0001, a+" differs from "+b);
}
for (const tier of ["game","distant"]) {
    test("collector components, dimensions and team finish / "+tier,async()=>{
        for(const [id,d] of Object.entries(dimensions)){
            const asset=await makeAsset(local,id,"BLUE","native",tier);
            const size=bounds(asset).getSize(new three.Vector3());
            size.toArray().forEach((value,i)=>close(value,d[i]));
            const panels=[];
            asset.traverse(o=>{if(o.isMesh&&o.material.name==="TEAM_LIGHT")panels.push(o.material)});
            assert.ok(panels.length,id);
            for(const m of panels){
                assert.equal(m.color.b>m.color.r,true);
                assert.ok(m.metalness>0);
            }
        }
    });
    test("mirrored running gear and two independent arms / "+tier,async()=>{
        const model=await makeAsset(local,starter,"RED","native",tier);
        const parts=model.children[0].children;
        assert.equal(parts.length,10);
        assert.equal(parts[3].position.z,-parts[4].position.z);
        assert.equal(parts[3].position.y,0);
        model.updateMatrixWorld(true);
        const hull=bounds(parts[0]),unit=bounds(model);
        close(hull.getCenter(new three.Vector3()).x,0);
        close(hull.getCenter(new three.Vector3()).z,0);
        close(hull.min.y-unit.min.y,.51);
        close(unit.max.z-unit.min.z,2.936);
        const pivots=parts.slice(-2).map(p=>p.getObjectByName("Link_1"));
        assert.ok(pivots.every(Boolean));
        pivots[0].rotation.z=.34;
        close(pivots[1].rotation.z,0);
        for(const arm of pivots){
            assert.equal(arm.getObjectByName("Wrist").children.filter(c=>c.name.startsWith("Finger_")).length,3);
        }
        const upgrade=await makeAsset(local,["locator",...starter].reverse(),"RED","native",tier);
        const added=upgrade.children[0].children;
        assert.equal(added.length,11);
        assert.equal(added.at(-1).position.y,.933);
        assert.equal(added.at(-2).rotation.y,parts[0].rotation.y);
        close(added[0].getObjectByName("Link_1").rotation.z,0);
    });
}
