import test from "node:test";
import assert from "node:assert/strict";
import * as three from "../public/drone-three.js";
import {terrain} from "../public/ffa-terrain.js";
import {groundGeometry,groundLevel,triangles} from "../public/terrain-grid.js";
import {contours} from "../public/tactical-map.js";
import {ffaRules} from "../public/ffa-rules.js";

test("the surface, map and server rules share the same grid and reflected triangle winding",()=>{
    assert.equal(ffaRules.arena.size,768);
    const {samples:n,spacing,centers:[center]}=terrain;
    assert.equal(terrain.heights.length,n*n);
    assert.equal((n-3)*spacing,768);
    const geometry=groundGeometry(three,terrain);
    try {
        assert.equal(geometry.index.count,6*(n-1)**2);
        assert.equal(geometry.getAttribute("position").count,n*n);
        const positions=geometry.getAttribute("position");
        const normals=geometry.getAttribute("normal");
        for(let i=0;i<positions.count;i++){
            assert.ok(normals.getY(i)>.85);
            assert.ok(Math.abs(positions.getY(i)-terrain.heights[i])<1e-5);
        }
        // Sample actual triangle interiors, not just vertices.
        for(let k=0;k<geometry.index.count;k+=39) {
            let x=0,y=0,z=0;
            for(let t=0;t<3;t++){
                const v=geometry.index.getX(k+t);
                x+=positions.getX(v)/3;
                y+=positions.getZ(v)/3;
                z+=positions.getY(v)/3;
            }
            const point={x:x+center[0],y:y+center[1]};
            assert.ok(Math.abs(groundLevel(terrain,point)-z)<1e-5);
            assert.ok(Math.abs(groundLevel(terrain,{x:768-point.x,y:point.y})-z)<1e-5);
        }
    } finally { geometry.dispose(); }
    assert.notDeepEqual(triangles(0,0),triangles(1,0));
    const {tiles}=contours(terrain);
    assert.ok(tiles.some(t=>t.steep.length>0));
    assert.ok(tiles.some(t=>t.lines[1].length>0));
    assert.equal(groundLevel(terrain,{x:166,y:166}),8);
    assert.equal(groundLevel(terrain,{x:384,y:384}),3.8);
});
