import { playMission, playRecovery } from "./autoplay.js";
import { android, requestOnAndroid } from "./android-transport.js";
import { bindSteering, Speedlink } from "./speedlink.js";
import { CameraPanel, CAMERA_MISSION, playCameraMission } from "./camera.js";
import { projectLocatorView } from "./locator-view.js";

const form = document.querySelector("#connection");
const statusLabel = document.querySelector("#connection-status");
const clientVersion = document.querySelector("#client-version");
const serverVersion = document.querySelector("#server-version");
const disconnectButton = document.querySelector("#disconnect");
const canvas = document.querySelector("#map");
const context = canvas.getContext("2d");
const mapEmpty = document.querySelector("#map-empty");
const mapScale = document.querySelector("#map-scale");
const legend = document.querySelector("#legend");
const details = document.querySelector("#state-details");
const rawDetails = document.querySelector("#raw-details");
const rawState = document.querySelector("#raw-state");
const newMissionButton = document.querySelector("#new-mission");
const demoMissionButton = document.querySelector("#demo-mission");
const findRoomsButton = document.querySelector("#find-rooms");
const joinRoomButton = document.querySelector("#join-room");
const roomList = document.querySelector("#room-list");
const roomOptions = document.querySelector("#room-options");
const roomFeedback = document.querySelector("#room-feedback");
const activeRoomCode = document.querySelector("#active-room-code");
const observationCode = document.querySelector("#observation-code");
const handoffSlot = document.querySelector("#handoff-slot");
const pvpTarget = document.querySelector("#pvp-target");
const pvpTargetLabel = document.querySelector("#pvp-target-label");
const resignMatch = document.querySelector("#resign-match");
const stopDemoButton = document.querySelector("#stop-demo");
const controls = document.querySelector("#play-controls");
const controlsTitle = document.querySelector("#controls-title");
const campaignStats = document.querySelector("#campaign-stats");
const campaignResult = document.querySelector("#campaign-result");
const nextMissionButton = document.querySelector("#next-mission");
const missionOptions = [...form.elements.mission.options];
const campaignLog = new Map();
const missionGoal = document.querySelector("#mission-goal");
const moveForm = document.querySelector("#move-order");
const commandRow = document.querySelector("#command-row");
const unitLabel = document.querySelector("#unit-label");
const unit = document.querySelector("#order-unit");
const targetX = document.querySelector("#target-x");
const targetY = document.querySelector("#target-y");
const targetZ = document.querySelector("#target-z");
const altitudeLabel = document.querySelector("#altitude-label");
const altitudeButton = document.querySelector("#change-altitude");
const cancelButton = document.querySelector("#cancel-orders");
const pileControls = document.querySelector("#pile-controls");
const sourcePile = document.querySelector("#source-pile");
const assemblyParts = document.querySelector("#assembly-parts");
const stockChoices = document.querySelector("#stock-choices");
const recoveryControls = document.querySelector("#recovery-controls");
const spareChoices = document.querySelector("#spare-choices");
const repairButton = document.querySelector("#repair");
const orderButtons = [...document.querySelectorAll("[data-order]")];
const orderFeedback = document.querySelector("#order-feedback");
const scanButton = document.querySelector("#scan-locator");
const scanPanel = document.querySelector("#locator-result");
const scanSummary = document.querySelector("#locator-summary");
const scanObjects = document.querySelector("#locator-objects");
const speedlinkControls = document.querySelector("#speedlink-controls");
const speedlinkInputs = document.querySelector("#speedlink-inputs");
const startControl = document.querySelector("#speedlink-control");
const startObserve = document.querySelector("#speedlink-observe");
const closeLink = document.querySelector("#speedlink-close");
const cameraPanel = new CameraPanel(gameRequest);
const RECOVERY = "recovery";
const PVP = "artifact-hunt";
const campaignOptions = missionOptions.filter(option => option.value !== PVP);
const joinRequests = new Map();
const PvPRoles = { SCOUT:"SCOUT", COLLECTOR:"COLLECTOR" };
const PvPNames = { SCOUT:"Разведдрон", COLLECTOR:"Сборщик", FIGHTER:"Боевой дрон" };

if (android) {
    document.documentElement.classList.add("android-client");
    form.elements.server.value = localStorage.getItem("w22ndc-server") ?? "";
    form.elements.server.placeholder = "http://192.168.1.10:18080";
    form.elements.server.addEventListener("change", () => {
        localStorage.setItem("w22ndc-server", form.elements.server.value.trim());
    });
    const join = document.querySelector("#join-toggle");
    join.hidden = false;
    join.addEventListener("click", () => {
        const show = form.dataset.join !== "true";
        form.dataset.join = String(show);
        join.setAttribute("aria-expanded", String(show));
        join.textContent = show ? "Скрыть поля входа" : "Войти по ID";
    });
}

const PART_NAME = {
    HULL: "Корпус", FLIGHT_ENGINE: "Лётный двигатель", POWER_CELL: "Блок питания",
    PROCESSOR: "Процессор", LOCATOR: "Локатор", TRAINING_GUN: "Учебное орудие",
    AMMO_MAGAZINE: "Магазин с боезапасом", WAVESPEEDLINK_MODULE: "Модуль WaveSpeedlink", SCRAP: "Лом",
    PHOTO_CAMERA: "Фотомодуль", VIDEO_CAMERA: "Видеомодуль", BASIC_RADIO: "Базовый радиомодуль",
    GROUND_ENGINE: "Наземный двигатель", LEFT_TRACK: "Левая гусеница", RIGHT_TRACK: "Правая гусеница", ARTIFACT:"Артефакт"
};
const STAGE_NAME = {
    FIND_PILE: "Поиск кучи", ORDER_COLLECTOR: "Вызов сборщика", RECOVER_PARTS: "Доставка деталей",
    ASSEMBLE: "Готово к сборке", SCOUT_TARGET: "Поиск мишени", DESTROY_TARGET: "Уничтожение мишени",
    SEARCH: "Поиск дрона", DELIVER: "Ремонт", RETURN: "Возвращение", COMPLETE: "Выполнено"
};
const PHASE_NAME = { RUNNING: "Идёт", SUCCEEDED: "Выполнена", FAILED: "Провалена", WAITING:"Ожидание соперника", DRAW:"Ничья" };
const GOAL = {
    FIND_PILE: "Найдите кучу разведдроном и выполните сканирование локатором.",
    ORDER_COLLECTOR: "Вызовите сборщика на площадку у базы.",
    RECOVER_PARTS: "Подведите сборщика к куче, разверните его и доставьте нужные детали на склад.",
    ASSEMBLE: "Детали на складе. Отправьте приказ на сборку.",
    SCOUT_TARGET: "Найдите мишень разведдроном и выполните сканирование локатором.",
    DESTROY_TARGET: "Подведите боевой дрон на дистанцию выстрела по прямой видимости.",
    SEARCH: "Поднимите Связного над препятствием, чтобы обнаружить пропавший дрон.",
    DELIVER: "Подведите сборщика к дрону и замените повреждённые детали запчастями из кузова.",
    RETURN: "Отправьте восстановленный дрон к площадке возле главного центра.",
    COMPLETE: "Миссия выполнена."
};
const MARKER = {
    center: { color: "#81bbef", name: "Главный центр" },
    scout: { color: "#9fe1c6", name: "Разведдрон" },
    collector: { color: "#efa183", name: "Сборщик" },
    wagon: { color: "#efa183", name: "Буксируемая деталь" },
    built: { color: "#c6b6ff", name: "Собранный дрон" },
    target: { color: "#ff9b8c", name: "Мишень" },
    pursuer: { color: "#9fe1c6", name: "Преследователь" },
    relay: { color: "#9fe1c6", name: "Связной" },
    recovered: { color: "#c6b6ff", name: "Восстанавливаемый дрон" },
    pad: { color: "#81bbef", name: "Площадка возврата" },
    evader: { color: "#ff9b8c", name: "Цель погони" },
    pile: { color: "#edc983", name: "Видимая куча" },
    reported: { color: "#edc983", name: "Переданные координаты" },
    wall: { color: "#72898e", name: "Видимое препятствие" }
};
const EMPTY_SCENE = { markers: [], walls: [] };

let session = null;
let creation = null;
let scene = EMPTY_SCENE;
let projection = null;
let versionRequest;

async function showServerVersion() {
    versionRequest?.abort();
    const server = form.elements.server.value.trim();
    serverVersion.textContent = "—";
    if (!server || !form.elements.server.validity.valid) return;
    const controller = new AbortController();
    versionRequest = controller;
    try {
        const reply = android
            ? await requestOnAndroid("/server-version", { server, scenario: "", controller }, "GET")
            : await fetch("/server-version?" + new URLSearchParams({ server }), { signal: controller.signal, cache: "no-store" });
        const value = reply.ok ? (await reply.json()).version : null;
        if (!controller.signal.aborted && form.elements.server.value.trim() === server) {
            serverVersion.textContent = typeof value === "string" ? value : "неизвестна";
        }
    } catch {
        if (!controller.signal.aborted) serverVersion.textContent = "недоступна";
    }
}

async function showClientVersion() {
    try {
        clientVersion.textContent = android ? android.clientVersion() : (await (await fetch("/client-version")).json()).version;
    } catch {
        clientVersion.textContent = "неизвестна";
    }
}

function status(message, tone = "") {
    statusLabel.textContent = message;
    statusLabel.dataset.tone = tone;
}

function validPoint(point) {
    return !!point && Number.isFinite(point.x) && Number.isFinite(point.y);
}

function position(point) {
    return validPoint(point) ? `${point.x.toFixed(1)}, ${point.y.toFixed(1)} м` : "—";
}

function selectedFlyer(state) {
    if (state?.competitive) return competitiveActor(state);
    if (session?.scenario === "recon") return state?.drone;
    if (session?.scenario === CAMERA_MISSION) return { position: state?.relay, altitudeMeters: state?.altitudeMeters };
    if (session?.scenario === RECOVERY) return unit.value === "RELAY" ? state?.relay : null;
    if (unit.value === "COLLECTOR" || !state) return null;
    if (unit.value === "COMBAT") return state.assembledDrone;
    return { position: state.scout, altitudeMeters: state.scoutAltitudeMeters };
}

function goOrder(target) {
    return { type: "GO", unitId: selectedUnitId(session), target };
}

function selectedUnitId(current) {
    if (current?.scenario === PVP) return competitiveActor(current.latest)?.id;
    if (unit.value !== "COLLECTOR") {
        if (current?.scenario === "recon") return "scout";
        if (current?.scenario === CAMERA_MISSION) return "relay";
        if (current?.scenario === "wave-speedlink") return "pursuer";
    }
    return unit.value.toLowerCase();
}

function commandRequest(current, order) {
    if (!order) return gameRequest("/orders/" + selectedUnitId(current), current, "DELETE");
    const { unitId, ...body } = order;
    const path = ["ASSEMBLE","ASSEMBLE_COLLECTOR","DEPLOY_COLLECTOR"].includes(body.type) ? "/workshop-actions"
        : "/orders/" + (unitId ?? (body.type === "FIRE" ? "combat" : "collector"));
    return gameRequest(path, current, "POST", body);
}

function competitiveActor(state, role = PvPRoles[unit.value]) {
    return state?.arena?.units.find(item => item.role === role);
}

const DETECTION_NAME = {
    WALL: "Препятствие", PILE: "Куча", DRONE: "Дрон", TARGET: "Цель",
    CENTER: "Главный центр", WORKSHOP: "Сборочный пункт", TRAILER: "Вагон"
};

function locatorUnit(current) {
    return current?.units?.find(drone => drone.present && drone.locator && drone.id === selectedUnitId(current))
        ?? current?.units?.find(drone => drone.present && drone.locator);
}

async function scanLocator(current, unitId) {
    const scan = await gameRequest("/locator-scan/" + unitId, current, "POST");
    if (session === current) {
        scanPanel.hidden = false;
        scanSummary.textContent = `Снимок локатора · ${scan.objects.length} объектов · тик ${scan.tick}`;
        scanObjects.replaceChildren(stateRows(scan.objects.map(item => [
            `${DETECTION_NAME[item.kind] ?? item.kind} · ${item.id}`,
            position(item.position) + (item.altitudeMeters ? ` · высота ${item.altitudeMeters.toFixed(1)} м` : "")
        ])));
        current.report = scan;
        await refreshLocatorView(current);
    }
    return scan;
}

function selectedHeading(collector) {
    const target = { x: targetX.valueAsNumber, y: targetY.valueAsNumber };
    if (!collector || !validPoint(target) || target.x === collector.x && target.y === collector.y) return null;
    return Math.atan2(target.y - collector.y, target.x - collector.x);
}

function observation(state, scenario) {
    const scene = projectScene(state, scenario);
    if (!state?.objects?.length) return scene;
    return { ...scene, markers:scene.markers.map(marker => {
        const contact = state.objects.find(item => item.kind !== "WALL" && item.position.x === marker.x && item.position.y === marker.y);
        return contact ? { ...marker, width:contact.widthMeters, depth:contact.depthMeters, radius:contact.radiusMeters ?? marker.radius } : marker;
    }) };
}

function projectScene(state, scenario) {
    if (scenario === PVP) {
        const arena = state.arena;
        if (!arena) return EMPTY_SCENE;
        const markers = [{ kind:"center", ...arena.base.position }];
        for (const drone of arena.units) markers.push({ kind:drone.role === "FIGHTER" ? "built" : drone.role.toLowerCase(), ...drone.position });
        for (const enemy of state.opponents) markers.push({kind:"evader", ...enemy.position,width:enemy.widthMeters,depth:enemy.depthMeters,radius:enemy.radiusMeters,label:enemy.id.slice(5)});
        for (const pile of state.piles) markers.push({kind:"pile",...pile.position,radius:pile.radiusMeters,label:String(pile.id)});
        const walls = state.objects.filter(item => item.kind === "WALL").map(item => ({
            ...item.position,width:item.widthMeters,height:item.depthMeters,heightMeters:item.heightMeters
        }));
        return { markers,walls,bounds:{left:0,top:0,right:arena.mapWidth,bottom:arena.mapHeight} };
    }
    if (scenario === RECOVERY) {
        const markers = [["center", state.center?.position], ["pad", state.recoveryPad], ["relay", state.relay?.position],
            ["collector", state.collector?.position], ["recovered", state.recovered?.position]]
            .filter(([, point]) => validPoint(point)).map(([kind, point]) => ({ kind, ...point }));
        for (const drop of state.droppedParts) markers.push({ kind: "pile", ...drop.position, radius: drop.radiusMeters });
        return { markers, walls: state.visibleWalls ?? [] };
    }
    if (scenario === "wave-speedlink" || scenario === CAMERA_MISSION) {
        const camera = scenario === CAMERA_MISSION;
        const markers = [["center", state.center?.position], [camera ? "relay" : "pursuer", camera ? state.relay : state.pursuer],
            [camera ? "target" : "evader", state.visibleTarget?.position], ["collector", state.collector]]
            .filter(([, point]) => validPoint(point)).map(([kind, point]) => ({ kind, ...point }));
        const mark = markers.find(item => item.kind === "target" || item.kind === "evader");
        if (mark && state.visibleTarget) Object.assign(mark, {width:state.visibleTarget.widthMeters,
            depth:state.visibleTarget.depthMeters,radius:state.visibleTarget.radiusMeters});
        return { markers, walls: state.visibleWalls ?? [] };
    }
    const assembly = scenario !== "recon";
    const reported = assembly ? state.reportedPile : state.reportedParts;
    const visible = assembly ? state.visiblePile : state.drone?.visibleParts;
    const center = assembly ? state.workshop?.position : state.center?.position;
    const scout = assembly ? state.scout : state.drone?.position;
    const markers = [
        ["center", center], ["scout", scout], ["collector", state.collector],
        ["built", assembly ? state.assembledDrone?.position : null],
        ["reported", (assembly ? !state.piles.some(pile => pile.id === state.reportedPileId) : !visible)
            ? reported : null]
    ].filter(([, point]) => validPoint(point)).map(([kind, point]) => ({ kind, ...point }));
    if (assembly) {
        for (const pile of state.piles) {
            markers.push({ kind: "pile", ...pile.position, radius: pile.radiusMeters, label: String(pile.id) });
        }
        for (const wagon of state.wagons) {
            markers.push({ kind: "wagon", ...wagon.position, radius: wagon.radiusMeters });
        }
        if (state.range?.target) {
            const { position, radiusMeters, integrity } = state.range.target;
            markers.push({ kind: "target", ...position, radius: radiusMeters, outline: integrity === 0 });
        }
    } else if (validPoint(visible)) {
        markers.push({ kind: "pile", ...visible, radius: state.drone?.visiblePartsRadiusMeters });
    }
    const walls = state.visibleWalls.filter(
        wall => validPoint(wall) && Number.isFinite(wall.width) && Number.isFinite(wall.height)
    );
    return { markers, walls, collectorHeading: assembly ? state.collectorHeadingRadians : null };
}

function drawMap() {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height) return;
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.fillStyle = "#081827";
    context.fillRect(0, 0, width, height);

    const extents = scene.markers.map(({ x, y, radius = 0 }) => ({
        left: x - radius, right: x + radius, top: y - radius, bottom: y + radius
    }));
    for (const wall of scene.walls) {
        extents.push({
            left: wall.x - wall.width / 2, right: wall.x + wall.width / 2,
            top: wall.y - wall.height / 2, bottom: wall.y + wall.height / 2
        });
    }
    if (scene.bounds) extents.push(scene.bounds);
    mapEmpty.hidden = extents.length !== 0;
    if (!extents.length) {
        projection = null;
        mapScale.textContent = "Координаты в метрах";
        return;
    }

    const left = Math.min(...extents.map(item => item.left));
    const right = Math.max(...extents.map(item => item.right));
    const top = Math.min(...extents.map(item => item.top));
    const bottom = Math.max(...extents.map(item => item.bottom));
    const scale = Math.min(Math.max(1, width - 80) / Math.max(25, right - left),
        Math.max(1, height - 80) / Math.max(25, bottom - top));
    const minX = (left + right) / 2 - width / (2 * scale);
    const minY = (top + bottom) / 2 - height / (2 * scale);
    projection = { minX, minY, scale };
    const xAt = x => (x - minX) * scale;
    const yAt = y => (y - minY) * scale;
    const target = 66 / scale;
    const magnitude = 10 ** Math.floor(Math.log10(target));
    const grid = [1, 2, 5, 10].find(step => step * magnitude >= target) * magnitude;
    mapScale.textContent = `${grid} м на клетку`;
    context.strokeStyle = "#254361";
    context.fillStyle = "#97b8d5";
    context.font = "11px Consolas, monospace";
    context.lineWidth = 1;
    context.beginPath();
    for (let x = Math.ceil(minX / grid) * grid; xAt(x) < width; x += grid) {
        context.moveTo(xAt(x), 0);
        context.lineTo(xAt(x), height);
        context.fillText(x.toFixed(0), xAt(x) + 4, 14);
    }
    for (let y = Math.ceil(minY / grid) * grid; yAt(y) < height; y += grid) {
        context.moveTo(0, yAt(y));
        context.lineTo(width, yAt(y));
        if (yAt(y) > 24) context.fillText(y.toFixed(0), 8, yAt(y) - 4);
    }
    context.stroke();

    for (const wall of scene.walls) {
        context.fillStyle = MARKER.wall.color;
        context.fillRect(xAt(wall.x - wall.width / 2), yAt(wall.y - wall.height / 2),
            wall.width * scale, wall.height * scale);
        if (Number.isFinite(wall.heightMeters)) {
            context.fillStyle = "#edf5f1";
            const label = `${wall.heightMeters} м`;
            context.fillText(label, xAt(wall.x) - context.measureText(label).width / 2, yAt(wall.y) + 4);
        }
    }
    const collector = scene.markers.find(marker => marker.kind === "collector");
    const wagons = scene.markers.filter(marker => marker.kind === "wagon");
    if (collector && wagons.length) {
        context.beginPath();
        context.moveTo(xAt(collector.x), yAt(collector.y));
        for (const wagon of wagons) context.lineTo(xAt(wagon.x), yAt(wagon.y));
        context.strokeStyle = MARKER.wagon.color;
        context.lineWidth = 2;
        context.stroke();
    }
    for (const marker of scene.markers) {
        const x = xAt(marker.x);
        const y = yAt(marker.y);
        context.beginPath();
        const radius = marker.radius ? Math.max(2, marker.radius * scale) : marker.kind === "center" ? 7 : 6;
        if (!marker.radius && marker.width && marker.depth) {
            const w = marker.width * scale, h = marker.depth * scale;
            context.rect(x - w / 2, y - h / 2, w, h);
        } else context.arc(x, y, radius, 0, Math.PI * 2);
        context.fillStyle = MARKER[marker.kind].color;
        if (marker.kind === "reported" || marker.outline) {
            context.strokeStyle = context.fillStyle;
            context.lineWidth = 2;
            context.stroke();
        } else {
            context.fill();
        }
        if (marker.label) context.fillText(marker.label, x + radius + 4, y - radius);
    }
    if (collector && Number.isFinite(scene.collectorHeading)) {
        const x = xAt(collector.x);
        const y = yAt(collector.y);
        const angle = scene.collectorHeading;
        const tipX = x + 20 * Math.cos(angle);
        const tipY = y + 20 * Math.sin(angle);
        context.beginPath();
        context.moveTo(x, y);
        context.lineTo(tipX, tipY);
        for (const turn of [-.55, .55]) {
            context.moveTo(tipX, tipY);
            context.lineTo(tipX - 6 * Math.cos(angle + turn), tipY - 6 * Math.sin(angle + turn));
        }
        context.strokeStyle = MARKER.collector.color;
        context.lineWidth = 2;
        context.stroke();
    }
}

function text(tag, value, className) {
    const element = document.createElement(tag);
    element.textContent = value;
    if (className) element.className = className;
    return element;
}

function renderLegend() {
    const keys = new Set(scene.markers.map(marker => marker.kind));
    if (scene.walls.length) keys.add("wall");
    const items = [...keys].map(key => {
        const item = document.createElement("li");
        item.append(text("i", "", `key-${key}${key === "reported" ? "" : " filled"}`), MARKER[key].name);
        return item;
    });
    legend.replaceChildren(...items);
}

function stateRows(rows) {
    const list = document.createElement("dl");
    list.className = "state-list";
    for (const [key, value] of rows) {
        const row = document.createElement("div");
        row.className = "state-row";
        row.append(text("dt", key), text("dd", value));
        list.append(row);
    }
    return list;
}

function orderName(order) {
    if (!order) return "—";
    const command = order.command ?? order;
    return `№ ${order.id} · ${command.type ?? (command.target ? "GO" : "REPAIR")}`;
}

function partNames(parts = []) {
    return parts.map(part => `${PART_NAME[part.type] ?? part.type} ${part.condition}%`).join(", ") || "—";
}

function partDetail(part) {
    const dimensions = part.dimensions;
    const size = dimensions ? ` · ${dimensions.lengthMeters.toFixed(2)} × ${dimensions.widthMeters.toFixed(2)} × ${dimensions.heightMeters.toFixed(2)} м` : "";
    return `${partNames([part])} · ${part.massKg.toFixed(2)} кг${size}`;
}

function powerRows(systems, parts = systems?.parts) {
    if (!systems) return [];
    const charge = systems.batteries.reduce((sum, battery) => sum + battery.chargeWh, 0);
    const capacity = systems.batteries.reduce((sum, battery) => sum + battery.capacityWh, 0);
    const service = systems.serviceDue ? "Требуется обслуживание" : `${(systems.remainingServiceHours * 60).toFixed(1)} мин`;
    const rows = [
        ["Аккумуляторы", `${charge.toFixed(0)} / ${capacity.toFixed(0)} Вт·ч${systems.charging ? " · зарядка" : ""}`],
        ["Расход", `${systems.powerWatts.toFixed(0)} Вт`],
        ["Запас в висении", `${systems.estimatedHoverMinutes.toFixed(1)} мин`],
        ["Наработка двигателя", `${systems.motorHours.toFixed(3)} моточаса`],
        ["До обслуживания", service]
    ];
    if (parts?.length) rows.push(["Детали", partNames(parts)]);
    const offline = systems.parts?.filter(part => systems.interruptedPartIds?.includes(part.id));
    if (offline?.length) rows.push(["Временный отказ", partNames(offline)]);
    return rows;
}

function updatePartChoices(container, parts, defaultChecked = false) {
    const signature = parts.map(part => `${part.id}:${part.condition}`).join(",");
    if (signature === container.dataset.signature) return;
    const previous = new Map([...container.querySelectorAll("input")].map(input => [input.value, input.checked]));
    container.replaceChildren(...parts.map(part => {
        const label = document.createElement("label");
        const input = document.createElement("input");
        input.type = "checkbox";
        input.value = part.id;
        input.checked = previous.get(part.id) ?? defaultChecked;
        label.append(input, document.createTextNode(`${part.id} · ${partDetail(part)}`));
        return label;
    }));
    container.dataset.signature = signature;
}

function renderState(state, scenario) {
    scene = state ? observation(state, scenario) : EMPTY_SCENE;
    renderLegend();
    drawMap();
    rawDetails.hidden = !state;
    rawState.textContent = state ? JSON.stringify(session?.wire, null, 2) : "";
    if (!state) {
        details.replaceChildren(text("p", "Состояние появится после подключения.", "notice"));
        return;
    }

    if (scenario === PVP) {
        const team = state.competitive.team === "BLUE" ? "Синяя" : "Красная";
        const clock = state.arena && Math.ceil(state.arena.remainingTicks/60);
        details.replaceChildren(stateRows([
            ["Команда",team],["Матч",competitiveStatus(state)],
            ["До конца",clock == null ? "—" : `${Math.floor(clock/60)}:${String(clock%60).padStart(2,"0")}`],
            ["ID комнаты",state.competitive.gameId]
        ]));
        if (state.arena) {
            const collector = competitiveActor(state,"COLLECTOR");
            const rows = state.arena.units.map(drone => [PvPNames[drone.role], `${position(drone.position)} · прочность ${drone.health}/3${
                drone.rounds == null ? "" : ` · боезапас ${drone.rounds}`}`]);
            rows.push(["В захвате",collector?.heldPart ? partNames([collector.heldPart]) : "—"],["В кузове",partNames(collector?.cargo)]);
            for (const pile of state.piles) rows.push([`Куча № ${pile.id}`,`${pile.count} шт.${pile.inspectedTop ? ` · ${partNames([pile.inspectedTop])}` : ""}`]);
            details.append(stateRows(rows));
        }
        return;
    }
    if (scenario === RECOVERY) {
        const groundRows = ground => ground ? [
            ["Координаты", position(ground.position)],
            ["Масса", `${ground.systems.massKg.toFixed(1)} кг`],
            ["Масса груза", `${ground.systems.cargoMassKg.toFixed(1)} кг`],
            ["Заряд", `${ground.systems.chargeWh.toFixed(1)} / ${ground.systems.capacityWh.toFixed(1)} Вт·ч`],
            ["Предельная скорость", `${ground.systems.maxSpeedMps.toFixed(1)} м/с`],
            ["Готовность к движению", ground.systems.mobile ? "Готов" : "Обездвижен"],
            ["Детали", partNames(ground.systems.parts)]
        ] : [["Координаты", "—"]];
        details.replaceChildren(stateRows([
            ["Миссия", PHASE_NAME[state.phase]], ["Тик", state.tick], ["Этап", STAGE_NAME[state.stage]],
            ["Связной", position(state.relay?.position)], ["Площадка возврата", position(state.recoveryPad)],
            ["Высота", state.relay ? `${state.relay.altitudeMeters.toFixed(1)} м` : "—"],
            ["Базовое радио", state.relay?.radioLinked ? "На связи" : "Вне связи"],
            ["WaveSpeedlink", state.relay?.speedlinkLinked ? "На связи" : "Вне связи"],
            ["Ремонт", state.canRepair ? "Сборщик на месте" : "—"],
            ["Текущий приказ", orderName(state.active)], ["В очереди", state.pendingCount],
            ["Последний результат", state.lastOutcome ? `№ ${state.lastOutcome.orderId} · ${state.lastOutcome.outcome}` : "—"],
            ["Снятые детали на земле", partNames(state.droppedParts.flatMap(drop => drop.parts))]
        ]));
        details.append(text("h3", "Сборщик"), stateRows(groundRows(state.collector)));
        if (state.recovered) details.append(text("h3", "Восстанавливаемый дрон"), stateRows(groundRows(state.recovered)));
        return;
    }

    if (scenario === "wave-speedlink" || scenario === CAMERA_MISSION) {
        const camera = scenario === CAMERA_MISSION;
        const aircraft = camera ? state.relay : state.pursuer;
        details.replaceChildren(stateRows([
            ["Миссия", PHASE_NAME[state.phase]], ["Тик", state.tick],
            [camera ? "Связной" : "Преследователь", position(aircraft)],
            ["Высота", Number.isFinite(state.altitudeMeters) && aircraft ? `${state.altitudeMeters.toFixed(1)} м` : "—"],
            ["Цель", position(state.visibleTarget?.position)],
            ...(!camera ? [["Захват", `${state.captureTicks ?? 0} / ${state.requiredTicks} тиков`]] : []), ...powerRows(state.systems)
        ]));
        return;
    }

    const assembly = scenario !== "recon";
    const actor = assembly ? state : state.drone;
    const center = assembly ? state.workshop : state.center;
    const observed = assembly ? state.visiblePile : state.drone?.visibleParts;
    const reported = assembly ? state.reportedPile : state.reportedParts;
    const rows = [
        ["Миссия", PHASE_NAME[state.phase] ?? state.phase], ["Тик", state.tick],
        ["Главный центр", state.centerOnline ? "На связи" : "Связь потеряна"],
        ["Радиус связи", center ? `${center.radioRadius} м` : "—"]
    ];
    if (assembly) {
        rows.push(["Этап", STAGE_NAME[state.stage] ?? state.stage],
            ["Разведдрон", position(state.scout)], ["Сборщик", position(state.collector)]);
        if (Number.isFinite(state.scoutAltitudeMeters)) rows.push(["Высота разведдрона", `${state.scoutAltitudeMeters.toFixed(1)} м`]);
    } else {
        rows.push(["Разведдрон", state.droneLinked ? position(state.drone?.position) : "Вне связи"],
            ["Видимые препятствия", state.drone?.visibleWalls.length ?? "—"]);
        if (Number.isFinite(state.drone?.altitudeMeters)) rows.push(["Высота", `${state.drone.altitudeMeters.toFixed(1)} м`]);
        rows.push(...powerRows(state.drone?.systems));
    }
    rows.push(["Куча в поле зрения", position(observed)], ["Передано центру", position(reported)],
        ["Текущий приказ", orderName(actor?.active)], ["В очереди", actor?.pendingCount ?? "—"],
        ["Последний результат", actor?.lastOutcome ? `№ ${actor.lastOutcome.orderId} · ${actor.lastOutcome.outcome}` : "—"]);
    details.replaceChildren(stateRows(rows));

    if (assembly) {
        const cargoRows = [
            ["В захвате", state.heldPart ? partDetail(state.heldPart) : "—"],
            ["Кузов", `${state.cargoAreaM2.toFixed(2)} / ${state.cargoCapacityM2} м²`], ["Груз", partNames(state.cargo)],
            ["Масса в кузове", `${state.cargoMassKg.toFixed(1)} кг`],
            ["Буксир", `${state.wagons.length} шт. · ${state.towMassKg.toFixed(1)} кг`],
            ["На буксире", partNames(state.wagons.map(wagon => wagon.part))],
            ["Макс. скорость", state.collector ? `${state.collectorMaxSpeedMps.toFixed(1)} м/с` : "—"],
            ["Склад", partNames(state.stock)], ["Не хватает", state.missing.map(part => PART_NAME[part] ?? part).join(", ") || "—"]
        ];
        details.append(text("h3", "Сборочный пункт"), stateRows(cargoRows));
        if (state.scoutSystems) details.append(text("h3", "Разведдрон"), stateRows(powerRows(state.scoutSystems)));
        if (state.piles.length) {
            details.append(text("h3", "Видимые кучи"), stateRows(state.piles.map(pile => [
                `Куча № ${pile.id}${pile.count == null ? "" : ` · ${pile.count} шт.`}`,
                `${position(pile.position)} · радиус ${pile.radiusMeters.toFixed(2)} м${pile.inspectedTop
                    ? ` · сверху ${partDetail(pile.inspectedTop)}` : ""}`
            ])));
        }
        if (state.assembledDrone) {
            const drone = state.assembledDrone;
            const droneRows = [
                ["Позиция", position(drone.position)], ["Масса", `${drone.build.massKg} кг`],
                ["Подъёмная сила", `${drone.build.liftNewtons} Н`]
            ];
            if (Number.isFinite(drone.altitudeMeters)) droneRows.push(["Высота", `${drone.altitudeMeters.toFixed(1)} м`]);
            if (Number.isFinite(drone.build.mountAreaM2)) droneRows.push(
                ["Площадь креплений", `${drone.build.usedMountAreaM2.toFixed(2)} / ${drone.build.mountAreaM2.toFixed(2)} м²`]
            );
            if (drone.systems) droneRows.push(...powerRows(drone.systems, drone.build.parts));
            else droneRows.push(["Детали", partNames(drone.build.parts)]);
            details.append(text("h3", "Собранный дрон"), stateRows(droneRows));
        }
        if (state.range) {
            const { target, targetInSight, weapon } = state.range;
            const rows = [["Мишень", target ? position(target.position)
                : targetInSight ? "В поле зрения разведдрона" : "Поиск"]];
            if (target) {
                rows.push(["Прочность", `${target.integrity} / ${target.maxIntegrity}`]);
                if (target.parts) rows.push(["Детали мишени", partNames(target.parts)]);
            }
            if (weapon) {
                rows.push(["Боезапас", weapon.rounds], ["Дальность выстрела", `${weapon.rangeMeters} м`],
                    ["Текущая масса", `${weapon.droneMassKg.toFixed(1)} кг`]);
            }
            details.append(text("h3", "Полигон"), stateRows(rows));
        }
    }
}

function endPolling() {
    if (session) {
        const current = session;
        session = null;
        clearTimeout(current.timer);
        current.controller.abort();
        releaseSpeedlink(current);
        cameraPanel.sync(null, null);
    }
}

function feedback(message, tone = "") {
    orderFeedback.textContent = message;
    orderFeedback.dataset.tone = tone;
}

function updatePileChoices(piles) {
    const choices = piles.map(pile => String(pile.id));
    if (choices.join(",") === [...sourcePile.options].map(option => option.value).join(",")) return;
    const previous = sourcePile.value;
    sourcePile.replaceChildren(...choices.map(value => new Option(`Куча № ${value}`, value)));
    if (choices.includes(previous)) sourcePile.value = previous;
}

function updateCampaign(current, state) {
    if (state?.competitive) state = null;
    campaignStats.closest("section").hidden = !state;
    nextMissionButton.hidden = true;
    if (!state) return;
    const key = "w22ndc-campaign:" + new URL(current.server).origin;
    if (!campaignLog.has(key)) {
        let saved = {};
        try {
            const data = JSON.parse(localStorage.getItem(key));
            if (data && typeof data === "object" && !Array.isArray(data)) saved = data;
        } catch { /* Stats still work in memory. */ }
        campaignLog.set(key, saved);
    }
    const log = campaignLog.get(key);
    const finished = state.phase === "SUCCEEDED" || state.phase === "FAILED";
    const attempt = current.id + ":" + current.scenario;
    if (finished && !Object.hasOwn(log, attempt) && log[current.id]?.mission !== current.scenario) {
        log[attempt] = {mission:current.scenario, phase:state.phase};
        try { localStorage.setItem(key,JSON.stringify(log)); } catch { /* Stats still work in memory. */ }
    }
    const results = Object.values(log);
    const wins = new Set(results.filter(r => r?.phase === "SUCCEEDED").map(r => r.mission));
    const losses = results.filter(r => r?.phase === "FAILED").length;
    const index = campaignOptions.findIndex(opt => opt.value === current.scenario);
    const next = campaignOptions[index + 1];
    const summary = [
        ["Текущая миссия", index + 1 + " / " + campaignOptions.length],
        ["Пройдено", wins.size + " / " + campaignOptions.length],
        ["Неудачных попыток", losses]
    ];
    const signature = JSON.stringify(summary);
    if (campaignStats.dataset.signature !== signature) {
        campaignStats.dataset.signature = signature;
        campaignStats.replaceChildren(...summary.map(([label, value]) => {
            const cell = document.createElement("div");
            cell.append(text("dt", label), text("dd", String(value)));
            return cell;
        }));
    }
    nextMissionButton.hidden = !next || state.phase !== "SUCCEEDED" || current.observe;
    nextMissionButton.disabled = !!creation;
    nextMissionButton.textContent = next ? "Далее · " + next.textContent : "";
    campaignResult.textContent = finished ? current.observe && state.phase === "SUCCEEDED" && next
        ? "Миссия выполнена. Для продолжения подключитесь к следующей игре по её ID."
        : state.phase === "SUCCEEDED" && !next ? "Последняя миссия выполнена." : PHASE_NAME[state.phase] : "";
}

function updateControls() {
    const state = session?.latest;
    const pvp = form.elements.mission.value === PVP;
    demoMissionButton.hidden = pvp;
    newMissionButton.textContent = pvp ? "Создать комнату PvP" : "Новая миссия";
    findRoomsButton.hidden = !pvp;
    activeRoomCode.hidden = !session?.roomCode;
    activeRoomCode.textContent = session?.roomCode ? "Ключ игрока · " + session.roomCode : "";
    observationCode.hidden = !session?.observationCode;
    observationCode.textContent = session?.observationCode ? "Ключ наблюдателя · " + session.observationCode : "";
    handoffSlot.hidden = !session?.roomCode || session.observe || session.scenario === PVP;
    handoffSlot.disabled = !!session?.sending;
    findRoomsButton.disabled = joinRoomButton.disabled = !!creation;
    if (!pvp) roomList.hidden = true;
    if (session?.scenario === PVP) {
        updateCompetitiveControls(state);
        return;
    }
    pvpTargetLabel.hidden = resignMatch.hidden = true;
    const pursuit = session?.scenario === "wave-speedlink";
    const camera = session?.scenario === CAMERA_MISSION;
    const recovery = session?.scenario === RECOVERY;
    const assembly = !!session && session.scenario !== "recon" && !pursuit && !camera && !recovery;
    const range = session?.scenario === "training-range";
    const actor = assembly || camera || recovery ? state : state?.drone;
    const running = state?.phase === "RUNNING" && state.centerOnline;
    const showCommands = running && !session.demo && !session.observe;
    const piloting = (camera || recovery) && session.speedlink?.control;
    const optionEnabled = {
        SCOUT: assembly, COLLECTOR: (assembly || recovery) && !!state?.collector,
        COMBAT: range && !!state?.assembledDrone, RELAY: recovery && !piloting && !!state?.relay?.radioLinked,
        RECOVERED: recovery && state?.stage === "RETURN"
    };
    for (const option of unit.options) {
        option.hidden = option.value === "SCOUT" ? !assembly : option.value === "COLLECTOR" ? !assembly && !recovery
            : option.value === "COMBAT" ? !range : !recovery;
        option.disabled = !optionEnabled[option.value];
    }
    optionEnabled.SCOUT = !recovery && !camera && !pursuit && (assembly ? !!state?.scout : !!state?.droneLinked);
    optionEnabled.COLLECTOR = !!state?.collector;
    optionEnabled.RELAY = camera ? !piloting && !!state?.relay && state.radioLinked !== false : optionEnabled.RELAY;
    for (const option of unit.options) {
        if (["SCOUT","RELAY","COLLECTOR"].includes(option.value)) {
            option.hidden = option.value === "RELAY" ? !recovery && !camera : option.value === "SCOUT" ? recovery || camera || pursuit : false;
            option.disabled = !optionEnabled[option.value];
        }
    }
    if (state && !optionEnabled[unit.value]) unit.value = Object.keys(optionEnabled).find(key => optionEnabled[key]) ?? "SCOUT";
    const canSend = showCommands && !session.sending;
    const detector = locatorUnit(session);
    scanButton.hidden = !showCommands || !detector;
    scanButton.disabled = !canSend || !!session?.scanning;
    const manual = canSend && optionEnabled[unit.value];
    const piles = assembly ? state?.piles ?? [] : [];
    controls.hidden = !state;
    controlsTitle.textContent = session?.observe ? "Наблюдение за миссией" : "Управление миссией";
    stopDemoButton.hidden = !session?.demo;
    unitLabel.hidden = moveForm.hidden;
    moveForm.hidden = !showCommands || pursuit || camera && piloting;
    commandRow.hidden = moveForm.hidden;
    pileControls.hidden = !showCommands || !piles.length;
    assemblyParts.hidden = !manual || !assembly || !state?.stock?.length;
    if (!assemblyParts.hidden) updatePartChoices(stockChoices, state.stock);
    recoveryControls.hidden = !showCommands || !recovery || !state?.spares?.length || !state.recovered;
    if (!recoveryControls.hidden) updatePartChoices(spareChoices, state.spares, true);
    repairButton.disabled = !canSend || !state?.canRepair || !spareChoices.querySelector("input:checked");
    disconnectButton.disabled = !session && !creation;
    newMissionButton.disabled = demoMissionButton.disabled = !!creation;
    canvas.dataset.target = String(!!manual);
    for (const element of moveForm.elements) element.disabled = !manual;
    unit.disabled = !canSend;
    const flyer = selectedFlyer(state);
    const altitudeLimit = assembly || camera || recovery ? state?.maxAltitudeMeters : state?.drone?.maxAltitudeMeters;
    const canFly = validPoint(flyer?.position) && Number.isFinite(flyer.altitudeMeters) && Number.isFinite(altitudeLimit);
    altitudeLabel.hidden = altitudeButton.hidden = !canFly;
    targetZ.disabled = !manual || !canFly;
    if (canFly) targetZ.max = altitudeLimit;
    altitudeButton.disabled = targetZ.disabled || !Number.isFinite(targetZ.valueAsNumber) || !targetZ.checkValidity();
    cancelButton.disabled = !(recovery ? canSend : manual) || !(actor?.active || actor?.pendingCount);
    speedlinkControls.hidden = !pursuit && !camera && !recovery || !running;
    speedlinkInputs.hidden = !!session?.demo || !session?.speedlink?.control || !session.speedlink.stream;
    startControl.hidden = !!session?.observe;
    startControl.disabled = startObserve.disabled = !!(session?.demo || session?.speedlinkOpening
        || recovery && !state?.relay?.speedlinkLinked || camera && state?.speedlinkLinked === false);
    closeLink.disabled = !session?.speedlink;
    cameraPanel.sync(session, state);
    if (!state) return;

    missionGoal.textContent = state.phase === "FAILED" ? "Связь с главным центром потеряна."
        : pursuit ? (state.phase === "SUCCEEDED" ? "Цель догнали."
            : session.observe ? "Захват засчитывается после полусекунды в пределах 2 м от цели."
                : "Держитесь в 2 м от цели полсекунды. Управление стрелками или WASD, высота Q и E.")
        : camera ? state.phase === "SUCCEEDED" ? "Снимок и трансляция цели приняты."
            : "Поднимите Связного над стеной. Наведите камеру на оранжевую цель, сделайте снимок и держите её в эфире 5 секунд."
        : recovery ? GOAL[state.stage]
        : assembly ? ((GOAL[state.stage] ?? "") + (session?.scenario === "part-condition" && running
            ? ` Для сборки нужны детали в состоянии от ${state.requiredPartCondition}%.` : ""))
        : state.phase === "SUCCEEDED" ? "Куча обнаружена сканированием."
            : "Подлетите ближе к куче и получите снимок локатора.";
    updatePileChoices(piles);
    sourcePile.disabled = !manual;
    const selected = piles.find(pile => String(pile.id) === sourcePile.value);
    const held = state.heldPart;
    const eligible = {
        FIRE: state.range?.weapon?.rounds && state.range.target?.integrity,
        DEPLOY_COLLECTOR: !state.collector,
        TURN: selectedHeading(state.collector) !== null,
        FACE_PILE: state.reportedPile && selected?.canReach,
        UNLOAD: state.cargo?.length || state.wagons?.length,
        DETACH: state.wagons?.length,
        ASSEMBLE_COLLECTOR: !!state.collector && !!state.stock?.length,
        ASSEMBLE: !state.assembledDrone && state.missing?.length === 0,
        INSPECT: selected?.canInteract,
        TAKE: selected?.canInteract && !held,
        PUT_CARGO: held && !held.towOnly && state.cargoAreaM2 + held.areaM2 <= state.cargoCapacityM2 + 1e-9,
        PUT_GROUND: held,
        HITCH: held
    };
    for (const button of orderButtons) {
        button.hidden = camera || recovery || button.hasAttribute("data-assembly") && !assembly
            || button.hasAttribute("data-range") && !range;
        button.disabled = !manual || !eligible[button.dataset.order];
    }
}

function competitiveStatus(state) {
    if (state.phase === "SUCCEEDED") return "Победа";
    if (state.phase === "FAILED") return state.competitive.winner ? "Поражение" : "Комната закрыта";
    return PHASE_NAME[state.phase];
}

function updateCompetitiveControls(state) {
    const running = state?.phase === "RUNNING";
    const control = running && !session.observe && !session.sending;
    const collector = competitiveActor(state,"COLLECTOR");
    const usable = [...unit.options].filter(option => Object.hasOwn(PvPRoles,option.value));
    for (const option of unit.options) {
        option.hidden = !usable.includes(option);
        option.disabled = !competitiveActor(state,PvPRoles[option.value]);
    }
    if (!competitiveActor(state)) unit.value = usable.find(option => !option.disabled)?.value ?? "SCOUT";
    const actor = competitiveActor(state);
    const actorOrders = actor?.orders ?? [];
    const isCollector = actor?.role === "COLLECTOR";
    const isFighter = actorOrders.includes("FIRE");
    controls.hidden = !state;
    controlsTitle.textContent = session.observe ? "Наблюдение за матчем" : "Поиск артефакта";
    stopDemoButton.hidden = speedlinkControls.hidden = speedlinkInputs.hidden = true;
    repairButton.disabled = true;
    assemblyParts.hidden = recoveryControls.hidden = true;
    moveForm.hidden = commandRow.hidden = !running || session.observe;
    unitLabel.hidden = moveForm.hidden;
    unit.disabled = !control;
    canvas.dataset.target = String(!!(control && actor?.orders.includes("GO")));
    for (const element of moveForm.elements) if (element !== unit) element.disabled = !control || !actor;
    const canFly = Number.isFinite(actor?.altitudeMeters);
    altitudeButton.hidden = altitudeLabel.hidden = !canFly;
    targetZ.disabled = !control || !canFly;
    if (canFly) targetZ.max = state.arena.maxAltitudeMeters;
    altitudeButton.disabled = targetZ.disabled || !Number.isFinite(targetZ.valueAsNumber) || !targetZ.checkValidity();
    disconnectButton.disabled = false;
    newMissionButton.disabled = !!creation;
    cancelButton.disabled = !control || actor?.activeOrderId == null;
    scanButton.hidden = !running || session.observe || !locatorUnit(session);
    scanButton.disabled = !control || !!session.scanning;
    cameraPanel.sync(session, null);
    resignMatch.hidden = !state || session.observe || !["WAITING","RUNNING"].includes(state.phase);
    resignMatch.textContent = state?.phase === "WAITING" ? "Закрыть комнату" : "Сдаться";
    resignMatch.disabled = !!session.sending;
    if (!state) return;
    missionGoal.textContent = state.phase === "WAITING" ? "Передайте сопернику ID комнаты. Матч начнётся, когда он займёт второе место."
        : running ? "Найдите артефакт в одной из куч, положите в кузов и разгрузите сборщика у своей базы."
        : competitiveStatus(state);
    updatePileChoices(state.piles);
    pileControls.hidden = !control || !isCollector || !state.piles.length;
    sourcePile.disabled = !control || !isCollector;
    const pile = state.piles.find(item => String(item.id) === sourcePile.value);
    const targetIds = state.opponents.map(enemy => enemy.id.slice(5));
    if (targetIds.join(",") !== [...pvpTarget.options].map(option => option.value).join(",")) {
        const previous = pvpTarget.value;
        pvpTarget.replaceChildren(...targetIds.map(id => new Option(id,id)));
        if (targetIds.includes(previous)) pvpTarget.value = previous;
    }
    pvpTargetLabel.hidden = !isFighter || !running || session.observe;
    pvpTarget.disabled = !control;
    const eligible = {
        FIRE: actor?.rounds > 0 && !!pvpTarget.value, FACE_PILE: pile?.canReach, INSPECT: pile?.canInteract,
        TAKE: pile?.canInteract && !collector?.heldPart, PUT_CARGO: collector?.heldPart, PUT_GROUND: collector?.heldPart,
        TURN: selectedHeading(collector?.position) !== null, UNLOAD: collector?.cargo.length
    };
    for (const button of orderButtons) {
        button.hidden = session.observe || !actorOrders.includes(button.dataset.order);
        button.disabled = !control || !eligible[button.dataset.order];
    }
}

function failMessage(code, reason) {
    if (reason === "NO_LINK") return "Дрон вне зоны связи";
    if (reason === "MISSION_ENDED") return "Миссия уже завершена";
    if (reason === "ORDER_QUEUE_FULL" || reason === "INBOX_FULL") return "Очередь приказов заполнена";
    if (reason === "INVALID_ORDER") return "Сервер отклонил параметры приказа";
    if (code === 401) return "Токен игрока отклонён";
    if (code === 404) return "Игра не найдена. Проверьте ID.";
    if (code === 400) return "Проверьте адрес сервера и ID игры";
    if (code === 403) return "Доступ отклонён";
    return "Игровой сервер временно недоступен";
}

async function gameRequest(path, connection, method = "GET", order) {
    const query = { server: connection.server, mission: connection.scenario };
    const headers = {};
    if (connection.id) {
        query.id = connection.id;
        if (connection.token) headers.Authorization = "Bearer " + connection.token;
    }
    if (order) headers["Content-Type"] = "application/json";
    const response = android
        ? await requestOnAndroid(path, connection, method, order)
        : await fetch(path + "?" + new URLSearchParams(query), {
            method, headers, signal: connection.controller.signal, cache: "no-store",
            body: order ? JSON.stringify(order) : undefined
        });
    if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        const error = new Error(failMessage(response.status, body.error));
        error.status = response.status;
        throw error;
    }
    return response.status === 204 ? null : response.json();
}

function showSnapshot(current, state) {
    current.latest = state;
    updateCampaign(current, state);
    renderState(state && current.live ? { ...state, ...current.live } : state, current.scenario);
    updateControls();
}

function releaseSpeedlink(current) {
    const channel = current.speedlink;
    current.speedlink = null;
    current.live = null;
    if (channel) current.speedlinkClosed = channel.close();
    return current.speedlinkClosed;
}

async function openSpeedlink(current, control) {
    if (!current || control && current.observe || current.speedlinkOpening || current.speedlink?.control === control) return;
    current.speedlinkOpening = true;
    updateControls();
    let channel;
    try {
        await releaseSpeedlink(current);
        if (session !== current || current.latest?.phase !== "RUNNING") return;
        const id = current.scenario === RECOVERY ? "relay"
            : current.latest.units.find(unit => unit.abilities.includes("WAVESPEEDLINK"))?.id;
        if (!id) throw new Error("У игрока нет дрона с WaveSpeedlink");
        channel = new Speedlink(current, id, control, !!current.demo, {
            frame(data) {
                if (session !== current || current.speedlink !== channel || !current.latest) return;
                current.live = current.scenario === RECOVERY
                    ? data.pursuer && current.latest.relay ? {
                        relay: { ...current.latest.relay, position: data.pursuer, altitudeMeters: data.altitudeMeters }
                    } : null
                    : current.scenario === CAMERA_MISSION ? { ...data, relay: data.pursuer } : data;
                renderState({ ...current.latest, ...current.live }, current.scenario);
            },
            ready() {
                if (session !== current || current.speedlink !== channel) return;
                feedback(current.demo ? "Автопрохождение · преследование" : "WaveSpeedlink подключён");
                updateControls();
            },
            phase(value) {
                if (session !== current || current.speedlink !== channel) return;
                current.demo = null;
                current.latest = { ...current.latest, phase: value };
                feedback(value === "SUCCEEDED" && current.scenario === "wave-speedlink" ? "Цель догнали" : "Миссия завершена");
                showSnapshot(current, current.latest);
            },
            error(message) {
                if (session === current && current.speedlink === channel) feedback(message, "error");
            },
            closed() {
                if (session !== current || current.speedlink !== channel) return;
                current.speedlink = null;
                current.live = null;
                current.demo = null;
                updateControls();
            }
        });
        current.speedlink = channel;
        feedback("Подключаем WaveSpeedlink…");
    } catch (error) {
        if (session === current) feedback(error.message, "error");
    } finally {
        current.speedlinkOpening = false;
        if (session === current) updateControls();
    }
}

async function poll(current) {
    let nextDelay = 500;
    try {
        const state = await refreshLocatorView(current);
        if (session !== current) return;
        if (!state) return;
        status(state.phase === "RUNNING" ? "Подключено" : state.competitive ? competitiveStatus(state) : "Миссия завершена", "live");
        if (state.phase === "WAITING") {
            current.timer = setTimeout(() => poll(current),nextDelay);
            return;
        }
        if (state.phase !== "RUNNING") {
            if (state.competitive || state.phase === "FAILED") return;
            current.timer = setTimeout(() => poll(current), 1200);
            return;
        }
        if (current.scenario === "wave-speedlink" && !current.observe && !current.speedlinkStarted && current.latest?.speedlinkLinked) {
            current.speedlinkStarted = true;
            openSpeedlink(current, !current.observe);
        } else if (current.scenario !== "wave-speedlink" && current.demo && !current.demo.started) {
            current.demo.started = true;
            void runDemo(current, current.demo);
        }
    } catch (error) {
        if (session !== current) return;
        const retry = !error.status || error.status >= 500 || error.status === 429;
        if (!retry) endPolling();
        showSnapshot(current, null);
        status(retry ? "Телеметрия временно недоступна. Повторяем запрос." : error.message, "error");
        nextDelay = 2000;
    }
    if (session === current) current.timer = setTimeout(() => poll(current), nextDelay);
}

async function refreshLocatorView(current) {
    const generation = ++current.viewGeneration;
    const summary = await gameRequest("/state", current);
    const scenario = summary?.objectives?.[0]?.id;
    if ((summary?.mode !== "campaign" && summary?.mode !== "pvp") || !Object.hasOwn(PHASE_NAME, summary.phase)
            || !missionOptions.some(opt => opt.value === scenario)) {
        const error = new Error("Для подключения нужен игровой сервер с API v2");
        error.status = 400;
        throw error;
    }
    if (session !== current || generation < current.appliedView) return current.latest;
    if (current.scenario !== scenario) {
        releaseSpeedlink(current);
        current.speedlinkStarted = false;
        current.locators.clear();
        current.latest = current.report = null;
        current.demo = null;
        scanPanel.hidden = true;
    }
    const observations = [];
    if (summary.phase === "RUNNING") {
        const listing = await gameRequest("/locators", current);
        for (const id of listing.locators) current.locators.add(id);
        const candidates = [...current.locators];
        const reports = await Promise.all(candidates.map(async id => {
            try { return await gameRequest("/locator-view/" + encodeURIComponent(id), current); }
            catch (error) { if (error.status !== 409) throw error; }
        }));
        observations.push(...reports.filter(Boolean));
        for (const view of observations) {
            for (const unit of view.units) if (unit.locator) current.locators.add(unit.id);
        }
    }
    if (session !== current) return null;
    if (generation < current.appliedView) return current.latest;
    current.appliedView = generation;
    current.scenario = scenario;
    current.units = [...new Map(observations.flatMap(view => view.units.map(unit => [unit.id,{ ...unit, present:true }]))).values()];
    current.wire = { session:summary, observations };
    form.elements.mission.value = scenario;
    const state = projectLocatorView(summary, observations, current.latest, current.report);
    showSnapshot(current, state);
    return state;
}

function beginSession(connection, auto = false) {
    void showServerVersion();
    stockChoices.replaceChildren();
    delete stockChoices.dataset.signature;
    spareChoices.replaceChildren();
    delete spareChoices.dataset.signature;
    scanPanel.hidden = true;
    scanPanel.open = false;
    endPolling();
    session = { ...connection, controller: new AbortController(), demo: auto && connection.scenario !== PVP ? {} : null,
        locators: new Set(), viewGeneration:0, appliedView:0 };
    moveForm.reset();
    unit.value = connection.scenario === RECOVERY ? "RELAY" : "SCOUT";
    feedback("");
    showSnapshot(session, null);
    status("Подключение…");
    void poll(session);
}

async function createMission(auto) {
    if (creation || !form.elements.server.reportValidity()) return;
    endPolling();
    const request = {
        server: form.elements.server.value.trim(), scenario: form.elements.mission.value, controller: new AbortController()
    };
    updateCampaign(null, null);
    creation = request;
    renderState(null);
    updateControls();
    status(request.scenario === PVP ? "Создаём комнату…" : "Создаём миссию…");
    try {
        const mission = await gameRequest("/missions", request, "POST");
        if (creation !== request) return;
        const id = mission?.gameId;
        if (typeof id !== "string" || typeof mission?.token !== "string") {
            throw new Error("Сервер не вернул данные новой миссии");
        }
        form.elements.id.value = id;
        form.elements.token.value = mission.token;
        form.elements.mission.value = request.scenario;
        beginSession({ server: request.server, scenario: request.scenario, id, token: mission.token, roomCode:mission.roomCode, observationCode:mission.observationCode }, auto);
    } catch (error) {
        if (creation === request) {
            status(error.status === 404 ? "На этом сервере выбранная миссия недоступна" : error.message, "error");
        }
    } finally {
        if (creation === request) creation = null;
        updateControls();
    }
}

function joinRequestId(server,id) {
    const key = server + "/" + id;
    if (!joinRequests.has(key)) {
        const bytes = crypto.getRandomValues(new Uint8Array(16));
        bytes[6] = (bytes[6] & 15) | 64;
        bytes[8] = (bytes[8] & 63) | 128;
        const hex = [...bytes].map(value => value.toString(16).padStart(2,"0")).join("");
        joinRequests.set(key,`${hex.slice(0,8)}-${hex.slice(8,12)}-${hex.slice(12,16)}-${hex.slice(16,20)}-${hex.slice(20)}`);
    }
    return joinRequests.get(key);
}

async function joinCompetitiveRoom(id) {
    if (creation || !form.elements.server.reportValidity()) return;
    const gameId = id.trim();
    if (!/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(gameId)) {
        status("Укажите ID комнаты PvP", "error");
        if (android && form.dataset.join !== "true") document.querySelector("#join-toggle").click();
        form.elements.id.focus();
        return;
    }
    const request = {server:form.elements.server.value.trim(),scenario:PVP,id:gameId,controller:new AbortController()};
    creation = request;
    updateControls();
    try {
        const game = await gameRequest("/join-room",request,"POST",{requestId:joinRequestId(request.server,gameId)});
        if (creation !== request) return;
        form.elements.id.value = game.gameId;
        form.elements.token.value = game.token;
        roomList.hidden = true;
        beginSession({server:request.server,scenario:PVP,id:game.gameId,token:game.token,roomCode:game.roomCode,observationCode:game.observationCode});
    } catch (error) {
        if (creation === request) status(error.status === 409 ? "Комната заполнена или закрыта" : error.message,"error");
    } finally {
        if (creation === request) creation = null;
        updateControls();
    }
}

async function joinByCode() {
    const roomCode = form.elements.roomCode.value.trim().toUpperCase();
    if (!/^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{8}$/.test(roomCode)) {
        status("Введите ключ комнаты из восьми символов.", "error");
        return;
    }
    if (creation) return;
    const request = {server:form.elements.server.value.trim(), scenario:form.elements.mission.value, controller:new AbortController()};
    creation = request;
    updateControls();
    try {
        const game = await gameRequest("/join-code", request, "POST", {roomCode, requestId:joinRequestId(request.server, roomCode)});
        if (creation !== request) return;
        form.elements.id.value = game.gameId;
        form.elements.token.value = game.token;
        form.elements.mission.value = game.mission;
        beginSession({server:request.server, scenario:game.mission, id:game.gameId, token:game.token,
            roomCode:game.roomCode, observationCode:game.observationCode,
            observe:game.role === "OBSERVER"});
    } catch (error) {
        if (creation === request) status(error.message, "error");
    } finally {
        if (creation === request) creation = null;
        updateControls();
    }
}

async function findCompetitiveRooms() {
    if (!form.elements.server.reportValidity()) return;
    const request = {server:form.elements.server.value.trim(),scenario:PVP,controller:new AbortController()};
    findRoomsButton.disabled = true;
    roomList.hidden = false;
    roomFeedback.textContent = "Загружаем комнаты…";
    roomOptions.replaceChildren();
    try {
        const {rooms} = await gameRequest("/public-rooms",request);
        roomFeedback.textContent = rooms.length ? "Выберите комнату, чтобы занять второе место." : "Открытых комнат нет.";
        for (const room of rooms) {
            const button = text("button",`${room.title} · ${room.players}/${room.capacity} · ${room.id.slice(0,8)}`);
            button.type = "button";
            button.addEventListener("click",()=>joinCompetitiveRoom(room.id));
            roomOptions.append(button);
        }
    } catch (error) { roomFeedback.textContent = error.message; }
    finally { findRoomsButton.disabled = false; }
}

function cancelCreation() {
    creation?.controller.abort();
    creation = null;
}

async function sendManual(order) {
    const current = session;
    if (!current?.latest || current.sending || current.demo || current.observe) return;
    current.sending = true;
    updateControls();
    try {
        const receipt = await commandRequest(current, order);
        if (session !== current) return;
        if (order?.target?.z !== undefined) targetZ.value = "";
        feedback(order ? `Приказ № ${receipt.orderId} принят` : "Очередь очищена");
        if (order && current.scenario === PVP) {
            current.pvpReceipt = receipt.orderId;
            void showCompetitiveResult(current,receipt.orderId);
        }
    } catch (error) {
        if (session === current) feedback(error.message, "error");
    } finally {
        current.sending = false;
        updateControls();
    }
}

async function showCompetitiveResult(current,orderId) {
    const deadline = Date.now()+25000;
    while (session === current && current.pvpReceipt === orderId && Date.now() < deadline) {
        try {
            const result = await gameRequest("/order-result/"+orderId,current);
            if (session === current && current.pvpReceipt === orderId) feedback(`Приказ № ${orderId} · ${result.outcome}`);
            return;
        } catch (error) {
            if (error.status !== 404) return;
        }
        await new Promise(resolve => setTimeout(resolve,240));
    }
}

async function runDemo(current, demo) {
    const active = () => session === current && current.demo === demo;
    const checkActive = () => {
        if (!active()) throw new Error("Автопрохождение остановлено");
    };
    try {
        const game = {
            state() {
                checkActive();
                if (!current.latest) throw new Error("Телеметрия недоступна");
                return current.latest;
            },
            async command(order) {
                checkActive();
                const { orderId } = await commandRequest(current, order);
                const deadline = Date.now() + 30000;
                while (Date.now() < deadline) {
                    checkActive();
                    try {
                        const result = await gameRequest("/order-result/" + orderId,current);
                        await refreshLocatorView(current);
                        return result;
                    } catch (error) {
                        if (error.status !== 404) throw error;
                    }
                    await new Promise(resolve => setTimeout(resolve, 200));
                }
                throw new Error("Время ожидания результата приказа истекло");
            },
            progress(message) { if (active()) feedback(message); },
            scan(unitId) { checkActive(); return scanLocator(current, unitId); }
        };
        if (current.scenario === CAMERA_MISSION) await playCameraMission(game, cameraPanel);
        else if (current.scenario === RECOVERY) await playRecovery(game);
        else await playMission(current.scenario, game);
        if (active()) feedback("Автопрохождение завершено");
    } catch (error) {
        if (active()) feedback(error.message, "error");
    } finally {
        if (active()) {
            if (current.scenario === CAMERA_MISSION) cameraPanel.stop();
            current.demo = null;
            updateControls();
        }
    }
}

form.addEventListener("submit", event => {
    event.preventDefault();
    cancelCreation();
    const values = new FormData(form);
    beginSession({
        server: values.get("server").trim(), scenario: values.get("mission"),
        id: values.get("id").trim(), token: values.get("token").trim(), observe: values.has("observe")
    });
});

newMissionButton.addEventListener("click", () => createMission(false));
demoMissionButton.addEventListener("click", () => createMission(true));
form.elements.mission.addEventListener("change",updateControls);
joinRoomButton.addEventListener("click",joinByCode);
handoffSlot.addEventListener("click", async () => {
    const current = session;
    if (!current || current.observe || current.sending || current.scenario === PVP) return;
    current.sending = true;
    updateControls();
    try {
        const viewer = await gameRequest("/handoff", current, "POST");
        if (session !== current) return;
        form.elements.token.value = viewer.token;
        beginSession({server:current.server, scenario:viewer.mission, id:viewer.gameId, token:viewer.token,
            roomCode:current.roomCode, observationCode:viewer.observationCode, observe:true});
        feedback("Место свободно. Передайте ключ игрока нейросети.");
    } catch (error) {
        if (session === current) feedback(error.message, "error");
    } finally {
        current.sending = false;
        updateControls();
    }
});
findRoomsButton.addEventListener("click",findCompetitiveRooms);
pvpTarget.addEventListener("change",updateControls);
resignMatch.addEventListener("click",async () => {
    const current = session;
    if (current?.scenario !== PVP || !confirm(current.latest?.phase === "WAITING" ? "Закрыть комнату?" : "Сдаться и завершить матч?")) return;
    try {
        await gameRequest("/resign",current,"DELETE");
        await refreshLocatorView(current);
    } catch (error) { if (session === current) feedback(error.message,"error"); }
});
nextMissionButton.addEventListener("click", async () => {
    const current = session;
    if (current?.latest?.phase !== "SUCCEEDED" || current.observe || current.sending || creation) return;
    current.sending = true;
    nextMissionButton.disabled = true;
    try {
        await gameRequest("/advance", current, "POST", {fromMission:current.scenario});
        if (session === current) await refreshLocatorView(current);
    } catch (error) {
        if (session === current) feedback(error.message, "error");
    } finally {
        current.sending = false;
        updateControls();
    }
});
disconnectButton.addEventListener("click", () => {
    cancelCreation();
    endPolling();
    document.querySelector("#token").value = "";
    renderState(null);
    updateCampaign(null, null);
    updateControls();
    status("Отключено");
});

moveForm.addEventListener("submit", event => {
    event.preventDefault();
    const target = { x: targetX.valueAsNumber, y: targetY.valueAsNumber };
    if (!targetZ.disabled && Number.isFinite(targetZ.valueAsNumber)) target.z = targetZ.valueAsNumber;
    void sendManual(goOrder(target));
});

altitudeButton.addEventListener("click", () => {
    const current = selectedFlyer(session?.latest)?.position;
    if (!altitudeButton.disabled && validPoint(current)) {
        void sendManual(goOrder({ x: current.x, y: current.y, z: targetZ.valueAsNumber }));
    }
});

spareChoices.addEventListener("change", updateControls);
repairButton.addEventListener("click", () => {
    const partIds = [...spareChoices.querySelectorAll("input:checked")].map(input => input.value);
    if (partIds.length) void sendManual({ type: "REPAIR", unitId: "collector", targetUnitId: "recovered", partIds });
});

for (const button of orderButtons) {
    button.addEventListener("click", () => {
        const type = button.dataset.order;
        const order = { type };
        if (["FACE_PILE", "INSPECT", "TAKE"].includes(type)) {
            order.pileId = Number(sourcePile.value);
        }
        if (type === "TURN") {
            order.headingRadians = selectedHeading(session?.scenario === PVP ? competitiveActor(session.latest,"COLLECTOR")?.position : session?.latest?.collector);
        }
        if (session?.scenario === PVP) {
            order.unitId = selectedUnitId(session);
            if (type === "FIRE") order.targetUnitId = pvpTarget.value;
        }
        if (type === "ASSEMBLE" || type === "ASSEMBLE_COLLECTOR") {
            const partIds = [...stockChoices.querySelectorAll("input:checked")].map(input => input.value);
            if (type === "ASSEMBLE_COLLECTOR" && partIds.length === 0) {
                assemblyParts.open = true;
                feedback("Выберите корпус и модули сборщика в списке деталей.", "error");
                return;
            }
            if (partIds.length) order.partIds = partIds;
        }
        void sendManual(order);
    });
}

scanButton.addEventListener("click", async () => {
    const current = session;
    const detector = locatorUnit(current);
    if (!current || current.observe || !detector || scanButton.disabled) return;
    current.scanning = true;
    updateControls();
    try {
        await scanLocator(current, detector.id);
        if (session === current) scanPanel.open = true;
    } catch (error) {
        if (session === current) feedback(error.message, "error");
    } finally {
        current.scanning = false;
        if (session === current) updateControls();
    }
});

sourcePile.addEventListener("change", updateControls);
targetX.addEventListener("input", updateControls);
targetY.addEventListener("input", updateControls);
targetZ.addEventListener("input", updateControls);
unit.addEventListener("change", () => {
    targetZ.value = "";
    updateControls();
});
cancelButton.addEventListener("click", () => sendManual());
stopDemoButton.addEventListener("click", () => {
    if (!session?.demo) return;
    session.demo = null;
    releaseSpeedlink(session);
    cameraPanel.stop();
    feedback("Автопрохождение остановлено. Можно продолжить вручную.");
    updateControls();
});
startControl.addEventListener("click", () => openSpeedlink(session, true));
startObserve.addEventListener("click", () => openSpeedlink(session, false));
closeLink.addEventListener("click", () => {
    session.demo = null;
    releaseSpeedlink(session);
    feedback("Канал WaveSpeedlink закрыт");
    updateControls();
});
bindSteering(speedlinkInputs, () => session?.speedlink);
canvas.addEventListener("click", event => {
    if (!projection || canvas.dataset.target !== "true") return;
    const bounds = canvas.getBoundingClientRect();
    targetX.value = (projection.minX + (event.clientX - bounds.left) / projection.scale).toFixed(1);
    targetY.value = (projection.minY + (event.clientY - bounds.top) / projection.scale).toFixed(1);
    updateControls();
});

new ResizeObserver(drawMap).observe(canvas);
renderState(null);
updateControls();
form.elements.server.addEventListener("change", showServerVersion);
void showClientVersion();
void showServerVersion();
