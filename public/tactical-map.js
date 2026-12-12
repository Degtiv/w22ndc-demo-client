import { terrain } from "./ffa-terrain.js";
import {markerKey} from "./tactical-scene.js";
import {markerModel} from "./world-models.js";
import {obstacleKind} from "./model-layout.js";
import { MAP_SYMBOLS, TEAM_COLORS, markerHeading, symbolScreenBounds, symbolSize, unitMarker, unitSymbol, worldFootprint } from "./tactical-symbols.js";

const WORLD_STROKE = "#8195b4";
const INK = "#e8f1ff";
const ORDER = "#ded5ff";
const FILL = "#15263a";

export function drawOverview(canvas, scene, bounds, viewport, selected, inspected) {
    const width=canvas.clientWidth, height=canvas.clientHeight;
    if (!width || !height) return null;
    const ratio=window.devicePixelRatio || 1;
    if (canvas.width!==Math.round(width*ratio)) canvas.width=Math.round(width*ratio);
    if (canvas.height!==Math.round(height*ratio)) canvas.height=Math.round(height*ratio);
    const ctx=canvas.getContext("2d");
    ctx.setTransform(ratio,0,0,ratio,0,0);
    const scale=Math.min(Math.max(1,width-10)/Math.max(1,bounds.right-bounds.left),Math.max(1,height-10)/Math.max(1,bounds.bottom-bounds.top));
    const minX=(bounds.left+bounds.right-width/scale)/2, minY=(bounds.top+bounds.bottom-height/scale)/2;
    const xAt=x=>(x-minX)*scale, yAt=y=>(y-minY)*scale;
    const area = {left:xAt(bounds.left),top:yAt(bounds.top),right:xAt(bounds.right),bottom:yAt(bounds.bottom)};
    const areaWidth=area.right-area.left, areaHeight=area.bottom-area.top;
    ctx.fillStyle="#101620";
    ctx.fillRect(0,0,width,height);
    ctx.save();
    ctx.beginPath();
    ctx.rect(area.left,area.top,areaWidth,areaHeight);
    ctx.clip();
    ctx.fillStyle=FILL;
    ctx.fillRect(area.left,area.top,areaWidth,areaHeight);
    ctx.fillStyle=WORLD_STROKE;
    for (const w of scene.walls) {
        ctx.fillRect(xAt(w.x-w.width/2),yAt(w.y-w.height/2),Math.max(1,w.width*scale),Math.max(1,w.height*scale));
    }
    drawFog(ctx,scene,{width,height,scale,xAt,yAt},true);
    for (const m of scene.markers) {
        if (m.stale) continue;
        const x=xAt(m.x), y=yAt(m.y);
        const base=m.kind==="center" || m.kind==="workshop";
        const size=base?5:3;
        ctx.fillStyle=TEAM_COLORS[m.team] ?? (m.unitId?"#a5cbff":m.kind==="pile"?MAP_SYMBOLS.pile[1]:INK);
        ctx.fillRect(x-size/2,y-size/2,size,size);
        if (selected.has(m.unitId) || markerKey(m)===inspected) {
            ctx.strokeStyle=INK;
            ctx.strokeRect(x-3.5,y-3.5,7,7);
        }
    }
    ctx.restore();
    ctx.strokeStyle="#536a83";
    ctx.strokeRect(area.left,area.top,areaWidth,areaHeight);
    const left=Math.max(xAt(viewport.minX),area.left), top=Math.max(yAt(viewport.minY),area.top);
    const right=Math.min(xAt(viewport.minX+viewport.width/viewport.scale),area.right);
    const bottom=Math.min(yAt(viewport.minY+viewport.height/viewport.scale),area.bottom);
    if (right>left && bottom>top) {
        ctx.strokeStyle="#b9eedc";
        ctx.strokeRect(left,top,right-left,bottom-top);
    }
    const x=xAt(viewport.minX+viewport.width/viewport.scale/2), y=yAt(viewport.minY+viewport.height/viewport.scale/2);
    if (x>=area.left && x<=area.right && y>=area.top && y<=area.bottom) {
        ctx.strokeStyle="#b9eedc";
        stroke(ctx,[[x-3,y],[x+3,y]]);
        stroke(ctx,[[x,y-3],[x,y+3]]);
    }
    return {minX,minY,scale};
}

function stroke(ctx, points, closed = false, fill = false) {
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (const point of points.slice(1)) ctx.lineTo(...point);
    if (closed) ctx.closePath();
    if (fill) ctx.fill();
    ctx.stroke();
}

function circle(ctx, x, y, radius, fill = false) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    if (fill) ctx.fill();
    ctx.stroke();
}

function contours(grid) {
    const { samples, spacing, heights } = grid;
    // Interpolate contour crossings on a triangulated height grid, including saddle cells.
    const levels = [1,2,3,4,5].map(level => ({ level, lines:[] }));
    const hatches = [];
    for (let j = 0; j < samples - 1; j++) for (let i = 0; i < samples - 1; i++) {
        const k = j * samples + i;
        const z = [heights[k], heights[k+1], heights[k+1+samples], heights[k+samples]];
        const xy = [[i,j],[i+1,j],[i+1,j+1],[i,j+1]];
        if (Math.max(...z) - Math.min(...z) > spacing * .33) hatches.push([i,j]);
        for (const {level,lines} of levels) for (const tri of [[0,1,2],[0,2,3]]) {
            const crossings = [];
            for (let e = 0; e < 3; e++) {
                const a = tri[e], b = tri[(e+1)%3];
                if ((z[a] >= level) === (z[b] >= level)) continue;
                const t = (level-z[a])/(z[b]-z[a]);
                crossings.push(xy[a].map((value,axis) => value+t*(xy[b][axis]-value)));
            }
            if (crossings.length === 2) lines.push(crossings);
        }
    }
    return { levels, hatches };
}

const relief = contours(terrain);

function modelImage(ctx,view,kind,team,w,h,heading=0,fit=false) {
    if(!view.image || view.scale<3.5 || !kind || Math.max(w,h)<24)return false;
    const sprite=view.image(kind,team,Math.max(w,h));
    if(!sprite?.image)return false;
    const {image,w:sourceW,h:sourceH}=sprite;
    if(fit){
        const scale=Math.min(w/sourceW,h/sourceH);
        w=sourceW*scale;h=sourceH*scale;
    }
    ctx.save();
    ctx.rotate(heading);
    ctx.drawImage(image,(image.width-sourceW)/2,(image.height-sourceH)/2,sourceW,sourceH,-w/2,-h/2,w,h);
    ctx.restore();
    return true;
}

function drawRelief(ctx, view) {
    const { xAt,yAt,scale,width,height } = view;
    const { samples,spacing,centers } = terrain;
    const span = (samples-1)*spacing*scale;
    for (const [cx,cy] of centers) {
        const x = xAt(cx)-span/2, y = yAt(cy)-span/2, step = spacing*scale;
        if (x > width || x+span < 0 || y > height || y+span < 0) continue;
        if(span>=96){
            ctx.save();ctx.translate(x+span/2,y+span/2);
            ctx.globalAlpha=.55;
            modelImage(ctx,view,"hill",null,span,span);
            ctx.restore();
        }
        ctx.strokeStyle = "#42666e";
        ctx.lineWidth = 1;
        for (const {level,lines} of relief.levels) {
            if (span < 32 && level % 2 === 0) continue;
            ctx.beginPath();
            for (const [[ax,ay],[bx,by]] of lines) {
                ctx.moveTo(x+ax*step,y+ay*step);
                ctx.lineTo(x+bx*step,y+by*step);
            }
            ctx.stroke();
        }
        if (step < 4) continue;
        ctx.strokeStyle = "#39565f";
        ctx.beginPath();
        for (const [i,j] of relief.hatches) {
            ctx.moveTo(x+(i+.16)*step,y+(j+.75)*step);
            ctx.lineTo(x+(i+.75)*step,y+(j+.16)*step);
        }
        ctx.stroke();
    }
}

function drawFootprint(ctx, marker, view) {
    if (marker.stale || marker.kind === "reported") return;
    const {xAt,yAt,scale} = view;
    const shape = worldFootprint(marker);
    ctx.strokeStyle = WORLD_STROKE;
    ctx.lineWidth = 1;
    if (marker.depotRadius > 0) {
        ctx.setLineDash([3,5]);
        ctx.globalAlpha = .46;
        circle(ctx,xAt(marker.x),yAt(marker.y),marker.depotRadius*scale);
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;
    }
    if (unitMarker(marker) || !shape || (shape.radius ? shape.radius*2 : Math.max(shape.width,shape.depth))*scale < 4) return;
    ctx.save();
    ctx.translate(xAt(marker.x),yAt(marker.y));
    ctx.globalAlpha = .74;
    ctx.fillStyle = marker.kind === "pile" ? "#392355" : "#202e43";
    if (shape.radius) circle(ctx,0,0,shape.radius*scale,true);
    else {
        ctx.rotate(shape.heading);
        const w = shape.width*scale, h = shape.depth*scale;
        ctx.fillRect(-w/2,-h/2,w,h);
        ctx.strokeRect(-w/2,-h/2,w,h);
    }
    ctx.restore();
}

function drawModuleMarks(ctx, mods, selected, size) {
    const roomForDetails = size.width >= 24 || selected;
    if (mods.locator) {
        stroke(ctx,[[-4,0],[4,0]]);
        stroke(ctx,[[0,-4],[0,4]]);
    }
    if (mods.weapon && (!mods.locator || roomForDetails)) {
        const x = mods.locator ? size.width*.3 : 0;
        stroke(ctx,[[x-2.5,-3],[x+3.5,0],[x-2.5,3]],true);
    }
    if (mods.wave) {
        const y = -size.height/2-5;
        ctx.beginPath();
        ctx.moveTo(-6,y); ctx.quadraticCurveTo(0,y-6,6,y);
        ctx.moveTo(-3,y+3); ctx.quadraticCurveTo(0,y,3,y+3);
        ctx.stroke();
    }
}

function drawUnit(ctx, marker, size, selected) {
    const mods = unitSymbol(marker);
    const w = size.width/2, h = size.height/2;
    ctx.save();
    const heading = markerHeading(marker);
    if (Number.isFinite(heading)) ctx.rotate(heading);
    if (mods.air === true) {
        ctx.beginPath();
        ctx.ellipse(0,0,w,h,0,0,Math.PI*2);
        ctx.fill();
        ctx.stroke();
    }
    else if (mods.air === false) {
        const notchDepth = Math.min(w*.38,h*.75);
        const notch = mods.grip ? [[w,-h*.4],[w-notchDepth,-h*.4],[w-notchDepth,h*.4],[w,h*.4]] : [];
        stroke(ctx,[[-w,-h],[w,-h],...notch,[w,h],[-w,h]],true,true);
    } else stroke(ctx,[[0,-h],[w,0],[0,h],[-w,0]],true,true);
    if ((marker.heading!=null || marker.course!=null) && !mods.grip) stroke(ctx,[[w+1,-3],[w+5,0],[w+1,3]],false);
    ctx.restore();
    if (marker.kind === "wreck" || marker.kind === "recovered" && !marker.unitId) {
        stroke(ctx,[[-3,-3],[3,3]]);
        stroke(ctx,[[-3,3],[3,-3]]);
        return;
    }
    drawModuleMarks(ctx,mods,selected,size);
}

function drawObject(ctx, kind) {
    switch (kind) {
        case "workshop":
            stroke(ctx,[[-11,9],[-11,-2],[-4,-7],[-4,-2],[3,-7],[3,-2],[7,-2],[7,-10],[11,-10],[11,9]],true,true);
            ctx.strokeRect(-5,3,9,6);
            break;
        case "center":
            stroke(ctx,[[-11,-10],[-5,-10],[-5,-7],[5,-7],[5,-10],[11,-10],[11,10],
                [5,10],[5,7],[-5,7],[-5,10],[-11,10]],true,true);
            ctx.strokeRect(-2.5,-2.5,5,5);
            break;
        case "artifact":
            stroke(ctx,[[0,-8],[8,0],[0,8],[-8,0]],true,true);
            stroke(ctx,[[-2,0],[2,0]]);
            break;
        case "pile": case "reported":
            stroke(ctx,[[0,-8],[9,-4],[0,0],[-9,-4]],true,true);
            stroke(ctx,[[-9,0],[0,4],[9,0]]); stroke(ctx,[[-9,4],[0,8],[9,4]]);
            break;
        case "wall":
            ctx.strokeRect(-11,-5,22,10);
            stroke(ctx,[[-8,4],[-1,-4]]); stroke(ctx,[[0,4],[7,-4]]);
            break;
        case "wagon":
            ctx.fillRect(-8,-5,16,10); ctx.strokeRect(-8,-5,16,10);
            stroke(ctx,[[-3,2],[3,-2]]);
            break;
        case "pad":
            ctx.setLineDash([2,2]); ctx.strokeRect(-9,-7,18,14); ctx.setLineDash([]);
            stroke(ctx,[[-3,0],[3,0]]);
            stroke(ctx,[[0,-3],[0,3]]);
            break;
        default:
            circle(ctx,0,0,7,true); circle(ctx,0,0,2);
    }
}

// Keep hit testing and the minimum tactical symbol independent of the model.
function displaySize(marker,view){
    const size=symbolSize(marker,view.scale);
    if(!view.image||view.scale<3.5||unitMarker(marker)||marker.stale||marker.kind==="reported"||marker.outline)return size;
    const shape=worldFootprint(marker);
    if(shape){
        const w=(shape.width??shape.radius*2)*view.scale,h=(shape.depth??shape.radius*2)*view.scale;
        if(Math.max(w,h)>=24)return {width:w,height:h};
    }else if(view.scale>=5){
        const d=Math.min(64,Math.max(28,view.scale*2));
        return {width:d,height:d};
    }
    return size;
}
function displayBounds(marker,view){
    if(unitMarker(marker))return symbolScreenBounds(marker,view.scale);
    const {width,height}=displaySize(marker,view);
    return {x:width/2,y:height/2};
}
function drawMarker(ctx, marker, view, selected) {
    const size = displaySize(marker,view);
    ctx.save();
    ctx.translate(view.xAt(marker.x),view.yAt(marker.y));
    ctx.strokeStyle = TEAM_COLORS[marker.team] ?? MAP_SYMBOLS[marker.kind]?.[1] ?? "#a9bed6";
    ctx.fillStyle = FILL;
    ctx.lineWidth = 1.5;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    if (marker.stale || marker.outline || marker.kind === "reported") {
        ctx.globalAlpha = .62;
        ctx.setLineDash([3,3]);
    }
    const unit=unitMarker(marker),heading=markerHeading(marker);
    const kind=view.image && !marker.outline ? markerModel(marker):null;
    const painted=modelImage(ctx,view,kind,marker.team,size.width,size.height,heading,
        unit || marker.kind==="wagon");
    if(!painted){
        if(unit)drawUnit(ctx,marker,size,selected);
        else drawObject(ctx,marker.kind);
    }else if(unit){
        ctx.save();ctx.rotate(heading);
        if(marker.kind==="wreck") {
            stroke(ctx,[[-5,-5],[5,5]]);stroke(ctx,[[-5,5],[5,-5]]);
        }else{
            const r=size.width*.5;
            stroke(ctx,[[r-1,-4],[r+4,0],[r-1,4]]);
            stroke(ctx,[[-r*.67,size.height*.48],[r*.67,size.height*.48]]);
        }
        ctx.restore();
        if(selected)drawModuleMarks(ctx,unitSymbol(marker),true,size);
    }
    ctx.setLineDash([]);
    if (marker.artifact && marker.kind !== "artifact") {
        ctx.strokeStyle = MAP_SYMBOLS.artifact[1];
        ctx.translate(size.width*.47,-size.height/2-4);
        ctx.scale(.62,.62);
        drawObject(ctx,"artifact");
        ctx.scale(1/.62,1/.62);
        ctx.translate(-size.width*.47,size.height/2+4);
    }
    if (selected) {
        ctx.strokeStyle = INK;
        const bounds = displayBounds(marker,view);
        const w = bounds.x + 8, h = bounds.y + 7;
        for (const sx of [-1,1]) for (const sy of [-1,1])
            stroke(ctx,[[sx*(w-5),sy*h],[sx*w,sy*h],[sx*w,sy*(h-5)]]);
    }
    ctx.restore();
}

function drawOrders(ctx, markers, view, orders) {
    const units = new Map(markers.filter(m => m.unitId && !m.stale).map(m => [m.unitId,m]));
    const targets = new Map(markers.filter(m => (m.targetUnitId || m.unitId) && !m.stale)
        .map(m => [m.targetUnitId ?? m.unitId,m]));
    const piles = new Map(markers.filter(m => m.pileId != null).map(m => [m.pileId,m]));
    const waypoints=new Map();
    for (const order of orders) {
        const unit = units.get(order.unitId);
        if (!unit) continue;
        const target = order.target ?? targets.get(order.targetUnitId) ?? piles.get(order.pileId)
            ?? (order.type === "FIRE" && !order.targetUnitId ? markers.find(m => m.kind === "target") : undefined);
        if (!target && order.type === "GO") continue;
        const start=waypoints.get(order.unitId)??unit;
        const x=view.xAt(start.x),y=view.yAt(start.y);
        if(target&&order.type==="GO")waypoints.set(order.unitId,target);
        const reach = target ? 0 : symbolSize(unit,view.scale).width/2+14;
        const heading = order.headingRadians ?? unit.heading ?? 0;
        const ex = target ? view.xAt(target.x) : x+reach*Math.cos(heading);
        const ey = target ? view.yAt(target.y) : y+reach*Math.sin(heading);
        ctx.save();
        ctx.strokeStyle = ORDER;
        ctx.fillStyle = FILL;
        ctx.lineWidth = 1.4;
        ctx.globalAlpha = order.active ? .95 : .48;
        if (target || order.type === "TURN") {
            ctx.setLineDash(order.active && order.type === "GO" ? [7,4] : [2,4]);
            stroke(ctx,[[x,y],[ex,ey]]);
            ctx.setLineDash([]);
        }
        if (order.type === "FIRE" || order.type === "GO") {
            const r = order.type === "FIRE" && target ? symbolSize(target,view.scale).width/2+6 : 5;
            circle(ctx,ex,ey,r);
            if (order.type === "FIRE") {
                stroke(ctx,[[ex-r-3,ey],[ex-r+4,ey]]);
                stroke(ctx,[[ex+r-4,ey],[ex+r+3,ey]]);
                stroke(ctx,[[ex,ey-r-3],[ex,ey-r+4]]);
            } else if (Math.hypot(ex-x,ey-y)>16) {
                const angle = Math.atan2(ey-y,ex-x);
                const tipX = ex-6*Math.cos(angle), tipY = ey-6*Math.sin(angle);
                stroke(ctx,[[tipX-6*Math.cos(angle-.6),tipY-6*Math.sin(angle-.6)],[tipX,tipY],
                    [tipX-6*Math.cos(angle+.6),tipY-6*Math.sin(angle+.6)]]);
            }
        } else {
            const offset = target ? symbolSize(target,view.scale).width/2+6 : 0;
            stroke(ctx,[[ex+offset,ey-4],[ex+offset+4,ey],[ex+offset,ey+4],[ex+offset-4,ey]],true,true);
            if (order.type === "REPAIR") {
                stroke(ctx,[[ex+offset-2,ey],[ex+offset+2,ey]]);
                stroke(ctx,[[ex+offset,ey-2],[ex+offset,ey+2]]);
            }
        }
        ctx.restore();
    }
}

function labels(ctx, markers, view, selection) {
    const boxes = markers.map(marker => {
        const {x,y} = displayBounds(marker,view);
        return {x:view.xAt(marker.x)-x-4,y:view.yAt(marker.y)-y-6,w:x*2+8,h:y*2+12};
    });
    const written = [];
    const overlaps = (a,b) => a.x < b.x+b.w && a.x+a.w > b.x && a.y < b.y+b.h && a.y+a.h > b.y;
    ctx.font = '11px "IBM Plex Mono", Consolas, monospace';
    const priority = marker => selection.has(marker.unitId) ? 3 : marker.kind === "artifact" ? 2 : 1;
    for (const marker of [...markers].sort((a,b) => priority(b)-priority(a))) {
        const chosen = selection.has(marker.unitId);
        const label = chosen ? (marker.airborne && Number.isFinite(marker.altitude) ? marker.altitude.toFixed(1)+" м" : null)
            : marker.stale ? (view.scale >= 4 ? marker.label : null)
            : (view.scale >= 3 || ["center","workshop","artifact"].includes(marker.kind) ? marker.label : null);
        if (!label) continue;
        const x = view.xAt(marker.x), y = view.yAt(marker.y);
        const half = displayBounds(marker,view);
        const w = ctx.measureText(label).width+4, h = 14;
        const offsets = [[half.x+9,-7],[-w-half.x-9,-7],[-w/2,half.y+10],[-w/2,-half.y-24]];
        const box = offsets.map(([dx,dy])=>({x:x+dx,y:y+dy,w,h})).find(b=>b.x>=0 && b.y>=0 &&
            b.x+b.w<=view.width && b.y+b.h<=view.height && !boxes.some(other=>overlaps(b,other)) &&
            !written.some(other=>overlaps(b,other)));
        if (!box) continue;
        written.push(box);
        ctx.strokeStyle = "#101a2b";
        ctx.lineWidth = 3;
        ctx.strokeText(label,box.x+2,box.y+11);
        ctx.fillStyle = chosen ? INK : "#b1c0d5";
        ctx.fillText(label,box.x+2,box.y+11);
    }
}

export function portrait(canvas,marker) {
    canvas.width=88; canvas.height=68;
    const ctx=canvas.getContext("2d");
    ctx.scale(2,2);
    drawMarker(ctx,{...marker,course:0,heading:0},{xAt:()=>22,yAt:()=>18,scale:0},false);
}

// Paint a new alpha mask from this frame's locator ranges. The buffer contains no world data.
const masks = new WeakMap();
function drawFog(ctx,scene,view,mini=false) {
    if (!scene.coverage) return;
    const {xAt,yAt,width,height,scale}=view;
    ctx.save();
    ctx.strokeStyle="#ffcbff"; ctx.lineWidth=1.5; ctx.fillStyle="#462d63";
    for (const site of scene.sites??[]) {
        const x=xAt(site.x),y=yAt(site.y);
        if (mini) {ctx.fillStyle="#ecaaff";ctx.fillRect(x-1,y-1,2,2);}
        else if (x>=-12 && x<width+12 && y>=-12 && y<height+12) {
            ctx.save();ctx.translate(x,y);drawObject(ctx,"pile");ctx.restore();
        }
    }
    let mask=masks.get(ctx);
    if (!mask) { mask=document.createElement("canvas");masks.set(ctx,mask); }
    if (mask.width!==width || mask.height!==height) {mask.width=width;mask.height=height;}
    const brush=mask.getContext("2d");
    brush.globalCompositeOperation="copy";
    brush.fillStyle=mini?"rgba(3,10,31,.64)":"rgba(5,14,39,.64)";
    brush.fillRect(0,0,width,height);
    brush.globalCompositeOperation="destination-out";
    for (const circle of scene.coverage) {
        const x=xAt(circle.x), y=yAt(circle.y), r=circle.radius*scale;
        const edge=Math.min(r*.32,mini?6:54);
        if (x+r+edge<0 || y+r+edge<0 || x-r-edge>width || y-r-edge>height) continue;
        const shade=brush.createRadialGradient(x,y,r-edge,x,y,r+edge*.35);
        shade.addColorStop(0,"#000");shade.addColorStop(.54,"rgba(0,0,0,.62)");shade.addColorStop(1,"rgba(0,0,0,0)");
        brush.fillStyle=shade;
        brush.fillRect(x-r-edge,y-r-edge,2*(r+edge),2*(r+edge));
    }
    ctx.drawImage(mask,0,0);
    if (!mini) {
        ctx.strokeStyle="#75dcff44";ctx.lineWidth=1;ctx.setLineDash([2,5]);
        for (const c of scene.coverage) {
            if(c.radius*scale<28)continue;
            circle(ctx,xAt(c.x),yAt(c.y),c.radius*scale);
        }
    }
    ctx.restore();
}
export function drawTacticalMap(ctx, scene, view, selection, orders, inspected) {
    if (scene.hills) drawRelief(ctx,view);
    const {xAt,yAt,scale} = view;
    ctx.font = '11px "IBM Plex Mono", Consolas, monospace';
    for (const wall of scene.walls) {
        const w = wall.width*scale, h = wall.height*scale;
        const x = xAt(wall.x)-w/2, y = yAt(wall.y)-h/2;
        if(x>view.width||y>view.height||x+w<0||y+h<0)continue;
        ctx.fillStyle = "#27374d"; ctx.fillRect(x,y,w,h);
        ctx.save();ctx.translate(x+w/2,y+h/2);
        modelImage(ctx,view,obstacleKind(wall.width,wall.height,wall.heightMeters),null,
            Math.max(w,h),Math.min(w,h),h>w?Math.PI/2:0);
        ctx.restore();
        ctx.strokeStyle = inspected===markerKey({...wall,kind:"wall"}) ? INK : WORLD_STROKE; ctx.lineWidth = 1; ctx.strokeRect(x,y,w,h);
        if (Number.isFinite(wall.heightMeters) && w > 26 && h > 13) {
            ctx.fillStyle = "#c4d2e5";
            ctx.fillText(wall.heightMeters+" м",x+3,y+12);
        }
    }
    drawFog(ctx,scene,view);
    const visible = scene.markers;
    for (const marker of visible) drawFootprint(ctx,marker,view);
    const tail = visible.filter(m=>m.kind === "wagon" && m.coupledTo === "collector");
    const collector = visible.find(m=>m.unitId === "collector" && !m.stale);
    if (collector && tail.length) {
        ctx.strokeStyle = "#9daec2"; ctx.lineWidth = 1.15;
        stroke(ctx,[collector,...tail].map(m=>[xAt(m.x),yAt(m.y)]));
    }
    drawOrders(ctx,visible,view,orders);
    const markers = visible.filter(m=>{
        const {x,y} = displayBounds(m,view);
        return xAt(m.x)>-x-16 && yAt(m.y)>-y-16 && xAt(m.x)<view.width+x+16 && yAt(m.y)<view.height+y+16;
    })
        .sort((a,b) => Number(unitMarker(a))-Number(unitMarker(b)));
    for (const marker of markers) drawMarker(ctx,marker,view,selection.has(marker.unitId) || markerKey(marker)===inspected);
    labels(ctx,markers,view,selection);
}
