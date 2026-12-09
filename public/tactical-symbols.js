const HULL_SIZE = { xs:18, s:22, m:29, l:37 };

export const TEAM_COLORS = { BLUE:"#85c1ff", RED:"#ff8f91", GREEN:"#84daa2", AMBER:"#f9c477" };

export const MAP_SYMBOLS = {
    center:["Главный центр","#afc6e2","▣"], workshop:["Мастерская","#afc6e2","▤"],
    pad:["Площадка","#9bb2cb","⌑"], air:["Летающий дрон","#85c1ff","○"],
    ground:["Наземный дрон","#85c1ff","▭"], grip:["Манипуляторы","#85c1ff","⊏"],
    drone:["Дрон","#b8cadb","◇"], scout:["Разведдрон","#85c1ff","○"], collector:["Сборщик","#85c1ff","⊏"],
    built:["Собранный дрон","#85c1ff","◇"], pursuer:["Преследователь","#85c1ff","○"],
    relay:["Связной","#85c1ff","○"], evader:["Замеченный дрон","#b8cadb","◇"],
    recovered:["Восстанавливаемый дрон","#aab8ca","⊠"], wreck:["Отключённый дрон","#aab8ca","⊠"],
    wagon:["Прицеп","#9daec2","▬"], pile:["Куча","#d0ad7b","⛰"], reported:["Последняя позиция","#aab8ca","◌"],
    artifact:["Артефакт","#ffd089","◆"], target:["Мишень","#ff9c91","◎"],
    wall:["Препятствие","#8c9fb8","▰"], slope:["Склон","#85a8ad","≈"],
    locator:["Локатор","#d2e8ff","+"], wave:["WaveSpeedlink","#d2e8ff","◔"], weapon:["Вооружение","#d2e8ff","▷"],
    order:["Приказ","#ded5ff","⇢"], selected:["Выделение","#e8f1ff","⌜"]
};

const attachedWeapon = /^(training-gun|gun-)/;

export function unitSymbol(marker) {
    const parts = marker.parts ?? [];
    const hull = parts.find(part => part.startsWith("hull-"))?.slice(5)
        ?? marker.hull ?? (marker.xsHull ? "xs" : "s");
    const tracked = parts.some(part => /^(left|right)-/.test(part));
    const knownFlyer = parts.includes("jet") || ["scout","pursuer","relay"].includes(marker.kind);
    const air = marker.airborne ?? (tracked || marker.kind === "collector" ? false : knownFlyer ? true : undefined);
    return {
        hull, air, grip:parts.includes("manipulator") || marker.kind === "collector",
        locator:parts.includes("locator") || marker.locator === true,
        wave:parts.includes("wave") || marker.wave === true,
        weapon:parts.some(part => attachedWeapon.test(part)) || marker.weapon === true
    };
}

export function unitMarker(marker) {
    return !!(marker.unitId || marker.targetUnitId || marker.isDrone)
        && !["center","workshop","pad","pile","wagon","artifact","target","reported"].includes(marker.kind);
}

// Symbols use CSS pixels. A little zoom helps class recognition, with a firm upper bound.
export function symbolSize(marker, scale) {
    if (!unitMarker(marker)) return { width:marker.kind === "center" || marker.kind === "workshop" ? 27 : 17, height:17 };
    const { hull, air } = unitSymbol(marker);
    const width = (HULL_SIZE[hull] ?? HULL_SIZE.s) * Math.max(.94, Math.min(1.22, 1 + .11 * Math.log2(Math.max(1, scale / 3))));
    return { width, height:air !== false ? width : width * .62 };
}

// Dimensions are emitted by the locator in metres. Absence of a measurement leaves a symbol only.
export function worldFootprint(marker) {
    if (Number.isFinite(marker.radius) && marker.radius > 0) return { radius:marker.radius };
    if (marker.width > 0 && marker.depth > 0) {
        return { width:marker.width, depth:marker.depth, heading:Number.isFinite(marker.heading) ? marker.heading : 0 };
    }
    return null;
}

export function footprintScreenBounds(marker, scale) {
    const shape = worldFootprint(marker);
    if (!shape) return { x:0, y:0 };
    if (shape.radius) return { x:shape.radius * scale, y:shape.radius * scale };
    const c = Math.abs(Math.cos(shape.heading)), s = Math.abs(Math.sin(shape.heading));
    return { x:(c * shape.width + s * shape.depth) * scale / 2, y:(s * shape.width + c * shape.depth) * scale / 2 };
}
