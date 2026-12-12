export const partNames = {
    "hull-xs":"Корпус XS","hull-s":"Корпус S","hull-m":"Корпус M","hull-l":"Корпус L",
    jet:"Полётный двигатель","motor-light":"Лёгкий электродвигатель","motor-heavy":"Мощный электродвигатель",
    cell:"Аккумулятор","traction-cell":"Тяговый аккумулятор",cpu:"Процессор",radio:"Радиомодуль",
    wave:"WaveSpeedlink",locator:"Локатор","camera-photo":"Фотокамера","camera-video":"Видеокамера",
    manipulator:"Манипулятор","training-gun":"Учебный излучатель","ammo-training":"Учебный магазин",
    "gun-light":"Лёгкий модуль","gun-medium":"Средний модуль","gun-heavy":"Тяжёлый модуль",
    "ammo-light":"Лёгкая кассета","ammo-medium":"Средняя кассета","ammo-heavy":"Тяжёлая кассета",
    "left-light":"Левая лёгкая гусеница","right-light":"Правая лёгкая гусеница",
    "left-medium":"Левая средняя гусеница","right-medium":"Правая средняя гусеница",
    "left-large":"Левая тяжёлая гусеница","right-large":"Правая тяжёлая гусеница",
    "conveyor-components":"Детали конвейера","bridge-crane":"Мостовой кран",artifact:"Артефакт",scrap:"Повреждённая деталь"
};
const worldModels=new Set(["center","wall","hill","pile-1","pile-2","pile-3","pile-1-far","pile-2-far","pile-3-far"]);
const colors={BLUE:"#3798ff", RED:"#ff344e", GREEN:"#30de80", AMBER:"#ffb935"};
const templates=new Map();
const types={FLIGHT_ENGINE:"jet",PROCESSOR:"cpu",LOCATOR:"locator",PHOTO_CAMERA:"camera-photo",VIDEO_CAMERA:"camera-video",
    BASIC_RADIO:"radio",WAVESPEEDLINK_MODULE:"wave",MANIPULATOR:"manipulator",TRAINING_GUN:"training-gun",AMMO_MAGAZINE:"ammo-training",
    LIGHT_GUN:"gun-light",MEDIUM_GUN:"gun-medium",HEAVY_GUN:"gun-heavy",LIGHT_AMMO:"ammo-light",MEDIUM_AMMO:"ammo-medium",
    HEAVY_AMMO:"ammo-heavy",CONVEYOR_COMPONENTS:"conveyor-components",BRIDGE_CRANE:"bridge-crane",SCRAP:"scrap",ARTIFACT:"artifact"};
export function partKey(part) {
    if (!part) return null;
    if (part.type==="HULL") return "hull-"+(part.hullClass??"XS").toLowerCase();
    if (part.type==="GROUND_ENGINE") return (part.dimensions?.lengthMeters??0)>.58 ? "motor-heavy":"motor-light";
    if (part.type==="POWER_CELL") return (part.dimensions?.lengthMeters??0)>.4 ? "traction-cell":"cell";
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
async function load(three,kind,tier) {
    const folder=worldModels.has(kind)?"world":tier;
    if (!worldModels.has(kind) && !Object.hasOwn(partNames,kind)) throw Error("Unknown model "+kind);
    const key=folder+"/"+kind;
    if (!templates.has(key)) {
        const loading=new three.GLTFLoader().loadAsync("/models/"+key+".glb").then(({scene})=>{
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
            if (!/^TEAM_LIGHT(_MASK)?(?:\.\d+)?$/.test(m.name)) return m;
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
    const mounts=hull.userData.mounts;
    if (mounts && parts.length>1) {
        const remaining=mounts.slice();
        const layout=parts.map(key=>{
            const index=remaining.findIndex(m=>m.key===key);
            return index<0 ? null : remaining.splice(index,1)[0];
        });
        if (layout.every(Boolean)) {
            items.forEach((item,i)=>{
                item.position.fromArray(layout[i].at);
                item.rotation.y=layout[i].yaw;
                root.add(item);
            });
            return root;
        }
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
