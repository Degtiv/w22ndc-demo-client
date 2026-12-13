// Run with a local demo client, a disposable game server and Playwright installed.
import assert from "node:assert/strict";
import {createRequire} from "node:module";

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || "playwright");
const client=process.env.MAP_CLIENT || "http://127.0.0.1:18180";
const server=process.env.ROOM_BACKEND || "http://127.0.0.1:18080";
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
async function api(method,route,seat,body) {
    const response=await fetch(server+"/api/v2"+route,{method,headers:{"Content-Type":"application/json",
        ...(seat?{"X-Game-Id":seat.gameId,Authorization:"Bearer "+seat.token}:{})},body:body && JSON.stringify(body)});
    assert(response.ok,method+" "+route+" "+response.status);
    return response.status===204?null:response.json();
}
async function enter(page,seat) {
    await page.goto(client);
    await page.locator("#access-file").setInputFiles({name:"room.json",mimeType:"application/json",
        buffer:Buffer.from(JSON.stringify({...seat,server}))});
}
// Expose the real projection only inside the test page. Exercise canvas hit testing with
// actual pointer events at several viewport sizes, without depending on a unit roster.
async function instrument(page) {
    await page.route("**/client.js",async route=>{
        const response=await route.fetch();
        const body=await response.text();
        await route.fulfill({response,body:body+"\nwindow.battle=()=>({projection,markers:scene.markers,selection:[...mapSelection],live:session.waveOrders?.ready});"});
    });
    page.setDefaultTimeout(12000);
}
async function positionOf(page,id) {
    await page.waitForFunction(id=>window.battle?.().markers.some(m=>[m.objectId,m.kind,m.unitId].includes(id)),id);
    return page.evaluate(id=>{
        const {projection:p,markers}=window.battle();
        const marker=markers.find(m=>[m.objectId,m.kind,m.unitId].includes(id));
        return {x:(marker.x-p.minX)*p.scale,y:(marker.y-p.minY)*p.scale};
    },id);
}
const roomButton=page=>page.locator("#open-room");
const selected=page=>page.evaluate(()=>window.battle().selection);
async function checkBattle(viewport,touch,observe) {
    const room=await api("POST","/games",null,{mode:"campaign",campaign:{mission:"recon"}});
    const page=await browser.newPage({viewport,isMobile:touch,hasTouch:touch});
    await instrument(page);
    const errors=[],orders=[];
    page.on("websocket",socket=>socket.on("framesent",({payload})=>{
        if(typeof payload==="string" && payload.startsWith("[32,"))orders.push(JSON.parse(payload));
    }));
    page.on("pageerror",err=>errors.push(err.message));
    page.on("request",r=>{if(r.method()==="POST" && r.url().includes("/orders/")) orders.push(r);});
    try {
        const seat=observe?await api("POST","/rooms/join",null,{roomCode:room.observationCode,requestId:crypto.randomUUID()}):room;
        await enter(page,seat);
        const map=page.locator("#map");
        const scout=await positionOf(page,"scout");
        if(touch)await map.tap({position:scout});
        else await map.click({position:scout});
        await page.locator("#selection-equipment button").first().waitFor();
        assert(await page.locator("#room-tools").isHidden());
        const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
        assert(overflow<=1,"page overflow "+overflow);
        const movement=page.locator("#map-touch-order");
        if (observe || !touch) assert(await movement.isHidden());
        else {
            await movement.evaluate(async button => {
                for (let el=button; el; el=el.parentElement) {
                    await Promise.allSettled(el.getAnimations().filter(a=>a.effect.getTiming().iterations!==Infinity).map(a=>a.finished));
                }
            });
            const box=await movement.boundingBox();
            assert(box && box.y>=0 && box.y+box.height<=viewport.height,"movement below fold");
            if(touch) assert(box.height>=44);
        }
        const part=page.locator("#selection-equipment button").first();
        await part.click();
        assert.match(await page.locator("#info-body").innerText(),/Состояние/);
        await page.locator("#part-back").click();
        for (const toggle of await page.locator(".fold").all()) {
            await toggle.click();
            assert.equal(await toggle.getAttribute("aria-expanded"),"false");
            await toggle.click();
        }
        const mini=page.locator("#overview");
        const minimap=await mini.boundingBox();
        assert(minimap);
        await mini.click({position:{x:minimap.width*.7,y:minimap.height*.6}});
        await mini.press("ArrowRight");
        assert.deepEqual(await selected(page),["scout"]);
        assert.equal(orders.length,0);
        await page.locator("#overview-toggle").click();
        await mini.waitFor({state:"hidden"});
        assert((await mini.boundingBox()).x>=viewport.width-16);
        await page.locator("#overview-toggle").click();
        await page.locator("#map-fit").click();
        await roomButton(page).click();
        await page.locator("#crew-rows .access").click();
        assert.match((await page.locator("#invite-key").textContent()).trim(),/^[A-Z0-9]{8}$/);
        await page.locator("#room-qr canvas").waitFor();
        await page.locator("#invite-picker [data-cancel]").click();
        assert(await page.locator("#field-dialog").isVisible());
        await page.keyboard.press("Escape");
        await page.locator("#field-dialog").waitFor({state:"hidden"});
        assert.equal(await page.locator("#battle-nav [data-screen]").count(),0);
        assert.deepEqual(await selected(page),["scout"]);
        assert(await page.locator("#room-qr").isHidden());
        const rect=await map.boundingBox();
        const position={x:Math.floor(rect.width*.55),y:Math.floor(rect.height*.4)};
        if(observe) {
            await map.click({button:"right",position});
            await map.press("KeyM");
            assert(await page.locator("#queue-clear").isHidden());
            assert.equal(orders.length,0);
        } else {
            await page.waitForFunction(()=>window.battle().live);
            if(touch) await map.tap({position}); else await map.click({button:"right",position});
            await page.waitForFunction(()=>document.querySelector("#map-command-status").textContent.includes("принят"));
            assert.deepEqual(orders[0].slice(2,4),["scout",1]);
            await page.locator("#queue-clear").click();
            await page.locator("#queue-clear").waitFor({state:"hidden"});
        }
        assert.deepEqual(errors,[]);
        console.log(viewport.width+"×"+viewport.height+" "+(observe?"observer":"controller")+" passed");
    } finally {await page.close();await api("DELETE","/rooms/membership",room);}
}
async function checkFfa() {
    const room=await api("POST","/games",null,{mode:"ffa",publicRoom:false});
    const page=await browser.newPage();
    await instrument(page);
    let opponent;
    try {
        await enter(page,room);
        await page.locator("#ffa-start").waitFor();
        await page.waitForFunction(()=>document.querySelector("#public-key").textContent.trim().length===8);
        const code = await page.locator("#public-key").textContent();
        await page.reload();
        await page.locator("#resume").click();
        await page.locator("#ffa-start").waitFor();
        await page.waitForFunction(value=>document.querySelector("#public-key").textContent===value,code);
        assert(!page.url().includes(room.token));
        assert(await page.locator("#map").isHidden());
        assert(await page.locator("#crew-rows").isVisible());
        opponent=await api("POST","/rooms/join",null,{roomCode:room.roomCode,requestId:crypto.randomUUID()});
        await page.locator("#ffa-start").click();
        const map=page.locator("#map");
        await map.click({position:await positionOf(page,"workshop")});
        await page.locator("#map-workshop").waitFor();
        const pile=await positionOf(page,"pile:1");
        await map.click({position:pile});
        await page.locator("#info-body").getByText("Верхняя деталь",{exact:true}).waitFor();
        assert.equal(await page.locator("#info-body").getByText("Слой 2",{exact:true}).count(),0);
        await map.click({position:await positionOf(page,"collector")});
        await page.waitForFunction(()=>window.battle().live);
        const rect=await map.boundingBox();
        await page.mouse.move(rect.x+pile.x,rect.y+pile.y);
        await page.mouse.down({button:"right"});
        await page.locator("#hold-ring.running").waitFor();
        await page.locator("#map-object-actions").waitFor();
        await page.mouse.up({button:"right"});
        assert(await page.locator("#hold-ring").isHidden());
        assert.equal(await page.locator("#order-list li[data-order]").count(),0);
        await page.keyboard.press("Escape");
        await page.locator("#map-object-actions").waitFor({state:"hidden"});
        await map.click({position:pile,button:"right"});
        await page.waitForFunction(()=>document.querySelectorAll("#order-list li[data-order]").length===2);
        await page.waitForFunction(()=>!document.querySelectorAll("#order-list li[data-order]").length);
        await map.click({position:pile,button:"right"});
        await page.waitForFunction(()=>!document.querySelector("#selection-facts").textContent.includes("Свободен"));
        const drop=page.locator("[data-command=BESIDE]");
        // The chassis can still be turning as TAKE finishes. Capture the precise
        // heading at the button press, before the click handler submits any orders.
        await drop.evaluate(button=>button.addEventListener("click",()=>{
            window.dropHeading=window.battle().markers.find(m=>m.kind==="collector").heading;
        },{capture:true,once:true}));
        await drop.click();
        const before=await page.evaluate(()=>window.dropHeading);
        assert(Number.isFinite(before));
        await page.waitForFunction(()=>document.querySelector("#selection-facts").textContent.includes("Свободен") &&
            !document.querySelector("#order-list li[data-order]"));
        // The channel may be pacing the final TURN after PUT_GROUND has already completed.
        await page.waitForFunction(original=>{
            const angle=window.battle().markers.find(m=>m.kind==="collector")?.heading-original;
            return Math.abs(Math.atan2(Math.sin(angle),Math.cos(angle)))<.02 &&
                !document.querySelector("#order-list li[data-order]");
        },before);
        await map.click({position:await positionOf(page,"scout")});
        await page.locator("#map-scan").click();
        await page.waitForFunction(()=>document.querySelector("#map-command-status").textContent.includes("Локатор"));
        await map.click({position:pile});
        await page.locator("#info-body").getByText("Слой 2",{exact:true}).waitFor();
        await page.locator("#theme-toggle").click();
        assert.equal(await page.locator("html").getAttribute("data-theme"),"light");
        await roomButton(page).click();
        await page.locator("#disconnect").click();
        await page.locator("#leave-dialog [value=leave]").click();
        await page.locator("#open-create").waitFor();
        assert(await page.locator("#resume").isHidden());
        console.log("FFA waiting room, reconnect, second seat, start and leave passed");
    } finally {await page.close();if(opponent) await api("DELETE","/rooms/membership",opponent);else await api("DELETE","/rooms/membership",room);}
}
try {
    await checkBattle({width:1440,height:900},false,false);
    await checkBattle({width:390,height:844},true,false);
    await checkBattle({width:844,height:390},true,true);
    await checkFfa();
} finally {await browser.close();}
