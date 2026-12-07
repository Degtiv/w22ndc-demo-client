const ASSETS = {
    hull: "/w22ndc-xs-hull.glb",
    battery: "/w22ndc-battery.glb"
};

const TEAM_LIGHT = {
    BLUE: "#75bdff",
    RED: "#ff7f69",
    GREEN: "#77ee96",
    AMBER: "#ffc46b"
};

export function teamColor(team) {
    return TEAM_LIGHT[team] ?? "#75dacd";
}

const assets = new Map();

export async function makeDroneAsset(three, kind, team, size) {
    if (!assets.has(kind)) {
        assets.set(kind, new three.GLTFLoader().loadAsync(ASSETS[kind]).then(({ scene }) => {
            const bounds = new three.Box3().setFromObject(scene);
            scene.position.sub(bounds.getCenter(new three.Vector3()));
            return { scene, dimensions: bounds.getSize(new three.Vector3()) };
        }));
    }
    const { scene, dimensions } = await assets.get(kind);
    const root = new three.Group();
    const model = scene.clone(true);
    const color = new three.Color(teamColor(team));
    const materials = new Map();
    function tint(material) {
        if (material?.name !== "TEAM_LIGHT") return material;
        if (!materials.has(material)) {
            const emissive = material.clone();
            emissive.color.copy(color);
            emissive.emissive.copy(color);
            emissive.emissiveIntensity = .72;
            materials.set(material, emissive);
        }
        return materials.get(material);
    }
    model.traverse(object => {
        if (object.isMesh) object.material = Array.isArray(object.material)
            ? object.material.map(tint) : tint(object.material);
    });
    root.add(model);
    root.scale.setScalar(size == null ? 1 / dimensions.length() : size / Math.max(dimensions.x,dimensions.z));
    root.userData.height = dimensions.y*root.scale.y;
    root.userData.dispose = () => materials.forEach(material => material.dispose());
    return root;
}

export function lightScene(three, scene) {
    const key = new three.DirectionalLight(0xfff6eb, 2.25);
    key.position.set(3, 5, 4);
    const rim = new three.DirectionalLight(0xc3deff, 1.05);
    rim.position.set(-4, 2, -3);
    scene.add(new three.HemisphereLight(0xf4f8ff, 0x7d91a7, 1.7), key, rim);
}

async function makeRenderer() {
    const three = await import("./drone-three.js");
    const renderer = new three.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power" });
    const scene = new three.Scene();
    lightScene(three, scene);
    const camera = new three.OrthographicCamera(-1, 1, 1, -1, .01, 20);
    const variants = new Map();
    return async (kind, team, canvas, azimuth, elevation, extent, isCurrent = () => true) => {
        const key = kind + ":" + teamColor(team);
        if (!variants.has(key)) variants.set(key,makeDroneAsset(three,kind,team));
        const root = await variants.get(key);
        if (!isCurrent()) return;
        const { width, height } = canvas;
        const aspect = width / height;
        camera.left = -extent * aspect;
        camera.right = extent * aspect;
        camera.top = extent;
        camera.bottom = -extent;
        camera.position.set(Math.sin(azimuth) * Math.cos(elevation), Math.sin(elevation),
            Math.cos(azimuth) * Math.cos(elevation)).multiplyScalar(3);
        camera.lookAt(0, 0, 0);
        camera.updateProjectionMatrix();
        if (renderer.domElement.width !== width || renderer.domElement.height !== height) {
            renderer.setSize(width, height, false);
        }
        scene.add(root);
        renderer.render(scene, camera);
        scene.remove(root);
        const context = canvas.getContext("2d");
        context.clearRect(0, 0, width, height);
        context.drawImage(renderer.domElement, 0, 0);
    };
}

export class DroneModels {
    constructor(panel, drawMap) {
        this.panel = panel;
        this.canvas = panel.querySelector("canvas");
        this.status = panel.querySelector("[role=status]");
        this.buttons = [...panel.querySelectorAll("[data-drone-model]")];
        this.icons = new Map();
        this.drawMap = drawMap;
        this.asset = null;
        this.azimuth = .73;
        this.elevation = .78;
        this.renderId = 0;
        panel.addEventListener("toggle", () => this.updateViewer());
        for (const button of this.buttons) button.addEventListener("click", () => {
            this.asset = button.dataset.droneModel;
            this.updateViewer();
        });
        this.canvas.addEventListener("keydown", event => {
            if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
            event.preventDefault();
            this.azimuth += event.key === "ArrowLeft" ? -.25 : .25;
            this.updateViewer();
        });
        this.canvas.addEventListener("pointerdown", event => {
            if (event.button !== 0 || !event.isPrimary) return;
            this.drag = { x: event.clientX, y: event.clientY };
            this.canvas.setPointerCapture(event.pointerId);
        });
        this.canvas.addEventListener("pointermove", event => {
            if (!this.drag || !this.canvas.hasPointerCapture(event.pointerId)) return;
            this.azimuth -= (event.clientX - this.drag.x) * .015;
            this.elevation = Math.max(.18, Math.min(1.48, this.elevation + (event.clientY - this.drag.y) * .012));
            this.drag = { x: event.clientX, y: event.clientY };
            this.updateViewer();
        });
    }

    renderer() {
        this.graphics ??= makeRenderer();
        return this.graphics;
    }

    update(kinds, teams = {}) {
        const signature = kinds.map(kind => kind + ":" + (teams[kind] ?? "")).join(",");
        if (signature === this.signature) return;
        this.signature = signature;
        this.teams = teams;
        this.panel.hidden = !kinds.length;
        if (!kinds.includes(this.asset)) this.asset = kinds[0] ?? null;
        for (const button of this.buttons) button.hidden = !kinds.includes(button.dataset.droneModel);
        this.updateViewer();
    }

    async updateViewer() {
        const request = ++this.renderId;
        if (!this.panel.open || !this.asset || this.panel.hidden) return;
        const asset = this.asset;
        for (const button of this.buttons) {
            button.setAttribute("aria-pressed", String(button.dataset.droneModel === asset));
        }
        try {
            const render = await this.renderer();
            if (request !== this.renderId) return;
            await render(asset, this.teams[asset], this.canvas, this.azimuth, this.elevation, .45, () => request === this.renderId);
            if (request !== this.renderId) return;
            this.canvas.dataset.asset = asset;
            this.status.textContent = "";
        } catch {
            if (request !== this.renderId) return;
            delete this.canvas.dataset.asset;
            this.canvas.getContext("2d").clearRect(0, 0, this.canvas.width, this.canvas.height);
            this.status.textContent = "Не удалось показать 3D-модель.";
        }
    }

    drawHull(context, x, y, radius, team, heading) {
        const color = teamColor(team);
        if (!this.icons.has(color)) {
            this.icons.set(color, null);
            const canvas = document.createElement("canvas");
            canvas.width = canvas.height = 96;
            void this.renderer().then(render => render("hull", team, canvas, 0, Math.PI / 2 - .025, .49))
                .then(() => {
                    this.icons.set(color, canvas);
                    this.drawMap();
                }).catch(() => {});
        }
        const icon = this.icons.get(color);
        if (!icon) return false;
        const size = radius * 2.8;
        context.save();
        context.translate(x, y);
        if (Number.isFinite(heading)) context.rotate(heading - Math.PI / 2);
        context.drawImage(icon, -size / 2, -size / 2, size, size);
        context.restore();
        return true;
    }
}
