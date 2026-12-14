// Checks use the packaged desktop frontend. The room directory is a local fixture.
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {join} from "node:path";
import {mkdir} from "node:fs/promises";
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || "playwright");
const client=process.env.MAP_CLIENT || "http://127.0.0.1:18180";
const backend=process.env.ROOM_BACKEND || "http://127.0.0.1:18198";
const out=process.env.W22_SCREENSHOTS;
const desktop=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
const rooms=[
    {title:"Карьер",mission:"artifact-hunt",players:1,capacity:2,owner:"Север"},
    {title:"Ночная смена",mission:"ffa",players:2,capacity:4,owner:"Восток"},
    {title:"Северная база",mission:"ffa",players:3,capacity:4,owner:"Спутник"}
].map((r,i)=>({...r,id:"fixture-"+i,mode:"pvp"}));
const page=await desktop.newPage({viewport:{width:1440,height:900}});
const errors=[];
const snap=async name=>{
    if(out) await page.screenshot({path:join(out,name+".png"),fullPage:true});
};
page.on("pageerror",error=>errors.push(error.message));
page.setDefaultTimeout(45000);
try {
    if(out) await mkdir(out,{recursive:true});
    await page.addInitScript(server=>localStorage.setItem("w22ndc-server",server),backend);
    let list=rooms;
    await page.route("**/public-rooms?*",route=>route.fulfill({json:{rooms:list}}));
    await page.goto(client);
    await page.locator("#room-options button").last().waitFor();
    await page.evaluate(async()=>{await document.fonts.ready;await document.querySelector(".chassis-photo img").decode()});
    const rows=page.locator("#room-options button");
    assert.equal(await rows.count(),3);
    const box=await page.locator("#room-list").boundingBox();
    await page.mouse.move(box.x+4,box.y+30);
    await page.waitForSelector("#room-list[data-rim]");
    assert.equal(await page.locator("#room-list").evaluate(el=>getComputedStyle(el,"::after").paddingTop),"1px");
    await page.mouse.move(box.x+box.width/2,box.y+box.height/2);
    await page.waitForSelector("#room-list[data-rim]",{state:"detached"});
    await rows.nth(1).click();
    assert.equal(await rows.nth(1).getAttribute("aria-pressed"),"true");
    await page.waitForFunction(()=>document.querySelector(".track-trace path").getAnimations().length>0);
    await page.emulateMedia({reducedMotion:"reduce"});
    await rows.first().click();
    await page.mouse.move(box.x+2,box.y+24);
    await page.waitForTimeout(120);
    assert.equal(await page.locator("[data-rim]").count(),0);
    assert.equal(await page.locator(".track-trace path").first().evaluate(el=>el.getAnimations().length),0);
    const issues=[];
    const sizes=[[320,700],[360,800],[375,735],[390,844],[430,926],[568,320],[740,414],
                 [760,920],[820,1180],[900,768],[901,768],[1024,768],[1280,720],[1440,900],[1920,1080]];
    const toggle=()=>page.locator("#theme-toggle").click();
    for(const [width,height] of sizes){
        await page.setViewportSize({width,height});
        for(const theme of ["dark","light"]){
            const result=await page.evaluate(()=>{
                const elements=[...document.querySelectorAll(".page-header button,.project,h1,.room-grid,#open-create,.lobby-actions button,#rooms-title")];
                const fails=elements.filter(el=>{
                    const b=el.getBoundingClientRect();
                    return b.width && (b.left<-.51||b.right>innerWidth+.51||el.scrollWidth>el.clientWidth+3);
                }).map(el=>el.id||el.className);
                if(document.documentElement.scrollWidth>innerWidth+1)fails.push("viewport");
                const current=document.querySelector(".room-grid[aria-pressed=true]");
                const ink=getComputedStyle(document.documentElement).color;
                if(getComputedStyle(current).color!==ink)fails.push("selected row contrast");
                const logo=document.querySelector(".project").getBoundingClientRect();
                const tools=document.querySelector(".page-actions").getBoundingClientRect();
                if(logo.right>tools.left)fails.push("overlap");
                return {fails,theme:document.documentElement.dataset.theme};
            });
            assert.equal(result.theme,theme);
            if(result.fails.length)issues.push([width,theme,result.fails]);
            if([320,390,820,901,1440].includes(width))await snap("client-"+width+"-"+theme);
            await toggle();
        }
    }
    await page.setViewportSize({width:390,height:844});
    list=[{...rooms[0],title:"Северный карьер · контрольное длинное название 22",owner:"Оченьдлинноеимя"}];
    await page.locator("#find-rooms").click();
    await rows.nth(1).waitFor({state:"detached"});
    await snap("client-long");
    list=[];
    await page.locator("#find-rooms").click();
    await page.locator("#vacant").waitFor();
    await snap("client-empty");
    await page.setViewportSize({width:1440,height:900});
    await snap("client-idle");
    await page.route("**/rts-hero.webp",route=>route.abort());
    await page.reload();
    await page.waitForSelector(".chassis-art.unavailable",{state:"attached"});
    assert(await page.locator("#open-create").isVisible());
    await snap("client-offline");
    assert.deepEqual(errors,[]);
    assert.deepEqual(issues,[]);
    console.log("Chassis OK. Both themes, "+sizes.length+" sizes, clipping, light, motion, unavailable art and empty rooms.");
} finally {
    await desktop.close();
}
