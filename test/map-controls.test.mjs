import test from "node:test";
import assert from "node:assert/strict";
import { formation, hitMarker, rectangle, toWorld, unitsInRectangle } from "../public/map-controls.js";

const projection = {minX:10, minY:20, scale:4};
const units = [{unitId:"scout", x:14, y:24, radius:.4},
    {unitId:"collector", x:28, y:34, width:4, depth:2}];

test("selects the same units when the rectangle is drawn in either direction", () => {
    const left = {x:10,y:10}, right = {x:100,y:100};
    assert.deepEqual(unitsInRectangle(units, rectangle(right,left), projection), ["scout","collector"]);
    assert.deepEqual(unitsInRectangle(units, rectangle(left,right), projection), ["scout","collector"]);
    assert.equal(hitMarker(units,{x:79,y:57},projection).unitId,"collector");
    assert.equal(hitMarker(units,{x:101,y:102},projection),undefined);
    assert.deepEqual(toWorld({x:16,y:16},projection),{x:14,y:24});
});

test("assigns the clicked waypoint to one unit and distinct bounded waypoints to a group", () => {
    const point = {x:5,y:2};
    assert.deepEqual(formation([units[0]],point),[{unitId:"scout",target:point}]);
    const bounds = {left:0,top:0,right:72,bottom:48};
    const routed = formation(units,point,bounds);
    assert.deepEqual(routed,formation([...units].reverse(),point,bounds));
    assert.equal(routed.length,2);
    assert.ok(routed[1].target.x - routed[0].target.x >= 5);
    assert.ok(routed.every(({target}) => target.x > 0 && target.y > 0));
});
