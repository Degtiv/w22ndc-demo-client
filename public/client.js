import { installedParts, partKey } from "./world-models.js";
import { drawTacticalMap,drawOverview,clipCoverage,portrait } from "./tactical-map.js";
import { MAP_SYMBOLS, footprintScreenBounds, unitMarker, unitSymbol } from "./tactical-symbols.js";
import { mapOrders, rememberMapContacts, withObservedObjects,markerKey,inSight,locatorCoverage } from "./tactical-scene.js";
import { partLoadout,selectionFacts,renderEquipment } from "./selection-hud.js";
import { ffaRules } from "./ffa-rules.js";
import { objectActions } from "./map-actions.js";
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
const invitePicker = document.querySelector("#invite-picker");
const inviteKind = document.querySelector("#invite-kind");
const revealKey = document.querySelector("#reveal-key");
const crewPanel = document.querySelector("#crew-panel");
const crewRows = document.querySelector("#crew-rows");
const pilotName = form.elements.playerName;
try { pilotName.value=localStorage.getItem("w22-pilot") ?? ""; } catch {}
pilotName.addEventListener("change",()=>{try { localStorage.setItem("w22-pilot",pilotName.value.trim()); } catch {}});
const copyRoomCode = document.querySelector("#copy-room-code");
const showRoomQr = document.querySelector("#show-room-qr");
const roomQr = document.querySelector("#room-qr");
const changeRoomTeam = document.querySelector("#change-room-team");
const roomTeam = document.querySelector("#room-team");
const roomPreview = document.querySelector("#room-preview");
const roomActionStatus = document.querySelector("#room-action-status");
const canvas = document.querySelector("#map");
const context = canvas.getContext("2d");
const droneModels = new DroneModels(document.querySelector("#drone-model-panel"));
const mapEmpty = document.querySelector("#map-empty");
const mapScale = document.querySelector("#map-scale");
const mapUnits = document.querySelector("#map-units");
const mapObjectActions = document.querySelector("#map-object-actions");
const leaveDialog = document.querySelector("#leave-dialog");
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
const handoffSlot = document.querySelector("#handoff-slot");
const resignMatch = document.querySelector("#resign-match");
const pvpReturn = document.querySelector("#pvp-return");
const pvpHud = document.querySelector("#pvp-hud");
const pvpSide = document.querySelector("#pvp-side");
const pvpClock = document.querySelector("#pvp-clock");
const pvpAmmo = document.querySelector("#pvp-ammo");
const pvpCargo = document.querySelector("#pvp-cargo");
const stopDemoButton = document.querySelector("#stop-demo");
const controls = document.querySelector("#play-controls");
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
const commandRow = document.querySelector("#command-row");
const unit = document.querySelector("#order-unit");
const mapTurn = document.querySelector("#map-turn");
const altitudeControls = document.querySelector("#altitude-controls");
const altitudeDown = document.querySelector("#altitude-down");
const altitudeUp = document.querySelector("#altitude-up");
const altitudeValue = document.querySelector("#altitude-value");
const ALTITUDE_STEP = 2;
const assemblyParts = document.querySelector("#assembly-parts");
const stockChoices = document.querySelector("#stock-choices");
const recoveryControls = document.querySelector("#recovery-controls");
const spareChoices = document.querySelector("#spare-choices");
const repairButton = document.querySelector("#repair");
const orderButtons = [...document.querySelectorAll("[data-order]")];
const scanPanel = document.querySelector("#locator-result");
const scanSummary = document.querySelector("#locator-summary");
const scanObjects = document.querySelector("#locator-objects");
const speedlinkControls = document.querySelector("#speedlink-controls");
const speedlinkInputs = document.querySelector("#speedlink-inputs");
const startControl = document.querySelector("#speedlink-control");
const startObserve = document.querySelector("#speedlink-observe");
const closeLink = document.querySelector("#speedlink-close");
const cameraPanel = new CameraPanel(gameRequest, !!android);
const debugCamera = new DebugCameraPanel(gameRequest, !!android);
const RECOVERY = "recovery";
const PVP = "artifact-hunt", FFA = "ffa";
const competitive = scenario => scenario === PVP || scenario === FFA;
const ffaLobby = document.querySelector("#ffa-lobby");
const ffaStart = document.querySelector("#ffa-start");

const ffaLobbyStatus = document.querySelector("#ffa-lobby-status");

const ffaWorkshop = document.querySelector("#ffa-workshop");
const ffaBlueprint = document.querySelector("#ffa-blueprint");
const ffaBuildStatus = document.querySelector("#ffa-build-status");
const ffaBuild = document.querySelector("#ffa-build");
const ffaWave = document.querySelector("#ffa-wave-module");
const ffaCustom = document.querySelector("#ffa-custom");
const ffaCustomParts = document.querySelector("#ffa-custom-parts");
const ffaAutoplay = document.querySelector("#ffa-autoplay");
const unitOptions = [...unit.options].map(option => [option.value,option.textContent]);
const FFA_UNIT = {SCOUT:"Локатор",COLLECTOR:"Сборщик",LIGHT:"Лёгкий боевой дрон",MEDIUM:"Средний гусеничный",
    LARGE:"Тяжёлый танк",DEBUG_SCOUT:"DEBUG_SCOUT"};
const serverInput = form.elements.server;
const PUBLIC_SERVER = serverInput.defaultValue;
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

const serverPreference = "w22ndc-server";
serverInput.placeholder = PUBLIC_SERVER;
try {
    const savedOrigin = gameServerOrigin(localStorage.getItem(serverPreference));
    if (savedOrigin && !/^https?:\/\/degtech\.sknt\.ru:18080$/.test(savedOrigin)) {
        serverInput.value = savedOrigin;
    } else {
        localStorage.removeItem(serverPreference);
    }
} catch { /* The HTML default works when local storage is unavailable. */ }

serverInput.addEventListener("change", () => {
    if (!serverInput.value.trim()) serverInput.value = PUBLIC_SERVER;
    const origin = gameServerOrigin(serverInput.value);
    if (!origin) return;
    serverInput.value = origin;
    try { localStorage.setItem(serverPreference, origin); } catch {}
});

if (android) {
    root.classList.add("android-client");
    document.title="W22NDC · Наблюдение";
    const join = form.querySelector(".lobby-join");
    form.prepend(join);
    join.querySelector(".notice").textContent = "Введите ключ своей стороны или отсканируйте приглашение.";
    const launch = form.querySelector(".lobby-launch");
    const create = document.createElement("details");
    create.className = "observer-create";
    const summary = document.createElement("summary");
    summary.textContent = "Создать комнату или запустить автопрохождение";
    launch.before(create);
    create.append(summary, launch);
    document.querySelector("#battle-nav [data-screen=field]").textContent="Карта";
    document.querySelector("#battle-nav [data-screen=systems]").textContent="Камера";
    mapCommandBar.setAttribute("aria-label","Информация об объекте");
    document.querySelector("#room-tools .controls-body").append(ffaAutoplay,stopDemoButton);
    ffaAutoplay.textContent="Запустить автопрохождение";
    mapHint.textContent="Коснитесь объекта, чтобы посмотреть сведения. Перетащите карту или измените масштаб щипком.";
    for (const panel of document.querySelectorAll(".command-console,.roster-line,#play-controls,#map-object-actions")) panel.inert=true;
    serverInput.pattern = "https://.*";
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
let inspectedKey = null;
let multiPick = false;
const controlGroups = new Map();
let lastGroup = null;
let inspectedUnits = new Map();
let inspectionRequest = null;
const hud = Object.fromEntries(["selection-title","selection-side","selection-icons","selection-facts","selection-equipment","part-description",
    "map-attack","map-stop","map-scan","map-center","map-multi","map-workshop","map-cargo-actions","map-link","map-optics"].map(id=>[id,document.getElementById(id)]));
const battleNav=document.querySelector("#battle-nav");
function showBattleScreen(name) {
    root.dataset.screen=name;
    for (const button of battleNav.querySelectorAll("button")) {
        if (button.dataset.screen===name) button.setAttribute("aria-current","page");
        else button.removeAttribute("aria-current");
    }
    const parent=name==="field"?mapCommandBar:document.querySelector("#operation-status");
    if (mapStatus.parentNode!==parent) parent.append(mapStatus);
    if (name==="room" && session?.speedlink?.buttons.size) session.speedlink.release();
    if (name!=="field") { mapObjectActions.hidden=true; mapMode=null; }
    window.scrollTo(0,0);
    if (name==="field") requestAnimationFrame(drawMap);
    if (android && session) {
        cameraPanel.sync(session,session.latest,name==="systems");
        if (name!=="systems" && debugCamera.socket) debugCamera.stop();
    } else if (name==="systems") refreshDiagnostics();
}
battleNav.addEventListener("click",event=>{
    const button=event.target.closest("button");
    if (button && !button.disabled) showBattleScreen(button.dataset.screen);
});
const overview=document.querySelector("#overview");
const overviewToggle=document.querySelector("#overview-toggle");
let overviewView=null;
let overviewGesture=null;
overviewToggle.addEventListener("click",()=>{
    overview.hidden=!overview.hidden;
    overviewToggle.setAttribute("aria-expanded",String(!overview.hidden));
    drawMap();
});
function moveFromOverview(event,view) {
    if (!projection) return;
    const rect=overview.getBoundingClientRect();
    const point=toWorld({x:event.clientX-rect.left-overview.clientLeft,y:event.clientY-rect.top-overview.clientTop},view);
    mapCamera={
        x:Math.min(view.bounds.right,Math.max(view.bounds.left,point.x)),
        y:Math.min(view.bounds.bottom,Math.max(view.bounds.top,point.y)),
        scale:projection.scale
    };
    drawMap();
}
overview.addEventListener("pointerdown",event=>{
    if (!overviewView || overviewGesture || event.button!==0) return;
    event.preventDefault();
    overview.focus({preventScroll:true});
    overview.setPointerCapture(event.pointerId);
    overviewGesture={id:event.pointerId,view:overviewView};
    moveFromOverview(event,overviewGesture.view);
});
overview.addEventListener("pointermove",event=>{
    if (overviewGesture?.id===event.pointerId) moveFromOverview(event,overviewGesture.view);
});
overview.addEventListener("pointerup",event=>{
    if (overviewGesture?.id===event.pointerId) moveFromOverview(event,overviewGesture.view);
});
overview.addEventListener("lostpointercapture",event=>{
    if (overviewGesture?.id!==event.pointerId) return;
    overviewGesture=null;
    drawMap();
});
overview.addEventListener("keydown",event=>{
    const step={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[event.key];
    if (!step || !projection || !overviewView) return;
    event.preventDefault();
    event.stopPropagation();
    const at=cameraFromProjection();
    mapCamera={x:at.x+step[0]*canvas.clientWidth/(4*at.scale),y:at.y+step[1]*canvas.clientHeight/(4*at.scale),scale:at.scale};
    drawMap();
});
const mapTouches = new Map();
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
    if (!order) {
        return cancelUnitOrders(current,selectedUnitId(current));
    }
    const { unitId = order.type === "FIRE" ? "combat" : "collector", ...body } = order;
    const scenario = current.scenario;
    const path = ["ASSEMBLE","ASSEMBLE_COLLECTOR","DEPLOY_COLLECTOR"].includes(body.type) ? "/workshop-actions"
        : "/orders/" + unitId;
    return gameRequest(path, current, "POST", body).then(result => {
        if (result?.orderId) {
            current.matchStats.orders++;
            if (session === current && current.scenario === scenario && path !== "/workshop-actions") {
                current.mapReceipts.set(result.orderId,{...body,unitId,createdAt:Date.now()});
                drawMap();
            }
        }
        return result;
    });
}
async function cancelUnitOrders(current,id) {
    const result=await gameRequest("/orders/"+id,current,"DELETE");
    for (const [receipt,item] of current.mapReceipts) if (item.unitId===id) current.mapReceipts.delete(receipt);
    return result;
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
    const equipped = scene.markers.map(marker => {
        const equipped=state.equipment?.[marker.unitId];
        const unit = session.units?.find(item=>item.id===marker.unitId);
        return { ...marker,parts:equipped?.length ? equipped.map(partKey).filter(Boolean) : marker.parts,
            locator:marker.locator ?? unit?.locator,weapon:marker.weapon ?? unit?.orders.includes("FIRE"),
            team:marker.team ?? (!state.competitive && marker.unitId ? "BLUE" : undefined) };
    });
    const observed = withObservedObjects({...scene,markers:equipped},state);
    const views=session.wire?.observations ?? [];
    const coverage=locatorCoverage(views,scenario===FFA ? ffaRules.arena.sight : scenario==="wave-speedlink" ? 44 : undefined);
    const self=new Set(views.map(v=>v.locator.id));
    const optical=new Set(views.flatMap(v=>v.objects.map(o=>o.id)));
    const opticalPositions=new Set(views.flatMap(v=>v.objects.map(o=>o.position.x+","+o.position.y)));
    const markers=rememberMapContacts(observed.markers,session.mapContacts,Date.now()).filter(m=>
        !m.stale && m.kind!=="reported" && inSight(m,coverage) && (self.has(m.unitId) ||
        optical.has(markerKey(m)) || (!m.objectId && opticalPositions.has(m.x+","+m.y)) || m.kind==="pad"));
    return {...observed,markers,coverage};
}

function projectScene(state, scenario) {
    if (competitive(scenario)) {
        const ffa=scenario===FFA;
        const arena = state.arena;
        if (!arena) return EMPTY_SCENE;
        const carrier = state.artifact?.id.startsWith("artifact:unit:") ? state.artifact.id.slice("artifact:unit:".length) : null;
        const team = state.competitive.team;
        const markers = [{ kind:"center", team, ...arena.base.position, objectId:ffa ? "base:"+team : undefined,
            depotRadius:arena.deliveryRadiusMeters, label:"Главный центр" }];
        for (const drone of arena.units) markers.push({ kind:drone.role === "SCOUT" || drone.role === "COLLECTOR" ? drone.role.toLowerCase() : "built",
            ...drone.position, unitId:drone.id, artifact:drone.id === carrier || hasArtifact(drone),
            hull:drone.role === "COLLECTOR" || drone.role === "MEDIUM" ? "m" : drone.role === "LARGE" ? "l" : undefined,
            airborne:ffa ? drone.altitudeMeters != null : drone.role === "SCOUT",
            altitude:drone.altitudeMeters, locator:drone.locator, wave:drone.wave,
            xsHull:drone.model?.xsHull ?? (drone.role === "SCOUT" || drone.role === "DEBUG_SCOUT"),
            parts:installedParts(drone.model), battery:drone.model?.battery, team, heading:drone.headingRadians });
        for (const enemy of state.opponents) {
            const contact=ffa && state.contacts.find(item=>item.id===enemy.id);
            const affiliation = /^unit:(blue|red|green|amber)-(.*)$/i.exec(enemy.id);
            const scout = affiliation?.[2] === "scout";
            const base = enemy.kind === "CENTER";
            markers.push({ kind:base ? "center" : contact?.recoverable ? "wreck" : "evader", ...enemy.position,
                objectId:enemy.id, isDrone:!base, altitude:enemy.altitudeMeters, airborne:!ffa && affiliation ? scout : undefined,
                width:enemy.widthMeters, depth:enemy.depthMeters, radius:enemy.radiusMeters,
                targetUnitId:contact?.recoverable ? null : ffa ? enemy.id : enemy.id.slice(5),
                artifact:!ffa && enemy.id.slice(5)===carrier, xsHull:contact?.model?.xsHull ?? scout,
                parts:installedParts(contact?.model), battery:contact?.model?.battery, team:contact ? contact.team : affiliation?.[1].toUpperCase(),
                heading:contact?.headingRadians,label:base ? "Главный центр" : undefined });
        }
        for (const pile of state.piles) {
            const revealed = state.artifact?.id === "artifact:pile:" + pile.id;
            markers.push({kind:"pile", ...pile.position, radius:pile.radiusMeters, artifact:revealed,
                label:revealed ? "Артефакт" : "Куча "+pile.id, pileId:pile.id});
        }
        const walls = state.objects.filter(item => item.kind === "WALL").map(item => ({
            ...item.position,width:item.widthMeters,height:item.depthMeters,heightMeters:item.heightMeters
        }));
        return { markers,walls,hills:ffa && arena.units.some(u=>Array.isArray(u.model?.parts)),localFocus:ffa,bounds:{left:0,top:0,right:arena.mapWidth,bottom:arena.mapHeight} };
    }
    if (scenario === RECOVERY) {
        const markers = [["center", state.center?.position], ["pad", state.recoveryPad], ["relay", state.relay?.position, "relay"],
            ["collector", state.collector?.position, "collector"], ["recovered", state.recovered?.position, "recovered"]]
            .filter(([, point]) => validPoint(point)).map(([kind, point, unitId]) => ({ kind, ...point, unitId, xsHull:kind === "relay",
                airborne:unitId ? kind === "relay" : undefined, altitude:state.relay?.altitudeMeters,
                hull:kind === "collector" ? "m" : undefined }));
        for (const drop of state.droppedParts) markers.push({ kind: "pile", ...drop.position, radius: drop.radiusMeters });
        return { markers, walls: state.visibleWalls ?? [] };
    }
    if (scenario === "wave-speedlink" || scenario === CAMERA_MISSION) {
        const camera = scenario === CAMERA_MISSION;
        const markers = [["center", state.center?.position], [camera ? "relay" : "pursuer", camera ? state.relay : state.pursuer, camera ? "relay" : "pursuer"],
            [camera ? "target" : "evader", state.visibleTarget?.position], ["collector", state.collector, "collector"]]
            .filter(([, point]) => validPoint(point)).map(([kind, point, unitId]) => ({ kind, ...point, unitId,
                isDrone:kind === "evader", airborne:unitId ? kind !== "collector" : kind === "evader" ? true : undefined,
                altitude:state.altitudeMeters,xsHull:kind !== "collector",hull:kind === "collector" ? "m" : undefined }));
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
    ].filter(([, point]) => validPoint(point)).map(([kind, point, unitId]) => ({ kind, ...point, unitId, xsHull:kind === "scout",
        airborne:unitId ? kind !== "collector" : undefined,
        hull:kind === "collector" ? "m" : undefined, heading:kind === "collector" ? state.collectorHeadingRadians : undefined,
        altitude:kind === "built" ? state.assembledDrone?.altitudeMeters : assembly ? state.scoutAltitudeMeters : state.drone?.altitudeMeters,
        label:kind === "center" ? assembly ? "Мастерская" : "Главный центр" : undefined }));
    if (assembly) {
        for (const pile of state.piles) {
            markers.push({ kind: "pile", ...pile.position, radius: pile.radiusMeters, label:"Куча "+pile.id, pileId:pile.id });
        }
        for (const wagon of state.wagons) {
            markers.push({kind:"wagon", ...wagon.position, radius:wagon.radiusMeters, coupledTo:"collector", asset:partKey(wagon.part)});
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
    return { markers, walls };
}

function drawMap() {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height) return;
    const ratio = window.devicePixelRatio || 1;
    const pixelWidth = Math.round(width * ratio), pixelHeight = Math.round(height * ratio);
    if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
    if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.fillStyle = "#101a2b";
    context.fillRect(0, 0, width, height);

    const extents = scene.markers.filter(marker=>!marker.stale).map(marker => {
        const {x,y} = marker;
        const half = footprintScreenBounds(marker,1);
        return {left:x-half.x,right:x+half.x,top:y-half.y,bottom:y+half.y};
    });
    for (const wall of scene.walls) {
        extents.push({
            left: wall.x - wall.width / 2, right: wall.x + wall.width / 2,
            top: wall.y - wall.height / 2, bottom: wall.y + wall.height / 2
        });
    }
    if (scene.bounds && !scene.localFocus) extents.push(scene.bounds);
    overviewToggle.hidden=!extents.length;
    overviewView=null;
    if (!extents.length && !overview.hidden) overview.getContext("2d").clearRect(0,0,overview.width,overview.height);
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
    if (!overview.hidden) {
        const bounds = overviewGesture?.view.bounds ?? scene.bounds ?? {
            left:Math.min(left,...(scene.coverage??[]).map(c=>c.x-c.radius)),
            right:Math.max(right,...(scene.coverage??[]).map(c=>c.x+c.radius)),
            top:Math.min(top,...(scene.coverage??[]).map(c=>c.y-c.radius)),
            bottom:Math.max(bottom,...(scene.coverage??[]).map(c=>c.y+c.radius))
        };
        const rendered=drawOverview(overview,scene,bounds,{minX,minY,scale,width,height},mapSelection,inspectedKey);
        if (rendered) overviewView={...rendered,bounds};
    }
    const target = 66 / scale;
    const magnitude = 10 ** Math.floor(Math.log10(target));
    const grid = [1, 2, 5, 10].find(step => step * magnitude >= target) * magnitude;
    mapScale.textContent = `${grid} м на клетку`;
    context.save();
    clipCoverage(context,scene,{xAt,yAt,scale,width,height});
    context.strokeStyle = "#24354c";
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

    const orders = session ? mapOrders(session.latest,session.mapReceipts,mapSelection,Date.now()) : [];
    drawTacticalMap(context,scene,{xAt,yAt,scale,width,height},mapSelection,orders,inspectedKey);
    context.restore();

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
    const keys = new Set(scene.markers.filter(marker=>!unitMarker(marker)).map(marker => marker.kind));
    for (const marker of scene.markers.filter(unitMarker)) {
        if (marker.stale) { keys.add("reported"); continue; }
        if (marker.kind === "wreck") { keys.add("wreck"); continue; }
        const mods = unitSymbol(marker);
        keys.add(mods.air === true ? "air" : mods.air === false ? mods.grip ? "grip" : "ground" : "drone");
        for (const key of ["locator","wave","weapon"]) if (mods[key]) keys.add(key);
    }
    if (scene.markers.some(marker => marker.artifact)) keys.add("artifact");
    if (scene.walls.length) keys.add("wall");
    if (scene.hills) keys.add("slope");
    if (session?.mapReceipts.size || session?.latest?.active || session?.latest?.arena?.units.some(unit=>unit.activeOrderId!=null)) keys.add("order");
    if (mapSelection.size) keys.add("selected");
    const items = [...keys].map(key => {
        const [name,color,symbol] = MAP_SYMBOLS[key];
        const item = document.createElement("li");
        const icon = text("span",symbol,"legend-symbol");
        icon.style.color = color;
        icon.setAttribute("aria-hidden","true");
        item.append(icon,name);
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
    renderDiagnostics(state,scenario);
}
function refreshDiagnostics() {
    renderDiagnostics(session?.latest && {...session.latest,...session.live},session?.scenario);
}
telemetryPanel.addEventListener("toggle",refreshDiagnostics);
rawDetails.addEventListener("toggle",refreshDiagnostics);
function renderDiagnostics(state,scenario) {
    if (android) return;
    rawDetails.hidden=!state;
    if (state && (root.dataset.screen!=="systems" || !telemetryPanel.open)) return;
    rawState.textContent=state && rawDetails.open ? JSON.stringify(session?.wire,null,2) : "";
    if (!state) {
        details.replaceChildren(text("p", "Состояние появится после подключения.", "notice"));
        return;
    }

    if (competitive(scenario)) {
        const team = TEAM_NAME[state.competitive.team];
        const clock = scenario !== FFA && state.arena ? Math.ceil(state.arena.remainingTicks/60) : null;
        details.replaceChildren(stateRows([
            ["Команда",team],["Матч",competitiveStatus(state)],
            ...(clock == null ? [] : [["До конца",`${Math.floor(clock/60)}:${String(clock%60).padStart(2,"0")}`]]),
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
    mapFeedback(message,tone);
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
    if (show) { showBattleScreen("field"); resultPanel.scrollIntoView({block:"start"}); }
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
    disconnectButton.disabled = !!session?.leaving;
    disconnectButton.textContent = session?.observe ? "Выйти из просмотра" : "Покинуть комнату";
    updateRoomTools();
    renderCompetitiveHud(state);
    ffaLobby.hidden = ffaWorkshop.hidden = ffaAutoplay.hidden = true;
    if (android) {
        updateObserverControls(state);
        return;
    }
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
    resignMatch.hidden = true;
    const pursuit = session?.scenario === "wave-speedlink";
    const camera = session?.scenario === CAMERA_MISSION;
    const recovery = session?.scenario === RECOVERY;
    const assembly = !!session && session.scenario !== "recon" && !pursuit && !camera && !recovery;
    const range = session?.scenario === "training-range";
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
    const manual = canSend && optionEnabled[unit.value];
    controls.hidden = !state || !running || session.observe && !pursuit && !camera && !recovery;
    stopDemoButton.hidden = !session?.demo;
    commandRow.hidden = !showCommands;
    assemblyParts.hidden = !manual || !assembly || !state?.stock?.length;
    if (!assemblyParts.hidden) updatePartChoices(stockChoices, state.stock);
    recoveryControls.hidden = !showCommands || !recovery || !state?.spares?.length || !state.recovered;
    if (!recoveryControls.hidden) updatePartChoices(spareChoices, state.spares, true);
    repairButton.disabled = !canSend || !state?.canRepair || !spareChoices.querySelector("input:checked");
    newMissionButton.disabled = demoMissionButton.disabled = !!creation;
    unit.disabled = !canSend;
    updateMapControls();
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
            : "Подлетите к куче и запросите обзор локатора.";
    const eligible = {
        DEPLOY_COLLECTOR: !state.collector,
        ASSEMBLE_COLLECTOR: !!state.collector && !!state.stock?.length,
        ASSEMBLE: !state.assembledDrone && state.missing?.length === 0
    };
    for (const button of orderButtons) {
        button.hidden = !assembly || !eligible[button.dataset.order];
        button.disabled = !manual;
    }
}

function updateObserverControls(state) {
    updateLobbyMode();
    newMissionButton.disabled = demoMissionButton.disabled = findRoomsButton.disabled = joinRoomButton.disabled = !!creation;
    const canAutomate=session && !session.observe && state?.phase==="RUNNING" && session.scenario!==PVP;
    ffaAutoplay.hidden=!canAutomate || !!session.demo;
    stopDemoButton.hidden=!session?.demo || state?.phase!=="RUNNING";
    if (session?.scenario===FFA && state?.phase==="WAITING") updateFfaLobby(session,state);
    const cameras=battleNav.querySelector('[data-screen="systems"]');
    cameras.hidden=!(session?.scenario===CAMERA_MISSION && state?.camera) && debugCamera.panel.hidden;
    if (cameras.hidden && root.dataset.screen==="systems") showBattleScreen("field");
    cameraPanel.sync(session,state,root.dataset.screen==="systems");
    updateMapControls();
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
    pvpClock.hidden = session.scenario === FFA;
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
    controls.hidden = !state || session.observe || !running && state.phase !== "WAITING";
    stopDemoButton.hidden = speedlinkControls.hidden = speedlinkInputs.hidden = true;
    repairButton.disabled = true;
    assemblyParts.hidden = recoveryControls.hidden = true;
    unit.disabled = !control;
    newMissionButton.disabled = !!creation;
    cameraPanel.sync(session, null);
    resignMatch.hidden = !state || session.observe || !["WAITING","RUNNING"].includes(state.phase);
    resignMatch.textContent = state?.phase === "WAITING" ? "Закрыть комнату" : "Сдаться";
    resignMatch.disabled = !!session.sending;
    if (!state) return;
    missionGoal.textContent = competitiveGoal(state,collector);
    commandRow.hidden = true;
}


function updateFfaLobby(current,state) {
    const slots=current.ffaSlots ?? [];
    const occupied=slots.filter(slot=>slot.occupied).length;
    const host=state.competitive.team===(current.roomOwner ?? "BLUE") && !current.observe;
    ffaLobby.hidden=false;
    ffaStart.hidden=!host;
    ffaStart.disabled=occupied<2 || current.sending;

    ffaLobbyStatus.textContent=host?"Пригласите участников. Для запуска нужно не меньше двух игроков.":"Матч запускает создатель комнаты.";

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
        const numbers = new Map();
        unit.replaceChildren(...units.map(actor=>{
            const name = FFA_UNIT[actor.role] ?? "Дрон";
            const index = (numbers.get(actor.role) ?? 0)+1;
            numbers.set(actor.role,index);
            return new Option(units.filter(unit=>unit.role===actor.role).length>1 ? name+" "+index : name,actor.id);
        }));
        if(values.includes(old)) unit.value=old;
    }
    const actor=units.find(item=>item.id===unit.value);
    controls.hidden=!active;
    assemblyParts.hidden=recoveryControls.hidden=true;
    stopDemoButton.hidden=!active||!current.demo;
    ffaAutoplay.hidden=!active||!!current.demo||!arena?.workshop?.tier;
    ffaAutoplay.disabled=!!current.sending;
    unit.disabled=!allowed;
    speedlinkControls.hidden=!active||!actor?.wave;
    speedlinkInputs.hidden=speedlinkControls.hidden||!current.speedlink?.control;
    startControl.hidden=actor?.altitudeMeters==null;
    startControl.disabled=!allowed||!!current.speedlinkOpening;
    startObserve.disabled=!allowed||!!current.speedlinkOpening;
    closeLink.disabled=!current.speedlink;
    resignMatch.hidden=!active;
    resignMatch.textContent="Сдаться";
    resignMatch.disabled=!!current.sending;
    cameraPanel.sync(current,null);
    if (state?.phase==="WAITING") updateFfaLobby(current,state);
    missionGoal.textContent=state?.phase==="ELIMINATED"?"Ваш центр уничтожен. Остальные стороны продолжают матч."
        :running?"Уничтожьте главные центры соперников. Мастерская собирает дроны из доставленных деталей.":"";
    commandRow.hidden=true;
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
    } finally {
        current.sending=false;
        if (session === current) updateControls();
    }
});

ffaAutoplay.addEventListener("click",()=>{
    if (!session || session.observe || session.demo || session.latest?.phase!=="RUNNING" ||
            (android ? session.scenario===PVP : session.scenario!==FFA) || ffaAutoplay.hidden || ffaAutoplay.disabled) return;
    const current=session;
    current.demo={started:!android,moves:new Map()};
    if (android) current.speedlinkStarted=false;
    updateControls();
    if (!android) void runDemo(current,current.demo);
});
ffaBlueprint.addEventListener("change",updateControls);
ffaWave.addEventListener("change",updateControls);
ffaCustomParts.addEventListener("change",updateControls);
ffaBuild.addEventListener("click",()=>{
    if (session?.scenario!==FFA||ffaBuild.disabled) return;
    const parts=selectFfaParts(session.latest?.arena.workshop);
    if (parts&&!parts.missing.length) void sendManual({type:"ASSEMBLE",partIds:parts.ids});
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

async function gameRequest(path, connection, method = "GET", order, attempts=2) {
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
        if (attempts && response.status===429 && body.error==="ORDER_RATE_LIMIT" && Number.isFinite(body.retryAfterMs)) {
            await new Promise(resolve=>setTimeout(resolve,Math.min(1100,Math.max(1,body.retryAfterMs))+5));
            connection.controller.signal.throwIfAborted();
            return gameRequest(path,connection,method,order,attempts-1);
        }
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
    if (!current || control && (current.observe || android && !current.demo) || current.speedlinkOpening || current.speedlink?.control === control) return;
    current.speedlinkOpening = true;
    updateControls();
    let channel;
    try {
        await releaseSpeedlink(current);
        if (session !== current || current.latest?.phase !== "RUNNING" || android && control && !current.demo) return;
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
        if (state.phase !== "WAITING" && (!current.slotsPhase || crewPanel.open || !mcpPanel.hidden) && Date.now() >= (current.nextRoster ?? 0)) {
            current.nextRoster=Date.now()+2500;
            void refreshRoomSlots(current);
        }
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
        if (current.scenario === "wave-speedlink" && !current.observe && (!android || current.demo) && !current.speedlinkStarted && current.latest?.speedlinkLinked) {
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
    if (current.scenario !== scenario || summary.phase !== "RUNNING") {
        const feed = current.sensorFeed;
        current.sensorFeed = null;
        feed?.close();
        current.waveAt = 0;
        current.waveGroups = [];
        current.radioGroups = [];
        current.sensorSummary = null;
        current.sensorDetails = null;
        current.retryFeed = 0;
    }
    if (current.scenario !== scenario) {
        current.legacySensors = false;
        resetMapInput();
        releaseSpeedlink(current);
        current.speedlinkStarted = false;
        current.locators.clear();
        current.mapContacts.clear();
        current.mapReceipts.clear();
        current.latest = current.report = null;
        current.matchStats = newMatchStats();
        resultPanel.hidden = true;
        current.demo = null;
        scanPanel.hidden = true;
    }
    const observations = [];
    if (summary.phase === "RUNNING" && !current.legacySensors) {
        try {
            const wave=current.sensorFeed && current.waveGroups && performance.now()-current.waveAt<1400;
            const data=await gameRequest(wave?"/radio-observations":"/observations",current);
            if (session!==current || generation<current.appliedView) return current.latest;
            current.radioGroups=data.observations.filter(g=>g.channel!=="WAVE");
            if (!wave) current.waveGroups=data.observations.filter(g=>g.channel==="WAVE");
            current.sensorSummary=summary;
            if (current.waveGroups?.length && !current.sensorFeed && Date.now()>=(current.retryFeed??0)) startSensorFeed(current);
            fillSensorData(current,observations);
        } catch(error) {
            if (error.status!==404) throw error;
            current.legacySensors=true;
        }
    }
    if (summary.phase === "RUNNING" && current.legacySensors) {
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
    return drawObservations(current,summary,scenario,observations);
}

function fillSensorData(current,views) {
    const groups=new Map();
    for (const g of [...(current.waveGroups??[]),...(current.radioGroups??[])]) groups.set(g.view.locator.id,g);
    current.sensorDetails=new Map();
    for (const g of [...groups.values()].sort((a,b)=>a.view.tick-b.view.tick)) {
        views.push(g.view);
        for (const part of g.drones) current.sensorDetails.set(part.unitId,part);
    }
}
function startSensorFeed(current) {
    const url=new URL("/api/v2/speedlink",current.server);
    url.protocol=url.protocol==="https:"?"wss:":"ws:";
    let socket;
    try { socket=new WebSocket(url,"w22ndc.v3.text"); } catch {current.retryFeed=Date.now()+5000;return;}
    current.sensorFeed=socket;
    socket.onopen=()=>socket.send(JSON.stringify([1,1,current.token,"map-"+crypto.randomUUID(),current.id]));
    socket.onmessage=event=>{
        if (session!==current || current.sensorFeed!==socket) return;
        try {
            const [op,data]=JSON.parse(event.data);
            if (op===2) socket.send("[69,2]");
            if (op===127) socket.close();
            if (op===70 && Array.isArray(data)) {
                current.waveGroups=data;
                current.waveAt=performance.now();
                if (current.latest?.phase==="RUNNING" && current.sensorSummary) {
                    const views=[];fillSensorData(current,views);
                    drawObservations(current,current.sensorSummary,current.scenario,views);
                }
                if (!data.length) socket.close();
            }
        } catch {socket.close();}
    };
    socket.onclose=()=>{if(current.sensorFeed===socket){current.sensorFeed=null;current.waveAt=0;current.retryFeed=Date.now()+3000;}};
    const close = () => socket.close();
    current.controller.signal.addEventListener("abort", close, {once:true});
    socket.addEventListener("close", () => current.controller.signal.removeEventListener("abort", close), {once:true});
}
function drawObservations(current,summary,scenario,observations) {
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
    invitePicker.hidden=true;
    revealKey.textContent="Показать ключ подключения";
    inviteKind.value=connection.observe || android?"observationCode":"controlCode";
    revealKey.setAttribute("aria-expanded","false");
    crewPanel.open=false;
    delete crewPanel.dataset.phase;
    delete crewRows.dataset.signature;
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
        locators:new Set(), mapContacts:new Map(), mapReceipts:new Map(),viewGeneration:0,appliedView:0,matchStats:newMatchStats() };
    unit.value = connection.scenario === RECOVERY ? "RELAY" : "SCOUT";
    showBattleScreen("field");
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
        const settings=request.scenario===FFA ? {mode:"ffa",...(debug?{debug:true,publicRoom:false}:{})}
            : request.scenario===PVP ? {mode:"pvp"} : {mode:"campaign",campaign:{mission:request.scenario}};
        const mission = await gameRequest("/missions",request,"POST",{...settings,playerName:pilotName.value.trim()});
        if (creation !== request) return;
        const id = mission?.gameId;
        if (typeof id !== "string" || typeof mission?.token !== "string") {
            throw new Error("Сервер не вернул данные новой миссии");
        }
        form.elements.mission.value = request.scenario;
        beginSession({ server: request.server, scenario: request.scenario, id, token: mission.token, controlCode:mission.controlCode, roomCode:mission.roomCode,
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
        const game = await gameRequest("/join-room",request,"POST",{requestId:joinRequestId(request.server,gameId),playerName:pilotName.value.trim()});
        if (creation !== request) return;
        roomList.hidden = true;
        beginSession({server:request.server,scenario:game.mission,id:game.gameId,token:game.token,controlCode:game.controlCode, roomCode:game.roomCode,observationCode:game.observationCode});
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
        const game = await gameRequest("/join-code", request, "POST", {roomCode, requestId:joinRequestId(request.server, roomCode),playerName:pilotName.value.trim()});
        if (creation !== request) return;
        form.elements.mission.value = game.mission;
        beginSession({server:request.server, scenario:game.mission, id:game.gameId, token:game.token,
            controlCode:game.controlCode, roomCode:game.roomCode, observationCode:game.observationCode,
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
    if (android || !current?.latest || current.sending || current.demo || current.observe) return;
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
            try {
                const result = await gameRequest("/order-result/"+orderId,current);
                current.mapReceipts.delete(orderId);
                if (session === current) drawMap();
                return result;
            }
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
            progress(message) {
                if (!active()) return;
                feedback(message);
                },
            scan(unitId) { checkActive(); return scanLocator(current, unitId); }
        };
        if (current.scenario === FFA) await playFfa(game);
        else if (current.scenario === CAMERA_MISSION) await playCameraMission(game, cameraPanel);
        else if (current.scenario === RECOVERY) await playRecovery(game);
        else await playMission(current.scenario, game);
        if (active()) feedback("Автопрохождение завершено");
    } catch (error) {
        if (active()) {
            feedback(error.message, "error");
        }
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
    void joinByCode();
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
    if (current.leaving || leaveDialog.open) return;
    if (current.latest?.phase === "RUNNING") {
        const side=current.latest?.competitive?.team ?? "PLAYER";
        const shared=(current.roster ?? []).filter(p=>p.side===side).length>1;
        document.querySelector("#leave-description").textContent = shared ? "Другие управляющие вашей стороны останутся в игре." : competitive(current.scenario)
            ? "Ваша сторона выбывает из матча." : "Учебная комната закроется.";
        leaveDialog.returnValue = "";
        const confirmed = await new Promise(resolve => {
            leaveDialog.addEventListener("close", () => resolve(leaveDialog.returnValue === "leave"), {once:true});
            leaveDialog.showModal();
        });
        if (!confirmed || session !== current) return;
    }
    current.leaving = true;
    disconnectButton.disabled = true;
    try {
        for (let attempt=0;;attempt++) {
            try { await gameRequest("/room-membership",current,"DELETE"); break; }
            catch (error) {
                if (error.status === 401 || error.status === 404) break;
                if (error.status !== 409 || attempt >= 2 || session !== current) throw error;
                await new Promise(resolve => setTimeout(resolve,300));
            }
        }
    } catch (error) {
        if (session === current) {
            reportRoomAction("Не удалось покинуть комнату. " + error.message);
            status(error.message,"error");
        }
        return;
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

async function scanSelection() {
    const current = session;
    const detector = locatorUnit(current);
    if (!mapOrdersAvailable() || !detector || !mapSelection.has(detector.id) || current.scanning || current.sending) return;
    current.scanning = true;
    updateControls();
    try {
        await scanLocator(current, detector.id);
        if (session === current) {
            scanPanel.open = true;
            mapFeedback(scanSummary.textContent);
        }
    } catch (error) {
        if (session === current) feedback(error.message, "error");
    } finally {
        current.scanning = false;
        if (session === current) updateControls();
    }
}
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
    feedback(android ? "Автопрохождение остановлено." : "Автопрохождение остановлено. Можно продолжить вручную.");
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
if (!android) bindSteering(speedlinkInputs, () => root.dataset.screen==="room" || leaveDialog.open ? null : session?.speedlink);
function resetMapInput() {
    mapCamera = null;
    mapGesture = null;
    overviewGesture = null;
    mapSelection.clear();
    inspectedKey=null;
    multiPick=false;
    lastGroup=null;
    controlGroups.clear();
    inspectedUnits.clear();
    inspectionRequest=null;
    mapDestination = null;
    mapMode = null;
    mapTouches.clear();
    mapObjectActions.hidden = true;
    mapFeedback("");
}

function mapOrdersAvailable() {
    const state = session?.latest;
    return !android && state?.phase === "RUNNING" && !session.observe && !session.demo && (!state.competitive || !!state.arena);
}

function commandsFor(marker) {
    if (!marker.unitId) return [];
    const channel = session?.speedlink;
    if (channel?.control && channel.stream && (["pursuer","relay"].includes(marker.unitId) || session.scenario===FFA && channel.unitId===marker.unitId)) return [];
    const routed=session?.units?.find(unit => unit.id === marker.unitId)?.orders ?? [];
    const info=inspectedUnits.get(marker.unitId);
    return info ? routed.filter(type=>info.orders?.available.includes(type)) : routed;
}

function selectableMarkers() { return scene.markers.filter(marker => commandsFor(marker).length > 0); }

function renderMapUnitButtons(markers) {
    const entries = markers.map(marker => [marker.unitId, MAP_SYMBOLS[marker.kind]?.[0] ?? "Дрон"]);
    const roles = new Map((session?.latest?.arena?.units ?? []).map(unit => [unit.id,FFA_UNIT[unit.role]]));
    const labels = new Map();
    for (const [id,label] of entries) {
        const name = roles.get(id) ?? label;
        labels.set(name,(labels.get(name) ?? 0)+1);
    }
    const signature = JSON.stringify(entries.map(([id,label])=>[id,roles.get(id) ?? label]));
    if (mapUnits.dataset.signature !== signature) {
        mapUnits.dataset.signature = signature;
        const numbers = new Map();
        mapUnits.replaceChildren(...entries.map(([id,label])=>{
            const name = roles.get(id) ?? label;
            const index = (numbers.get(name) ?? 0)+1;
            numbers.set(name,index);
            const button = text("button",labels.get(name)>1 ? name+" "+index : name,"tonal");
            button.type = "button";
            button.dataset.unit = id;
            button.addEventListener("click",event=>setMapSelection([id],event.shiftKey || multiPick,true));
            return button;
        }));
    }
    for (const button of mapUnits.children)
        button.setAttribute("aria-pressed",String(mapSelection.has(button.dataset.unit)));
}

function updateMapControls() {
    if (android) {
        mapCommandBar.hidden = !session?.latest || session.latest.phase==="WAITING";
        renderSelectionHud();
        return;
    }
    const enabled = mapOrdersAvailable();
    const markers = scene.markers.filter(m=>m.unitId && !m.stale);
    const selectable = new Set(markers.map(marker => marker.unitId));
    const previousCount = mapSelection.size;
    for (const id of mapSelection) if (!selectable.has(id)) mapSelection.delete(id);
    if (mapSelection.size !== previousCount) {
        mapFeedback(mapSelection.size ? "Выделено юнитов — " + mapSelection.size : "Выберите юниты.");
        drawMap();
    }
    const marker = mapSelection.size === 1 && markers.find(item => mapSelection.has(item.unitId));
    const canTurn = enabled && !!marker && commandsFor(marker).includes("TURN");
    if (!mapSelection.size || mapMode === "turn" && !canTurn) mapMode = null;
    if (!mapSelection.size || !enabled || !mapObjectActions.hidden && !mapObjects().some(m=>markerKey(m)===mapObjectActions.dataset.key)) mapObjectActions.hidden = true;
    renderMapUnitButtons(markers);
    mapCommandBar.hidden = !session?.latest || session.latest.phase==="WAITING";
    mapHint.textContent = touchMap ? "Выберите юнита и коснитесь цели. Два пальца перемещают и приближают карту."
        : "ЛКМ выделяет, ПКМ задаёт цель. Колесо меняет масштаб, перетаскивание ПКМ перемещает карту.";
    canvas.dataset.select = String(enabled);
    canvas.dataset.target = String(enabled && !!mapMode);
    mapTouchOrder.hidden = !enabled || !markers.some(m=>mapSelection.has(m.unitId) && commandsFor(m).includes("GO"));
    mapTouchOrder.disabled = !!session?.sending;
    mapTouchOrder.setAttribute("aria-pressed", String(mapMode === "order"));
    mapTurn.hidden = !canTurn;
    mapTurn.disabled = !!session?.sending;
    mapTurn.setAttribute("aria-pressed", String(mapMode === "turn"));
    const flyer = enabled && marker && marker.airborne && selectedUnitId(session)===marker.unitId && commandsFor(marker).includes("GO") && altitudeTarget(session.latest);
    altitudeControls.hidden = !flyer;
    if (flyer) {
        altitudeValue.textContent = flyer.height.toFixed(1) + " м";
        altitudeDown.disabled = flyer.height <= 0.05 || !!session.sending;
        altitudeUp.disabled = flyer.height >= flyer.limit - 0.05 || !!session.sending;
    }
    renderSelectionHud();
    updateDroneModels();
}

function updateDroneModels() {
    const state = session?.latest;
    if (!state) {
        droneModels.update([]);
        mapInspectModel.hidden = true;
        return;
    }
    const id = mapSelection.size===1 ? [...mapSelection][0] : null;
    if (!id) {droneModels.update([]);mapInspectModel.hidden=true;return;}
    const marker = scene.markers.find(item => id && item.unitId === id);
    if (!marker) { droneModels.update([]); mapInspectModel.hidden=true; return; }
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
    mapObjectActions.hidden = true;
    inspectedKey=null;
    mapMode=null;
    if (!extend) mapSelection.clear();
    for (const id of ids) {
        if (extend && toggle && mapSelection.has(id)) mapSelection.delete(id);
        else mapSelection.add(id);
    }
    const lead = mapSelection.values().next().value;
    const option = lead && [...unit.options].find(item => selectedUnitId(session, item.value) === lead);
    if (option) unit.value = option.value;
    if (!android) mapFeedback("");
    updateControls();
    drawMap();
}

function mapObjects() {
    return scene.markers.concat(scene.walls.map(w=>({...w,kind:"wall",depth:w.height})));
}
function objectAt(point,view,objects=mapObjects()) {
    if (scene.coverage && !inSight(toWorld(point,view),scene.coverage)) return null;
    return hitMarker(objects,point,view);
}
function inspectedMarker() {
    return inspectedKey && mapObjects().find(m=>markerKey(m)===inspectedKey);
}
function chooseObject(marker) {
    setMapSelection([],false);
    inspectedKey=markerKey(marker);
    if (!android) mapFeedback("");
    updateMapControls(); drawMap();
}
function markedUnits() {return scene.markers.filter(m=>m.unitId && mapSelection.has(m.unitId));}
function nameOf(marker) {
    const row=session?.latest?.arena?.units.find(u=>u.id===marker.unitId);
    return FFA_UNIT[row?.role] ?? marker.label ?? MAP_SYMBOLS[marker.kind]?.[0] ?? "Объект";
}
function droneId(marker) {
    if (marker.unitId) return marker.unitId;
    if (marker.kind==="evader" && marker.objectId==="target:2") return "evader";
    if (unitMarker(marker) && marker.objectId?.startsWith("unit:")) return marker.objectId.slice(5);
    return null;
}
function sameSnapshot(current,stamp) { return session===current && inspectionRequest===stamp; }
function loadInspections(markers) {
    const current=session;
    if (current?.sensorDetails) {
        inspectedUnits.clear();
        for (const marker of markers) {
            const id=droneId(marker),info=current.sensorDetails.get(id);
            if (info) inspectedUnits.set(id,info);
        }
        return;
    }
    const views=current?.wire?.observations ?? [];
    const ids=[...new Set(markers.map(droneId).filter(Boolean))].sort();
    const stamp=JSON.stringify([current?.id,current?.appliedView,ids]);
    if (inspectionRequest===stamp) return;
    inspectionRequest=stamp;
    const calls=new Map();
    for (const id of ids) {
        const view=views.find(v=>v.locator.sightRadiusMeters!=null && (v.locator.id===id ||
            v.objects.some(o=>o.id==="unit:"+id || id==="evader" && o.id==="target:2")));
        if (!view) {inspectedUnits.delete(id);continue;}
        const addr=view.locator.id;
        if (!calls.has(addr)) calls.set(addr,[]);
        calls.get(addr).push(id);
    }
    for (const id of inspectedUnits.keys()) if (!ids.includes(id)) inspectedUnits.delete(id);
    for (const [addr,group] of calls) for (let i=0;i<group.length;i+=64) {
        const batch=group.slice(i,i+64);
        gameRequest("/drone-info/"+addr,current,"POST",{unitIds:batch}).then(report=>{
            if (!sameSnapshot(current,stamp)) return;
            batch.forEach(id=>inspectedUnits.delete(id));
            for (const item of report.drones) inspectedUnits.set(item.unitId,item);
            renderSelectionHud();
        }).catch(()=>{
            if (!sameSnapshot(current,stamp)) return;
            batch.forEach(id=>inspectedUnits.delete(id));
            renderSelectionHud();
        });
    }
}
const ACTION_LABELS={GO:"Движение",TURN:"Разворот",FACE_PILE:"Повернуться к куче",INSPECT:"Осмотреть деталь",
    TAKE:"Взять деталь",PUT_CARGO:"В кузов",PUT_GROUND:"На землю",HITCH:"Прицепить",DETACH:"Отцепить",UNLOAD:"Разгрузить",
    FIRE:"Атака",REARM:"Сменить магазин",REPAIR:"Восстановить"};
const targetActions=new Set(["FACE_PILE","INSPECT","TAKE","REPAIR","FIRE"]);
function selectedActor(marker) {
    const id=droneId(marker),info=inspectedUnits.get(id);
    if (info) return {...(marker.unitId && session.latest?.arena?.units.find(u=>u.id===id)),...info,...info.payload};
    if (!marker.unitId) return null;
    const state=session.latest;
    return state.arena?.units.find(u=>u.id===id) ?? session.wire?.observations.map(v=>
        v.telemetry?.aircraft?.[id] ?? v.telemetry?.ground?.[id]).find(Boolean);
}
function personalAction(actor,type) {
    const cargo=actor?.cargo;
    const held=actor?.heldPart ?? cargo?.heldPart;
    if (type==="PUT_CARGO") return !!held && !held.towOnly;
    if (type==="PUT_GROUND" || type==="HITCH") return !!held;
    if (type==="DETACH") return !!(actor?.tow?.length || cargo?.wagons?.length);
    if (type==="UNLOAD") return !!(cargo?.length || cargo?.parts?.length || actor?.tow?.length || cargo?.wagons?.length);
    return true;
}
const primaryFacts=new Set(["Текущий приказ","В захвате","Прочность","Боезапас","В куче","Верхняя деталь","Уровень цеха"]);
function renderSelectionFacts(container, rows) {
    const key=JSON.stringify(rows);
    if (container.dataset.signature===key) return;
    container.dataset.signature=key;
    container.replaceChildren(...rows.flatMap(([label,value])=>[text("dt",label),text("dd",value)]));
}
function renderSelectionHud() {
    const state=session?.latest;
    if (!state) return;
    const chosen=markedUnits(), object=inspectedMarker(), single=object ?? (chosen.length===1 ? chosen[0] : null);
    if (inspectedKey && !object) {inspectedKey=null;mapFeedback("Контакт потерян.");}
    loadInspections(object?[object]:chosen);
    const actor=single && selectedActor(single);
    const ownBase=single && ["center","workshop"].includes(single.kind) && !single.targetUnitId &&
        (!state.competitive || single.team===state.competitive.team);
    hud["selection-title"].textContent=single ? nameOf(single) : chosen.length ? "Выбрано дронов · "+chosen.length : android ? "Коснитесь объекта на карте" : "Выберите объект";
    hud["selection-side"].textContent=TEAM_NAME[single?.team ?? actor?.team] ?? "";
    const icons=hud["selection-icons"], iconMarkers=chosen.length>1 ? chosen : [];
    const signature=JSON.stringify(iconMarkers.map(m=>[markerKey(m),m.kind,m.team,unitSymbol(m),nameOf(m)]));
    if (icons.dataset.signature!==signature) {
        icons.dataset.signature=signature;
        icons.replaceChildren(...iconMarkers.map(m=>{
            const linked=!!m.unitId && chosen.length>1;
            const tile=document.createElement(linked?"button":"span");
            tile.className="unit-portrait";
            tile.title=nameOf(m);
            tile.setAttribute("aria-label",nameOf(m));
            if (linked) {
                tile.type="button";tile.dataset.unit=m.unitId;
                tile.addEventListener("click",e=>setMapSelection([m.unitId],e.shiftKey || multiPick,true));
            }
            const icon=document.createElement("canvas");icon.setAttribute("aria-hidden","true");portrait(icon,m);tile.append(icon);
            return tile;
        }));
    }
    const rows=single ? selectionFacts(single,actor,state,ownBase) : [];
    if (android && single?.kind==="pile" && !rows.some(([key])=>key==="В куче"))
        rows.push(["В куче","Количество неизвестно"]);
    const detector=single?.unitId && session.wire?.observations.find(v=>v.locator.id===single.unitId)?.locator;
    if (Number.isFinite(detector?.sightRadiusMeters)) rows.push(["Обзор",detector.sightRadiusMeters.toFixed(1)+" м"]);
    if (actor?.orders && !Array.isArray(actor.orders)) {
        const active=actor.orders.current;
        rows.push(["Текущий приказ",active?(ACTION_LABELS[active.type]??active.type)+" № "+active.id:"Свободен"]);
        if (actor.orders.queue.length) rows.push(["Очередь",actor.orders.queue.map(o=>ACTION_LABELS[o.type]??o.type).join(" → ")]);
    }
    const factsPanel=document.querySelector("#selection-details");
    factsPanel.hidden=!single;
    const identity=single ? markerKey(single) : "";
    if (factsPanel.dataset.object!==identity) { factsPanel.dataset.object=identity; factsPanel.open=!!android && !droneId(single ?? {}); }
    const headline=([label])=>primaryFacts.has(label) || android && (label==="Энергия" || label==="Высота");
    renderSelectionFacts(hud["selection-facts"],rows.filter(headline));
    renderSelectionFacts(document.querySelector("#selection-measurements"),rows.filter(row=>!headline(row)));
    renderEquipment(hud["selection-equipment"],hud["part-description"],single && droneId(single)?partLoadout(single,actor):[],single && markerKey(single));
    if (android) return;
    const can=mapOrdersAvailable(), available=new Set(can?chosen.flatMap(commandsFor):[]);
    const busy=!!session.sending;
    hud["map-multi"].hidden=!touchMap || !mapUnits.children.length;
    hud["map-multi"].setAttribute("aria-pressed",String(multiPick));
    hud["map-center"].hidden=!single && !chosen.length;
    hud["map-attack"].hidden=!available.has("FIRE");hud["map-attack"].disabled=busy;
    hud["map-attack"].setAttribute("aria-pressed",String(mapMode==="FIRE"));
    hud["map-stop"].hidden=!available.size;hud["map-stop"].disabled=busy;
    hud["map-scan"].hidden=!can || chosen.length!==1 || !session.units?.some(u=>u.id===single?.unitId && u.locator);
    hud["map-scan"].disabled=!!session.scanning || busy;
    hud["map-workshop"].hidden=!(can && ownBase && (state.arena?.workshop || state.workshop));
    const own=can && chosen.length===1 && single?.unitId;
    hud["map-link"].hidden=!(own && (session.scenario===FFA ? unitSymbol(single).wave :
        ["relay","pursuer"].includes(own) && [RECOVERY,CAMERA_MISSION,"wave-speedlink"].includes(session.scenario)));
    hud["map-optics"].hidden=!(own==="relay" && session.scenario===CAMERA_MISSION && state.camera);
    const extra=hud["map-cargo-actions"];
    const types=Object.keys(ACTION_LABELS).filter(t=>available.has(t) && !["GO","TURN","FIRE"].includes(t));
    if (extra.dataset.types!==types.join()) {
        extra.dataset.types=types.join();
        extra.replaceChildren(...types.map(type=>{
            const b=text("button",ACTION_LABELS[type]);b.type="button";b.dataset.command=type;
            b.onclick=()=>performHudAction(type);
            return b;
        }));
    }
    for (const b of extra.children) {
        const type=b.dataset.command;
        b.disabled=busy || !chosen.some(m=>commandsFor(m).includes(type) && personalAction(selectedActor(m),type));
        if (targetActions.has(type)) b.setAttribute("aria-pressed",String(mapMode===type));
    }
}
function performHudAction(type) {
    if (!mapOrdersAvailable() || session.sending) return;
    if (targetActions.has(type)) {changeMapMode(type,"Укажите объект на карте · "+ACTION_LABELS[type]);return;}
    const actors=markedUnits().filter(m=>commandsFor(m).includes(type) && personalAction(selectedActor(m),type));
    if (actors.length) void sendMapOrders(actors.map(m=>({type,unitId:m.unitId})),actors[0]);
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

function showMapObjectActions(marker, selected) {
    const title = text("strong",marker.label ?? MAP_SYMBOLS[marker.kind]?.[0] ?? "Объект");
    const actions = text("div","","command-row");
    const current = session;
    const key=markerKey(marker);
    mapObjectActions.dataset.key=key;
    for (const {label,orders} of objectActions(marker,selected,current.latest,commandsFor)) {
        const button = text("button",label,"tonal");
        button.type = "button";
        button.addEventListener("click",() => {
            if (session!==current) return;
            const live=mapObjects().find(m=>markerKey(m)===key);
            const action=live && objectActions(live,markedUnits(),current.latest,commandsFor).find(a=>a.label===label);
            if (action) void sendMapOrders(action.orders,live);
            else {mapObjectActions.hidden=true;mapFeedback("Действие больше недоступно.");}
        });
        actions.append(button);
    }
    const close = text("button",actions.childElementCount ? "Закрыть" : "Нет доступных действий","text-button");
    close.type = "button";
    close.addEventListener("click",() => { mapObjectActions.hidden=true; canvas.focus({preventScroll:true}); });
    const info=text("button","Сведения","text-button");
    info.type="button";info.onclick=()=>{const live=mapObjects().find(m=>markerKey(m)===key);if(live) chooseObject(live);};
    actions.append(info,close);
    mapObjectActions.replaceChildren(title,actions);
    mapObjectActions.hidden = false;
}

function orderFromMap(screen, mode = "order") {
    const current = session;
    if (!projection || !mapOrdersAvailable() || current.sending) return;
    const markers = selectableMarkers().filter(marker => mapSelection.has(marker.unitId));
    if (!markers.length) { mapFeedback("Сначала выделите свои юниты."); return; }
    const point = toWorld(screen, projection);
    const [lead] = markers;
    if (mode === "turn") {
        return sendMapOrders(markers.length === 1 && commandsFor(lead).includes("TURN")
            ? [{type:"TURN",unitId:lead.unitId,headingRadians:Math.atan2(point.y-lead.y,point.x-lead.x)}] : [],point);
    }
    const object = objectAt(screen,projection,mapObjects().filter(m=>!mapSelection.has(m.unitId)));
    if (targetActions.has(mode)) {
        const action=object && objectActions(object,markers,current.latest,commandsFor).find(a=>a.orders[0]?.type===mode);
        if (action) return sendMapOrders(action.orders,object);
        mapFeedback("Для этого действия нужна подходящая видимая цель в пределах досягаемости.","error");
        return;
    }
    if (object) { showMapObjectActions(object,markers); return; }
    const orders = formation(markers.filter(marker=>commandsFor(marker).includes("GO")),point,scene.bounds)
        .map(order=>({type:"GO",...order}));
    return sendMapOrders(orders,point);
}

async function submitTacticalOrder(current,order) {
    if (order.type!=="GO") return commandRequest(current,order);
    const book=inspectedUnits.get(order.unitId)?.orders;
    const active=current.latest?.arena?.units.find(u=>u.id===order.unitId)?.activeOrderId;
    const pendingHere=[...current.mapReceipts.values()].some(entry=>entry.unitId===order.unitId && entry.type==="GO");
    if (book?.current || book?.queue.length || active!=null || pendingHere) {
        await cancelUnitOrders(current,order.unitId);
        if (session!==current) throw Error("Комната закрыта");
        return commandRequest(current,order);
    }
    try {return await commandRequest(current,order);}
    catch(error) {
        if (session!==current || error.status!==409 || error.code!=="UNIT_BUSY") throw error;
        await cancelUnitOrders(current,order.unitId);
        return commandRequest(current,order);
    }
}

async function sendMapOrders(orders,point) {
    const current = session;
    if (!mapOrdersAvailable() || current.sending) return;
    mapObjectActions.hidden = true;
    if (!orders.length) { mapFeedback("Выделенные юниты не могут выполнить этот приказ.", "error"); return; }
    current.sending = true;
    mapFeedback("Отправляем приказ…");
    updateControls();
    drawTarget(point);
    try {
        const results = await Promise.allSettled(orders.map(order => submitTacticalOrder(current,order)));
        if (session !== current) return;
        const accepted = results.filter(result => result.status === "fulfilled");
        const failure = results.find(result => result.status === "rejected");
        const message = failure ? "Принято " + accepted.length + " из " + results.length + ". " + failure.reason.message
            : results.length === 1 ? "Приказ № " + accepted[0].value.orderId + " принят" : "Приказы приняты — " + accepted.length;
        mapFeedback(message, failure ? "error" : "");
        if (competitive(current.scenario) && accepted.length) void showCompetitiveResults(current,accepted.map(result => result.value));
    } finally {
        current.sending = false;
        updateControls();
    }
}

function touchPair() {
    const [a,b] = [...mapTouches.values()];
    return { point:{x:(a.x+b.x)/2,y:(a.y+b.y)/2}, distance:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)) };
}

canvas.addEventListener("pointerdown", event => {
    if (!projection || ![0,1,2].includes(event.button)) return;
    const touch = event.pointerType === "touch";
    if (!touch && (mapGesture || !event.isPrimary)) return;
    event.preventDefault();
    canvas.focus({preventScroll:true});
    canvas.setPointerCapture(event.pointerId);
    const point = screenPoint(event);
    mapObjectActions.hidden = true;
    mapCamera ??= cameraFromProjection();
    if (touch) {
        mapTouches.set(event.pointerId,point);
        if (mapTouches.size === 2) {
            const start = touchPair();
            mapGesture = {type:"pinch",distance:start.distance,anchor:toWorld(start.point,projection),scale:projection.scale};
            return;
        }
        if (mapTouches.size !== 1 || mapGesture) return;
    }
    mapGesture = {id:event.pointerId, start:point, end:point, projection, camera:{...mapCamera},
        type:android ? "inspect" : touch ? "tap" : event.button ? "pan" : "select", command:event.button === 2,
        dragging:false, extend:event.shiftKey};
});
canvas.addEventListener("pointermove", event => {
    const point = screenPoint(event);
    if (mapTouches.has(event.pointerId)) {
        mapTouches.set(event.pointerId,point);
        if (mapGesture?.type === "pinch" && mapTouches.size >= 2) {
            const pair = touchPair();
            positionMapCamera(mapGesture.anchor,pair.point,mapGesture.scale*pair.distance/mapGesture.distance);
            return;
        }
    }
    if (mapGesture?.id !== event.pointerId) return;
    const dx = point.x - mapGesture.start.x, dy = point.y - mapGesture.start.y;
    mapGesture.end = point;
    mapGesture.dragging ||= Math.hypot(dx, dy) >= DRAG_THRESHOLD;
    if ((mapGesture.type === "pan" || mapGesture.type === "inspect") && mapGesture.dragging) {
        const {x, y, scale} = mapGesture.camera;
        mapCamera = { x:x - dx / scale, y:y - dy / scale, scale };
    }
    drawMap();
});
canvas.addEventListener("pointerup", event => {
    mapTouches.delete(event.pointerId);
    if (mapGesture?.type === "pinch") {
        if (!mapTouches.size) mapGesture = null;
        return;
    }
    if (mapGesture?.id !== event.pointerId) return;
    const gesture = mapGesture;
    mapGesture = null;
    const point = screenPoint(event);
    if (gesture.type === "inspect") {
        if (!gesture.dragging) {
            const object=objectAt(point,gesture.projection);
            if (object?.unitId) setMapSelection([object.unitId],false);
            else if (object) chooseObject(object);
            else setMapSelection([],false);
        }
        return;
    }
    if (gesture.type === "pan") {
        if (gesture.command && !gesture.dragging) {
            const mode=mapMode ?? "order";mapMode=null;updateMapControls();void orderFromMap(point,mode);
        }
        drawMap();
        return;
    }
    if (!gesture.dragging && mapMode) {
        const mode = mapMode;
        mapMode = null;
        updateMapControls();
        void orderFromMap(point, mode);
        return;
    }
    const candidates = scene.markers.filter(m=>m.unitId);
    if (gesture.type === "tap") {
        if (gesture.dragging) return;
        const marker = objectAt(point,gesture.projection,candidates);
        const object = marker ?? objectAt(point,gesture.projection);
        if (marker) setMapSelection([marker.unitId],multiPick,true);
        else if (!multiPick && mapSelection.size && mapOrdersAvailable()) void orderFromMap(point);
        else if (object) chooseObject(object);
        return;
    }
    if (gesture.dragging) setMapSelection(unitsInRectangle(candidates, rectangle(gesture.start, point), gesture.projection), gesture.extend);
    else {
        const marker = objectAt(point,gesture.projection,candidates) ?? objectAt(point,gesture.projection);
        if (marker && !marker.unitId) chooseObject(marker);
        else setMapSelection(marker ? [marker.unitId] : [], gesture.extend, true);
    }
});
function cancelMapGesture(event) {
    mapTouches.delete(event.pointerId);
    if (mapGesture?.id !== event.pointerId && !(mapGesture?.type === "pinch" && !mapTouches.size)) return;
    mapGesture = null;
    drawMap();
}
canvas.addEventListener("pointercancel", cancelMapGesture);
canvas.addEventListener("lostpointercapture", cancelMapGesture);
canvas.addEventListener("contextmenu", event => {
    event.preventDefault();
});
function positionMapCamera(anchor,screen,requestedScale) {
    const scale = Math.min(64,Math.max(.25,requestedScale));
    mapCamera = { x:anchor.x+(canvas.clientWidth/2-screen.x)/scale,
        y:anchor.y+(canvas.clientHeight/2-screen.y)/scale,scale };
    drawMap();
}

function zoomMap(factor, point = {x:canvas.clientWidth / 2, y:canvas.clientHeight / 2}) {
    if (!projection || mapGesture) return;
    mapObjectActions.hidden = true;
    positionMapCamera(toWorld(point,projection),point,projection.scale*factor);
}

canvas.addEventListener("wheel", event => {
    if (!projection || mapGesture) return;
    event.preventDefault();
    zoomMap(Math.exp(-Math.sign(event.deltaY) * .17),screenPoint(event));
}, {passive:false});
mapZoomIn.addEventListener("click", () => zoomMap(1.42));
mapZoomOut.addEventListener("click", () => zoomMap(1 / 1.42));
mapInspectModel.addEventListener("click", () => {
    showBattleScreen("systems");
    droneModels.panel.open = true;
    droneModels.panel.scrollIntoView({block:"nearest"});
    droneModels.panel.querySelector("summary").focus({preventScroll:true});
});
function centerSelection() {
    const group=inspectedMarker()?[inspectedMarker()]:markedUnits();
    if (!group.length || !projection) return;
    const bounds=group.reduce((b,m)=>[Math.min(b[0],m.x),Math.max(b[1],m.x),Math.min(b[2],m.y),Math.max(b[3],m.y)],
        [Infinity,-Infinity,Infinity,-Infinity]);
    mapCamera={x:(bounds[0]+bounds[1])/2,y:(bounds[2]+bounds[3])/2,scale:Math.min(projection.scale,
        Math.max(1,canvas.clientWidth-48)/Math.max(.01,bounds[1]-bounds[0]),Math.max(1,canvas.clientHeight-48)/Math.max(.01,bounds[3]-bounds[2]))};
    drawMap();
}
hud["map-center"].onclick=centerSelection;
hud["map-link"].onclick=()=>{
    showBattleScreen("systems");
    controls.open=true;
    speedlinkControls.scrollIntoView({block:"center"});
    [startControl,startObserve,closeLink].find(b=>!b.hidden && !b.disabled)?.focus({preventScroll:true});
};
hud["map-optics"].onclick=()=>{
    showBattleScreen("systems");
    const panel=document.querySelector("#camera-panel");
    panel.scrollIntoView({block:"center"});panel.querySelector("button:not(:disabled)")?.focus({preventScroll:true});
};
hud["map-multi"].onclick=()=>{multiPick=!multiPick;updateMapControls();};
hud["map-attack"].onclick=()=>performHudAction("FIRE");
hud["map-scan"].onclick=scanSelection;
hud["map-workshop"].onclick=()=>{
    showBattleScreen("systems");
    controls.open=true;
    const panel=ffaWorkshop.hidden?controls:ffaWorkshop;
    panel.scrollIntoView({block:"center"});panel.querySelector("select:not([disabled]),summary")?.focus({preventScroll:true});
};
hud["map-stop"].onclick=async()=>{
    const current=session;
    if (!mapOrdersAvailable() || current.sending) return;
    const actors=markedUnits().filter(m=>commandsFor(m).length);
    current.sending=true;updateControls();
    try {
        const results=await Promise.allSettled(actors.map(m=>cancelUnitOrders(current,m.unitId)));
        if (session!==current) return;
        const failed=results.find(r=>r.status==="rejected");
        mapFeedback(failed ? "Отмена принята для "+results.filter(r=>r.status==="fulfilled").length+" из "+actors.length+". "+failed.reason.message :
            "Приказы отменены · "+actors.length,failed?"error":"");
    } finally {current.sending=false;if(session===current)updateControls();}
};
document.addEventListener("keydown",event=>{
    if (android) return;
    if (root.dataset.screen!=="field" || event.defaultPrevented || event.isComposing || event.altKey || event.repeat || !session?.latest ||
        mapCommandBar.hidden || document.querySelector("dialog[open]") || event.target.closest?.("input,textarea,select,[contenteditable=true],#drone-model-panel,#mcp-connection")) return;
    if (!event.target.closest?.(".map-card,#battle-nav") && event.target!==document.body) return;
    const mod=event.ctrlKey || event.metaKey, code=event.code;
    if (/^Digit[1-9]$/.test(code)) {
        const n=code.slice(-1);
        if (mod) {
            if (!mapSelection.size) return;
            controlGroups.set(n,[...mapSelection]);mapFeedback("Группа "+n+" сохранена · "+mapSelection.size);
        } else {
            if (!controlGroups.has(n)) return;
            const ids=new Set(controlGroups.get(n));
            const live=scene.markers.filter(m=>ids.has(m.unitId)).map(m=>m.unitId);
            setMapSelection(live,event.shiftKey);
            if (lastGroup?.n===n && performance.now()-lastGroup.time<450) centerSelection();
            lastGroup={n,time:performance.now()};
        }
    } else if (mod && code==="KeyA") setMapSelection(scene.markers.filter(m=>m.unitId).map(m=>m.unitId),false);
    else if (mod) return;
    else if (code==="Escape") {
        if (!mapObjectActions.hidden) mapObjectActions.hidden=true;
        else if (mapMode) {mapMode=null;updateMapControls();mapFeedback("Выбор цели отменён.");}
        else setMapSelection([],false);
    } else if (code==="Space") {
        if (event.target.closest?.("button,summary,a")) return;
        centerSelection();
    } else {
        const button={KeyM:mapTouchOrder,KeyT:mapTurn,KeyA:hud["map-attack"],KeyX:hud["map-stop"],KeyR:hud["map-scan"]}[code];
        if (!button || button.hidden || button.disabled || session.speedlink?.control && session.speedlink.stream) return;
        button.click();
    }
    event.preventDefault();
});
unit.addEventListener("change", () => {
    const id = selectedUnitId(session);
    if (selectableMarkers().some(marker => marker.unitId === id)) setMapSelection([id], false);
    else updateControls();
});
mapFit.addEventListener("click", () => { mapCamera = null; mapObjectActions.hidden = true; drawMap(); });
function changeMapMode(mode, message) {
    mapMode = mapMode === mode ? null : mode;
    mapFeedback(mapMode ? message : "");
    updateMapControls();
}

mapTouchOrder.addEventListener("click", () => changeMapMode("order", "Укажите точку назначения или объект на карте."));
mapTurn.addEventListener("click", () => changeMapMode("turn", "Укажите на карте направление разворота."));

async function refreshRoomSlots(current) {
    if (!current?.latest || current.loadingSlots) return;
    current.loadingSlots = true;
    const phase = current.latest.phase;
    try {
        const {slots,owner,preview,players,invitations} = await gameRequest("/slots", current);
        if (session !== current) return;
        current.slots = slots;
        current.roster=players ?? [];
        if (invitations) Object.assign(current,invitations);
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
    document.querySelector("#mcp-join-actions").hidden=!!current;
    inviteDetails.hidden = !ready;
    ownAccess.hidden = !ready || current.observe;
    handoffDetails.hidden = !ready || competitive(current.scenario) || !current.roomCode || current.observe;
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
    const phase=current?.latest?.phase;
    const waitingBefore=root.dataset.waiting==="true";
    const waitingNow=phase==="WAITING";
    root.dataset.waiting=String(waitingNow);
    battleNav.hidden=!current;
    for (const button of battleNav.querySelectorAll("button")) button.disabled=waitingNow && button.dataset.screen!=="room";
    if (current && waitingBefore!==waitingNow) showBattleScreen(waitingNow?"room":"field");
    if (current) {
        const name=missionOptions.find(o=>o.value===current.scenario)?.label ?? current.scenario;
        document.querySelector("#map-title").textContent=name+(current.observe?" · Наблюдение":"");
    }
    if (!current) { invitePicker.hidden=true; return; }
    if (phase && crewPanel.dataset.phase!==phase) {
        crewPanel.open=phase==="WAITING";
        crewPanel.dataset.phase=phase;
    }
    const missionLabel=missionOptions.find(o=>o.value===current.scenario)?.label ?? current.scenario;
    document.querySelector("#room-mode").textContent=missionLabel+" · "+(phase==="WAITING"?"ожидание игроков":current.demo && android?"автопрохождение":current.observe || android?"наблюдение":"управление");
    renderRoster(current);
    updateInvitations(current);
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

function renderRoster(current) {
    const slots=current.slots ?? [];
    const people=current.roster ?? [];
    const signature=JSON.stringify([slots,people,current.roomOwner]);
    if (crewRows.dataset.signature===signature) return;
    crewRows.dataset.signature=signature;
    document.querySelector("#crew-count").textContent=slots.length?"· "+slots.filter(s=>s.occupied).length+" / "+slots.length:"";
    crewRows.replaceChildren(...slots.map(slot=>{
        const row=document.createElement("tr"), side=document.createElement("th"), cell=document.createElement("td");
        side.scope="row";
        const dot=document.createElement("i");
        dot.className="team-dot";
        dot.style.backgroundColor=modelTeamColor(slot.id==="PLAYER"?"BLUE":slot.id);
        side.append(dot,TEAM_NAME[slot.id] ?? "Кампания");
        const pilots=people.filter(p=>p.side===slot.id);
        for (const p of pilots) cell.append(text("span",p.name+(p.self?" · вы":"")));
        if (!pilots.length) cell.textContent=slot.occupied?"Участник":"Свободное место";
        if (!slot.occupied) row.className="empty-seat";
        if (slot.id===current.roomOwner) side.append(text("small","Ведущая сторона"));
        row.append(side,cell);return row;
    }));
}

function updateInvitations(current) {
    for (const option of inviteKind.options) {
        option.disabled=option.hidden=!current[option.value] || (option.value==="roomCode" && (!competitive(current.scenario) || current.latest?.phase!=="WAITING"))
            || (current.observe && option.value!=="observationCode");
    }
    if (inviteKind.selectedOptions[0]?.disabled) inviteKind.value=Array.from(inviteKind.options).find(o=>!o.disabled)?.value ?? "";
    revealKey.disabled=!inviteKind.value;
    const key=current[inviteKind.value] ?? "";
    if (document.querySelector("#invite-key").textContent!==key) {
        roomQr.hidden=true;showRoomQr.setAttribute("aria-expanded","false");
    }
    document.querySelector("#invite-key").textContent=invitePicker.hidden?"":key;
    document.querySelector("#invite-help").textContent={
        controlCode:"Управление вместе с вами. Свободное место соперника сохранится.",
        observationCode:"Та же тактическая карта и дроны вашей стороны. Камера доступна для просмотра.",
        roomCode:"Вход в матч за другую свободную сторону."
    }[inviteKind.value] ?? "";
}
crewPanel.addEventListener("toggle",()=>{ if (crewPanel.open && session) void refreshRoomSlots(session); });
revealKey.addEventListener("click",()=>{
    if (!session) return;
    invitePicker.hidden=!invitePicker.hidden; revealKey.setAttribute("aria-expanded",String(!invitePicker.hidden));
    revealKey.textContent=invitePicker.hidden?"Показать ключ подключения":"Скрыть ключ подключения";
    roomQr.hidden=true;showRoomQr.setAttribute("aria-expanded","false");
    updateInvitations(session);
});
inviteKind.addEventListener("change",()=>{roomQr.hidden=true;showRoomQr.setAttribute("aria-expanded","false");reportRoomAction("");updateInvitations(session);});
copyRoomCode.addEventListener("click",async () => {
    const code = session?.[inviteKind.value];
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
    const code = current?.[inviteKind.value];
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
        if (invitePicker.hidden || current[inviteKind.value]!==code) return;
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
            controlCode:access.controlCode, roomCode:access.roomCode,observationCode:access.observationCode,observe:false},!!current.demo);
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
    if (session) showBattleScreen("room");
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
            controlCode:data.controlCode, roomCode:data.roomCode, observationCode:data.observationCode});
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
    if (!current?.controlCode || current.observe) return;
    const instruction = "Подключись к моей стороне действующей игры W22NDC через MCP. Инструкция https://w22ndc.sknt.ru/mcp/ . Сервер "+current.server+". Вызови join_room с roomCode "+current.controlCode+".";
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

document.querySelector("#lobby-scan").addEventListener("click",()=>{
    if (android) android.scanRoomCode(); else document.querySelector("#qr-file").click();
});
let decoder;
document.querySelector("#qr-file").addEventListener("change",async event=>{
    const file=event.target.files?.[0];
    event.target.value="";
    if (!file) return;
    let bitmap;
    try {
        if (!decoder) decoder=new Promise((resolve,reject)=>{
            const script=document.createElement("script"); script.src="/room-qr-decoder.js";
            script.onload=()=>resolve(globalThis.jsQR);
            script.onerror=()=>{decoder=null;reject(Error("QR"));}; document.head.append(script);
        });
        const read=await decoder;
        bitmap=await createImageBitmap(file);
        const scale=Math.min(1,1800/Math.max(bitmap.width,bitmap.height));
        const surface=document.createElement("canvas");
        surface.width=Math.max(1,Math.round(bitmap.width*scale));surface.height=Math.max(1,Math.round(bitmap.height*scale));
        const ctx=surface.getContext("2d",{willReadFrequently:true});ctx.drawImage(bitmap,0,0,surface.width,surface.height);
        const pixels=ctx.getImageData(0,0,surface.width,surface.height);
        const raw=read(pixels.data,pixels.width,pixels.height)?.data ?? "";
        const publicLink=raw.startsWith(PUBLIC_SERVER+"/join/#");
        const code=publicLink?raw.slice((PUBLIC_SERVER+"/join/#").length):raw;
        if (!/^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{8}$/.test(code)) throw Error("QR");
        if (publicLink) form.elements.server.value=PUBLIC_SERVER;
        form.elements.roomCode.value=code;
        await joinByCode();
    } catch { status("На изображении не найден QR-код комнаты W22NDC.","error"); }
    finally { bitmap?.close(); }
});
const mapResizer = new ResizeObserver(drawMap);
mapResizer.observe(canvas);
mapResizer.observe(overview);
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
