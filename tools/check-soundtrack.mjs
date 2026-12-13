// Start DemoClient first. The test plays real audio, muted at the browser level.
import assert from "node:assert/strict";
import {createRequire} from "node:module";

const {chromium} = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || "playwright");
const client = process.env.MAP_CLIENT || "http://127.0.0.1:18180";
const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH, args:["--mute-audio"]});

try {
    const page = await browser.newPage({viewport:{width:360,height:720}});
    const requests = [], errors = [], envelopes = [];
    page.on("response", r => {
        const name = r.url().match(/waves-(\w+)\.bin$/)?.[1];
        if (name && r.ok()) envelopes.push(name);
    });
    page.on("pageerror", error => errors.push(error.message));
    page.on("request", r => { if (r.url().includes("/soundtrack/v")) requests.push(r.url()); });
    await page.addInitScript(() => {
        window.Audio = class extends Audio {
            constructor(...args) {
                super(...args);
                window.testTrack = this;
            }
        };
    });
    const button = page.locator("#music-button"), panel = page.locator("#soundtrack");
    const toggle = page.locator("#music-toggle");
    const playing = name => page.waitForFunction(name => {
        const a = window.testTrack;
        return a.currentSrc.endsWith(name) && !a.paused && a.currentTime > .1 && a.duration > (name.startsWith("threat-") ? 180 : 240);
    }, name);
    await page.goto(client);
    await button.hover();
    await page.locator("#music-tip").waitFor({state:"visible"});
    await button.click();
    await panel.waitFor({state:"visible"});
    assert.equal(requests.length, 0);
    assert.deepEqual(envelopes, []);
    const seek = page.locator("#music-seek");
    assert(await seek.isDisabled());
    await toggle.click();
    await playing("dust-01.ogg");
    const view = page.locator(".music-waves");
    const picture = () => view.evaluate(canvas => canvas.toDataURL());
    const first = await picture();
    await page.waitForFunction(snapshot => document.querySelector(".music-waves").toDataURL() !== snapshot, first);
    await page.emulateMedia({reducedMotion:"reduce"});
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    const still = await picture();
    const start = await page.evaluate(() => window.testTrack.currentTime);
    await page.waitForFunction(t => window.testTrack.currentTime > t + .3, start);
    assert.equal(await picture(), still, "reduced motion keeps the waves still");
    await page.emulateMedia({reducedMotion:"no-preference"});
    await seek.fill("27");
    await page.waitForFunction(() => !window.testTrack.seeking && window.testTrack.currentTime >= 27);
    await toggle.click();
    assert(await page.evaluate(() => window.testTrack.paused && !window.testTrack.hasAttribute("src")));
    await seek.fill("93");
    await seek.press("ArrowRight");
    assert.equal(await seek.inputValue(), "94");
    assert(await page.evaluate(() => window.testTrack.paused && !window.testTrack.hasAttribute("src")));
    await toggle.click();
    await playing("dust-01.ogg");
    assert(await page.evaluate(() => window.testTrack.currentTime >= 94));
    for (const style of ["pulse","works","threat","orbit"]) {
        await page.locator('[name="music"][value="'+style+'"]').check();
        await playing(style+"-01.ogg");
        assert(await page.evaluate(() => window.testTrack.currentTime < 15));
    }
    assert.deepEqual(envelopes.sort(), ["dust","orbit","pulse","threat","works"]);
    await page.locator("#music-next").click();
    await playing("orbit-02.ogg");
    await page.locator("#music-prev").click();
    await playing("orbit-01.ogg");
    await page.evaluate(() => { window.testTrack.currentTime = window.testTrack.duration - .35; });
    await playing("orbit-02.ogg");
    await page.locator("#music-volume").fill("28");
    await page.locator("#music-mute").click();
    assert(await page.evaluate(() => window.testTrack.muted && window.testTrack.volume === .28));
    await page.keyboard.press("Escape");
    assert(await panel.isHidden());
    assert(await page.evaluate(() => !window.testTrack.paused));
    await page.evaluate(() => {
        document.documentElement.dataset.view = "game";
        document.documentElement.dataset.screen = "field";
        document.querySelector("#battle-nav").hidden = false;
    });
    for (const width of [320,360,412,741,1024]) {
        await page.setViewportSize({width,height:640});
        assert(await page.evaluate(() => {
            const b = document.querySelector("#music-button").getBoundingClientRect();
            const nav = document.querySelector("#battle-nav").getBoundingClientRect();
            return b.width && b.right <= innerWidth && nav.right <= b.left && b.top < nav.bottom;
        }), "toolbar at "+width);
    }
    await page.evaluate(() => { document.documentElement.dataset.view = "lobby"; });
    await page.waitForFunction(() => !window.testTrack.hasAttribute("src"));
    await page.reload();
    assert(await page.locator('[name="music"][value="orbit"]').isChecked());
    assert.equal(await page.locator("#music-volume").inputValue(), "28");
    assert(await page.evaluate(() => window.testTrack.muted && window.testTrack.paused));
    assert.deepEqual(errors, []);
    console.log("Soundtrack playback, navigation, layout and preferences OK");
} finally {
    await browser.close();
}
