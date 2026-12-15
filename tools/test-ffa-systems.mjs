import assert from 'node:assert/strict';
import test from 'node:test';
import {projectLocatorView} from '../public/locator-view.js';
import {orderFrame} from '../public/speedlink.js';
import {ffaRules} from '../public/ffa-rules.js';
import {partNames,partKey} from '../public/world-models.js';
import {checkAssembly,assemblyAbilities} from '../public/field-panel.js';
import {systemRows,lostWithout,pileAccess,patchQuote} from '../public/ffa-production.js';

test('a compact observation preserves the full inventory when the roster sorts before a partial view',()=>{
    const summary={mode:'ffa',phase:'RUNNING',team:'BLUE',objectives:[{id:'ffa'}]};
    const first={tick:59,locator:{id:'base'},objects:[{id:'unit:red-drone-2'}],
        arena:{workshop:{stock:[]},systems:{time:59},units:[{id:'red-drone-2'}],
            contacts:[],piles:[{id:1}]}};
    const second={tick:59,locator:{id:'blue-scout'},objects:[{id:'unit:blue-drone-4'}],
        arena:{units:[],contacts:[{id:'unit:blue-drone-4',team:'BLUE'}],piles:[{id:2}]}};
    const map=projectLocatorView(summary,[second,first]);
    assert.deepEqual(map.arena,first.arena);
    assert.deepEqual(map.piles,[{id:1},{id:2}]);
    assert.deepEqual(map.opponents.map(m=>m.id),['unit:blue-drone-4']);
    assert.equal(projectLocatorView(summary,[]).arena,null);
});

test('same IDs, stock, known module families and units on the wire',()=>{
    const order=(code,body,args,who='blue-drone-3')=>assert.deepEqual(orderFrame(7,who,body),[32,7,who,code,args]);
    order(8,{type:'TAKE',pileId:93,partIds:['yard-51-cpu-48']},[93,'yard-51-cpu-48']);
    order(20,{type:'LOAD_ID',partIds:['cpu-4']},['cpu-4']);
    order(21,{type:'LOAD_RAW',metal:19,electronics:0},[19,0]);
    order(22,{type:'HANDOFF',targetUnitId:'b',partIds:['cpu-4']},['b','cpu-4']);
    order(23,{type:'PASS_RAW',targetUnitId:'a',metal:34,electronics:2},['a',34,2]);
    order(24,{type:'PATCH',targetUnitId:'b',points:6},['b',6]);
    order(24,{type:'PATCH',targetUnitId:'b'},['b']);
    order(24,{type:'PATCH',targetUnitId:'b',targetPartId:'cpu-x'},['b',null,null,'cpu-x']);
    order(24,{type:'PATCH',targetUnitId:'b',targetPartId:'cpu-x',points:4,partIds:['spare']},['b',4,'spare','cpu-x']);
    order(24,{type:'PATCH',targetUnitId:'b',partIds:['arm-6']},['b',null,'arm-6']);
    order(24,{type:'PATCH',targetUnitId:'b',points:4,partIds:['left-2']},['b',4,'left-2']);
    order(15,{type:'FIRE',targetUnitId:'unit:r',partIds:['R-wave-8']},['unit:r','R-wave-8']);
    order(17,{type:'REARM',partIds:['ammo-ap-8']},['ammo-ap-8']);
    order(25,{type:'SWAP_CPU',targetUnitId:'unit:r'},['unit:r']);
    order(26,{type:'FLARE'},[]);order(27,{type:'SERVICE'},[]);
    order(27,{type:'SERVICE',partIds:['d1']},['d1']);
    order(28,{type:'TOUCH',targetUnitId:'unit:r'},['unit:r']);
    order(29,{type:'RELEASE'},[]);
    order(30,{type:'SALVO',target:{x:12.32,y:75.9}},[1232,7590]);
    order(31,{type:'PULSE'},[]);order(32,{type:'UNLOAD_RAW'},[]);
    ['EXTEND','INSTALL_RECYCLER','RECYCLE','FABRICATE','ASSEMBLE'].forEach((type,i)=>{
        const ids=i<2?['1','2','3','4','5','6','7']:['cpu'];
        order(33+i,{type,partIds:ids},ids,'workshop');
    });
    order(38,{type:'CANCEL_WORKSHOP',orderId:19},[19],'workshop');
    assert.equal(Object.keys(ffaRules.economy).length,41);
    for(const k in ffaRules.economy)assert.ok(partNames[k],k);
    assert.equal(partKey({type:'RING'}),'bearing');
    assert.equal(partKey({type:'AA_AMMO'}),'ammo-aa');
    const data={units:{x:{paint:'BLUE',raw:{m:35,e:3},uses:-1,flare:true,armor:15,maxArmor:20}},time:61};
    const rows=systemRows({arena:{systems:data},competitive:{team:'RED'}},{unitId:'x'});
    assert.deepEqual(rows.slice(0,3),[['Связь','x'],['Прежний цвет','BLUE'],['Броня','15 / 20']]);
});

test('selection validates modules and permits building while the exit is occupied',()=>{
    const state={arena:{workshop:{tier:'LARGE',requiredPartCondition:75,blocking:['other'],stock:[]},systems:{shop:{press:false}}}};
    const kit=(size,...items)=>['HULL','PROCESSOR','POWER_CELL','WAVESPEEDLINK_MODULE',...items].map((type,i)=>({
        id:'id'+i,type,hullClass:i===0?size:null,condition:96,massKg:3,mountAreaM2:i===0?4:.1}));
    const build=(size,...items)=>checkAssembly(state,kit(size,...items),{});
    const spider=kit('XS','MULTITOOL','PROCESSOR');
    assert.ok(assemblyAbilities(spider).includes('Замена процессора'));
    assert.equal(checkAssembly(state,spider,{}).order.partIds.length,6);
    assert.equal(build('XS','PROCESSOR').ok,false);
    assert.equal(build('XS','MULTITOOL','PROCESSOR','ARMOR').ok,false);
    assert.equal(build('S','DROP_CHARGE').ok,false);
    assert.equal(build('S','FLIGHT_ENGINE','DROP_CHARGE').ok,true);
    assert.equal(build('M','ART_GUN','AA_AMMO').ok,false);
    assert.equal(build('M','ART_GUN','ART_AMMO','ARMOR','ARMOR').ok,true);
    assert.equal(build('M','AA_GUN','AA_AMMO','ARMOR','ARMOR','ARMOR').ok,false);
    assert.equal(build('L','PRESS_HEAD','RING','REGULATOR').ok,false);
    assert.equal(build('L','PRESS_HEAD','RING','REGULATOR','FLYWHEEL').ok,true);
    state.arena.systems.shop.press=true;
    assert.equal(build('L','PRESS_HEAD','RING','REGULATOR','FLYWHEEL').ok,false);
});

test('industrial piles have one inventory and two physically accessible ends',()=>{
    const p={position:{x:1,y:0},frontRadians:Math.PI/2,count:11};
    assert.equal(pileAccess(p,{x:1,y:4},9).depth,9);
    assert.equal(pileAccess(p,{x:1,y:-4},9).depth,1);
    assert.equal(pileAccess(p,{x:-3,y:0},9).depth,null);
    assert.equal(pileAccess({...p,frontRadians:null},{x:1,y:-4},9).depth,9);
    assert.equal(ffaRules.caches.filter(p=>p.twoEnded).length,52);
    assert.ok(ffaRules.economy['ammo-ap'].make>ffaRules.economy['ammo-medium'].make);
    assert.ok(ffaRules.impact.apDamage<ffaRules.weapons.MEDIUM.damage/2);
});
test('client forecasts radio disconnections and recognises an alternate route',()=>{
    const unit=(id,x,h)=>({id,position:{x,y:0},locator:h!=null,altitudeMeters:h});
    const arena={base:{position:{x:0,y:0}},units:[unit('high',59,18),unit('worker',111),unit('near',20)]};
    assert.deepEqual(lostWithout(arena,'high'),['worker']);
    arena.units.push(unit('low',42,1),unit('bridge',83,0));
    assert.deepEqual(lostWithout(arena,'high'),[]);
});

test('field quotes match component and donor rounding, repair caps and duration',()=>{
    assert.deepEqual(patchQuote('cpu',0,100,20),{m:2,e:7,ticks:420,approximate:false});
    assert.equal(patchQuote('cpu',63,100,18),null);
    assert.deepEqual(patchQuote('hull-s',18,58,11,
        {type:'POWER_CELL',id:'cell-donor',condition:48,massKg:3,batteryCapacityWh:500}),
        {m:21,e:0,ticks:458,approximate:false});
});
