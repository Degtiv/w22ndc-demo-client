// Mono band levels are measured from the final stereo masters. Sampling the
// envelope by media time keeps pauses, seeks and buffering in sync without
// moving playback into an AudioContext (especially important on mobile).
const palette = {
    dust:  ["#53e4ba", "#58caff", "#b4a1ff", "#ffacd7"],
    pulse: ["#ffd35b", "#ff995e", "#ff638d", "#ce9eff"],
    orbit: ["#59e2df", "#70baff", "#b384ff", "#f495df"],
    works: ["#9beb87", "#40d9b8", "#68c5ff", "#ffd277"],
    threat: ["#ff485a", "#ff8c43", "#ffcf70", "#ff527e"]
};
const daylight = {
    dust:  ["#008677", "#1668cf", "#7954dc", "#c43a8e"],
    pulse: ["#cb6a00", "#dd4c1b", "#d02560", "#8c3dcd"],
    orbit: ["#008b99", "#256ad6", "#7d48d4", "#bf338a"],
    works: ["#40851c", "#008771", "#1774be", "#bf6c00"],
    threat: ["#b41238", "#d34b09", "#a76400", "#bc1b63"]
};
const slots = 3000;
const data = new Map();

async function levelsFor(station, count) {
    if (!data.has(station)) {
        const url = new URL("./waves-" + station + ".bin",import.meta.url);
        data.set(station,fetch(url).then(async response => {
            if (!response.ok) throw new Error("Missing level data");
            const bytes = new Uint8Array(await response.arrayBuffer());
            if (bytes.length !== count*slots) throw new Error("Unexpected level count");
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

// The last pixel of the canvas meets the seek rail. Each ridge has a broad
// moving crest and a smaller travelling overtone. Heights follow the master.
function brush(ctx, colors, mini, light) {
    const {width:w, height:h} = ctx.canvas;
    const count = mini ? 30 : 110;
    const layers = colors.map((color, lane) => {
        const fill = ctx.createLinearGradient(0,h,0,0);
        const edge = ctx.createLinearGradient(0,0,w,0);
        const adjacent = colors[(lane+1)%4];
        fill.addColorStop(0, color+(light ? "31" : "34"));
        fill.addColorStop(.38, color+"99");
        fill.addColorStop(1, adjacent+"eb");
        edge.addColorStop(0, color+"22");
        edge.addColorStop(.29, color);
        edge.addColorStop(.62, adjacent);
        edge.addColorStop(1, adjacent+"33");
        return {fill,edge,color};
    });
    const envelope = Float32Array.from({length:count+1},(_,i)=>Math.sin(Math.PI*i/count)**.68);
    return (levels,phase) => {
        ctx.clearRect(0,0,w,h);
        ctx.lineJoin = ctx.lineCap = "round";
        for (let lane=3;lane>=0;lane--) {
            const {fill,edge,color} = layers[lane];
            const strength = Math.pow(levels[lane],.72);
            const reach = .22 + (3-lane)*.03 + strength*.62;
            const glide = phase*(.66+.055*lane) + lane*1.65;
            const crest = .5+.29*Math.sin(phase*.47+lane*1.8);
            const ridge = new Path2D();
            ridge.moveTo(0,h);
            for (let i=1;i<count;i++) {
                const x = i/count;
                const f = x*(mini ? 8.6 : 12.6)-glide;
                const fold = .5+.5*Math.cos(f+.83*Math.sin(x*5+phase*.28+lane));
                const bump = Math.exp(-23*(x-crest)**2);
                const contour = .105+.47*fold*fold+.39*bump+.065*Math.sin(1.63*f+lane);
                ridge.lineTo(x*w,h*(1-envelope[i]*reach*contour));
            }
            ridge.lineTo(w,h);
            ctx.globalAlpha = mini ? .96 : .81;
            ctx.fillStyle = fill;
            ctx.fill(ridge);
            ctx.strokeStyle = edge;
            if (!mini) {
                ctx.globalAlpha = .095+strength*.085;
                ctx.lineWidth = 9+strength*5;
                ctx.stroke(ridge);
            }
            ctx.globalAlpha = .98;
            ctx.lineWidth = mini ? 3.2 : 2.1+strength*1.5;
            ctx.stroke(ridge);
            if (!mini) {
                ctx.save();
                ctx.translate(0,h*.14);
                ctx.scale(1,.86);
                ctx.lineWidth = 1.15;
                ctx.strokeStyle = light ? color : "#ffffff";
                ctx.globalAlpha = .13+.17*strength;
                ctx.stroke(ridge);
                ctx.restore();
            }
        }
        ctx.globalAlpha = 1;
    };
}

export function radioWaves(audio, panel, button, stations) {
    const full = panel.querySelector(".music-waves").getContext("2d");
    const small = button.querySelector(".music-eq").getContext("2d");
    if (!full || !small) return () => {};
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const scheme = matchMedia("(prefers-color-scheme: dark)");
    const heights = new Float32Array(4);
    let station = "dust", number = -1, bands, frame = 0, last = 0;
    let light = false;
    let largeBrush, smallBrush, colors;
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
        const wave = station==="threat" ? 5.2 : station==="pulse" ? 4.65 : station==="orbit" ? 1.36 : 2.85;
        let settling = false;
        for (let k=0;k<4;k++) {
            const target = moving && bands ? level(bands,lanes[k],time-.046*k) : 0;
            const alpha = 1-Math.exp(-dt*(target>heights[k]?30:7.8));
            heights[k] = reduce.matches ? 0 : heights[k]+(target-heights[k])*alpha;
            if (heights[k]>.01) settling = true;
        }
        const phase = reduce.matches ? 0 : time*wave;
        const next = (light ? daylight : palette)[station];
        if (colors!==next) {
            colors = next;
            largeBrush = brush(full,colors,false,light);
            smallBrush = brush(small,palette[station],true,false);
        }
        if (!panel.hidden) largeBrush(heights,phase);
        if (button.dataset.active==="true") smallBrush(heights,phase);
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
        const values = await levelsFor(style, stations[style].length);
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
