import { lightScene, makeDroneAsset, teamColor } from "./drone-models.js";

const RENDER_RANGE = 140;
const CAMERA_PITCH_LIMIT = 85;
const degrees = Math.PI / 180;
const angle = value => ((value + 180) % 360 + 360) % 360 - 180;

async function createScene(canvas) {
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
        const node = { root, team };
        nodes.set(shape.id,node);
        async function attach(kind,size,hull=null) {
            const asset = await makeDroneAsset(three,kind,team,size);
            if (nodes.get(shape.id)!==node) { asset.userData.dispose(); return null; }
            if (kind==="hull") root.remove(proxy);
            else asset.position.y = ((hull?.userData.height ?? shape.heightMeters) + asset.userData.height) / 2;
            root.add(asset);
            return asset;
        }
        const hull = model?.xsHull ? attach("hull",.7).catch(()=>null) : Promise.resolve(null);
        if (model?.battery) void hull.then(asset => attach("battery",.29,asset)).catch(()=>{});
        return node;
    }

    return {
        draw(frame) {
            const width = Math.min(960,Math.max(300,Math.round(canvas.clientWidth)));
            const height = Math.round(width * 9 / 16);
            if (canvas.width!==width || canvas.height!==height) renderer.setSize(width,height,false);
            const { position, altitudeMeters, yawDegrees, pitchDegrees } = frame.camera;
            const yaw = yawDegrees * degrees, pitch = pitchDegrees * degrees;
            const up = Math.max(.18,altitudeMeters + .15);
            camera.position.set(position.x,up,position.y);
            camera.lookAt(position.x + Math.cos(yaw) * Math.cos(pitch), up + Math.sin(pitch),
                position.y + Math.sin(yaw) * Math.cos(pitch));
            const groundSize = RENDER_RANGE * 2;
            floor.scale.set(Math.min(frame.mapWidth,groundSize),.2,Math.min(frame.mapHeight,groundSize));
            floor.position.set(Math.max(floor.scale.x/2,Math.min(frame.mapWidth-floor.scale.x/2,position.x)), -.12,
                Math.max(floor.scale.z/2,Math.min(frame.mapHeight-floor.scale.z/2,position.y)));
            grid.scale.set(groundSize,1,groundSize);
            grid.position.set(Math.floor(position.x / 6) * 6,.02,Math.floor(position.y / 6) * 6);
            const seen = new Set();
            for (const item of frame.objects) {
                const { shape, team, headingRadians } = item;
                seen.add(shape.id);
                let node = nodes.get(shape.id);
                if (node && node.team!==team) { remove(shape.id,node); node=null; }
                node ??= add(item);
                node.root.position.set(shape.position.x,shape.altitudeMeters + shape.heightMeters / 2,shape.position.y);
                if (shape.kind==="DRONE") node.root.rotation.y = -headingRadians + Math.PI/2;
                const proxy = node.root.children.find(child => child.isMesh);
                if (proxy) proxy.scale.set(shape.widthMeters,shape.heightMeters,shape.depthMeters);
            }
            for (const [id,node] of nodes) if (!seen.has(id)) remove(id,node);
            renderer.render(scene,camera);
        },
        clear() {
            for (const [id,node] of nodes) remove(id,node);
            renderer.clear();
        }
    };
}

export class DebugCameraPanel {
    constructor(request) {
        this.request = request;
        this.panel = document.querySelector("#debug-camera");
        this.canvas = this.panel.querySelector("canvas");
        this.toggle = this.panel.querySelector("#debug-video");
        this.status = this.panel.querySelector("[role=status]");
        this.controls = this.panel.querySelectorAll("[data-debug-aim],[data-debug-fly]");
        this.toggle.addEventListener("click", () => this.socket ? this.stop() : void this.start());
        for (const button of this.controls) button.addEventListener("click", () => void this.command(button));
    }

    sync(connection, enabled) {
        const next = enabled ? connection : null;
        if (next !== this.connection) this.stop();
        this.connection = next;
        this.panel.hidden = !next;
    }

    updateButtons() {
        this.toggle.textContent = this.socket ? "Остановить трансляцию" : "Начать трансляцию";
        for (const button of this.controls) button.disabled = !this.frame || this.connection?.observe || this.sending;
    }

    stop(message = "") {
        const socket = this.socket;
        this.socket = null;
        socket?.close();
        this.frame = null;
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
                this.scene.draw(frame);
                this.canvas.dataset.tick = frame.tick;
                this.status.textContent = "Высота " + frame.camera.altitudeMeters.toFixed(1) + " м";
                this.updateButtons();
            } catch {
                if (this.socket===socket) this.stop("Не удалось открыть 3D-трансляцию. Проверьте поддержку WebGL 2.");
            }
        };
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
