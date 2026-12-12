import { cameraModel } from "./world-models.js";
import { terrain } from "./ffa-terrain.js";
import { lightScene, makeDroneAsset, teamColor } from "./drone-models.js";

const RENDER_RANGE = 140;
const CAMERA_PITCH_LIMIT = 85;
const degrees = Math.PI / 180;
const angle = value => ((value + 180) % 360 + 360) % 360 - 180;

export async function createScene(canvas) {
    const three = await import("./drone-three.js");
    const scene = new three.Scene();
    scene.background = new three.Color("#213d51");
    scene.fog = new three.Fog("#213d51", RENDER_RANGE * .7, RENDER_RANGE);
    lightScene(three, scene);
    const renderer = new three.WebGLRenderer({ canvas, antialias:true });
    const camera = new three.PerspectiveCamera(60, 16 / 9, .08, RENDER_RANGE);
    const box = new three.BoxGeometry(1,1,1);
    const pile = new three.CylinderGeometry(.22,.5,1,9);
    const floor = new three.Mesh(box,new three.MeshStandardMaterial({ color:"#2a4149" }));
    const grid = new three.GridHelper(1,48,"#608293","#3a5761");
    scene.add(floor,grid);
    const nodes = new Map();
    const materials = new Map();
    const material = color => {
        if (!materials.has(color)) materials.set(color,new three.MeshStandardMaterial({ color, roughness:.85 }));
        return materials.get(color);
    };

    function remove(id, node) {
        nodes.delete(id);
        scene.remove(node.root);
        node.root.traverse(object => object.userData.dispose?.());
    }

    function add(item) {
        const { shape, team, model } = item;
        const root = new three.Group();
        const color = shape.kind==="WALL" ? "#4c5c6e" : shape.kind==="PILE" ? "#8b6653" : teamColor(team);
        const proxy = new three.Mesh(shape.kind==="PILE" ? pile : box,material(color));
        proxy.scale.set(shape.widthMeters,shape.heightMeters,shape.depthMeters);
        root.add(proxy);
        scene.add(root);
        const node = { root, team, proxy, signature:null, asset:null, failed:false, retryAt:0 };
        nodes.set(shape.id,node);
        return node;
    }

    const hills=new three.Group();
    hills.visible=false;
    scene.add(hills);
    let hillLoad;
    function loadHills() {
        hillLoad ??= makeDroneAsset(three,"hill",null,"native","distant").then(hill=>{
            for(const [x,y] of terrain.centers){
                const copy=hill.clone(true);
                const span=(terrain.samples-1)*terrain.spacing;
                const d=copy.userData.dimensions,peak=Math.max(...terrain.heights);
                copy.scale.set(span/d.x,peak/d.y,span/d.z);
                copy.position.set(x,peak/2,y);
                hills.add(copy);
            }
        }).catch(()=>{hillLoad=null;});
    }
    function appearance(node,item,dist){
        const {shape,model,team}=item;
        const kind=cameraModel(shape,model);
        if(!kind){
            // A contact can lose identification while remaining in view.
            node.signature=null;node.pending=false;
            if(node.asset){node.root.remove(node.asset);node.asset=null;node.root.add(node.proxy)}
            node.failed=false;
            return;
        }
        const pixels=canvas.height*camera.zoom*Math.max(shape.widthMeters,shape.depthMeters,shape.heightMeters)/Math.max(1,dist);
        // A wide hysteresis band avoids loading two tiers on every zoom step.
        const tier=pixels>(node.tier==="game"?92:128)?"game":"distant";
        const signature=JSON.stringify([kind,team,tier]);
        if(node.signature===signature && (!node.failed || performance.now()<node.retryAt))return;
        node.signature=signature;node.tier=tier;node.failed=false;node.pending=true;
        const withFallback=makeDroneAsset(three,kind,team,"native",tier)
            .catch(()=>makeDroneAsset(three,kind,team,"native",tier==="game"?"distant":"game"));
        void withFallback.then(asset=>{
            if(nodes.get(shape.id)!==node || node.signature!==signature)return;
            if(node.asset)node.root.remove(node.asset);
            node.pending=false;
            node.asset=asset;node.root.remove(node.proxy);node.root.add(asset);
            fit(node,shape);
        }).catch(error=>{
            if(nodes.get(shape.id)!==node || node.signature!==signature)return;
            node.pending=false;node.failed=true;
            node.retryAt=performance.now()+10000;
            console.warn("DEBUG_SCOUT: model load failed",shape.id,kind,error);
        });
    }
    function fit(node,shape){
        node.proxy.scale.set(shape.widthMeters,shape.heightMeters,shape.depthMeters);
        node.proxy.position.y=0;
        const asset=node.asset;
        if(!asset)return;
        if(shape.kind!=="DRONE"){
            const d=asset.userData.dimensions;
            const turn=shape.kind==="WALL" && shape.widthMeters<shape.depthMeters;
            asset.rotation.y=turn?Math.PI/2:0;
            asset.scale.set((turn?shape.depthMeters:shape.widthMeters)/d.x,shape.heightMeters/d.y,
                (turn?shape.widthMeters:shape.depthMeters)/d.z);
        }
        asset.position.y=(asset.userData.height*asset.scale.y-shape.heightMeters)/2;
    }

    return {
        draw(frame, zoom=1) {
            const width = Math.min(960,Math.max(300,Math.round(canvas.clientWidth)));
            const height = Math.round(width * 9 / 16);
            if (canvas.width!==width || canvas.height!==height) renderer.setSize(width,height,false);
            const { position, altitudeMeters, yawDegrees, pitchDegrees } = frame.camera;
            if(camera.zoom!==zoom){camera.zoom=zoom;camera.updateProjectionMatrix();}
            const yaw = yawDegrees * degrees, pitch = pitchDegrees * degrees;
            const up = Math.max(.18,altitudeMeters + .15);
            camera.position.set(position.x,up,position.y);
            camera.lookAt(position.x + Math.cos(yaw) * Math.cos(pitch), up + Math.sin(pitch),
                position.y + Math.sin(yaw) * Math.cos(pitch));
            hills.visible ||= frame.objects.some(item=>Array.isArray(item.model?.parts));
            if(hills.visible)loadHills();
            const groundSize = RENDER_RANGE * 2;
            floor.scale.set(Math.min(frame.mapWidth,groundSize),.2,Math.min(frame.mapHeight,groundSize));
            floor.position.set(Math.max(floor.scale.x/2,Math.min(frame.mapWidth-floor.scale.x/2,position.x)), -.10,
                Math.max(floor.scale.z/2,Math.min(frame.mapHeight-floor.scale.z/2,position.y)));
            grid.scale.set(groundSize,1,groundSize);
            grid.position.set(Math.floor(position.x / 6) * 6,.006,Math.floor(position.y / 6) * 6);
            const seen = new Set();
            for (const item of frame.objects) {
                const { shape, team, headingRadians } = item;
                seen.add(shape.id);
                let node = nodes.get(shape.id);
                if (node && node.team!==team) { remove(shape.id,node); node=null; }
                node ??= add(item);
                appearance(node,item,Math.hypot(shape.position.x-position.x,shape.position.y-position.y,shape.altitudeMeters-up));
                node.root.position.set(shape.position.x,shape.altitudeMeters+shape.heightMeters/2,shape.position.y);
                const q=item.orientation;
                if(q) node.root.quaternion.set(q.x,q.y,q.z,q.w);
                else node.root.rotation.set(0,-(headingRadians??0),0);
                fit(node,shape);
            }
            for (const [id,node] of nodes) if (!seen.has(id)) remove(id,node);
            renderer.render(scene,camera);
            return renderer.info.render;
        },
        modelStatus() {
            let loading=0, failed=0;
            for(const node of nodes.values()){
                if(node.failed)failed++;
                else if(node.pending)loading++;
            }
            return {loading,failed};
        },
        clear() {
            for (const [id,node] of nodes) remove(id,node);
            hills.visible=false;
            renderer.clear();
        }
    };
}

export class DebugCameraPanel {
    constructor(request, spectatorUi=false) {
        this.request = request;
        this.spectatorUi=spectatorUi;
        this.panel = document.querySelector("#debug-camera");
        this.canvas = this.panel.querySelector("canvas");
        this.toggle = this.panel.querySelector("#debug-video");
        this.status = this.panel.querySelector("[role=status]");
        this.controls = this.panel.querySelectorAll("[data-debug-aim],[data-debug-fly]");
        this.focus = this.panel.querySelector("#debug-focus");
        this.zoom = this.panel.querySelector("#debug-zoom");
        this.zoom.addEventListener("change", () => {
            if(this.frame && this.scene)this.scene.draw(this.frame,Number(this.zoom.value));
        });
        this.toggle.addEventListener("click", () => this.socket ? this.stop() : void this.start());
        if (!spectatorUi) {
            this.focus.addEventListener("change", () => void this.aimAtUnit());
            for (const button of this.controls) button.addEventListener("click", () => void this.command(button));
        }
    }

    sync(connection, enabled) {
        const next = enabled ? connection : null;
        if (next !== this.connection) this.stop();
        this.connection = next;
        this.panel.hidden = !next;
    }

    updateButtons() {
        this.toggle.textContent = this.spectatorUi ? (this.socket ? "Закрыть видео" : "Смотреть видео")
            : this.socket ? "Остановить трансляцию" : "Начать трансляцию";
        for (const button of this.controls) button.disabled = !this.frame || this.connection?.observe || this.sending;
        this.focus.disabled=!this.frame || this.connection?.observe || this.sending || this.focus.options.length<2;
        this.zoom.disabled=!this.frame;
    }

    stop(message = "") {
        const socket = this.socket;
        this.socket = null;
        socket?.close();
        this.frame = null;
        this.focus.replaceChildren(new Option("Навести на дрона…",""));
        this.focusSignature=null;
        this.zoom.value="1";
        this.canvas.hidden = true;
        delete this.canvas.dataset.tick;
        this.scene?.clear();
        this.status.textContent = message;
        this.updateButtons();
    }

    async start() {
        const connection = this.connection;
        if (!connection) return;
        const url = new URL("/api/v2/camera/debug",connection.server);
        url.protocol = url.protocol==="https:" ? "wss:" : "ws:";
        const socket = new WebSocket(url);
        this.socket = socket;
        this.status.textContent = "Подключение к камере…";
        this.updateButtons();
        socket.onopen = () => socket.send(JSON.stringify([connection.id,connection.token]));
        socket.onclose = () => {
            if (this.socket===socket) this.stop(this.frame ? "Трансляция завершена." : "Камера недоступна на этом сервере.");
        };
        socket.onmessage = async event => {
            try {
                const frame = JSON.parse(event.data);
                if (this.socket!==socket) return;
                this.graphics ??= createScene(this.canvas);
                const scene = await this.graphics;
                if (this.socket!==socket) return;
                this.scene = scene;
                this.frame = frame;
                this.canvas.hidden = false;
                this.scene.draw(frame,Number(this.zoom.value));
                const own=frame.objects.filter(item=>item.shape.kind==="DRONE" && item.team===frame.team);
                const signature=JSON.stringify(own.map(item=>item.shape.id));
                if(signature!==this.focusSignature){
                    this.focusSignature=signature;
                    this.focus.replaceChildren(new Option("Навести на дрона…",""),...own.map(({shape,model})=>{
                        const parts=installedParts(model);
                        const name=parts.includes("manipulator")?"Сборщик":parts.includes("locator")?"Локатор":"Дрон";
                        return new Option(name+" · "+shape.id.replace(/^unit:/,""),shape.id);
                    }));
                }
                this.canvas.dataset.tick = frame.tick;
                const {loading,failed}=scene.modelStatus();
                this.status.textContent = "Высота " + frame.camera.altitudeMeters.toFixed(1) + " м"
                    + (failed ? " · Не удалось загрузить моделей: "+failed+". Проверьте комплект файлов клиента." : "")
                    + (loading ? " · Загружаем модели ("+loading+")" : "");
                this.updateButtons();
            } catch {
                if (this.socket===socket) this.stop("Не удалось открыть 3D-трансляцию. Проверьте поддержку WebGL 2.");
            }
        };
    }

    async aimAtUnit(){
        const {frame,connection}=this;
        const target=frame?.objects.find(item=>item.shape.id===this.focus.value && item.team===frame.team && item.shape.kind==="DRONE");
        this.focus.value="";
        if(!target || !connection || connection.observe || this.sending)return;
        const {shape}=target, {camera}=frame;
        const dx=shape.position.x-camera.position.x, dy=shape.position.y-camera.position.y;
        const dz=shape.altitudeMeters+shape.heightMeters/2-(camera.altitudeMeters+.15);
        this.sending=true;
        this.updateButtons();
        try {
            await this.request("/camera-aim", connection, "POST", {
                yawDegrees:angle(Math.atan2(dy,dx)/degrees),
                pitchDegrees:Math.max(-CAMERA_PITCH_LIMIT,Math.min(CAMERA_PITCH_LIMIT,Math.atan2(dz,Math.hypot(dx,dy))/degrees))
            });
        } catch(error) {
            if(this.connection===connection)this.status.textContent=error.message;
        } finally {
            this.sending=false;
            this.updateButtons();
        }
    }

    async command(button) {
        const { connection, frame } = this;
        if (!connection || connection.observe || !frame || this.sending) return;
        this.sending = true;
        this.updateButtons();
        const { camera } = frame;
        try {
            if (button.dataset.debugAim) {
                const [yaw,pitch] = button.dataset.debugAim.split(" ").map(Number);
                await this.request("/camera-aim", connection, "POST", { yawDegrees:angle(camera.yawDegrees+yaw),
                    pitchDegrees:Math.max(-CAMERA_PITCH_LIMIT,Math.min(CAMERA_PITCH_LIMIT,camera.pitchDegrees+pitch)) });
            } else {
                const [forward,height] = button.dataset.debugFly.split(" ").map(Number);
                const yaw = camera.yawDegrees * degrees;
                const path = "/orders/" + encodeURIComponent(frame.unitId);
                await this.request(path,connection,"DELETE");
                await this.request(path,connection,"POST",{ type:"GO", target:{
                    x:Math.max(0,Math.min(frame.mapWidth,camera.position.x + Math.cos(yaw)*forward)),
                    y:Math.max(0,Math.min(frame.mapHeight,camera.position.y + Math.sin(yaw)*forward)),
                    ...(height ? { z:Math.max(0,Math.min(frame.maxAltitudeMeters,camera.altitudeMeters+height)) } : {})
                } });
            }
        } catch (error) {
            this.status.textContent = error.message;
        } finally {
            this.sending = false;
            this.updateButtons();
        }
    }
}
