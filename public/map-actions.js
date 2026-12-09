function distanceTo(a,b) { return Math.hypot(a.x-b.x,a.y-b.y); }

function near(marker, actor, buffer) {
    const heading = Math.atan2(actor.y-marker.y,actor.x-marker.x);
    const radius = marker.radius ?? Math.hypot(marker.width ?? 0,marker.depth ?? 0)/2;
    return {x:marker.x+(radius+buffer)*Math.cos(heading),y:marker.y+(radius+buffer)*Math.sin(heading)};
}

export function objectActions(marker, selected, state, commandsFor) {
    const actions = [];
    const capable = (type) => selected.filter(unit=>commandsFor(unit).includes(type));
    const add = (label,type,actors,fields={}) => {
        if (actors.length) actions.push({label,orders:actors.map(({unitId})=>({type,unitId,...fields}))});
    };
    const mobile = capable("GO");
    const handler = selected.find(unit=>commandsFor(unit).includes("TAKE"));
    const pile = state.piles?.find(item=>item.id===marker.pileId);
    const cargo = handler && (state.arena?.units.find(unit=>unit.id===handler.unitId) ?? state);
    if (pile && handler) {
        if (pile.canReach) add("Развернуть к куче","FACE_PILE",capable("FACE_PILE").includes(handler)?[handler]:[],{pileId:pile.id});
        if (pile.canInteract) {
            add("Осмотреть верхнюю деталь","INSPECT",capable("INSPECT").includes(handler)?[handler]:[],{pileId:pile.id});
            if (!cargo?.heldPart) add("Взять верхнюю деталь","TAKE",[handler],{pileId:pile.id});
        }
    }
    if (marker.targetUnitId || marker.kind === "target" && state.range?.target?.integrity > 0) {
        add("Атаковать","FIRE",capable("FIRE"),marker.targetUnitId ? {targetUnitId:marker.targetUnitId} : {});
    }
    const repairTarget = marker.kind === "wreck" ? marker.objectId : marker.kind === "recovered" ? marker.unitId : null;
    if (repairTarget) {
        for (const actor of capable("REPAIR")) {
            const processor = state.arena?.units.find(unit=>unit.id===actor.unitId)?.cargo.find(part=>
                part.type === "PROCESSOR" && part.condition > 0);
            const partIds = state.competitive ? (processor ? [processor.id] : [])
                : state.canRepair ? state.spares.map(part=>part.id) : [];
            if (partIds.length) add("Восстановить дрон","REPAIR",[actor],{targetUnitId:repairTarget,partIds});
        }
    }
    const depot = ["workshop","center"].includes(marker.kind) && !marker.targetUnitId;
    if (depot) {
        const radius = state.arena?.deliveryRadiusMeters ?? 7;
        const loaded = capable("UNLOAD").filter(unit=>distanceTo(unit,marker)<=radius);
        add("Разгрузить у базы","UNLOAD",loaded);
    }
    if (mobile.length) {
        actions.push({label:marker.kind==="pad" ? "На площадку" : "Подойти",orders:mobile.map(unit=>({
            type:"GO",unitId:unit.unitId,target:marker.kind==="pad" ? {x:marker.x,y:marker.y} :
                near(marker,unit,marker.pileId!=null ? (unit.hull==="m" ? 3 : 2.4) : 1.5)
        }))});
    }
    return actions;
}
