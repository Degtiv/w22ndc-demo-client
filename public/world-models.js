import {modelMounts,obstacleKind,starter,worldNames} from "./model-layout.js";

export const partNames = {
    "hull-xs":"Корпус XS","hull-s":"Корпус S","hull-m":"Корпус M","hull-l":"Корпус L",
    jet:"Полётный двигатель","motor-light":"Лёгкий электродвигатель","motor-heavy":"Мощный электродвигатель",
    cell:"Аккумулятор","traction-cell":"Тяговый аккумулятор",cpu:"Процессор",
    wave:"WaveSpeedlink",locator:"Локатор","camera-photo":"Фотокамера","camera-video":"Видеокамера",
    manipulator:"Манипулятор","training-gun":"Учебный излучатель","ammo-training":"Учебный магазин",
    "gun-light":"Лёгкий модуль","gun-medium":"Средний модуль","gun-heavy":"Тяжёлый модуль",
    "tool":"Мультитул",
    "plate":"Бронеплита","plate-light":"Лёгкая броня",
    "anti-air":"Модуль ПВО",
    "ammo-aa":"Магазин ПВО",
    "gun-precision":"Точный модуль","ammo-ap":"Бронебойный магазин",
    "contact":"Контактный заряд",
    "drop":"Сбрасываемый заряд",
    "art":"Артиллерийский модуль",
    "ammo-art":"Артиллерийский магазин",
    "press":"Ударный пресс",
    "rotor":"Маховик",
    "regulator":"Регулятор",
    "bearing":"Опорное кольцо",
    "ammo-light":"Магазин лёгкого модуля",
    "ammo-medium":"Магазин среднего модуля",
    "ammo-heavy":"Магазин тяжёлого модуля",
    "left-light":"Левая лёгкая гусеница","right-light":"Правая лёгкая гусеница",
    "left-medium":"Левая средняя гусеница","right-medium":"Правая средняя гусеница",
    "left-large":"Левая тяжёлая гусеница","right-large":"Правая тяжёлая гусеница",
    "conveyor-components":"Детали конвейера","bridge-crane":"Мостовой кран",artifact:"Артефакт",scrap:"Повреждённая деталь"
};
// Use only the models and contacts the server has actually revealed. A missed
// contact or an unidentified unit must not resolve to an invented loadout.
export function markerModel(m) {
    if(!m || m.stale || m.kind==="reported")return null;
    switch(m.kind){
        case "pile":return pileKey(m.pileId??m.objectId);
        case "wall":return obstacleKind(m.width,m.depth??m.height,m.heightMeters);
        case "wagon":return "trailer";
        case "center":case "workshop":case "target":case "pad":case "artifact":return m.kind;
    }
    const parts=installedParts(m);
    if(parts.length)return parts;
    if(m.kind==="collector" && m.unitId==="collector")return starter;
    if(m.xsHull)return ["hull-xs",...(m.battery===false?[]:["cell"])];
    if(m.kind==="wreck")return "scrap";
    return null;
}
export function cameraModel(shape,model) {
    const {kind,id,widthMeters:w,depthMeters:d,heightMeters:h}=shape;
    if(kind==="DRONE"){
        const parts=installedParts(model);
        return parts.length?parts:model?.xsHull?["hull-xs",...(model.battery?["cell"]:[])]:null;
    }
    if(kind==="WALL"){
        // Debug frames also expose the FFA workshop as its FieldLayout.shop collision solid.
        if(w===5&&d===5&&h===4)return "workshop";
        return obstacleKind(w,d,h);
    }
    if(kind==="PILE")return pileKey(id);
    if(kind==="TARGET"&&id?.startsWith("artifact:"))return "artifact";
    return ({CENTER:"center",WORKSHOP:"workshop",PAD:"pad",TRAILER:"trailer",TARGET:"target",HILL:"hill"})[kind]??null;
}
const colors={BLUE:"#3798ff", RED:"#ff344e", GREEN:"#30de80", AMBER:"#ffb935"};
const templates=new Map();
const types={
    "MULTITOOL":"tool",
    "ARMOR":"plate",
    "AA_GUN":"anti-air",
    "AA_AMMO":"ammo-aa",
    "CONTACT":"contact",
    "DROP_CHARGE":"drop",
    "ART_GUN":"art",
    "ART_AMMO":"ammo-art",
    "PRESS_HEAD":"press",
    "FLYWHEEL":"rotor",
    "REGULATOR":"regulator",
    "RING":"bearing",
    FLIGHT_ENGINE:"jet",PROCESSOR:"cpu",LOCATOR:"locator",PHOTO_CAMERA:"camera-photo",VIDEO_CAMERA:"camera-video",
    WAVESPEEDLINK_MODULE:"wave",MANIPULATOR:"manipulator",TRAINING_GUN:"training-gun",AMMO_MAGAZINE:"ammo-training",
    LIGHT_GUN:"gun-light",MEDIUM_GUN:"gun-medium",HEAVY_GUN:"gun-heavy",LIGHT_AMMO:"ammo-light",MEDIUM_AMMO:"ammo-medium",
    HEAVY_AMMO:"ammo-heavy",CONVEYOR_COMPONENTS:"conveyor-components",BRIDGE_CRANE:"bridge-crane",SCRAP:"scrap",ARTIFACT:"artifact"};
export function partKey(part) {
    if (!part) return null;
    // Variants retain the same mount and compatibility as their medium counterparts.
    if (part.type==="ARMOR" && part.id?.startsWith("plate-light-")) return "plate-light";
    if (part.type==="MEDIUM_GUN" && part.id?.startsWith("gun-precision-")) return "gun-precision";
    if (part.type==="MEDIUM_AMMO" && part.id?.startsWith("ammo-ap-")) return "ammo-ap";
    if (part.type==="HULL") return "hull-"+(part.hullClass??"XS").toLowerCase();
    if (part.type==="GROUND_ENGINE") return (part.dimensions?.lengthMeters??0)>.58 ? "motor-heavy":"motor-light";
    if (part.type==="POWER_CELL") return part.id?.startsWith("traction-cell-") ||
        (!part.id?.startsWith("cell-") && (part.mountAreaM2??0)>.4) ? "traction-cell":"cell";
    if (part.type==="LEFT_TRACK" || part.type==="RIGHT_TRACK") {
        const length=part.dimensions?.lengthMeters??0;
        return (part.type==="LEFT_TRACK"?"left-":"right-")+(length<1.6?"light":(part.dimensions?.widthMeters??0)>.67?"large":"medium");
    }
    return types[part.type]??null;
}
export function pileKey(id) {
    const n=Number(String(id??"").split(":").pop());
    return "pile-"+(1+Math.abs(Number.isInteger(n)?n:0)%3);
}
export function installedParts(model, fallback=[]) {
    return Array.isArray(model?.parts) ? model.parts.filter(key=>Object.hasOwn(partNames,key)) : fallback;
}
function matte(material, color) {
    const m=material.clone();
    m.emissive.copy(color);
    m.emissiveIntensity=.50;
    if (m.userData.enamel) {
        m.color.copy(color).multiplyScalar(.64);
        m.emissiveIntensity=.12;
    } else if (m.name==="TEAM_LIGHT_MASK" && m.emissiveMap) {
        // Only the emissive mask changes the surface finish. Preserve the surrounding metal.
        m.onBeforeCompile=shader=>{
            shader.uniforms.panelTint={value:color};
            shader.fragmentShader=shader.fragmentShader.replace("#include <common>","#include <common>\nuniform vec3 panelTint;")
                .replace("#include <metalnessmap_fragment>",`#include <metalnessmap_fragment>
                vec3 lightMask = texture2D(emissiveMap, vEmissiveMapUv).rgb;
                float panel = smoothstep(0.06, 0.60, max(lightMask.r, max(lightMask.g, lightMask.b)));
                roughnessFactor = mix(roughnessFactor, 0.96, panel);
                metalnessFactor *= 1.0 - panel;
                diffuseColor.rgb = mix(diffuseColor.rgb, panelTint, panel);`);
        };
        m.customProgramCacheKey=()=>"w22ndc-matte-mask-1";
    } else {
        m.color.copy(color);m.roughness=.96;m.metalness=0;
    }
    return m;
}
// Temporary silhouettes use the mounting dimensions of the actual parts.
const schematic={
    "gun-precision":[1.36,.714,.842],
    "ammo-ap":[.7,.47,.362],
    "tool":[0.4583,0.4583,0.3],
    "plate":[1.4142,1.4142,0.3],
    "plate-light":[0.2,0.2,0.05],
    "anti-air":[0.4648,0.4648,0.3],
    "ammo-aa":[0.3162,0.3162,0.3],
    "contact":[0.469,0.469,0.3],
    "drop":[0.5,0.5,0.3],
    "art":[1.5492,1.5492,0.3],
    "ammo-art":[0.8062,0.8062,0.3],
    "press":[3.4641,3.4641,0.3],
    "rotor":[1.0954,1.0954,0.3],
    "regulator":[1.0954,1.0954,0.3],
    "bearing":[1.0954,1.0954,0.3]
};
async function load(three,kind,tier) {
    const world=Object.hasOwn(worldNames,kind);
    if(!world&&!Object.hasOwn(partNames,kind))throw Error("Unknown model "+kind);
    const key=world?"world/"+kind+(tier==="distant"?"-far":""):tier+"/"+kind;
    if (!templates.has(key) && Object.hasOwn(schematic,kind)) {
        const [length,width,height]=schematic[kind];
        const size=new three.Vector3(length,height,width);
        const material=new three.MeshStandardMaterial({color:kind==="plate"?0x7897ad:kind==="plate-light"?0x7ac8bf:0xd9a45b,roughness:.72});
        const scene=new three.Mesh(new three.BoxGeometry(length,height,width),material);
        scene.position.y=height/2;
        templates.set(key,{scene,size,variants:new Map()});
    }
    if (!templates.has(key)) {
        const url = new URL("./models/"+key+".glb", import.meta.url);
        const loading=new three.GLTFLoader().loadAsync(url.href).then(({scene})=>{
            const bounds=new three.Box3().setFromObject(scene);
            const size=bounds.getSize(new three.Vector3());
            // Center on the horizontal footprint, leave the base at local height zero.
            scene.position.set(-(bounds.min.x+bounds.max.x)/2,-bounds.min.y,-(bounds.min.z+bounds.max.z)/2);
            return {scene,size,variants:new Map()};
        }).catch(e=>{templates.delete(key);throw e;});
        templates.set(key,loading);
    }
    return templates.get(key);
}
async function instance(three,kind,team,tier) {
    const {scene,size,variants}=await load(three,kind,tier);
    const key=Object.hasOwn(colors,team)?team:"NEUTRAL";
    if (!variants.has(key)) {
        const node=scene.clone(true), mats=new Map(), tint=new three.Color(colors[key]??"#81a8aa");
        const replace=m=>{
            if (key==="NEUTRAL" || !/^TEAM_LIGHT(_MASK)?(?:\.\d+)?$/.test(m.name)) return m;
            if (!mats.has(m)) mats.set(m,matte(m,tint));
            return mats.get(m);
        };
        node.traverse(obj=>{if(obj.isMesh)obj.material=Array.isArray(obj.material)?obj.material.map(replace):replace(obj.material)});
        variants.set(key,node);
    }
    const root=new three.Group();
    root.add(variants.get(key).clone(true));root.userData.size=size;
    root.userData.mounts=scene.children[0]?.userData.collectorMounts;
    return root;
}
async function assemble(three,parts,team,tier) {
    const items=await Promise.all(parts.map(key=>instance(three,key,team,tier)));
    const root=new three.Group(), hullIndex=parts.findIndex(k=>k.startsWith("hull-"));
    if(hullIndex<0) return items[0]??root;
    const hull=items[hullIndex], h=hull.userData.size;
    // Use the same physical sockets as the C++ assembly, regardless of inventory order.
    // Custom builds with unmatched parts still use the general layout below.
    const layout=modelMounts(parts,hull.userData.mounts);
    if(layout){
        items.forEach((item,i)=>{
            item.position.fromArray(layout[i].at);
            item.rotation.y=layout[i].yaw;
            item.scale.setScalar(layout[i].scale??1);
            root.add(item);
        });
        return root;
    }
    const trackLift=items.reduce((height,item,i)=>/^(left|right)-/.test(parts[i])?Math.max(height,item.userData.size.y*.32):height,0);
    hull.position.y=trackLift;root.add(hull);
    const counts=new Map();
    const deck=parts.map((k,i)=>i!==hullIndex&&!/^(left-|right-|manipulator|jet$)/.test(k)?i:-1).filter(i=>i>=0);
    const columns=Math.max(1,Math.ceil(Math.sqrt(deck.length*h.x/h.z)));
    const rows=Math.max(1,Math.ceil(deck.length/columns));
    for (let i=0;i<items.length;i++){
        if(i===hullIndex)continue;
        const k=parts[i], item=items[i],size=item.userData.size;
        const n=counts.get(k)??0;counts.set(k,n+1);
        if(/^(left|right)-/.test(k)){
            const count=parts.filter(s=>s===k).length;
            item.position.set(((n+.5)/count-.5)*h.x,0,(k.startsWith("left")?-1:1)*(h.z/2+size.z*.20));
        }else if(k==="manipulator"){
            item.position.set(h.x*.45+size.x*.30,trackLift+h.y*.30,(n%2?1:-1)*h.z*.36);
            item.rotation.y=(n%2?-1:1)*.12;
        }else if(k==="jet"){
            const count=parts.filter(s=>s===k).length;
            const a=(n+.5)*2*Math.PI/count;
            item.position.set(Math.cos(a)*h.x*.35,trackLift+h.y*.14,Math.sin(a)*h.z*.44);
        }else{
            const slot=deck.indexOf(i);
            item.position.set(((slot%columns+.5)/columns-.5)*h.x*.88,trackLift+h.y*.43,
                ((Math.floor(slot/columns)+.5)/rows-.5)*h.z*.78);
        }
        // Sub-pixel deck electronics disappear at the distant tier. Keep their slots reserved.
        if(tier!=="distant" || Math.max(size.x,size.y,size.z)>=Math.max(h.x,h.z)*.07) root.add(item);
    }
    return root;
}
// size is the desired footprint, null normalizes a preview. "native" retains metres.
export async function makeAsset(three,kind,team,size="native",tier="game") {
    const parts=Array.isArray(kind)?kind:null;
    const object=parts?await assemble(three,parts,team,tier):await instance(three,kind,team,tier);
    const bounds=new three.Box3().setFromObject(object),dims=bounds.getSize(new three.Vector3());
    const root=new three.Group();
    const center=bounds.getCenter(new three.Vector3());
    // In the world, mount an asymmetric assembly on the physical hull centre.
    if(parts && size==="native") {center.x=0;center.z=0;}
    object.position.sub(center); root.add(object);
    const factor=size==="native"?1:size==null?1/dims.length():size/Math.max(dims.x,dims.z);
    root.scale.setScalar(factor);root.userData.height=dims.y*factor;root.userData.dimensions=dims;
    return root;
}
