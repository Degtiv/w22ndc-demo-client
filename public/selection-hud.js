import {partKey,partNames} from "./world-models.js";

// Paths share a 24 px grid so duplicate parts and small condition readings stay legible.
const equipment = {
    hull:["M3 8 7 4h10l4 4v9l-4 3H7l-4-3z M7 9h10v6H7z","Несёт установленные модули. Площадь корпуса ограничивает сборку."],
    motor:["M4 8h13v9H4z M17 11h5v3h-5 M7 6v3m3-3v3m3-3v3","Даёт тягу наземному шасси вместе с гусеницами и аккумулятором."],
    jet:["M3 9 15 5l5 2v10l-5 2L3 15z M7 9v6m8-8v10m5-7 3-1m-3 5 3 1","Создаёт тягу для полёта, подъёма и изменения высоты."],
    track:["M5 7h14l3 5-3 5H5l-3-5z M6 10h12l1 2-1 2H6l-1-2z","Передаёт тягу двигателя на грунт. Нужна для движения и разворота наземного шасси."],
    cell:["M3 7h16v11H3z M19 10h3v5h-3 M12 8l-4 5h5l-2 4","Питает двигатель и оборудование. Износ уменьшает доступную ёмкость."],
    cpu:["M6 6h12v12H6z M9 9h6v6H9z M9 3v3m6-3v3m-6 12v3m6-3v3M3 9h3m-3 6h3m12-6h3m-3 6h3","Исполняет приказы владельца процессора. При повреждении может пропускать приказы."],
    wave:["M2 13h4l3-7 5 13 3-8h5","Передаёт управление и телеметрию в реальном времени по WaveSpeedlink."],
    locator:["M20 12a8 8 0 1 1-8-8m0 8 8-8m-8 3a5 5 0 1 0 5 5","Обнаруживает объекты в радиусе обзора. Связанные локаторы расширяют сеть игрока."],
    photo:["M3 8h4l2-3h6l2 3h4v11H3z M15 13a3 3 0 1 1-6 0 3 3 0 0 1 6 0","Снимает кадр с управляемой камеры. Состояние влияет на качество снимка."],
    video:["M3 7h12v11H3z M15 11l6-3v9l-6-3z","Передаёт видео с управляемой камеры. Износ снижает частоту кадров."],
    manipulator:["M3 20h6m-4-2 4-7 5 1 3-6m-2-3 3 3 3-2M11 11a2 2 0 1 1-4 0 2 2 0 0 1 4 0","Пара манипуляторов осматривает и берёт верхнюю деталь, укладывает груз и сцепляет буксир."],
    gun:["M3 15h10l6-7-2-2-7 6H5z M7 16v4h7v-4","Даёт возможность стрелять по доступной цели с совместимым боезапасом."],
    ammo:["M4 10l2-4 2 4v9H4zm6 0 2-4 2 4v9h-4zm6 0 2-4 2 4v9h-4z","Снабжает совместимый боевой модуль выстрелами."],
    other:["M3 8 12 3l9 5v9l-9 5-9-5z M3 8l9 5 9-5m-9 5v9","Характеристики этой детали уточняются по данным локатора."]
};

function family(key) {
    if (key === "traction-cell") return "cell";
    if (/^(left|right)-/.test(key)) return "track";
    if (key === "training-gun") return "gun";
    if (key.startsWith("camera-")) return key.slice(7);
    return key.split("-")[0];
}

export function partLoadout(marker, actor) {
    const records = actor?.installedParts ?? actor?.systems?.parts ?? actor?.build?.parts;
    if (Array.isArray(records) && records.length) {
        return records.map(record => {
            const part=record.part ?? record;
            const status=actor?.systems?.parts?.find(item=>item.id && item.id===part.id);
            return {key:record.kind ?? partKey(part) ?? "other",part,condition:status?.condition ?? part.condition ?? null};
        });
    }
    return (marker.parts ?? []).map(key=>({key,condition:null}));
}

export function renderEquipment(container, parts, identity) {
    const signature = JSON.stringify([identity,parts]);
    if (container.dataset.signature === signature) return;
    container.dataset.signature = signature;
    container.replaceChildren();
    for (const [index,{key,condition,part}] of parts.entries()) {
        const [pathData,ability] = equipment[family(key)] ?? equipment.other;
        const name = partNames[key] ?? "Деталь";
        const value = condition == null ? "—" : Math.round(condition)+"%";
        const hint = name+" · "+(condition == null ? "состояние неизвестно" : "состояние "+value)+". "+ability;
        const button = document.createElement("button");
        button.type = "button";
        button.setAttribute("aria-label",hint);
        button.dataset.part=part?.id ?? String(index);
        button.setAttribute("aria-controls","info-body");
        button.title = hint;
        button.dataset.condition = condition == null ? "unknown" : condition >= 75 ? "good" : condition >= 50 ? "worn" : "damaged";
        const ns = "http://www.w3.org/2000/svg";
        const svg = document.createElementNS(ns,"svg");
        svg.setAttribute("viewBox","0 0 24 24");
        svg.setAttribute("aria-hidden","true");
        const path = document.createElementNS(ns,"path");
        path.setAttribute("d",pathData);
        svg.append(path);
        const label = document.createElement("small");
        label.textContent = value;
        button.append(svg,label);
        container.append(button);
    }
}

export function selectionFacts(marker,actor,state,ownBase) {
    const rows = [];
    const add = (label,value) => {if (value != null) rows.push([label,String(value)]);};
    const metric = (label,value,suffix) => {if (Number.isFinite(value)) add(label,Number(value.toFixed(1))+" "+suffix);};
    add("Позиция",Math.round(marker.x)+" / "+Math.round(marker.y)+" м");
    if (marker.airborne || marker.altitude > 0) metric("Высота",marker.altitude,"м");
    const dims=actor?.dimensions;
    if (dims) add("Габариты",[dims.lengthMeters,dims.widthMeters,dims.heightMeters].map(v=>Number(v.toFixed(2))).join(" × ")+" м");
    else if (marker.width > 0 && marker.depth > 0)
        add("Габариты",[marker.width,marker.depth].map(v=>Number(v.toFixed(2))).join(" × ")+" м");
    metric("Высота препятствия",marker.heightMeters,"м");
    metric("Радиус",marker.radius,"м");
    const hp = ownBase && marker.kind==="center" ? state.arena?.baseHealth : actor?.health;
    const max = ownBase && marker.kind==="center" ? state.arena?.baseMaxHealth : actor?.maxHealth;
    if (hp != null) add("Прочность",max == null ? hp : hp+" / "+max);
    add("Боезапас",actor?.rounds ?? actor?.weapon?.rounds);
    metric("Масса",actor?.massKg ?? actor?.systems?.massKg,"кг");
    const systems=actor?.systems, cells=systems?.batteries;
    const charge=systems?.chargeWh ?? cells?.reduce((sum,c)=>sum+c.chargeWh,0);
    const capacity=systems?.capacityWh ?? cells?.reduce((sum,c)=>sum+c.capacityWh,0);
    if (Number.isFinite(charge) && Number.isFinite(capacity)) add("Энергия",Math.round(charge)+" / "+Math.round(capacity)+" Вт·ч");
    metric("Скорость до",systems?.maxSpeedMps,"м/с");
    metric("Потребление",systems?.powerWatts,"Вт");
    metric("Запас полёта",systems?.estimatedHoverMinutes,"мин");
    metric("До обслуживания",systems?.remainingServiceHours*60,"мин");
    if (systems?.charging) add("Зарядка","Идёт");
    if (systems?.mobile===false) add("Состояние","Обездвижен");
    if (actor?.massKg==null && systems?.massKg==null && actor?.installedParts?.length)
        metric("Масса",actor.installedParts.reduce((sum,p)=>sum+p.massKg,0),"кг");
    const describe = part => {
        const p=part.part??part;
        return (partNames[part.kind??partKey(p)]??"Деталь")+(p.condition!=null?" · "+p.condition+"%":"");
    };
    const cargo = actor?.cargo;
    const items = Array.isArray(cargo)?cargo:cargo?.parts;
    const held = actor?.heldPart ?? cargo?.heldPart;
    const canHandle = marker.parts?.includes("manipulator") || actor?.orders?.available?.includes("TAKE")
        || actor?.orders?.includes?.("TAKE") || marker.unitId==="collector";
    if (canHandle || held || items?.length) {
        rows.unshift(["Манипулятор",held?describe(held):"Свободен"],
            ["Кузов",items?.length?items.map(describe).join(", "):"Пуст"]);
        if (cargo?.capacityM2 != null) add("Занято",Number(cargo.areaM2.toFixed(2))+" / "+cargo.capacityM2+" м²");
        if(actor?.tow?.length)add("На буксире",actor.tow.map(describe).join(", "));
    }
    const pile = marker.pileId == null ? null : state.piles?.find(p=>p.id === marker.pileId);
    if (pile?.contents?.length) {
        rows.unshift(["После сканирования",pile.contents.length+" шт."],
            ...pile.contents.map((p,i)=>[i===0?"Сверху":"Слой "+(i+1),describe(p)]));
    } else if (pile?.top || pile?.inspectedTop) rows.unshift(["Верхняя деталь",describe(pile.top??pile.inspectedTop)]);
    if (ownBase && marker.kind==="workshop") {
        const stock = state.arena?.workshop?.stock ?? state.stock;
        if (stock) add("На складе",stock.length+" шт.");
        const shop=state.arena?.workshop;
        add("Макс. корпус",({SMALL:"S",MEDIUM:"M",LARGE:"L"})[shop?.tier]);
        add("Состояние деталей","от "+(shop?.requiredPartCondition??state.requiredPartCondition??1)+"%");
        if (!shop) add("Время сборки","5 с");
        if (shop?.building) add("В работе","Сборка дрона");
    }
    return rows;
}

export function partFacts({key,part:p,condition},systems) {
    const rows=[["Состояние",condition==null?"Нет данных":condition+"%"]];
    const value=(label,n,unit)=>{if(Number.isFinite(n))rows.push([label,Number(n.toFixed(3))+" "+unit]);};
    const battery=systems?.batteries?.find(b=>b.partId===p?.id);
    if (systems?.interruptedPartIds?.includes(p?.id)) rows.push(["Питание","Прервано"]);
    if (p?.dimensions) {
        const d=p.dimensions;
        rows.push(["Габариты",[d.lengthMeters,d.widthMeters,d.heightMeters].map(v=>Number(v.toFixed(3))).join(" × ")+" м"]);
    }
    value("Масса",p?.massKg,"кг");
    value(p?.type==="HULL"?"Под модули":"Занимает",p?.mountAreaM2,"м²");
    value("Заряд",battery?.chargeWh,"Вт·ч");
    if (p?.batteryCapacityWh>0) value("Ёмкость",battery?.capacityWh??p.batteryCapacityWh,"Вт·ч");
    value("Тяга до",p?.engine?.maxThrustNewtons??p?.groundEngine?.maxForceNewtons??p?.track?.maxForceNewtons,"Н");
    value("Мощность",p?.engine?.maxPowerWatts??p?.groundEngine?.shaftPowerWatts,"Вт");
    value("Скорость до",p?.track?.maxSpeedMps,"м/с");
    return {name:partNames[key]??"Деталь",description:(equipment[family(key)]??equipment.other)[1],rows};
}
