import { installedParts, partKey, pileKey } from "./world-models.js";
import { terrain } from "./ffa-terrain.js";
import { playMission, playRecovery } from "./autoplay.js";
import { playFfa } from "./ffa-autoplay.js";
import { android, requestOnAndroid } from "./android-transport.js";
import { bindSteering, Speedlink } from "./speedlink.js";
import { CameraPanel, CAMERA_MISSION, playCameraMission } from "./camera.js";
import { projectLocatorView } from "./locator-view.js";
import { DRAG_THRESHOLD, formation, hitMarker, rectangle, toWorld, unitsInRectangle } from "./map-controls.js";
import { DroneModels, teamColor as modelTeamColor } from "./drone-models.js";
import { DebugCameraPanel } from "./debug-camera.js";

const form = document.querySelector("#connection");
const statusLabel = document.querySelector("#connection-status");
const clientVersion = document.querySelector("#client-version");
const serverVersion = document.querySelector("#server-version");
const root = document.documentElement;
const themeToggle = document.querySelector("#theme-toggle");
const themeColor = document.querySelector('meta[name="theme-color"]');
const lobbyModes = document.querySelector("#lobby-modes");
const scenarioField = document.querySelector("#scenario-field");
const pvpMode = document.querySelector("#pvp-mode");
const disconnectButton = document.querySelector("#disconnect");
const roomTools = document.querySelector("#room-tools");
const copyRoomCode = document.querySelector("#copy-room-code");
const showRoomQr = document.querySelector("#show-room-qr");
const roomQr = document.querySelector("#room-qr");
const changeRoomTeam = document.querySelector("#change-room-team");
const roomTeam = document.querySelector("#room-team");
const roomPreview = document.querySelector("#room-preview");
const roomActionStatus = document.querySelector("#room-action-status");
const canvas = document.querySelector("#map");
const context = canvas.getContext("2d");
const droneModels = new DroneModels(document.querySelector("#drone-model-panel"), drawMap);
const mapEmpty = document.querySelector("#map-empty");
const mapScale = document.querySelector("#map-scale");
const mapFit = document.querySelector("#map-fit");
const mapActions = document.querySelector("#map-actions");
const mapZoomIn = document.querySelector("#map-zoom-in");
const mapZoomOut = document.querySelector("#map-zoom-out");
const mapInspectModel = document.querySelector("#map-inspect-model");
const mapCommandBar = document.querySelector("#map-command-bar");
const mapHint = document.querySelector("#map-hint");
const mapStatus = document.querySelector("#map-command-status");
const mapTouchOrder = document.querySelector("#map-touch-order");
const touchMap = android || window.matchMedia("(any-pointer: coarse)").matches;
const mcpOpen = document.querySelector("#mcp-open");
const mcpPanel = document.querySelector("#mcp-connection");
const mcpMessage = document.querySelector("#mcp-message");
const inviteDetails = document.querySelector("#invite-details");
const ownAccess = document.querySelector("#own-access");
const roomSlots = document.querySelector("#room-slots");
const opponentAccess = document.querySelector("#opponent-access");
const observerAccess = document.querySelector("#observer-access");
const handoffDetails = document.querySelector("#handoff-details");
const accessFile = document.querySelector("#access-file");
const lobbySettings = document.querySelector("#lobby-settings");
const mcpCopy = document.querySelector("#mcp-copy");
const mcpCopyStatus = document.querySelector("#mcp-copy-status");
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
const pvpReturn = document.querySelector("#pvp-return");
const pvpHud = document.querySelector("#pvp-hud");
const pvpSide = document.querySelector("#pvp-side");
const pvpClock = document.querySelector("#pvp-clock");
const pvpAmmo = document.querySelector("#pvp-ammo");
const pvpCargo = document.querySelector("#pvp-cargo");
const stopDemoButton = document.querySelector("#stop-demo");
const controls = document.querySelector("#play-controls");
const controlsTitle = document.querySelector("#controls-title");
const campaignStats = document.querySelector("#campaign-stats");
const resultPanel = document.querySelector("#mission-result");
const resultTitle = document.querySelector("#result-title");
const resultEmblem = document.querySelector("#result-emblem");
const resultSummary = document.querySelector("#result-summary");
const resultStats = document.querySelector("#result-stats");
const dashboard = document.querySelector(".dashboard");
const telemetryPanel = document.querySelector("#telemetry-panel");
const nextMissionButton = document.querySelector("#next-mission");
const missionOptions = [...form.elements.mission.options];
const campaignLog = new Map();
const missionGoal = document.querySelector("#mission-goal");
const moveForm = document.querySelector("#move-order");
const commandRow = document.querySelector("#command-row");
const unitLabel = document.querySelector("#unit-label");
const unit = document.querySelector("#order-unit");
const mapTurn = document.querySelector("#map-turn");
const altitudeControls = document.querySelector("#altitude-controls");
const altitudeDown = document.querySelector("#altitude-down");
const altitudeUp = document.querySelector("#altitude-up");
const altitudeValue = document.querySelector("#altitude-value");
const ALTITUDE_STEP = 2;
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
const debugCamera = new DebugCameraPanel(gameRequest);
const RECOVERY = "recovery";
const PVP = "artifact-hunt", FFA = "ffa";
const competitive = scenario => scenario === PVP || scenario === FFA;
const ffaLobby = document.querySelector("#ffa-lobby");
const ffaStart = document.querySelector("#ffa-start");
const ffaSlots = document.querySelector("#ffa-slots");
const ffaLobbyStatus = document.querySelector("#ffa-lobby-status");
const ffaRoomKey = document.querySelector("#ffa-room-key");
const ffaWorkshop = document.querySelector("#ffa-workshop");
const ffaBlueprint = document.querySelector("#ffa-blueprint");
const ffaBuildStatus = document.querySelector("#ffa-build-status");
const ffaBuild = document.querySelector("#ffa-build");
const ffaWave = document.querySelector("#ffa-wave-module");
const ffaCustom = document.querySelector("#ffa-custom");
const ffaCustomParts = document.querySelector("#ffa-custom-parts");
const ffaRepair = document.querySelector("#ffa-repair");
const ffaAutoplay = document.querySelector("#ffa-autoplay");
const unitOptions = [...unit.options].map(option => [option.value,option.textContent]);
const FFA_UNIT = {SCOUT:"Локатор",COLLECTOR:"Сборщик",LIGHT:"Лёгкий боевой дрон",MEDIUM:"Средний гусеничный",
    LARGE:"Тяжёлый танк",DEBUG_SCOUT:"DEBUG_SCOUT"};
const PUBLIC_SERVER = "https://w22ndc.sknt.ru";
const campaignOptions = missionOptions.filter(option => !competitive(option.value));
let lastCampaignMission = form.elements.mission.value;
const joinRequests = new Map();
const PvPRoles = { SCOUT:"SCOUT", COLLECTOR:"COLLECTOR" };
const PvPNames = { SCOUT:"Разведдрон", COLLECTOR:"Сборщик", FIGHTER:"Боевой дрон" };

const themePreference = "w22ndc-theme";
let lightTheme = false;
try {
    lightTheme = localStorage.getItem(themePreference) === "light";
} catch {
    // Theme controls still work where storage is unavailable.
}

function applyTheme(light) {
    const label = light ? "Тёмная тема" : "Светлая тема";
    root.dataset.theme = light ? "light" : "dark";
    themeColor.content = light ? "#f5f7fc" : "#11151d";
    themeToggle.firstElementChild.textContent = light ? "☾" : "☼";
    themeToggle.setAttribute("aria-label", label);
    themeToggle.title = label;
    android?.setLightTheme?.(light);
}

applyTheme(lightTheme);
themeToggle.addEventListener("click", () => {
    lightTheme = !lightTheme;
    applyTheme(lightTheme);
    try {
        localStorage.setItem(themePreference, root.dataset.theme);
    } catch {
        // The current page keeps the chosen theme.
    }
});

if (android) {
    root.classList.add("android-client");
    const server = form.elements.server;
    const preference = "w22ndc-server";
    const savedOrigin = gameServerOrigin(localStorage.getItem(preference));
    if (!savedOrigin) localStorage.removeItem(preference);
    server.value = savedOrigin ?? PUBLIC_SERVER;
    server.placeholder = PUBLIC_SERVER;
    server.pattern = "https://.*";
    server.addEventListener("change", () => {
        const origin = gameServerOrigin(server.value);
        if (origin) localStorage.setItem(preference, origin);
    });
    document.querySelector("#mobile-privacy").hidden = false;
    const qr = document.querySelector("#mcp-scan-code");
    qr.hidden = false;
    qr.addEventListener("click", () => android.scanRoomCode());
}

const PART_NAME = {
    HULL: "Корпус", FLIGHT_ENGINE: "Лётный двигатель", POWER_CELL: "Блок питания",
    PROCESSOR: "Процессор", LOCATOR: "Локатор", TRAINING_GUN: "Учебное орудие",
    AMMO_MAGAZINE: "Магазин с боезапасом", WAVESPEEDLINK_MODULE: "Модуль WaveSpeedlink", SCRAP: "Лом",
    PHOTO_CAMERA: "Фотомодуль", VIDEO_CAMERA: "Видеомодуль", BASIC_RADIO: "Базовый радиомодуль",
    GROUND_ENGINE: "Наземный двигатель", LEFT_TRACK: "Левая гусеница", RIGHT_TRACK: "Правая гусеница", ARTIFACT:"Артефакт",
    LIGHT_GUN: "Лёгкое орудие", MEDIUM_GUN: "Среднее орудие", HEAVY_GUN: "Тяжёлое орудие",
    LIGHT_AMMO: "Лёгкий боезапас", MEDIUM_AMMO: "Средний боезапас", HEAVY_AMMO: "Тяжёлый боезапас",
    CONVEYOR_COMPONENTS: "Детали конвейера", BRIDGE_CRANE: "Мостовой кран", MANIPULATOR: "Манипулятор"
};
const STAGE_NAME = {
    FIND_PILE: "Поиск кучи", ORDER_COLLECTOR: "Вызов сборщика", RECOVER_PARTS: "Доставка деталей",
    ASSEMBLE: "Готово к сборке", SCOUT_TARGET: "Поиск мишени", DESTROY_TARGET: "Уничтожение мишени",
    SEARCH: "Поиск дрона", DELIVER: "Ремонт", RETURN: "Возвращение", COMPLETE: "Выполнено"
};
const PHASE_NAME = { RUNNING: "Идёт", SUCCEEDED: "Выполнена", FAILED: "Провалена", WAITING:"Ожидание участников", DRAW:"Ничья", ELIMINATED:"Выбыли" };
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
    artifact: { color: "#ffba68", name: "Сигнал артефакта" },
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
let pendingRoomInvitation = null;
let scene = EMPTY_SCENE;
let projection = null;
let mapCamera = null;
let mapGesture = null;
let mapSelection = new Set();
let mapDestination = null;
let mapMode = null;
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
    if (statusLabel.textContent !== message) statusLabel.textContent = message;
    if (statusLabel.dataset.tone !== tone) statusLabel.dataset.tone = tone;
}

function validPoint(point) {
    return !!point && Number.isFinite(point.x) && Number.isFinite(point.y);
}

function position(point) {
    return validPoint(point) ? `${point.x.toFixed(1)}, ${point.y.toFixed(1)} м` : "—";
}

function selectedFlyer(state) {
    if (session?.scenario===FFA) return state?.arena?.units.find(actor=>actor.id===unit.value);
    if (state?.competitive) return competitiveActor(state);
    if (session?.scenario === "recon") return unit.value === "SCOUT" ? state?.drone : null;
    if (session?.scenario === CAMERA_MISSION) return unit.value === "RELAY" ? { position: state?.relay, altitudeMeters: state?.altitudeMeters } : null;
    if (session?.scenario === "wave-speedlink") return unit.value === "PURSUER" ? { position: state?.pursuer, altitudeMeters: state?.altitudeMeters } : null;
    if (session?.scenario === RECOVERY) return unit.value === "RELAY" ? state?.relay : null;
    if (unit.value === "COLLECTOR" || !state) return null;
    if (unit.value === "COMBAT") return state.assembledDrone;
    return { position: state.scout, altitudeMeters: state.scoutAltitudeMeters };
}

function goOrder(target) {
    return { type: "GO", unitId: selectedUnitId(session), target };
}

function selectedUnitId(current, option = unit.value) {
    if (current?.scenario === PVP) return PvPRoles[option] && competitiveActor(current.latest, PvPRoles[option])?.id;
    if (current?.scenario === FFA) return current.latest?.arena?.units.some(actor => actor.id===option) ? option : undefined;
    return option.toLowerCase();
}

function commandRequest(current, order) {
    if (!order) return gameRequest("/orders/" + selectedUnitId(current), current, "DELETE");
    const { unitId, ...body } = order;
    const path = ["ASSEMBLE","ASSEMBLE_COLLECTOR","DEPLOY_COLLECTOR"].includes(body.type) ? "/workshop-actions"
        : "/orders/" + (unitId ?? (body.type === "FIRE" ? "combat" : "collector"));
    return gameRequest(path, current, "POST", body).then(result => {
        if (result?.orderId) current.matchStats.orders++;
        return result;
    });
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

function observation(state, scenario) {
    const scene = projectScene(state, scenario);
    return { ...scene, markers:scene.markers.map(marker => {
        const equipped=state.equipment?.[marker.unitId];
        if(equipped?.length) marker={...marker,parts:equipped.map(partKey).filter(Boolean)};
        const contact = state.objects?.find(item => item.kind !== "WALL" && item.position.x === marker.x && item.position.y === marker.y);
        return contact ? { ...marker, width:contact.widthMeters, depth:contact.depthMeters, radius:contact.radiusMeters ?? marker.radius } : marker;
    }) };
}

function projectScene(state, scenario) {
    if (competitive(scenario)) {
        const ffa=scenario===FFA;
        const arena = state.arena;
        if (!arena) return EMPTY_SCENE;
        const carrier = state.artifact?.id.startsWith("artifact:unit:") ? state.artifact.id.slice("artifact:unit:".length) : null;
        const markers = [{ kind:"center", team:state.competitive.team, ...arena.base.position, depotRadius:arena.deliveryRadiusMeters }];
        for (const drone of arena.units) markers.push({ kind:drone.role === "SCOUT" || drone.role === "COLLECTOR" ? drone.role.toLowerCase() : "built",
            ...drone.position, unitId:drone.id, artifact:drone.id === carrier || hasArtifact(drone),
            xsHull:drone.model?.xsHull ?? (drone.role === "SCOUT" || drone.role === "DEBUG_SCOUT"),
            parts:installedParts(drone.model), battery:drone.model?.battery, team:state.competitive.team, heading:drone.headingRadians });
        for (const enemy of state.opponents) {
            const contact=ffa && state.contacts.find(item=>item.id===enemy.id);
            const scout = /^unit:(blue|red|green|amber)-scout$/i.exec(enemy.id);
            markers.push({ kind:contact?.recoverable?"recovered":"evader", ...enemy.position, width:enemy.widthMeters,
                depth:enemy.depthMeters, radius:enemy.radiusMeters, targetUnitId:contact?.recoverable?null:ffa?enemy.id:enemy.id.slice(5),
                artifact:!ffa && enemy.id.slice(5)===carrier, xsHull:contact?.model?.xsHull ?? (!!scout && !contact?.recoverable),
                parts:installedParts(contact?.model), battery:contact?.model?.battery, team:contact ? contact.team : scout?.[1].toUpperCase(),
                heading:contact?.headingRadians });
        }
        for (const pile of state.piles) {
            const revealed = state.artifact?.id === "artifact:pile:" + pile.id;
            markers.push({kind:revealed ? "artifact" : "pile", ...pile.position, radius:pile.radiusMeters,
                label:revealed ? "Артефакт" : String(pile.id), pileId:pile.id});
        }
        const walls = state.objects.filter(item => item.kind === "WALL").map(item => ({
            ...item.position,width:item.widthMeters,height:item.depthMeters,heightMeters:item.heightMeters
        }));
        return { markers,walls,hills:ffa && arena.units.some(u=>Array.isArray(u.model?.parts)),localFocus:ffa,bounds:{left:0,top:0,right:arena.mapWidth,bottom:arena.mapHeight} };
    }
    if (scenario === RECOVERY) {
        const markers = [["center", state.center?.position], ["pad", state.recoveryPad], ["relay", state.relay?.position, "relay"],
            ["collector", state.collector?.position, "collector"], ["recovered", state.recovered?.position, "recovered"]]
            .filter(([, point]) => validPoint(point)).map(([kind, point, unitId]) => ({ kind, ...point, unitId, xsHull:kind === "relay" }));
        for (const drop of state.droppedParts) markers.push({ kind: "pile", ...drop.position, radius: drop.radiusMeters });
        return { markers, walls: state.visibleWalls ?? [] };
    }
    if (scenario === "wave-speedlink" || scenario === CAMERA_MISSION) {
        const camera = scenario === CAMERA_MISSION;
        const markers = [["center", state.center?.position], [camera ? "relay" : "pursuer", camera ? state.relay : state.pursuer, camera ? "relay" : "pursuer"],
            [camera ? "target" : "evader", state.visibleTarget?.position], ["collector", state.collector, "collector"]]
            .filter(([, point]) => validPoint(point)).map(([kind, point, unitId]) => ({ kind, ...point, unitId }));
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
        ["center", center], ["scout", scout, "scout"], ["collector", state.collector, "collector"],
        ["built", assembly ? state.assembledDrone?.position : null, scenario === "training-range" ? "combat" : "assembled"],
        ["reported", (assembly ? !state.piles.some(pile => pile.id === state.reportedPileId) : !visible)
            ? reported : null]
    ].filter(([, point]) => validPoint(point)).map(([kind, point, unitId]) => ({ kind, ...point, unitId, xsHull:kind === "scout" }));
    if (assembly) {
        for (const pile of state.piles) {
            markers.push({ kind: "pile", ...pile.position, radius: pile.radiusMeters, label: String(pile.id), pileId:pile.id });
        }
        for (const wagon of state.wagons) {
            markers.push({ kind: "wagon", ...wagon.position, radius: wagon.radiusMeters, asset:partKey(wagon.part) });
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
    const pixelWidth = Math.round(width * ratio), pixelHeight = Math.round(height * ratio);
    if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
    if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.fillStyle = "#161e2d";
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
    if (scene.bounds && !scene.localFocus) extents.push(scene.bounds);
    mapEmpty.hidden = extents.length !== 0;
    mapActions.hidden = !extents.length;
    if (!extents.length) {
        projection = null;
        mapScale.textContent = "Координаты в метрах";
        return;
    }

    const left = Math.min(...extents.map(item => item.left));
    const right = Math.max(...extents.map(item => item.right));
    const top = Math.min(...extents.map(item => item.top));
    const bottom = Math.max(...extents.map(item => item.bottom));
    const fitScale = Math.min(Math.max(1, width - 64) / Math.max(25, right - left),
        Math.max(1, height - 64) / Math.max(25, bottom - top));
    const {x:mapX, y:mapY, scale} = mapCamera ?? {x:(left + right) / 2, y:(top + bottom) / 2, scale:fitScale};
    const minX = mapX - width / (2 * scale);
    const minY = mapY - height / (2 * scale);
    projection = { minX, minY, scale };
    mapZoomIn.disabled = scale >= 64;
    mapZoomOut.disabled = scale <= .25;
    const xAt = x => (x - minX) * scale;
    const yAt = y => (y - minY) * scale;
    const target = 66 / scale;
    const magnitude = 10 ** Math.floor(Math.log10(target));
    const grid = [1, 2, 5, 10].find(step => step * magnitude >= target) * magnitude;
    mapScale.textContent = `${grid} м на клетку`;
    context.strokeStyle = "#35415a";
    context.fillStyle = "#c5cfe3";
    context.font = '11px "IBM Plex Mono", Consolas, monospace';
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
    context.strokeStyle = "#7083a4";
    context.setLineDash([6, 3, 1, 3]);
    context.beginPath();
    if (xAt(0) >= 0 && xAt(0) <= width) {
        context.moveTo(xAt(0), 0);
        context.lineTo(xAt(0), height);
    }
    if (yAt(0) >= 0 && yAt(0) <= height) {
        context.moveTo(0, yAt(0));
        context.lineTo(width, yAt(0));
    }
    context.stroke();
    context.setLineDash([]);

    if(scene.hills){
        const {samples,spacing,heights,centers}=terrain;
        for(const [cx,cy] of centers){
            const ox=cx-(samples-1)*spacing/2, oy=cy-(samples-1)*spacing/2;
            if(xAt(ox)>width || yAt(oy)>height || ox+(samples-1)*spacing<minX || oy+(samples-1)*spacing<minY)continue;
            for(let j=0;j<samples-1;j++)for(let i=0;i<samples-1;i++){
                const k=j*samples+i;
                const z=(heights[k]+heights[k+1]+heights[k+samples]+heights[k+samples+1])*.25;
                if(z<.03)continue;
                context.fillStyle="rgba(136,170,148,"+(.05+z*.10)+")";
                context.fillRect(xAt(ox+i*spacing),yAt(oy+j*spacing),spacing*scale+.3,spacing*scale+.3);
            }
        }
    }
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
    // Paint fixed objects before units, so a nearby stockpile cannot hide a drone.
    const markers = [...scene.markers].sort((a,b) => Number(!!a.unitId || !!a.targetUnitId) - Number(!!b.unitId || !!b.targetUnitId));
    for (const marker of markers) {
        const x = xAt(marker.x);
        const y = yAt(marker.y);
        if (x < -180 || y < -180 || x > width + 180 || y > height + 180) continue;
        if (marker.depotRadius) {
            context.beginPath();
            context.arc(x, y, marker.depotRadius * scale, 0, Math.PI * 2);
            context.strokeStyle = "#81bbef88";
            context.setLineDash([4,4]);
            context.stroke();
            context.setLineDash([]);
        }
        const radius = marker.radius ? Math.max(2, marker.radius * scale) : marker.kind === "center" ? 7 : 6;
        const kind=marker.parts?.length?marker.parts:marker.xsHull?["hull-xs",...(marker.battery===false?[]:["cell"])]:
            marker.kind==="collector"?"hull-m":marker.kind==="center"?"center":marker.kind==="pile"?pileKey(marker.pileId):
            marker.kind==="artifact"?"artifact":marker.asset??null;
        const isUnit = !!(marker.unitId || marker.targetUnitId);
        const footprint = Math.max(radius * 2, (marker.width ?? 0) * scale, (marker.depth ?? 0) * scale);
        const visualSize = Math.min(300,Math.max(isUnit ? 42 : marker.kind === "center" ? 52 : 25,footprint * 1.48));
        const iconKey = marker.kind === "pile" && visualSize < 100 ? kind + "-far" : kind;
        const hasModel = iconKey && !marker.outline && droneModels.drawModel(context,x,y,visualSize,marker.team,marker.heading,iconKey);
        if (!hasModel) {
            context.beginPath();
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
        }
        if (mapSelection.has(marker.unitId)) {
            const ring = Math.max(10,footprint / 2 + 5,hasModel ? visualSize * .42 : 0);
            context.beginPath();
            context.arc(x, y, ring, 0, Math.PI * 2);
            context.strokeStyle = "#83f7b3";
            context.lineWidth = 2;
            context.stroke();
        }
        if (marker.artifact) {
            const rim = Math.max(12,radius + 5);
            context.beginPath();
            context.moveTo(x, y-rim);
            context.lineTo(x+rim, y);
            context.lineTo(x, y+rim);
            context.lineTo(x-rim, y);
            context.closePath();
            context.strokeStyle = MARKER.artifact.color;
            context.lineWidth = 2;
            context.stroke();
        }
        if (marker.label) {
            context.fillStyle = MARKER[marker.kind].color;
            context.fillText(marker.label, x + radius + 4, y - radius);
        }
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
    if (mapDestination && performance.now() < mapDestination.expires) {
        const x = xAt(mapDestination.x), y = yAt(mapDestination.y);
        context.beginPath();
        context.arc(x, y, 9, 0, Math.PI * 2);
        context.moveTo(x - 4, y); context.lineTo(x + 4, y);
        context.moveTo(x, y - 4); context.lineTo(x, y + 4);
        context.strokeStyle = "#83f7b3";
        context.lineWidth = 1.5;
        context.stroke();
    }
    if (mapGesture?.type === "select" && mapGesture.dragging) {
        const area = rectangle(mapGesture.start, mapGesture.end);
        context.fillStyle = "rgba(110, 233, 178, .18)";
        context.strokeStyle = "#83f7b3";
        context.lineWidth = 1;
        context.fillRect(area.left, area.top, area.width, area.height);
        context.strokeRect(area.left, area.top, area.width, area.height);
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
    if (scene.markers.some(marker => marker.artifact)) keys.add("artifact");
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

    if (competitive(scenario)) {
        const team = TEAM_NAME[state.competitive.team];
        const clock = state.arena && Math.ceil(state.arena.remainingTicks/60);
        details.replaceChildren(stateRows([
            ["Команда",team],["Матч",competitiveStatus(state)],
            ["До конца",clock == null ? "—" : `${Math.floor(clock/60)}:${String(clock%60).padStart(2,"0")}`],
            ["ID комнаты",state.competitive.gameId]
        ]));
        if (state.arena) {
            const collector = competitiveActor(state,"COLLECTOR");
            const rows = state.arena.units.map(drone => [FFA_UNIT[drone.role] ?? PvPNames[drone.role], `${position(drone.position)} · прочность ${drone.health}/${drone.maxHealth ?? 3}${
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
    debugCamera.sync(null,false);
    resetMapInput();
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
    renderMetrics(campaignStats, summary);
    nextMissionButton.hidden = !next || state.phase !== "SUCCEEDED" || current.observe;
    nextMissionButton.disabled = !!creation;
    nextMissionButton.textContent = next ? "Далее · " + next.textContent : "";
}

function renderMetrics(list, summary) {
    const signature = JSON.stringify(summary);
    if (list.dataset.signature === signature) return;
    list.dataset.signature = signature;
    list.replaceChildren(...summary.map(([label, value]) => {
        const cell = document.createElement("div");
        cell.append(text("dt", label), text("dd", String(value)));
        return cell;
    }));
}

function newMatchStats() {
    return {firstTick:null, lastTick:0, seen:new Set(), orders:0};
}

const TEAM_NAME = {BLUE:"Синие", RED:"Красные",GREEN:"Зелёные",AMBER:"Янтарные"};
const END_REASON = {CENTERS_DESTROYED:"Уничтожены главные центры остальных сторон.",ROOM_CLOSED:"Создатель закрыл комнату.",DELIVERED:"Артефакт доставлен на базу.", OPPONENT_RESIGNED:"Одна из сторон сдалась.",
    TIME_LIMIT:"Истекло время матча.", COLLECTORS_DISABLED:"Сборщики обеих сторон обездвижены."};

function renderMatchResult(current, state) {
    const finished = ["SUCCEEDED","FAILED","DRAW"].includes(state?.phase);
    const show = finished && resultPanel.hidden;
    pvpReturn.hidden = !finished || !state?.competitive;
    resultPanel.hidden = !finished;
    if (!finished) return;
    if (resultPanel.dataset.outcome !== state.phase) {
        resultPanel.dataset.outcome = state.phase;
        resultEmblem.textContent = {SUCCEEDED:"✓", FAILED:"×", DRAW:"="}[state.phase];
    }
    const match = state.competitive;
    const mission = missionOptions.find(option => option.value === current.scenario)?.textContent;
    resultTitle.textContent = match ? "Матч завершён" : "Миссия завершена · " + mission;
    const reason = match && END_REASON[match.end];
    const winner = match?.winner ? "Победитель — " + TEAM_NAME[match.winner] : state.phase === "DRAW" ? "Ничья" : "Комната закрыта";
    resultSummary.textContent = match ? winner + (reason ? ". " + reason : "")
        : state.phase === "SUCCEEDED" ? "Цель выполнена." : "Связь с главным центром потеряна.";
    const stats = current.matchStats;
    const info = [];
    if (stats.firstTick !== null) {
        const seconds = Math.max(0, Math.floor((stats.lastTick - stats.firstTick) / 60));
        const elapsed = Math.floor(seconds / 60) + " мин " + seconds % 60 + " с";
        info.push(["Время наблюдения", elapsed], ["Замечено объектов", stats.seen.size]);
    }
    if (!current.observe) info.push(["Приказы этого клиента", stats.orders]);
    renderMetrics(resultStats, info);
    resultStats.hidden = info.length === 0;
    if (show) resultPanel.scrollIntoView({block:"start"});
}

function validServerInput() {
    if (form.elements.server.checkValidity()) return true;
    form.hidden = false;
    lobbySettings.open = true;
    return form.elements.server.reportValidity();
}

function updateLobbyMode() {
    const selected = form.elements.mission.value;
    const pvp = competitive(selected);
    if (!pvp) lastCampaignMission = selected;
    const mode = pvp?"pvp":"campaign";
    if (pvp) form.elements.pvpScenario.value=selected;
    document.querySelector("#debug-match-option").hidden=selected!==FFA;
    if (form.elements.lobbyMode.value !== mode) form.elements.lobbyMode.value = mode;
    for (const option of form.elements.lobbyMode) option.disabled = !!creation;
    form.elements.mission.disabled = !!creation;
    form.elements.pvpScenario.disabled = !!creation;
    scenarioField.hidden = pvp;
    pvpMode.hidden = !pvp;
    demoMissionButton.hidden = selected===PVP;
    demoMissionButton.textContent = selected===FFA?"Создать FFA с автопрохождением":"Автопрохождение";
    const launchLabel = selected===FFA?"Создать FFA":pvp?"Создать комнату PvP":"Новая миссия";
    if (newMissionButton.textContent !== launchLabel) newMissionButton.textContent = launchLabel;
    findRoomsButton.hidden = !pvp;
    if (!pvp) roomList.hidden = true;
}

function updateControls() {
    if (!creation && pendingRoomInvitation) {
        const {code, usePublicServer} = pendingRoomInvitation;
        pendingRoomInvitation = null;
        form.elements.roomCode.value = code;
        if (usePublicServer) form.elements.server.value = PUBLIC_SERVER;
        queueMicrotask(() => void joinByCode());
    }
    const state = session?.latest;
    root.dataset.view = session ? "game" : "lobby";
    form.hidden = !!session;
    dashboard.hidden = !session;
    telemetryPanel.hidden = !state;
    disconnectButton.hidden = !session;
    disconnectButton.textContent = session?.observe ? "Выйти из просмотра" : "Покинуть комнату";
    updateRoomTools();
    renderCompetitiveHud(state);
    ffaLobby.hidden = ffaWorkshop.hidden = ffaRepair.hidden = ffaAutoplay.hidden = true;
    if (session?.scenario!==FFA && unit.dataset.ffa) {
        delete unit.dataset.ffa;
        unit.replaceChildren(...unitOptions.map(([value,label])=>new Option(label,value)));
        unit.value=session?.scenario===RECOVERY?"RELAY":"SCOUT";
    }
    if (session?.scenario===FFA) {
        updateFfaControls(state);
        updateMapControls();
        return;
    }
    updateLobbyMode();
    handoffSlot.disabled = !!session?.sending;
    if (!mcpPanel.hidden) {
        updateMcpPanel();
        if (state && session.slotsPhase !== state.phase) void refreshRoomSlots(session);
    }
    findRoomsButton.disabled = joinRoomButton.disabled = !!creation;
    if (session?.scenario === PVP) {
        updateCompetitiveControls(state);
        updateMapControls();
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
        SCOUT: !recovery && !camera && !pursuit && (assembly ? !!state?.scout : !!state?.droneLinked),
        PURSUER: pursuit && !session.speedlink?.control && !!state?.pursuer && state.radioLinked !== false,
        COLLECTOR: !!state?.collector,
        COMBAT: range && !!state?.assembledDrone,
        RELAY: (recovery || camera) && !piloting && (camera ? !!state?.relay && state.radioLinked !== false : !!state?.relay?.radioLinked),
        RECOVERED: recovery && state?.stage === "RETURN"
    };
    for (const option of unit.options) {
        option.hidden = !optionEnabled[option.value];
        option.disabled = option.hidden;
    }
    if (state && !optionEnabled[unit.value]) unit.value = Object.keys(optionEnabled).find(key => optionEnabled[key]) ?? "SCOUT";
    const canSend = showCommands && !session.sending;
    const detector = locatorUnit(session);
    scanButton.hidden = !showCommands || !detector;
    scanButton.disabled = !canSend || !!session?.scanning;
    const manual = canSend && optionEnabled[unit.value];
    const piles = assembly ? state?.piles ?? [] : [];
    controls.hidden = !state || !running || session.observe && !pursuit && !camera && !recovery;
    controlsTitle.textContent = session?.observe ? "Канал наблюдения" : "Действия юнита";
    stopDemoButton.hidden = !session?.demo;
    moveForm.hidden = !showCommands;
    unitLabel.hidden = moveForm.hidden;
    commandRow.hidden = moveForm.hidden;
    pileControls.hidden = !showCommands || unit.value !== "COLLECTOR" || !piles.length;
    assemblyParts.hidden = !manual || !assembly || !state?.stock?.length;
    if (!assemblyParts.hidden) updatePartChoices(stockChoices, state.stock);
    recoveryControls.hidden = !showCommands || !recovery || !state?.spares?.length || !state.recovered;
    if (!recoveryControls.hidden) updatePartChoices(spareChoices, state.spares, true);
    repairButton.disabled = !canSend || !state?.canRepair || !spareChoices.querySelector("input:checked");
    disconnectButton.disabled = !session && !creation;
    newMissionButton.disabled = demoMissionButton.disabled = !!creation;
    unit.disabled = !canSend;
    updateMapControls();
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
        const workshop = ["DEPLOY_COLLECTOR","ASSEMBLE","ASSEMBLE_COLLECTOR"].includes(button.dataset.order);
        const actorHasOrder = session.units?.find(item => item.id === selectedUnitId(session))?.orders.includes(button.dataset.order);
        button.hidden = camera || recovery || !workshop && !actorHasOrder || button.hasAttribute("data-assembly") && !assembly
            || button.hasAttribute("data-range") && !range;
        if (workshop && !eligible[button.dataset.order]) button.hidden = true;
        button.disabled = !manual || !eligible[button.dataset.order];
    }
}

function competitiveStatus(state) {
    if (state.phase === "ELIMINATED") return "Главный центр потерян";
    if (state.phase === "SUCCEEDED") return "Победа";
    if (state.phase === "FAILED") return state.competitive.winner ? "Поражение" : "Комната закрыта";
    return PHASE_NAME[state.phase];
}

function hasArtifact(collector) {
    return collector?.heldPart?.type === "ARTIFACT" || collector?.cargo.some(part => part.type === "ARTIFACT");
}

function inDepot(position, arena) {
    return Math.hypot(position.x-arena.base.position.x,position.y-arena.base.position.y) <= arena.deliveryRadiusMeters;
}

function renderCompetitiveHud(state) {
    pvpHud.hidden = !state?.competitive || state.phase !== "RUNNING";
    if (pvpHud.hidden) return;
    const scout = session.scenario===FFA?state.arena?.units.find(item=>item.id===unit.value):competitiveActor(state,"SCOUT");
    const collector = competitiveActor(state,"COLLECTOR");
    const seconds = state.arena && Math.ceil(state.arena.remainingTicks/60);
    pvpSide.textContent = TEAM_NAME[state.competitive.team];
    pvpSide.dataset.team = state.competitive.team;
    pvpClock.textContent = seconds == null ? "Время —" : Math.floor(seconds/60) + ":" + String(seconds%60).padStart(2,"0");
    pvpAmmo.textContent = session.scenario===FFA && scout?.rounds==null ? "Центр "+(state.arena?.baseHealth ?? "—") : scout?.rounds==null?"Локатор недоступен":"Боезапас "+scout.rounds;
    const load = collector?.heldPart?.type === "ARTIFACT";
    const unload = collector && hasArtifact(collector) && inDepot(collector.position,state.arena);
    pvpCargo.hidden = session.scenario===FFA || session.observe || !(load || unload);
    pvpCargo.disabled = !!session.sending || collector?.activeOrderId != null;
    pvpCargo.dataset.order = load ? "PUT_CARGO" : "UNLOAD";
    pvpCargo.textContent = load ? "Погрузить артефакт" : "Сдать артефакт";
}

function competitiveGoal(state, collector) {
    if (state.phase === "WAITING") return "Откройте «Подключить MCP» и передайте сопернику его ключ. Матч начнётся с двумя сторонами.";
    if (state.phase !== "RUNNING") return competitiveStatus(state);
    if (!state.arena) return "Нет свежего обзора. Дождитесь восстановления связи с локатором.";
    if (collector?.heldPart?.type === "ARTIFACT") return "Артефакт в захвате. Погрузите его в кузов.";
    if (hasArtifact(collector)) return "Артефакт в кузове. Прикройте сборщика, верните его в круг своей базы и сдайте груз.";
    if (state.artifact?.id.startsWith("artifact:unit:")) return "Носитель противника обнаружен. Перехватите его до возвращения на базу.";
    if (state.artifact) return "Артефакт обнаружен. Подведите сборщика к отмеченной куче и возьмите груз.";
    return "Проверьте центральный проход или фланги локатором. Сигнал артефакта появляется при сближении.";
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
    controls.hidden = !state || session.observe || !running && state.phase !== "WAITING";
    controlsTitle.textContent = running ? "Действия юнита" : "Комната PvP";
    stopDemoButton.hidden = speedlinkControls.hidden = speedlinkInputs.hidden = true;
    repairButton.disabled = true;
    assemblyParts.hidden = recoveryControls.hidden = true;
    moveForm.hidden = commandRow.hidden = !running || session.observe;
    unitLabel.hidden = moveForm.hidden;
    unit.disabled = !control;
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
    missionGoal.textContent = competitiveGoal(state,collector);
    updatePileChoices(state.piles);
    pileControls.hidden = !control || !isCollector || !state.piles.length;
    sourcePile.disabled = !control || !isCollector;
    const pile = state.piles.find(item => String(item.id) === sourcePile.value);
    const targetIds = state.opponents.map(enemy => enemy.id.slice(5));
    const targetOptions = targetIds.length ? targetIds : [""];
    if (targetOptions.join(",") !== [...pvpTarget.options].map(option => option.value).join(",")) {
        const previous = pvpTarget.value;
        pvpTarget.replaceChildren(...targetOptions.map(id => new Option(id || "Нет видимых целей", id)));
        if (targetIds.includes(previous)) pvpTarget.value = previous;
    }
    pvpTargetLabel.hidden = !isFighter || !running || session.observe;
    pvpTarget.disabled = !control || !targetIds.length;
    const eligible = {
        FIRE: actor?.rounds > 0 && !!pvpTarget.value, FACE_PILE: pile?.canReach, INSPECT: pile?.canInteract,
        TAKE: pile?.canInteract && !collector?.heldPart, PUT_CARGO: collector?.heldPart, PUT_GROUND: collector?.heldPart,
        UNLOAD: collector?.cargo.length
    };
    for (const button of orderButtons) {
        button.hidden = session.observe || !actorOrders.includes(button.dataset.order);
        button.disabled = !control || !eligible[button.dataset.order];
    }
}


function updateFfaLobby(current,state) {
    const slots=current.ffaSlots ?? [];
    const occupied=slots.filter(slot=>slot.occupied).length;
    const host=state.competitive.team===(current.roomOwner ?? "BLUE") && !current.observe;
    ffaLobby.hidden=false;
    ffaStart.hidden=!host;
    ffaStart.disabled=occupied<2 || current.sending;
    ffaSlots.replaceChildren(...slots.map(slot=>text("li",TEAM_NAME[slot.id]+" · "+(slot.occupied?"занято":"свободно"))));
    ffaLobbyStatus.textContent=host?"Пригласите участников. Для запуска нужно не меньше двух игроков.":"Матч запускает создатель комнаты.";
    ffaRoomKey.textContent=current.roomCode?"Ключ комнаты · "+current.roomCode:"";
}

function selectFfaParts(workshop) {
    if (ffaBlueprint.value === "custom") {
        const ids = [...ffaCustomParts.querySelectorAll("input:checked")].map(input => input.value);
        const selected = workshop?.stock.filter(item => ids.includes(item.part.id)) ?? [];
        return {ids,missing:ids.length>0 && ids.length<=32 && selected.length===ids.length ? [] : ["выберите от 1 до 32 деталей со склада"]};
    }
    const recipe=workshop?.blueprints?.[ffaBlueprint.value]?.parts;
    if (!recipe) return null;
    const needed=Object.entries(ffaWave.checked?{...recipe,wave:1}:recipe);
    const candidates=workshop.stock.filter(item=>item.part.condition>=(workshop.requiredPartCondition??75));
    const groups=needed.map(([kind,count])=>candidates.filter(item=>item.kind===kind).slice(0,count));
    const missing=needed.filter(([,count],index)=>groups[index].length<count).map(([kind])=>kind);
    return {ids:groups.flat().map(item=>item.part.id),missing};
}

function updateFfaControls(state) {
    const current=session;
    const running=state?.phase==="RUNNING";
    const active=running&&!current.observe;
    const allowed=active&&!current.sending&&!current.demo;
    const arena=state?.arena;
    const units=arena?.units??[];
    const values=units.map(actor=>actor.id);
    const old=unit.value;
    if (!unit.dataset.ffa || [...unit.options].map(option=>option.value).join(",")!==values.join(",")) {
        unit.dataset.ffa="1";
        unit.replaceChildren(...units.map(actor=>new Option((FFA_UNIT[actor.role]??actor.role)+" · "+actor.id,actor.id)));
        if(values.includes(old)) unit.value=old;
    }
    const actor=units.find(item=>item.id===unit.value);
    const can=new Set(actor?.orders??[]);
    controlsTitle.textContent="Действия юнита";
    controls.hidden=!active;
    assemblyParts.hidden=recoveryControls.hidden=true;
    stopDemoButton.hidden=!active||!current.demo;
    ffaAutoplay.hidden=!active||!!current.demo||!arena?.workshop?.tier;
    ffaAutoplay.disabled=!!current.sending;
    moveForm.hidden=commandRow.hidden=unitLabel.hidden=!active;
    unit.disabled=!allowed;
    speedlinkControls.hidden=!active||!actor?.wave;
    speedlinkInputs.hidden=speedlinkControls.hidden||!current.speedlink?.control;
    startControl.hidden=actor?.altitudeMeters==null;
    startControl.disabled=!allowed||!!current.speedlinkOpening;
    startObserve.disabled=!allowed||!!current.speedlinkOpening;
    closeLink.disabled=!current.speedlink;
    cancelButton.disabled=!allowed||actor?.activeOrderId==null;
    scanButton.hidden=!active||!locatorUnit(current);
    scanButton.disabled=!allowed||current.scanning;
    resignMatch.hidden=!active;
    resignMatch.textContent="Сдаться";
    resignMatch.disabled=!!current.sending;
    cameraPanel.sync(current,null);
    if (state?.phase==="WAITING") updateFfaLobby(current,state);
    missionGoal.textContent=state?.phase==="ELIMINATED"?"Ваш центр уничтожен. Остальные стороны продолжают матч."
        :running?"Уничтожьте главные центры соперников. Мастерская собирает дроны из доставленных деталей.":"";
    updatePileChoices(state?.piles??[]);
    const collector=can.has("TAKE");
    const pile=state?.piles.find(item=>String(item.id)===sourcePile.value);
    pileControls.hidden=!active||!collector||!state?.piles.length;
    sourcePile.disabled=!allowed;
    const targets=(state?.contacts??[]).filter(contact=>contact.recoverable?can.has("REPAIR"):can.has("FIRE"));
    const targetIds=targets.map(target=>target.id);
    const options=targetIds.length?targetIds:[""];
    if (options.join(",")!==[...pvpTarget.options].map(option=>option.value).join(",")) {
        const previous=pvpTarget.value;
        pvpTarget.replaceChildren(...options.map(id=>{
            const target=targets.find(item=>item.id===id);
            return new Option(id?target.recoverable?"Отключённый · "+id.slice(5):id.replace("base:","Центр · ").replace("unit:",""):"Нет видимых целей",id);
        }));
        if (targetIds.includes(previous)) pvpTarget.value=previous;
    }
    pvpTargetLabel.hidden=!active||!can.has("FIRE")&&!can.has("REPAIR");
    pvpTarget.disabled=!allowed||!targetIds.length;
    const target=targets.find(item=>item.id===pvpTarget.value);
    const cpu=actor?.cargo?.find(part=>part.type==="PROCESSOR"&&part.condition>0);
    ffaRepair.hidden=!active||!can.has("REPAIR");
    ffaRepair.disabled=!allowed||!target?.recoverable||!cpu;
    const eligibility={FIRE:actor?.rounds>0&&target&&!target.recoverable,REARM:true,FACE_PILE:pile?.canReach,
        INSPECT:pile?.canInteract,TAKE:pile?.canInteract&&!actor?.heldPart,
        PUT_CARGO:actor?.heldPart&&!actor.heldPart.towOnly,PUT_GROUND:actor?.heldPart,HITCH:actor?.heldPart,
        DETACH:actor?.tow?.length,UNLOAD:actor?.cargo?.length||actor?.tow?.length};
    for (const button of orderButtons) {
        button.hidden=!active||!can.has(button.dataset.order);
        button.disabled=!allowed||!eligibility[button.dataset.order];
    }
    const workshop=arena?.workshop;
    ffaWorkshop.hidden=!active||!workshop;
    if (!workshop) return;
    if (ffaBlueprint.options.length===0) {
        ffaBlueprint.replaceChildren(...Object.entries(workshop.blueprints).map(([key,recipe])=>new Option(recipe.name+" · "+recipe.buildSeconds+" с",key)),
            new Option("Своя сборка","custom"));
    }
    ffaCustom.hidden=ffaBlueprint.value!=="custom";
    ffaWave.closest("label").hidden=!ffaCustom.hidden;
    if (!ffaCustom.hidden) {
        const stock=workshop.stock.filter(item=>item.part.condition>=workshop.requiredPartCondition);
        const current=[...ffaCustomParts.querySelectorAll("input")];
        if (current.length!==stock.length || current.some((input,index)=>input.value!==stock[index].part.id)) {
            const checked=new Set(current.filter(input=>input.checked).map(input=>input.value));
            ffaCustomParts.replaceChildren(...stock.map(({part,kind})=>{
                const label=document.createElement("label");
                const input=document.createElement("input");
                input.type="checkbox";
                input.value=part.id;
                input.checked=checked.has(part.id);
                label.append(input," "+(PART_NAME[part.type]??kind)+" · "+kind+" · "+part.condition+"%");
                return label;
            }));
        }
    }
    const selection=selectFfaParts(workshop);
    const levels=["SMALL",...(workshop.upgrades??[]).map(upgrade=>upgrade.tier)];
    const locked=levels.indexOf(ffaBlueprint.value)>levels.indexOf(workshop.tier) && !!workshop.tier;
    const next=workshop.upgrades?.[levels.indexOf(workshop.tier)];
    ffaBuild.disabled=!allowed||!!workshop.building||!selection||selection.missing.length>0||locked;
    ffaBuildStatus.textContent=workshop.building?"Собирается "+(FFA_UNIT[workshop.building]??workshop.building)+
        " · "+Math.max(0,Math.ceil((workshop.buildEndsAtTick-state.tick)/60))+" с"
        : locked ? "Уровень цеха · "+workshop.tier+". Привезите "+next.name.toLowerCase()+" на буксире."
        : (workshop.tier ? "Уровень цеха · "+workshop.tier+". " : "")+
          (selection?.missing.length?"Нужны детали · "+selection.missing.join(", ")
              : ffaCustom.hidden?"Комплект готов к сборке.":"Совместимость выбранных деталей проверит мастерская.");
}

ffaStart.addEventListener("click",async()=>{
    const current=session;
    if (current?.scenario!==FFA||ffaStart.disabled) return;
    current.sending=true;
    updateFfaLobby(current,current.latest);
    try {
        await gameRequest("/start-match",current,"POST");
        await refreshLocatorView(current);
    } catch (error) {
        if (session===current) ffaLobbyStatus.textContent=error.message;
    } finally {current.sending=false;}
});

ffaAutoplay.addEventListener("click",()=>{
    if (session?.scenario!==FFA || ffaAutoplay.hidden || ffaAutoplay.disabled) return;
    const current=session;
    current.demo={started:true,moves:new Map()};
    updateControls();
    void runDemo(current,current.demo);
});
ffaBlueprint.addEventListener("change",updateControls);
ffaWave.addEventListener("change",updateControls);
ffaCustomParts.addEventListener("change",updateControls);
ffaBuild.addEventListener("click",()=>{
    if (session?.scenario!==FFA||ffaBuild.disabled) return;
    const parts=selectFfaParts(session.latest?.arena.workshop);
    if (parts&&!parts.missing.length) void sendManual({type:"ASSEMBLE",partIds:parts.ids});
});
ffaRepair.addEventListener("click",()=>{
    if (session?.scenario!==FFA||ffaRepair.disabled) return;
    const actor=session.latest.arena.units.find(item=>item.id===unit.value);
    const cpu=actor?.cargo.find(part=>part.type==="PROCESSOR"&&part.condition>0);
    if (cpu) void sendManual({type:"REPAIR",unitId:actor.id,targetUnitId:pvpTarget.value,partIds:[cpu.id]});
});

function failMessage(code, reason) {
    if (reason === "SLOT_OCCUPIED" || reason === "ROOM_FULL_OR_ENDED") return "Место занято или игра завершена";
    if (reason === "NO_LINK") return "Дрон вне зоны связи";
    if (reason === "MISSION_ENDED") return "Миссия уже завершена";
    if (reason === "UNIT_BUSY") return "Юнит выполняет другой приказ";
    if (reason === "ORDER_QUEUE_FULL" || reason === "INBOX_FULL") return "Очередь приказов заполнена";
    if (reason === "INVALID_ORDER") return "Сервер отклонил параметры приказа";
    if (code === 401) return "Токен игрока отклонён";
    if (code === 404) return "Игра не найдена. Проверьте приглашение и сервер.";
    if (code === 400) return "Проверьте адрес сервера и ID игры";
    if (code === 403) return "Доступ отклонён";
    return "Игровой сервер временно недоступен";
}

async function gameRequest(path, connection, method = "GET", order) {
    const query = { server: connection.server, mission: connection.scenario };
    if (path === "/missions" && order?.debug) query.debug = "true";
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
        error.code = body.error;
        throw error;
    }
    return response.status === 204 ? null : response.json();
}

function showSnapshot(current, state) {
    current.latest = state;
    updateCampaign(current, state);
    renderMatchResult(current, state);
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
        const id = current.scenario === FFA ? current.latest.arena?.units.find(actor=>actor.id===unit.value&&actor.wave)?.id
            : current.scenario === RECOVERY ? "relay"
            : current.latest.units.find(unit => unit.abilities.includes("WAVESPEEDLINK"))?.id;
        if (!id) throw new Error("У игрока нет дрона с WaveSpeedlink");
        channel = new Speedlink(current, id, control, !!current.demo, {
            frame(data) {
                if (session !== current || current.speedlink !== channel || !current.latest) return;
                if (current.scenario===FFA) {
                    const arena=current.latest.arena;
                    const position=data.pursuer;
                    if (arena&&position) renderState({...current.latest,arena:{...arena,units:arena.units.map(actor=>
                        actor.id===id?{...actor,position,altitudeMeters:data.altitudeMeters??actor.altitudeMeters}:actor)}},FFA);
                    return;
                }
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
            await refreshRoomSlots(current);
            if (session!==current) return;
            current.timer = setTimeout(() => poll(current),nextDelay);
            return;
        }
        if (state.phase !== "RUNNING") {
            if (state.phase === "ELIMINATED") {
                current.timer=setTimeout(()=>poll(current),1500);
                return;
            }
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
    if (current.debugRequested && summary?.debug!==true) {
        const error = new Error("Для отладочной комнаты нужен сервер W22NDC 0.0.24 или новее.");
        error.status = 400;
        throw error;
    }
    if ((summary?.mode !== "campaign" && summary?.mode !== "pvp" && summary?.mode !== FFA) || !Object.hasOwn(PHASE_NAME, summary.phase)
            || !missionOptions.some(opt => opt.value === scenario)) {
        const error = new Error("Для подключения нужен игровой сервер с API v2");
        error.status = 400;
        throw error;
    }
    if (session !== current || generation < current.appliedView) return current.latest;
    if (current.scenario !== scenario) {
        resetMapInput();
        releaseSpeedlink(current);
        current.speedlinkStarted = false;
        current.locators.clear();
        current.latest = current.report = null;
        current.matchStats = newMatchStats();
        resultPanel.hidden = true;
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
    debugCamera.sync(current,scenario===FFA && summary.debug===true &&
        (summary.phase==="RUNNING" || summary.phase==="ELIMINATED"));
    form.elements.mission.value = scenario;
    const state = projectLocatorView(summary, observations, current.latest, current.report);
    for (const view of observations) {
        const stats = current.matchStats;
        stats.firstTick ??= view.tick;
        stats.lastTick = Math.max(stats.lastTick, view.tick);
        for (const object of view.objects) stats.seen.add(object.id);
    }
    showSnapshot(current, state);
    return state;
}

function beginSession(connection, auto = false) {
    roomActionStatus.hidden = true;
    roomActionStatus.textContent = "";
    roomQr.hidden = roomTeam.hidden = true;
    showRoomQr.setAttribute("aria-expanded","false");
    changeRoomTeam.setAttribute("aria-expanded","false");
    resetMapInput();
    void showServerVersion();
    stockChoices.replaceChildren();
    delete stockChoices.dataset.signature;
    spareChoices.replaceChildren();
    delete spareChoices.dataset.signature;
    scanPanel.hidden = true;
    scanPanel.open = false;
    endPolling();
    session = { ...connection, controller: new AbortController(), demo: auto && connection.scenario!==PVP ? {moves:new Map()} : null,
        locators: new Set(), viewGeneration:0, appliedView:0, matchStats:newMatchStats() };
    unit.value = connection.scenario === RECOVERY ? "RELAY" : "SCOUT";
    feedback("");
    showSnapshot(session, null);
    status("Подключение…", "pending");
    void poll(session);
}

async function createMission(auto) {
    if (creation || !validServerInput()) return;
    endPolling();
    const request = {
        server: form.elements.server.value.trim(), scenario: form.elements.mission.value, controller: new AbortController()
    };
    updateCampaign(null, null);
    creation = request;
    renderState(null);
    updateControls();
    status(competitive(request.scenario) ? "Создаём комнату…" : "Создаём миссию…", "pending");
    try {
        const debug = request.scenario===FFA && form.elements.debug.checked;
        const mission = await gameRequest("/missions",request,"POST",debug ? {debug:true} : undefined);
        if (creation !== request) return;
        const id = mission?.gameId;
        if (typeof id !== "string" || typeof mission?.token !== "string") {
            throw new Error("Сервер не вернул данные новой миссии");
        }
        form.elements.mission.value = request.scenario;
        beginSession({ server: request.server, scenario: request.scenario, id, token: mission.token, roomCode:mission.roomCode,
            observationCode:mission.observationCode, debugRequested:debug }, auto);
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

async function joinCompetitiveRoom(id,scenario=PVP) {
    if (creation || !validServerInput()) return;
    const gameId = id.trim();
    if (!/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(gameId)) {
        status("Укажите ID комнаты PvP", "error");
        return;
    }
    const request = {server:form.elements.server.value.trim(),scenario,id:gameId,controller:new AbortController()};
    creation = request;
    updateControls();
    try {
        const game = await gameRequest("/join-room",request,"POST",{requestId:joinRequestId(request.server,gameId)});
        if (creation !== request) return;
        roomList.hidden = true;
        beginSession({server:request.server,scenario:game.mission,id:game.gameId,token:game.token,roomCode:game.roomCode,observationCode:game.observationCode});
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
    if (creation || !validServerInput()) return;
    const request = {server:form.elements.server.value.trim(), scenario:form.elements.mission.value, controller:new AbortController()};
    creation = request;
    updateControls();
    status("Подключаемся по ключу…", "pending");
    try {
        const game = await gameRequest("/join-code", request, "POST", {roomCode, requestId:joinRequestId(request.server, roomCode)});
        if (creation !== request) return;
        form.elements.mission.value = game.mission;
        beginSession({server:request.server, scenario:game.mission, id:game.gameId, token:game.token,
            roomCode:game.roomCode, observationCode:game.observationCode,
            observe:game.role === "OBSERVER"});
        mcpPanel.hidden = true;
        mcpOpen.setAttribute("aria-expanded", "false");
    } catch (error) {
        if (creation === request) status(error.message, "error");
    } finally {
        if (creation === request) creation = null;
        updateControls();
    }
}

async function findCompetitiveRooms() {
    if (!validServerInput()) return;
    const request = {server:form.elements.server.value.trim(),scenario:form.elements.mission.value,controller:new AbortController()};
    findRoomsButton.disabled = true;
    roomList.hidden = false;
    roomFeedback.textContent = "Загружаем комнаты…";
    roomOptions.replaceChildren();
    try {
        const {rooms:directory} = await gameRequest("/public-rooms",request);
        const rooms=directory.filter(room=>room.mission===request.scenario);
        roomFeedback.textContent = rooms.length ? "Выберите комнату со свободным местом." : "Открытых комнат нет.";
        for (const room of rooms) {
            const button = text("button",`${room.title} · ${room.players}/${room.capacity} · ${room.id.slice(0,8)}`);
            button.type = "button";
            button.addEventListener("click",()=>joinCompetitiveRoom(room.id,request.scenario));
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
        feedback(order ? `Приказ № ${receipt.orderId} принят` : "Очередь очищена");
        if (order && competitive(current.scenario)) void showCompetitiveResults(current,[receipt]);
    } catch (error) {
        if (session === current) feedback(error.message, "error");
    } finally {
        current.sending = false;
        updateControls();
    }
}

const MATCH_OUTCOME = {
    CENTER_DESTROYED:"Главный центр противника уничтожен", UNIT_DESTROYED:"Юнит уничтожен",
    REARMED:"Магазин заменён", MAGAZINE_FULL:"Магазин полон", NO_TRACTION:"Не хватает тяги",
    NEEDS_TOW:"Деталь перевозится на буксире", PLACEMENT_BLOCKED:"Место занято", EMPTY_TOW:"Буксир пуст",
    PARTS_MISSING:"В мастерской нет полного комплекта", ASSEMBLED:"Дрон собран", INCOMPATIBLE_PARTS:"Детали несовместимы",
    REPAIRED:"Процессор заменён", WEAPON_DISABLED:"Орудие повреждено", UPGRADE_REQUIRED:"Сначала улучшите цех",
    ARRIVED:"Юнит прибыл", COLLISION:"Движение остановилось у препятствия", CANCELLED:"Приказ отменён",
    DONE:"Действие выполнено", TOO_FAR:"Подойдите ближе", NOT_FACING:"Разверните сборщика к куче",
    PILE_NOT_FOUND:"Куча исчезла", ALREADY_HOLDING:"Захват занят", NOTHING_HELD:"Захват пуст",
    CARGO_FULL:"Кузов заполнен", EMPTY_CARGO:"Кузов пуст",
    OUT_OF_RANGE:"Цель вне дальности", SHOT_BLOCKED:"Линия огня перекрыта", TARGET_LOST:"Цель недоступна",
    NO_AMMO:"Боезапас пуст. Вернитесь в круг базы", RELOADING:"Орудие перезаряжается",
    HIT:"Попадание", UNIT_DISABLED:"Юнит противника отключён", ARTIFACT_DELIVERED:"Артефакт доставлен"
};

async function showCompetitiveResults(current, receipts) {
    const ticket = {};
    current.pvpReceipt = ticket;
    const active = () => session === current && current.pvpReceipt === ticket;
    const deadline = Date.now()+25000;
    const results = await Promise.all(receipts.map(async ({orderId}) => {
        while (active() && Date.now() < deadline) {
            try { return await gameRequest("/order-result/"+orderId,current); }
            catch (error) { if (error.status !== 404) return null; }
            await new Promise(resolve => setTimeout(resolve,240));
        }
        return null;
    }));
    if (!active()) return;
    const messages = results.filter(Boolean).map(result => MATCH_OUTCOME[result.outcome] ?? result.outcome);
    if (!messages.length) return;
    const message = [...new Set(messages)].join(" · ");
    feedback(message);
    mapFeedback(message);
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
                const ffa=current.scenario===FFA;
                const move=ffa && order.type==="GO";
                if (move) {
                    demo.moves.set(order.unitId,orderId);
                    if (!active() && session===current) {
                        await refreshLocatorView(current);
                        cancelDemoMoves(current,demo);
                    }
                }
                const deadline=Date.now()+(move?360000:ffa?85000:30000);
                while (Date.now()<deadline) {
                    checkActive();
                    if (ffa && current.latest?.phase!=="RUNNING") return {outcome:"MATCH_ENDED"};
                    try {
                        const result=await gameRequest("/order-result/"+orderId,current);
                        if (move) demo.moves.delete(order.unitId);
                        await refreshLocatorView(current);
                        return result;
                    } catch (error) {
                        if (error.status!==404) throw error;
                    }
                    await new Promise(resolve=>setTimeout(resolve,ffa?420:200));
                }
                throw new Error("Время ожидания результата приказа истекло");
            },
            async pause(milliseconds) {
                await new Promise(resolve=>setTimeout(resolve,milliseconds));
                checkActive();
            },
            async slots() {
                checkActive();
                return (await gameRequest("/slots",current)).slots;
            },
            progress(message) { if (active()) feedback(message); },
            scan(unitId) { checkActive(); return scanLocator(current, unitId); }
        };
        if (current.scenario === FFA) await playFfa(game);
        else if (current.scenario === CAMERA_MISSION) await playCameraMission(game, cameraPanel);
        else if (current.scenario === RECOVERY) await playRecovery(game);
        else await playMission(current.scenario, game);
        if (active()) feedback("Автопрохождение завершено");
    } catch (error) {
        if (active()) feedback(error.message, "error");
    } finally {
        if (active()) {
            if (current.scenario === CAMERA_MISSION) cameraPanel.stop();
            current.demo = null;
            cancelDemoMoves(current,demo);
            updateControls();
        }
    }
}

form.addEventListener("submit", event => {
    event.preventDefault();
    if (form.elements.roomCode.value.trim()) void joinByCode();
});

newMissionButton.addEventListener("click", () => createMission(false));
demoMissionButton.addEventListener("click", () => createMission(true));
form.elements.mission.addEventListener("change",updateControls);
form.elements.pvpScenario.addEventListener("change", () => {
    form.elements.mission.value = form.elements.pvpScenario.value;
    roomList.hidden = true;
    updateControls();
});
lobbyModes.addEventListener("change", () => {
    form.elements.mission.value = form.elements.lobbyMode.value === "pvp" ? form.elements.pvpScenario.value : lastCampaignMission;
    updateControls();
});
joinRoomButton.addEventListener("click",joinByCode);
handoffSlot.addEventListener("click", async () => {
    const current = session;
    if (!current || current.observe || current.sending || competitive(current.scenario)) return;
    current.sending = true;
    updateControls();
    try {
        const viewer = await gameRequest("/handoff", current, "POST");
        if (session !== current) return;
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
    if (!competitive(current?.scenario) || !confirm(current.latest?.phase === "WAITING" ? "Закрыть комнату?" : "Сдаться и завершить матч?")) return;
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
function returnToLobby() {
    cancelCreation();
    endPolling();
    renderState(null);
    updateCampaign(null, null);
    renderMatchResult(null, null);
    updateControls();
    status("Отключено");
    newMissionButton.focus();
}

disconnectButton.addEventListener("click", async () => {
    const current = session;
    if (!current || current.observe) { returnToLobby(); return; }
    if (current.leaving || current.changingTeam) return;
    if (current.latest?.phase === "RUNNING" &&
        !confirm(competitive(current.scenario) ? "Покинуть матч? Ваша сторона выбывает." : "Покинуть кампанию? Комната закроется.")) return;
    current.leaving = true;
    disconnectButton.disabled = true;
    try {
        await gameRequest("/room-membership",current,"DELETE");
    } catch (error) {
        if (error.status !== 404) {
            if (session === current) reportRoomAction(error.message);
            return;
        }
    } finally {
        current.leaving = false;
        disconnectButton.disabled = false;
    }
    if (session !== current) return;
    joinRequests.delete(current.server + "/" + current.id);
    joinRequests.delete(current.server + "/" + current.roomCode);
    returnToLobby();
});

pvpReturn.addEventListener("click", () => disconnectButton.click());
pvpCargo.addEventListener("click", () => {
    const collector = competitiveActor(session?.latest,"COLLECTOR");
    if (collector) void sendManual({type:pvpCargo.dataset.order,unitId:collector.id});
});

function altitudeTarget(state) {
    const flyer = selectedFlyer(state);
    const limit = state?.competitive ? state.arena?.maxAltitudeMeters : state?.drone?.maxAltitudeMeters ?? state?.maxAltitudeMeters;
    return validPoint(flyer?.position) && Number.isFinite(flyer.altitudeMeters) && Number.isFinite(limit)
        ? {position:flyer.position, height:flyer.altitudeMeters, limit} : null;
}

function adjustAltitude(step) {
    const flyer = altitudeTarget(session?.latest);
    if (!flyer) return;
    const z = Math.max(0, Math.min(flyer.limit, Math.round((flyer.height + step) * 10) / 10));
    void sendManual(goOrder({x:flyer.position.x, y:flyer.position.y, z}));
}

altitudeDown.addEventListener("click", () => adjustAltitude(-ALTITUDE_STEP));
altitudeUp.addEventListener("click", () => adjustAltitude(ALTITUDE_STEP));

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
        if (competitive(session?.scenario)) {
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
cancelButton.addEventListener("click", () => sendManual());
function cancelDemoMoves(current,demo) {
    if (current.scenario!==FFA || current.latest?.phase!=="RUNNING") return;
    for (const [id,orderId] of demo.moves) {
        if (current.latest?.arena?.units.some(actor=>actor.id===id&&actor.activeOrderId===orderId))
            void gameRequest("/orders/"+encodeURIComponent(id),current,"DELETE").catch(()=>{});
    }
}
stopDemoButton.addEventListener("click", () => {
    if (!session?.demo) return;
    const demo=session.demo;
    session.demo = null;
    cancelDemoMoves(session,demo);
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
function resetMapInput() {
    mapCamera = null;
    mapGesture = null;
    mapSelection.clear();
    mapDestination = null;
    mapMode = null;
    mapFeedback("Выберите юниты.");
}

function mapOrdersAvailable() {
    const state = session?.latest;
    return state?.phase === "RUNNING" && !session.observe && !session.demo && (!state.competitive || !!state.arena);
}

function commandsFor(marker) {
    if (!marker.unitId) return [];
    const channel = session?.speedlink;
    if (channel?.control && channel.stream && (["pursuer","relay"].includes(marker.unitId) || session.scenario===FFA && channel.unitId===marker.unitId)) return [];
    return session?.units?.find(unit => unit.id === marker.unitId)?.orders ?? [];
}

function selectableMarkers() { return scene.markers.filter(marker => commandsFor(marker).length > 0); }

function updateMapControls() {
    const enabled = mapOrdersAvailable();
    const selectable = new Set(enabled ? selectableMarkers().map(marker => marker.unitId) : []);
    const previousCount = mapSelection.size;
    for (const id of mapSelection) if (!selectable.has(id)) mapSelection.delete(id);
    if (mapSelection.size !== previousCount) {
        mapFeedback(mapSelection.size ? "Выделено юнитов — " + mapSelection.size : "Выберите юниты.");
        drawMap();
    }
    const marker = mapSelection.size === 1 && selectableMarkers().find(item => mapSelection.has(item.unitId));
    const canTurn = !!marker && commandsFor(marker).includes("TURN");
    if (!mapSelection.size || mapMode === "turn" && !canTurn) mapMode = null;
    mapCommandBar.hidden = !enabled;
    mapHint.textContent = touchMap ? "Коснитесь юнита или обведите группу." : "ЛКМ или рамка выделяет юнитов. ПКМ отдаёт приказ.";
    canvas.dataset.select = String(enabled);
    canvas.dataset.target = String(enabled && !!mapMode);
    mapTouchOrder.disabled = !mapSelection.size || !!session?.sending;
    mapTouchOrder.setAttribute("aria-pressed", String(mapMode === "order"));
    mapTurn.hidden = !canTurn;
    mapTurn.disabled = !!session?.sending;
    mapTurn.setAttribute("aria-pressed", String(mapMode === "turn"));
    const flyer = enabled && marker && commandsFor(marker).includes("GO") && altitudeTarget(session.latest);
    altitudeControls.hidden = !flyer;
    if (flyer) {
        altitudeValue.textContent = flyer.height.toFixed(1) + " м";
        altitudeDown.disabled = flyer.height <= 0.05 || !!session.sending;
        altitudeUp.disabled = flyer.height >= flyer.limit - 0.05 || !!session.sending;
    }
    updateDroneModels();
}

function updateDroneModels() {
    const state = session?.latest;
    if (!state) {
        droneModels.update([]);
        mapInspectModel.hidden = true;
        return;
    }
    const id = selectedUnitId(session);
    const marker = scene.markers.find(item => id && item.unitId === id);
    const selectedParts=marker?.parts?.length?marker.parts:marker?.xsHull?["hull-xs",...(marker.battery===false?[]:["cell"])]:
        marker?.kind==="collector"?["hull-m"]:[];
    const modelKinds = new Set(selectedParts);
    const teams = {};
    const competitiveUnit = state?.arena?.units.find(item => item.id === id);
    const campaignParts = id === "collector" ? [state?.heldPart ?? state?.collector?.heldPart,
        ...(state?.cargo ?? state?.collector?.cargo?.parts ?? [])]
        : ["assembled", "combat"].includes(id) ? state?.assembledDrone?.build?.parts
        : id === "recovered" ? state?.recovered?.systems?.parts : state?.systems?.parts;
    const parts = competitiveUnit ? [competitiveUnit.heldPart, ...competitiveUnit.cargo, ...(competitiveUnit.tow ?? [])]
        : campaignParts ?? [];
    for (const part of parts) {
        const key=partKey(part);if(key)modelKinds.add(key);
    }
    const kinds=selectedParts.length>1?["assembly",...modelKinds]:[...modelKinds];
    for (const kind of kinds) teams[kind]=marker?.team;
    droneModels.update(kinds,teams,selectedParts);
    mapInspectModel.hidden = kinds.length === 0;
}

function mapFeedback(message, tone = "") {
    mapStatus.textContent = message;
    mapStatus.dataset.tone = tone;
}

function setMapSelection(ids, extend, toggle = false) {
    if (!extend) mapSelection.clear();
    for (const id of ids) {
        if (extend && toggle && mapSelection.has(id)) mapSelection.delete(id);
        else mapSelection.add(id);
    }
    const lead = mapSelection.values().next().value;
    const option = lead && [...unit.options].find(item => selectedUnitId(session, item.value) === lead);
    if (option) unit.value = option.value;
    mapFeedback(mapSelection.size ? "Выделено юнитов — " + mapSelection.size : "Выберите юниты.");
    updateControls();
    drawMap();
}

function screenPoint(event) {
    const bounds = canvas.getBoundingClientRect();
    return { x:event.clientX - bounds.left, y:event.clientY - bounds.top };
}

function cameraFromProjection() {
    return { ...toWorld({x:canvas.clientWidth / 2, y:canvas.clientHeight / 2}, projection), scale:projection.scale };
}

function drawTarget(point) {
    const target = { ...point, expires:performance.now() + 1200 };
    mapDestination = target;
    drawMap();
    setTimeout(() => {
        if (mapDestination !== target) return;
        mapDestination = null;
        drawMap();
    }, 1200);
}

function mapIntents(point, screen, markers) {
    const state = session.latest;
    const target = hitMarker(scene.markers.filter(marker => marker.targetUnitId
        || marker.kind === "target" && state.range?.target?.integrity > 0), screen, projection);
    if (target) {
        const shots = markers.filter(marker => commandsFor(marker).includes("FIRE"));
        return shots.map(({unitId}) => target.targetUnitId ? {type:"FIRE", unitId, targetUnitId:target.targetUnitId} : {type:"FIRE", unitId});
    }
    const mobile = markers.filter(marker => commandsFor(marker).includes("GO"));
    const cargo = session.scenario===PVP && competitiveActor(state,"COLLECTOR");
    const center = state.arena?.base.position;
    if (center && cargo?.cargo.some(part => part.type === "ARTIFACT")
            && mobile.some(marker => marker.unitId === cargo.id) && Math.hypot(point.x-center.x,point.y-center.y) <= 3.5) {
        if (inDepot(cargo.position,state.arena)) return [{type:"UNLOAD",unitId:cargo.id}];
        const dx = cargo.position.x-center.x, dy = cargo.position.y-center.y;
        const distance = state.arena.deliveryRadiusMeters-0.7;
        const target = Math.abs(dx) >= Math.abs(dy) ? {x:center.x+Math.sign(dx)*distance,y:center.y}
            : {x:center.x,y:center.y+Math.sign(dy)*distance};
        return [{type:"GO",unitId:cargo.id,target}];
    }
    const pileMarker = hitMarker(scene.markers.filter(marker => marker.pileId != null), screen, projection);
    const collector = pileMarker && markers.find(marker => commandsFor(marker).includes("TAKE"));
    if (collector) {
        const pile = state.piles.find(item => item.id === pileMarker.pileId);
        const carrying = state.competitive ? competitiveActor(state, "COLLECTOR")?.heldPart : state.heldPart;
        if (pile?.canInteract && !carrying) return [{type:"TAKE", unitId:collector.unitId, pileId:pile.id}];
        if (pile?.canReach && !carrying) return [{type:"FACE_PILE", unitId:collector.unitId, pileId:pile.id}];
        if (pile?.canReach && carrying) { mapFeedback("Сначала положите удерживаемую деталь.", "error"); return null; }
        const angle = Math.atan2(collector.y - pileMarker.y, collector.x - pileMarker.x);
        const distance = (pileMarker.radius ?? 0) + 2.4;
        return [{type:"GO", unitId:collector.unitId, target:{x:pileMarker.x + Math.cos(angle) * distance, y:pileMarker.y + Math.sin(angle) * distance}}];
    }
    return formation(mobile, point, scene.bounds).map(order => ({type:"GO", ...order}));
}

async function orderFromMap(screen, mode = "order") {
    const current = session;
    if (!projection || !mapOrdersAvailable() || current.sending) return;
    const markers = selectableMarkers().filter(marker => mapSelection.has(marker.unitId));
    if (!markers.length) { mapFeedback("Сначала выделите свои юниты."); return; }
    const point = toWorld(screen, projection);
    const [lead] = markers;
    const orders = mode === "turn" ? markers.length === 1 && commandsFor(lead).includes("TURN")
        ? [{type:"TURN",unitId:lead.unitId,headingRadians:Math.atan2(point.y - lead.y, point.x - lead.x)}] : []
        : mapIntents(point, screen, markers);
    if (!orders) return;
    if (!orders.length) { mapFeedback("Выделенные юниты не могут выполнить этот приказ.", "error"); return; }
    current.sending = true;
    mapFeedback("Отправляем приказ…");
    updateControls();
    drawTarget(point);
    try {
        const results = await Promise.allSettled(orders.map(order => commandRequest(current, order)));
        if (session !== current) return;
        const accepted = results.filter(result => result.status === "fulfilled");
        const failure = results.find(result => result.status === "rejected");
        const message = failure ? "Принято " + accepted.length + " из " + results.length + ". " + failure.reason.message
            : results.length === 1 ? "Приказ № " + accepted[0].value.orderId + " принят" : "Приказы приняты — " + accepted.length;
        feedback(message, failure ? "error" : "");
        mapFeedback(message, failure ? "error" : "");
        if (competitive(current.scenario) && accepted.length) void showCompetitiveResults(current,accepted.map(result => result.value));
    } finally {
        current.sending = false;
        updateControls();
    }
}

canvas.addEventListener("pointerdown", event => {
    if (!event.isPrimary || !projection || mapGesture || (event.button !== 0 && event.button !== 1)) return;
    if (event.button === 0 && !mapOrdersAvailable()) return;
    event.preventDefault();
    canvas.focus({preventScroll:true});
    canvas.setPointerCapture(event.pointerId);
    const point = screenPoint(event);
    mapCamera ??= cameraFromProjection();
    mapGesture = {id:event.pointerId, start:point, end:point, projection, camera:{...mapCamera},
        type:event.button === 1 ? "pan" : "select", dragging:false, extend:event.shiftKey};
});
canvas.addEventListener("pointermove", event => {
    if (mapGesture?.id !== event.pointerId) return;
    const point = screenPoint(event);
    const dx = point.x - mapGesture.start.x, dy = point.y - mapGesture.start.y;
    mapGesture.end = point;
    mapGesture.dragging ||= Math.hypot(dx, dy) >= DRAG_THRESHOLD;
    if (mapGesture.type === "pan") {
        const {x, y, scale} = mapGesture.camera;
        mapCamera = { x:x - dx / scale, y:y - dy / scale, scale };
    }
    drawMap();
});
canvas.addEventListener("pointerup", event => {
    if (mapGesture?.id !== event.pointerId) return;
    const gesture = mapGesture;
    mapGesture = null;
    if (gesture.type === "pan" || !mapOrdersAvailable()) { drawMap(); return; }
    const point = screenPoint(event);
    if (!gesture.dragging && mapMode) {
        const mode = mapMode;
        mapMode = null;
        updateMapControls();
        void orderFromMap(point, mode);
        return;
    }
    const candidates = selectableMarkers();
    if (gesture.dragging) setMapSelection(unitsInRectangle(candidates, rectangle(gesture.start, point), gesture.projection), gesture.extend);
    else {
        const marker = hitMarker(candidates, point, gesture.projection);
        setMapSelection(marker ? [marker.unitId] : [], gesture.extend, true);
    }
});
function cancelMapGesture(event) {
    if (mapGesture?.id !== event.pointerId) return;
    mapGesture = null;
    drawMap();
}
canvas.addEventListener("pointercancel", cancelMapGesture);
canvas.addEventListener("lostpointercapture", cancelMapGesture);
canvas.addEventListener("contextmenu", event => {
    if (!mapOrdersAvailable()) return;
    event.preventDefault();
    void orderFromMap(screenPoint(event));
});
function zoomMap(factor, point = {x:canvas.clientWidth / 2, y:canvas.clientHeight / 2}) {
    if (!projection || mapGesture) return;
    const pivot = toWorld(point, projection);
    const scale = Math.min(64, Math.max(.25, projection.scale * factor));
    mapCamera = { x:pivot.x + (canvas.clientWidth / 2 - point.x) / scale,
        y:pivot.y + (canvas.clientHeight / 2 - point.y) / scale, scale };
    drawMap();
}

canvas.addEventListener("wheel", event => {
    if (!projection || mapGesture) return;
    event.preventDefault();
    zoomMap(Math.exp(-Math.sign(event.deltaY) * .17),screenPoint(event));
}, {passive:false});
mapZoomIn.addEventListener("click", () => {
    const id = selectedUnitId(session);
    const model = scene.markers.find(marker => id && marker.unitId === id);
    if (!projection || !model || mapGesture) {
        zoomMap(1.42);
        return;
    }
    mapCamera = { x:model.x, y:model.y, scale:Math.min(64,projection.scale * 1.42) };
    drawMap();
});
mapZoomOut.addEventListener("click", () => zoomMap(1 / 1.42));
mapInspectModel.addEventListener("click", () => {
    droneModels.panel.open = true;
    droneModels.panel.scrollIntoView({block:"nearest"});
    droneModels.panel.querySelector("summary").focus({preventScroll:true});
});
canvas.addEventListener("keydown", event => {
    if (event.key !== "Escape") return;
    mapMode = null;
    setMapSelection([], false);
});
unit.addEventListener("change", () => {
    const id = selectedUnitId(session);
    if (selectableMarkers().some(marker => marker.unitId === id)) setMapSelection([id], false);
    else updateControls();
});
mapFit.addEventListener("click", () => { mapCamera = null; drawMap(); });
function changeMapMode(mode, message) {
    mapMode = mapMode === mode ? null : mode;
    mapFeedback(mapMode ? message : "Выделено юнитов — " + mapSelection.size);
    updateMapControls();
}

mapTouchOrder.addEventListener("click", () => changeMapMode("order", "Укажите точку назначения или объект на карте."));
mapTurn.addEventListener("click", () => changeMapMode("turn", "Укажите на карте направление разворота."));

async function refreshRoomSlots(current) {
    if (!current?.latest || current.loadingSlots) return;
    current.loadingSlots = true;
    const phase = current.latest.phase;
    try {
        const {slots,owner,preview} = await gameRequest("/slots", current);
        if (session !== current) return;
        current.slots = slots;
        current.ffaSlots = slots;
        current.roomOwner = owner;
        current.roomPreview = preview;
        current.slotsPhase = phase;
    } catch (error) {
        if (session !== current) return;
        current.slots = [];
        current.slotsPhase = phase;
    } finally {
        current.loadingSlots = false;
        if (session === current && !mcpPanel.hidden) updateMcpPanel();
        if (session === current) {
            updateRoomTools();
            if (current.scenario===FFA && current.latest?.phase==="WAITING") updateFfaLobby(current,current.latest);
        }
    }
}

function updateMcpPanel() {
    const current = session;
    const ready = !!current?.latest;
    const side = current?.latest?.competitive?.team ?? "PLAYER";
    const team = TEAM_NAME[side];
    const slots = current?.slots ?? [];
    const key = JSON.stringify([slots, side]);
    if (roomSlots.dataset.key !== key) {
        roomSlots.dataset.key = key;
        roomSlots.replaceChildren(...slots.map(slot => text("li",
            (TEAM_NAME[slot.id] ?? "Кампания") + (slot.id === side ? " · моя сторона" : "")
            + (slot.occupied ? " · занято" : " · свободно"))));
    }
    roomSlots.hidden = !slots.length;
    inviteDetails.hidden = !ready;
    ownAccess.hidden = !ready || current.observe;
    const joinOpponent = ready && competitive(current.scenario) && current.latest.phase === "WAITING";
    opponentAccess.hidden = !joinOpponent || !current.roomCode;
    observerAccess.hidden = !ready || !current.observationCode;
    handoffDetails.hidden = !ready || competitive(current.scenario) || !current.roomCode || current.observe;
    activeRoomCode.textContent = current?.roomCode ?? "";
    observationCode.textContent = current?.observationCode ?? "";
    mcpMessage.textContent = ready ? (team ? "Ваша сторона — " + team + ". " : "") + (current.observe ? "Режим наблюдения." : "Доступно управление.")
        : "Войдите по приглашению из чата или подключите нейросеть к своей стороне после создания игры.";
}

function reportRoomAction(message) {
    roomActionStatus.textContent = message;
    roomActionStatus.hidden = !message;
}

function renderRoomPreview(preview) {
    roomPreview.hidden = !preview;
    const signature = JSON.stringify(preview ?? null);
    if (!preview || roomPreview.dataset.signature === signature) return;
    roomPreview.dataset.signature = signature;
    const canvas = roomPreview.querySelector("canvas");
    canvas.width = 480;
    canvas.height = Math.round(canvas.width * preview.height / preview.width);
    const ctx = canvas.getContext("2d");
    const scale = canvas.width / preview.width;
    ctx.fillStyle = "#182532";
    ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.strokeStyle = "#283b4b";
    for (let x=0; x<canvas.width; x+=24) { ctx.beginPath(); ctx.moveTo(x,0); ctx.lineTo(x,canvas.height); ctx.stroke(); }
    for (let y=0; y<canvas.height; y+=24) { ctx.beginPath(); ctx.moveTo(0,y); ctx.lineTo(canvas.width,y); ctx.stroke(); }
    ctx.fillStyle = "#65788a";
    for (const wall of preview.walls) {
        ctx.fillRect((wall.x-wall.width/2)*scale,(wall.y-wall.height/2)*scale,wall.width*scale,wall.height*scale);
    }
    ctx.font = "600 14px sans-serif";
    ctx.textAlign = "center";
    for (const {team,position} of preview.bases) {
        const x=position.x*scale, y=position.y*scale;
        ctx.fillStyle = modelTeamColor(team);
        ctx.fillRect(x-6,y-6,12,12);
        ctx.fillText(TEAM_NAME[team] ?? team,x,y-11);
    }
}

function updateRoomTools() {
    const current = session;
    roomTools.hidden = !current;
    const code = current?.roomCode ?? current?.observationCode;
    copyRoomCode.hidden = showRoomQr.hidden = !code;
    const waiting = current?.latest?.phase === "WAITING";
    const side = current?.latest?.competitive?.team;
    const free = waiting && !current.observe ? (current.slots ?? []).filter(slot => !slot.occupied && slot.id !== side) : [];
    changeRoomTeam.hidden = !free.length;
    changeRoomTeam.disabled = !!current?.changingTeam;
    if (!free.length) {
        roomTeam.hidden = true;
        changeRoomTeam.setAttribute("aria-expanded","false");
    }
    const signature = free.map(slot => slot.id).join(",");
    if (roomTeam.dataset.teams !== signature) {
        roomTeam.dataset.teams = signature;
        roomTeam.replaceChildren(new Option("Выбрать команду…",""), ...free.map(slot => new Option(TEAM_NAME[slot.id],slot.id)));
    }
    renderRoomPreview(waiting ? current.roomPreview : null);
}

copyRoomCode.addEventListener("click",async () => {
    const code = session?.roomCode ?? session?.observationCode;
    if (!code) return;
    try {
        await navigator.clipboard.writeText(code);
        reportRoomAction("Код скопирован");
    } catch {
        const input = document.createElement("textarea");
        input.value = code;
        roomTools.append(input);
        input.select();
        const copied = document.execCommand("copy");
        input.remove();
        reportRoomAction(copied ? "Код скопирован" : code);
    }
});

showRoomQr.addEventListener("click",async () => {
    const current = session;
    const code = current?.roomCode ?? current?.observationCode;
    if (!code) return;
    if (!roomQr.hidden) {
        roomQr.hidden = true;
        showRoomQr.setAttribute("aria-expanded","false");
        return;
    }
    try {
        const {toCanvas} = await import("./room-qr.js");
        if (session !== current) return;
        const url = new URL(current.server).origin === PUBLIC_SERVER ? PUBLIC_SERVER + "/join/#" + code : code;
        await toCanvas(roomQr.querySelector("canvas"),url,{width:240,margin:4,errorCorrectionLevel:"M"});
        if (session !== current) return;
        roomQr.querySelector("p").textContent = code;
        roomQr.hidden = false;
        showRoomQr.setAttribute("aria-expanded","true");
    } catch {
        if (session === current) reportRoomAction("Не удалось создать QR-код. Код комнаты — " + code);
    }
});

changeRoomTeam.addEventListener("click", () => {
    roomTeam.hidden = !roomTeam.hidden;
    changeRoomTeam.setAttribute("aria-expanded",String(!roomTeam.hidden));
    if (!roomTeam.hidden) roomTeam.focus();
});

roomTeam.addEventListener("change", async () => {
    const current = session;
    const team = roomTeam.value;
    roomTeam.value = "";
    if (!current || !team || current.changingTeam || current.leaving) return;
    roomTeam.hidden = true;
    changeRoomTeam.setAttribute("aria-expanded","false");
    current.changingTeam = true;
    changeRoomTeam.disabled = true;
    try {
        const access = await gameRequest("/room-team",current,"POST",{team});
        if (session !== current) return;
        beginSession({server:current.server,scenario:access.mission,id:access.gameId,token:access.token,
            roomCode:access.roomCode,observationCode:access.observationCode,observe:false},!!current.demo);
        reportRoomAction("Ваша команда — " + TEAM_NAME[access.team]);
    } catch (error) {
        if (session === current) reportRoomAction(error.status===409 ? "Команда уже занята или матч начался." : error.message);
    } finally {
        current.changingTeam = false;
        if (session === current) updateRoomTools();
    }
});

mcpOpen.addEventListener("click", event => {
    event.preventDefault();
    mcpPanel.hidden = false;
    mcpOpen.setAttribute("aria-expanded", "true");
    mcpCopyStatus.textContent = "";
    updateMcpPanel();
    void refreshRoomSlots(session);
    mcpPanel.scrollIntoView({block:"start"});
});
document.querySelector("#mcp-close").addEventListener("click", () => {
    mcpPanel.hidden = true;
    mcpOpen.setAttribute("aria-expanded", "false");
    mcpOpen.focus();
});
document.querySelector("#mcp-enter-code").addEventListener("click", () => {
    if (session) returnToLobby();
    mcpPanel.hidden = true;
    mcpOpen.setAttribute("aria-expanded", "false");
    form.elements.roomCode.focus();
    form.elements.roomCode.scrollIntoView({block:"center"});
});

function gameServerOrigin(address) {
    try {
        const url = new URL(address);
        const supported = url.protocol === "https:" || !android && url.protocol === "http:";
        if (supported && !url.username && !url.password && url.port !== "0"
                && url.pathname === "/" && !url.search && !url.hash) return url.origin;
    } catch { /* Invalid addresses are handled by the caller. */ }
    return null;
}

function restoreAccessFile(json) {
    try {
        if (typeof json !== "string" || json.length > 4096) throw new Error();
        const data = JSON.parse(json);
        const origin = gameServerOrigin(data.server);
        if (!origin || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(data.gameId ?? "")
                || !/^[A-Za-z0-9._~+/=-]{1,512}$/.test(data.token ?? "")) throw new Error();
        if (creation) return;
        form.elements.server.value = origin;
        beginSession({server:origin, id:data.gameId, token:data.token, scenario:missionOptions.some(opt => opt.value === data.mission)
            ? data.mission : form.elements.mission.value, observe:data.role === "OBSERVER",
            roomCode:data.roomCode, observationCode:data.observationCode});
        mcpPanel.hidden = true;
        mcpOpen.setAttribute("aria-expanded", "false");
    } catch {
        status("Не удалось открыть файл доступа к комнате.", "error");
    }
}

document.querySelector("#import-access").addEventListener("click", () => {
    if (android) android.openAccessFile();
    else accessFile.click();
});
accessFile.addEventListener("change", async () => {
    const [file] = accessFile.files;
    accessFile.value = "";
    if (!file) return;
    try {
        restoreAccessFile(file.size <= 4096 ? await file.text() : null);
    } catch {
        restoreAccessFile(null);
    }
});
document.querySelector("#export-access").addEventListener("click", () => {
    const current = session;
    if (!current?.latest || current.observe) return;
    const json = JSON.stringify({server:new URL(current.server).origin, gameId:current.id, token:current.token,
        role:"PLAYER", mission:current.scenario, roomCode:current.roomCode, observationCode:current.observationCode}, null, 2);
    if (android) android.saveAccessFile(json);
    else {
        const url = URL.createObjectURL(new Blob([json], {type:"application/json"}));
        const link = document.createElement("a");
        link.href = url;
        link.download = "w22ndc-access.json";
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
    mcpCopyStatus.textContent = "Файл даёт управление этой стороной. Выберите его в другом клиенте или передайте локальному MCP.";
});
mcpCopy.addEventListener("click", async () => {
    const current = session;
    if (!current?.latest || current.observe) return;
    const instruction = [
        "Подключись к моей стороне действующей игры W22NDC. Я останусь подключён.",
        "Настрой W22NDC MCP по https://w22ndc.sknt.ru/mcp/ с --server " + current.server + " и --credentials с абсолютным путём к моему локальному файлу w22ndc-access.json.",
        "Вызови connect_game с gameId " + current.id + ". Для моей стороны не вызывай join_room."
    ].join("\n");
    try {
        if (navigator.clipboard) await navigator.clipboard.writeText(instruction);
        else {
            const field = document.createElement("textarea");
            field.value = instruction;
            mcpPanel.append(field);
            field.select();
            const copied = document.execCommand("copy");
            field.remove();
            if (!copied) throw new Error();
        }
        mcpCopyStatus.textContent = "Инструкция скопирована.";
    } catch {
        mcpCopyStatus.textContent = instruction;
    }
});

new ResizeObserver(drawMap).observe(canvas);
document.fonts?.load('11px "IBM Plex Mono"').then(drawMap, () => {});
renderState(null);
updateControls();
form.elements.server.addEventListener("change", showServerVersion);
void showClientVersion();
if (android) {
    globalThis.w22ndcAndroidInvitation = (code, usePublicServer) => {
        pendingRoomInvitation = {code, usePublicServer};
        updateControls();
    };
    globalThis.w22ndcAndroidAccessFile = restoreAccessFile;
    android.ready();
}
void showServerVersion();
