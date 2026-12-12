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
const nav=(page,screen)=>page.locator('#battle-nav button[data-screen="'+screen+'"]');
async function checkBattle(viewport,touch,observe) {
    const room=await api("POST","/games",null,{mode:"campaign",campaign:{mission:"recon"}});
    const page=await browser.newPage({viewport,isMobile:touch,hasTouch:touch});
    const errors=[],orders=[];
    page.on("pageerror",err=>errors.push(err.message));
    page.on("request",r=>{if(r.method()==="POST" && r.url().includes("/orders/")) orders.push(r);});
    try {
        const seat=observe?await api("POST","/rooms/join",null,{roomCode:room.observationCode,requestId:crypto.randomUUID()}):room;
        await enter(page,seat);
        const scout=page.locator('#map-units [data-unit="scout"]');
        await scout.click();
        const map=page.locator("#map");
        await page.locator("#selection-equipment button").first().waitFor();
        assert(await page.locator("#room-tools").isHidden());
        const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
        assert(overflow<=1,"page overflow "+overflow);
        const movement=page.locator("#map-touch-order");
        if (observe) assert(await movement.isHidden());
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
        assert.equal(await scout.getAttribute("aria-pressed"),"true");
        assert.equal(orders.length,0);
        await page.locator("#overview-toggle").click();
        assert(await mini.isHidden());
        await page.locator("#map-fit").click();
        await nav(page,"room").click();
        await page.locator("#crew-rows .access").click();
        assert.match((await page.locator("#invite-key").textContent()).trim(),/^[A-Z0-9]{8}$/);
        await page.locator("#room-qr canvas").waitFor();
        await page.locator("#invite-picker [data-cancel]").click();
        await nav(page,"systems").click();
        assert(await page.locator("#telemetry-panel").isVisible());
        await nav(page,"field").click();
        assert.equal(await scout.getAttribute("aria-pressed"),"true");
        assert(await page.locator("#room-qr").isHidden());
        const rect=await map.boundingBox();
        const position={x:Math.floor(rect.width*.55),y:Math.floor(rect.height*.72)};
        if(observe) {
            await map.click({button:"right",position});
            await map.press("KeyM");
            assert(await page.locator("#map-stop").isHidden());
            assert.equal(orders.length,0);
        } else {
            const receipt=page.waitForResponse(r=>r.request().method()==="POST" && r.url().includes("/orders/scout"));
            if(touch) await map.tap({position}); else await map.click({button:"right",position});
            assert((await receipt).ok());
            assert.equal(orders[0].postDataJSON().type,"GO");
            await page.waitForFunction(()=>document.querySelector("#map-command-status").textContent.includes("принят"));
            await page.route("**/orders/scout?**",route=>route.fulfill({status:429,contentType:"application/json",body:JSON.stringify({error:"ORDER_RATE_LIMIT"})}));
            const denied=page.waitForResponse(r=>r.status()===429);
            if(touch) await map.tap({position}); else await map.click({button:"right",position});
            await denied;
            await page.waitForFunction(()=>document.querySelector("#map-command-status").dataset.tone==="error");
        }
        assert.deepEqual(errors,[]);
        console.log(viewport.width+"×"+viewport.height+" "+(observe?"observer":"controller")+" passed");
    } finally {await page.close();await api("DELETE","/rooms/membership",room);}
}
async function checkFfa() {
    const room=await api("POST","/games",null,{mode:"ffa",publicRoom:false});
    const page=await browser.newPage();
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
        assert(await nav(page,"field").isDisabled());
        assert(await page.locator("#crew-rows").isVisible());
        opponent=await api("POST","/rooms/join",null,{roomCode:room.roomCode,requestId:crypto.randomUUID()});
        await page.locator("#ffa-start").click();
        await page.locator("#map-units button").first().waitFor();
        assert.equal(await nav(page,"field").getAttribute("aria-current"),"page");
        await nav(page,"room").click();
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
