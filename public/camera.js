export const CAMERA_MISSION = "camera-training";

export class CameraPanel {
    constructor(request, spectatorUi=false) {
        this.request = request;
        this.spectatorUi = spectatorUi;
        this.root = document.querySelector("#camera-panel");
        this.angles = document.querySelector("#camera-angles");
        this.progress = document.querySelector("#camera-progress");
        this.feedback = document.querySelector("#camera-feedback");
        this.photo = document.querySelector("#camera-photo");
        this.video = document.querySelector("#camera-video");
        this.watchPhoto=document.querySelector("#watch-photo");
        this.watchPhoto.addEventListener("click",()=>void this.run(()=>this.capture(true)));
        this.captureButton = document.querySelector("#take-photo");
        this.broadcastButton = document.querySelector("#toggle-camera-video");
        this.aimButtons = [...this.root.querySelectorAll("[data-aim]")];
        if (spectatorUi) return;
        this.aimButtons.forEach(button => button.addEventListener("click", () => {
            const [yaw, pitch] = button.dataset.aim.split(" ").map(Number);
            const angles = this.lastAim ?? this.state?.camera;
            if (!angles) return;
            const heading = ((angles.yawDegrees + yaw + 540) % 360) - 180;
            const tilt = Math.max(-80, Math.min(80, angles.pitchDegrees + pitch));
            void this.run(() => this.aim(heading, tilt));
        }));
        this.captureButton.addEventListener("click", () => void this.run(() => this.capture()));
        this.broadcastButton.addEventListener("click", () => void this.run(() => this.socket ? this.stop() : this.start()));
    }

    sync(connection, state, watching=true) {
        if (this.connection !== connection) {
            this.stop();
            this.viewerToken=null;
            this.viewerRequest=null;
            this.retryViewerAt=0;
            this.setImage(this.photo, null);
            this.lastAim = null;
            this.aimBusy = false;
            this.photoBusy = false;
            this.feedback.textContent = "";
        }
        this.connection = connection;
        this.state = state;
        if (this.lastAim && Number.isSafeInteger(state?.tick) && state.tick > this.lastAim.tick + 1) this.lastAim = null;
        if (!state?.relay || state.speedlinkLinked === false || state.phase !== "RUNNING") this.stop();
        const passive=connection?.observe || this.spectatorUi && !connection?.demo;
        this.watchLive=!!(passive && watching && state?.camera?.streaming && state.relay && state.speedlinkLinked!==false && state.phase==="RUNNING");
        if (this.watchLive && !this.socket) void this.watch(connection);
        else if (this.passiveSocket && !this.watchLive) this.stop();
        this.render();
    }

    async watch(connection) {
        if (this.viewerRequest || Date.now() < this.retryViewerAt) return;
        try {
            if (!connection.observe && !this.viewerToken) {
                if (!connection.observationCode) return;
                const {server,scenario,controller}=connection;
                this.viewerRequest = this.request("/join-code",{server,scenario,controller},"POST",
                    {roomCode:connection.observationCode,requestId:crypto.randomUUID()});
                const viewer=await this.viewerRequest;
                if (this.connection!==connection) return;
                if (viewer.role!=="OBSERVER" || viewer.gameId!==connection.id || !viewer.token) throw Error();
                this.viewerToken=viewer.token;
            }
            if (this.connection===connection && this.watchLive && !this.socket)
                this.start(connection.observe ? connection.token : this.viewerToken,true);
        } catch {
            if (this.connection===connection) {
                this.feedback.textContent="Не удалось подключиться к просмотру трансляции.";
                this.retryViewerAt=Date.now()+5000;
            }
        } finally {
            if (this.connection===connection) this.viewerRequest=null;
        }
    }

    render() {
        const camera = this.state?.camera;
        this.root.hidden = this.connection?.scenario !== CAMERA_MISSION || !camera;
        if (this.root.hidden) return;
        this.watchPhoto.hidden=!(this.connection.observe || this.spectatorUi);
        const angles = this.lastAim ?? camera;
        this.angles.textContent = this.state.relay
            ? "Курс " + Math.round(angles.yawDegrees) + "° · наклон " + Math.round(angles.pitchDegrees) + "°" : "";
        this.progress.textContent = !this.state.relay ? "Связь с камерой потеряна" : [
            camera.photoCaptured ? "Цель снята" : camera.targetInFrame ? "Цель в кадре" : "Цель вне кадра",
            "Цель в эфире " + (camera.videoTicks / camera.ticksPerSecond).toFixed(1) + " / "
                + (camera.requiredVideoTicks / camera.ticksPerSecond).toFixed(0) + " с",
            "Фото " + camera.photoCondition + "% · видео " + camera.videoCondition + "% · до " + camera.videoFps + " кадр/с"
        ].join(" · ");
        this.root.querySelector(".camera-actions").hidden = !!this.connection.observe || this.spectatorUi;
        const running = this.state.phase === "RUNNING" && !!this.state.relay && !this.connection.demo && !this.connection.observe;
        const radio = running && this.state.radioLinked !== false;
        const wave = running && this.state.speedlinkLinked !== false;
        this.aimButtons.forEach(button => { button.disabled = !radio || this.aimBusy || !camera.photoCondition && !camera.videoCondition; });
        this.captureButton.disabled = !radio || this.photoBusy || !camera.photoCondition;
        this.broadcastButton.disabled = !wave || !this.socket && !camera.videoFps;
        this.broadcastButton.textContent = this.socket ? "Остановить трансляцию" : "Начать трансляцию";
    }

    async run(operation) {
        const current = this.connection;
        try {
            await operation();
        } catch (error) {
            if (this.connection === current) this.feedback.textContent = error.message;
        }
    }

    async aim(yawDegrees, pitchDegrees) {
        const current = this.connection;
        this.aimBusy = true;
        this.render();
        try {
            await this.request("/camera-aim", current, "POST", { yawDegrees, pitchDegrees });
            if (this.connection === current) {
                this.lastAim = { yawDegrees, pitchDegrees, tick: this.state?.tick ?? 0 };
                this.feedback.textContent = "";
            }
        } finally {
            if (this.connection === current) {
                this.aimBusy = false;
                this.render();
            }
        }
    }

    async capture(readOnly=false) {
        const current = this.connection;
        this.photoBusy = true;
        this.render();
        try {
            const result = await this.request("/camera-photo", current, readOnly?"GET":"POST");
            if (this.connection !== current) return;
            if (!result) { this.feedback.textContent="Эта сторона ещё не делала снимок."; return; }
            const bytes = Uint8Array.from(atob(result.jpeg), letter => letter.charCodeAt(0));
            this.setImage(this.photo, new Blob([bytes], { type: "image/jpeg" }));
            document.querySelector("#photo-caption").textContent = result.tick ? "Снимок · тик " + result.tick : "Снимок";
            this.feedback.textContent = "Снимок получен";
        } finally {
            if (this.connection === current) {
                this.photoBusy = false;
                this.render();
            }
        }
    }

    start(token=this.connection.token, passive=false) {
        if (this.socket) return;
        const current = this.connection;
        const address = new URL("/api/v2/camera/video", current.server);
        address.protocol = address.protocol === "https:" ? "wss:" : "ws:";
        const socket = new WebSocket(address);
        this.socket = socket;
        this.passiveSocket = passive;
        this.lastFrameTick = -1;
        socket.binaryType = "arraybuffer";
        socket.addEventListener("open", () => {
            if (this.socket === socket) socket.send(JSON.stringify([current.id, token]));
        });
        socket.addEventListener("message", event => {
            if (this.socket !== socket || !(event.data instanceof ArrayBuffer) || event.data.byteLength <= 8) return;
            const header = new DataView(event.data);
            const tick = header.getUint32(0) * 0x100000000 + header.getUint32(4);
            if (!Number.isSafeInteger(tick) || tick <= this.lastFrameTick) return;
            this.lastFrameTick = tick;
            this.setImage(this.video, new Blob([event.data.slice(8)], { type: "image/jpeg" }));
            this.feedback.textContent = "";
        });
        socket.addEventListener("close", event => {
            if (this.socket !== socket) return;
            this.socket = null;
            if (passive) this.retryViewerAt=Date.now()+1500;
            this.setImage(this.video, null);
            this.feedback.textContent = event.code === 1000 ? "Трансляция завершена" : "Видеоканал недоступен";
            this.render();
        });
        this.feedback.textContent = "Подключаем видеоканал…";
        this.render();
    }

    stop() {
        const socket = this.socket;
        this.socket = null;
        this.passiveSocket=false;
        if (!socket) return;
        socket.close();
        this.setImage(this.video, null);
        this.feedback.textContent = "Трансляция остановлена";
        this.render();
    }

    setImage(image, blob) {
        const previous = image.getAttribute("src");
        if (blob) image.src = URL.createObjectURL(blob);
        else image.removeAttribute("src");
        image.parentElement.hidden = !blob;
        if (previous) URL.revokeObjectURL(previous);
    }
}

export async function playCameraMission(game, camera) {
    game.progress("Автопрохождение · подъём над препятствием");
    const relay = game.state().relay;
    if (!relay) throw new Error("Связной недоступен");
    const fly = async target => {
        const result = await game.command({ type: "GO", unitId: "relay", target });
        if (result.outcome !== "ARRIVED") throw new Error("Связной не достиг точки");
    };
    await fly({ ...relay, z: 10 });
    for (let step = 0; step < 3 && !game.state().visibleTarget; step++) {
        const point = game.state().relay;
        await fly({ x: point.x + 12, y: point.y });
    }
    const state = game.state();
    const target = state.visibleTarget;
    if (!target) throw new Error("Локатор не обнаружил учебную цель");
    const x = target.position.x - state.relay.x, y = target.position.y - state.relay.y;
    const yaw = Math.atan2(y, x) * 180 / Math.PI;
    const pitch = Math.atan2(target.altitudeMeters - state.altitudeMeters, Math.hypot(x, y)) * 180 / Math.PI;
    game.progress("Автопрохождение · снимок цели");
    await camera.aim(yaw, pitch);
    game.state();
    await camera.capture();
    game.state();
    game.progress("Автопрохождение · трансляция цели");
    camera.start();
    const deadline = Date.now() + 15000;
    while (Date.now() < deadline) {
        const phase = game.state().phase;
        if (phase === "SUCCEEDED") return;
        if (phase === "FAILED") throw new Error("Миссия провалена");
        await new Promise(resolve => setTimeout(resolve, 100));
    }
    throw new Error("Не получены пять секунд трансляции цели");
}
