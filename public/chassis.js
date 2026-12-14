// The art is optional. Room actions must also work on a disconnected client.
export function enableChassis() {
    const art = document.querySelector(".chassis-art");
    const picture = art.querySelector("img");
    const unavailable = () => art.classList.add("unavailable");
    picture.addEventListener("error", unavailable, {once:true});
    if (picture.complete && !picture.naturalWidth) unavailable();

    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const hover = matchMedia("(any-hover: hover)");
    const panels = "#room-list,.crew-card,#room-preview,#resume-box,.code-strip";
    const surfaces = panels+",button.glass,button.room-grid,#open-create";
    const trace = art.querySelector("path");
    let lit = new Set(), frame = 0, point, sweep;

    function clear(node) {
        delete node.dataset.rim;
        for (const key of ["--rim-x","--rim-y","--rim-size"]) node.style.removeProperty(key);
    }
    function reset() {
        cancelAnimationFrame(frame);
        frame = 0;
        point = null;
        lit.forEach(clear);
        lit.clear();
    }
    function paint() {
        if (!point?.target.isConnected) return reset();
        frame = 0;
        const {target, clientX, clientY} = point;
        const edges = [];
        for (let node=target.closest(surfaces); node; node=node.parentElement?.closest(surfaces)) {
            if (node.matches(":disabled")) continue;
            const rect = node.getBoundingClientRect();
            const x = clientX - rect.left, y = clientY - rect.top;
            const reach = Math.min(node.matches(panels) ? 78 : 46, Math.min(rect.width,rect.height)*.74);
            const distance = Math.min(x,y,rect.width-x,rect.height-y);
            if (distance >= 0 && distance < reach) edges.push({node,x,y,reach});
        }
        const next = new Set(edges.map(edge=>edge.node));
        for (const old of lit) if (!next.has(old)) clear(old);
        for (const {node,x,y,reach} of edges) {
            node.style.setProperty("--rim-x", x.toFixed(1)+"px");
            node.style.setProperty("--rim-y", y.toFixed(1)+"px");
            node.style.setProperty("--rim-size", reach.toFixed(1)+"px");
            node.dataset.rim = "";
        }
        lit = next;
    }
    document.addEventListener("pointermove", event => {
        if (reduce.matches || !hover.matches || event.pointerType==="touch" || !(event.target instanceof Element)) return;
        // Never schedule animation frames for the map itself.
        if (!lit.size && !frame && !event.target.closest(surfaces)) return;
        point = event;
        if (!frame) frame = requestAnimationFrame(paint);
    }, {passive:true});
    for (const type of ["click","pointercancel","scroll","visibilitychange"]) document.addEventListener(type,reset,true);
    document.addEventListener("pointerout", event=>{if (!event.relatedTarget) reset()});
    window.addEventListener("blur",reset);
    hover.addEventListener("change",reset);
    reduce.addEventListener("change",()=>{reset();sweep?.cancel()});

    // Called only for a deliberate selection, never by the directory poll.
    return () => {
        if (reduce.matches || !art.offsetWidth || !trace.animate) return;
        sweep?.cancel();
        sweep = trace.animate({strokeDasharray:["0 500","500 0"]}, {duration:540,easing:"ease-out"});
    };
}
