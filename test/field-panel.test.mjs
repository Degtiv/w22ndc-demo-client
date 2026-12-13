import test from "node:test";
import assert from "node:assert/strict";
import {assemblyAbilities,checkAssembly} from "../public/field-panel.js";
import {partFacts,partLoadout} from "../public/selection-hud.js";

test("part data follows the selected instance and current battery reading",()=>{
    const part={id:"module",type:"POWER_CELL",batteryCapacityWh:200,massKg:3,condition:94};
    const systems={parts:[{id:"module",condition:71}],batteries:[{partId:"module",chargeWh:82,capacityWh:190}]};
    const [instance]=partLoadout({}, {installedParts:[part],systems});
    const result=Object.fromEntries(partFacts(instance,systems).rows);
    assert.equal(result["Заряд"],"82 Вт·ч");
    assert.equal(result["Состояние"],"71%");
    assert.equal(result["Масса"],"3 кг");
});

test("construction sends exactly the selected components, checks space, tier and duplicates",()=>{
    const state={arena:{workshop:{tier:"SMALL"}}};
    const module=type=>({type,id:type.toLowerCase(),condition:100,massKg:1,mountAreaM2:.1});
    const hull={...module("HULL"),hullClass:"S",mountAreaM2:.6};
    const kit=[hull,module("POWER_CELL"),module("PROCESSOR"),module("WAVESPEEDLINK_MODULE")];
    const assemble=parts=>checkAssembly(state,parts,{});
    assert.equal(assemble([]).ok,false);
    assert.equal(assemble([hull]).ok,false);
    assert.equal(assemble([...kit,module("PROCESSOR")]).ok,false);
    assert.deepEqual(assemble(kit).order,{type:"ASSEMBLE",partIds:["hull","power_cell","processor","wavespeedlink_module"]});
    hull.hullClass="M";
    assert.equal(assemble(kit).ok,false);
    state.arena.workshop.tier="MEDIUM";
    assert.equal(assemble(kit).ok,true);
    hull.mountAreaM2=.2;
    assert.equal(assemble(kit).ok,false);
});

test("salvage time reflects installed manipulators",()=>{
    const arm={type:"MANIPULATOR",condition:100};
    assert.match(assemblyAbilities([arm]).join(),/3 с/);
    assert.match(assemblyAbilities([arm,arm]).join(),/1 с/);
    assert.match(assemblyAbilities([{...arm,condition:50}]).join(),/6 с/);
    assert.deepEqual(assemblyAbilities([{...arm,condition:0}]),[]);
});
