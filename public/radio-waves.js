// Mono band levels are measured from the final stereo masters. Sampling the
// envelope by media time keeps pauses, seeks and buffering in sync without
// moving playback into an AudioContext (especially important on mobile).
const palette = {
    dust:  ["#53e4ba", "#58caff", "#b4a1ff", "#ffacd7"],
    pulse: ["#ffd35b", "#ff995e", "#ff638d", "#ce9eff"],
    orbit: ["#59e2df", "#70baff", "#b384ff", "#f495df"],
    works: ["#9beb87", "#40d9b8", "#68c5ff", "#ffd277"]
};
const daylight = {
    dust:  ["#008677", "#1668cf", "#7954dc", "#c43a8e"],
    pulse: ["#cb6a00", "#dd4c1b", "#d02560", "#8c3dcd"],
    orbit: ["#008b99", "#256ad6", "#7d48d4", "#bf338a"],
    works: ["#40851c", "#008771", "#1774be", "#bf6c00"]
};
const slots = 3000;
const data = new Map();

async function levelsFor(station) {
    if (!data.has(station)) {
        const url = new URL("./waves-" + station + ".bin",import.meta.url);
        data.set(station,fetch(url).then(async response => {
            if (!response.ok) throw new Error("Missing level data");
            const bytes = new Uint8Array(await response.arrayBuffer());
            if (bytes.length !== 42*slots) throw new Error("Unexpected level count");
            return bytes;
        }).catch(() => {
            // The player works even when an older cache lacks the visual data.
            data.delete(station);
            return null;
        }));
    }
    return data.get(station);
}

function level(buffer, band, t) {
    const pos = Math.max(0, t*10);
    const i = Math.floor(pos);
    const shift = band*3, mask = band===2 ? 3 : 7;
    const a = (buffer[i] >> shift) & mask;
    const b = (buffer[i+1] >> shift) & mask;
    return (a+(b-a)*(pos-i))/mask;
}

function paint(ctx, colors, heights, phase, mini) {
    const {width:w, height:h} = ctx.canvas;
    const count = mini ? 27 : 120;
    ctx.clearRect(0,0,w,h);
    ctx.lineJoin = ctx.lineCap = "round";
    for (let lane=0; lane<colors.length; lane++) {
        const amplitude = heights[lane];
        const offset = lane*.57 + .48*Math.sin(phase*.47 + lane*.86);
        ctx.strokeStyle = colors[lane];
        ctx.beginPath();
        for (let i=0; i<=count; i++) {
            const x = i/count;
            const envelope = Math.sin(Math.PI*x);
            const theta = x*Math.PI*(mini ? 3.2 : 5.2) - phase;
            const ripple = Math.sin(theta+offset+.52*Math.sin(phase*.63+x*6+lane));
            const swell = .75+.25*Math.cos(phase*.88-9*x+lane*1.12);
            const y = .5+envelope*((lane-1.5)*.069+
                (.051+.321*Math.sqrt(amplitude))*ripple*swell+.031*Math.sin(2*theta+lane*.76));
            if (i===0) ctx.moveTo(0,h*y);
            else ctx.lineTo(w*x,h*y);
        }
        if (!mini) {
            ctx.globalAlpha = .085 + amplitude*.06;
            ctx.lineWidth = 11+amplitude*7;
            ctx.stroke();
        }
        ctx.lineWidth = mini ? 3.5 : 3.6 + amplitude*2.5;
        ctx.globalAlpha = .84 + amplitude*.16;
        ctx.stroke();
    }
}

export function radioWaves(audio, panel, button) {
    const full = panel.querySelector(".music-waves").getContext("2d");
    const small = button.querySelector(".music-eq").getContext("2d");
    if (!full || !small) return () => {};
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const scheme = matchMedia("(prefers-color-scheme: dark)");
    const heights = new Float32Array(4);
    let station = "dust", number = -1, bands, frame = 0, last = 0;
    let light = false;
    const lanes = [0,1,2,0];

    function draw(now) {
        frame = 0;
        if (document.hidden) return;
        const moving = !reduce.matches && !audio.paused && !audio.ended &&
            !audio.muted && audio.volume>0 && audio.readyState>=2;
        if (moving) frame = requestAnimationFrame(draw);
        if (moving && last && now-last < 31) return;
        const dt = last ? Math.min(.12,(now-last)/1000) : .04;
        last = now;
        const time = audio.currentTime;
        const wave = station==="pulse" ? 5.3 : station==="orbit" ? 1.65 : 3.15;
        let settling = false;
        for (let k=0;k<4;k++) {
            const target = moving && bands ? level(bands,lanes[k],time-.046*k) : 0;
            const alpha = 1-Math.exp(-dt*(target>heights[k]?30:7.8));
            heights[k] = reduce.matches ? 0 : heights[k]+(target-heights[k])*alpha;
            if (heights[k]>.01) settling = true;
        }
        const phase = reduce.matches ? 0 : time*wave;
        if (!panel.hidden) paint(full,(light ? daylight : palette)[station],heights,phase,false);
        if (button.dataset.active==="true") paint(small,palette[station],heights,phase,true);
        if (!moving && settling) frame = requestAnimationFrame(draw);
    }

    function refresh() {
        cancelAnimationFrame(frame);
        last = 0;
        if (document.hidden) return;
        const theme = document.documentElement.dataset.theme;
        light = theme ? theme==="light" : !scheme.matches;
        frame = requestAnimationFrame(draw);
    }

    async function track(style,index,active) {
        if (station!==style || number!==index) {
            station=style;
            number=index;
            bands=null;
        }
        refresh();
        if (!active || bands) return;
        const values = await levelsFor(style);
        if (values && station===style && number===index) {
            bands = values.subarray(index*slots,(index+1)*slots);
            refresh();
        }
    }

    for (const event of ["playing","pause","waiting","seeked","volumechange","emptied"]) {
        audio.addEventListener(event,refresh);
    }
    document.addEventListener("visibilitychange",refresh);
    reduce.addEventListener("change",refresh);
    scheme.addEventListener("change",refresh);
    new MutationObserver(refresh).observe(document.documentElement,{attributeFilter:["data-theme"]});
    new MutationObserver(refresh).observe(panel,{attributeFilter:["hidden"]});
    return track;
}
