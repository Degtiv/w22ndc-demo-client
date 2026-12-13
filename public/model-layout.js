// Display poses from the approved studio models. The forward axis on the field
// is +X. Match sockets by inventory, never by order in a sensor packet.
export const worldNames = {
    center:"Главный центр",workshop:"Цех сборки",pad:"Посадочная площадка",
    target:"Учебная мишень",trailer:"Прицеп",barrier:"Дорожный барьер",
    wall:"Подпорная стена",outcrop:"Скальная гряда",hill:"Склон",
    "pile-1":"Куча рам","pile-2":"Куча приводов","pile-3":"Куча электроники"
};

export function obstacleKind(width,depth,height) {
    if (height>0 && height<=2) return "barrier";
    if (height>=8 && Math.max(width,depth)<Math.min(width,depth)*1.6) return "outcrop";
    return "wall";
}

const pi=Math.PI;
const pair=fn=>[-1,1].map(fn);
const rails=(size,x,z)=>pair(s=>[(s<0?"left-":"right-")+size,x,0,s*z]);
const wiring=[["cpu",.29,.302],["cell",.076,.29,0,pi/2],["wave",-.11,.34,0,pi]];
const standard={
    scout:[["hull-xs",0,.17,0,-pi/2],["jet",-.184,.02,0,pi,.78],
        ["cell",0,.266,.19,pi,.68],["cpu",0,.27,-.192,pi],["wave",-.076,.306,-.129,pi,.67],
        ["locator",.192,.18,0,pi,.8]],
    small:[["hull-s",0,.18,0,pi],...rails("light",0,.331),["motor-light",-.24,.054,0,pi/2,.84],
        ...wiring,...pair(s=>["manipulator",.344,.278,s*.204,0,.26])],
    light:[["hull-s",0,.134,0,pi],["jet",-.246,0,0,pi,.83],["gun-light",.418,.136,0,pi,.7],
        ["ammo-light",-.02,.225,0,pi],["locator",.163,.243,0,pi,.54],
        ["cpu",.04,.153],["wave",-.157,.195,0,pi,.73],["cell",0,.067]],
    medium:[["hull-m",0,.51,0,pi],...rails("medium",0,1.188),
        ...pair(s=>["motor-heavy",1.445,.069,s*.577,s*pi/2]),
        ...pair(s=>["manipulator",1.946,.859,s*.554,s*.022]),
        ["traction-cell",.59,1.04],["cpu",1.34,.9],["wave",1.46,1.04],
        ["gun-medium",-.803,.98,0,pi],["ammo-medium",.73,1.65],["locator",1.23,1.03,-.57]],
    large:[["hull-l",0,.5,0,pi],...rails("large",-1.54,1.79),...rails("large",1.54,1.79),
        ...pair(s=>[-2.63,-.52,.52,2.63].map(x=>["motor-heavy",x,.48,1.13*s,s*pi/2])).flat(),
        ...pair(s=>["traction-cell",-2.25,1.06,s*.57,pi]),["wave",-2.73,1.67,0,pi],["cpu",-1.96,1.66,0,pi],
        ["gun-heavy",.19,1.2],["ammo-heavy",2.29,1.01,0,pi],["locator",-2.45,1.65,.45,pi]]
};
export const starter=["hull-m","motor-heavy","motor-heavy","left-medium","right-medium",
    "cell","cpu","wave","manipulator","manipulator"];

export function modelMounts(parts,collectorMounts) {
    if(parts.length<2)return null;
    const hull=parts.find(k=>k.startsWith("hull-"));
    if(!hull)return null;
    let mounts;
    if(hull==="hull-m"&&!parts.includes("traction-cell")&&collectorMounts){
        // Older hull assets call the communications mount "radio".
        mounts=collectorMounts.map(m=>m.key==="radio"?{...m,key:"wave"}:m);
    }else{
        const key=hull==="hull-xs"?"scout":hull==="hull-s"?(parts.includes("jet")?"light":"small"):
            hull==="hull-l"?"large":"medium";
        mounts=standard[key].map(([key,x=0,y=0,z=0,yaw=0,scale=1])=>({key,at:[x,y,z],yaw,scale}));
    }
    const layout=[];
    for(const key of parts){
        const index=mounts.findIndex(m=>m.key===key);
        if(index<0)return null;
        layout.push(mounts.splice(index,1)[0]);
    }
    return layout;
}
