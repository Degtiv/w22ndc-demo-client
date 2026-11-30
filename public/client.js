import { playMission } from "./autoplay.js";

const form = document.querySelector("#connection");
const statusLabel = document.querySelector("#connection-status");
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
const stopDemoButton = document.querySelector("#stop-demo");
const controls = document.querySelector("#play-controls");
const missionGoal = document.querySelector("#mission-goal");
const moveForm = document.querySelector("#move-order");
const commandRow = document.querySelector("#command-row");
const unitLabel = document.querySelector("#unit-label");
const unit = document.querySelector("#order-unit");
const targetX = document.querySelector("#target-x");
const targetY = document.querySelector("#target-y");
const cancelButton = document.querySelector("#cancel-orders");
const stackControls = document.querySelector("#stack-controls");
const sourceStack = document.querySelector("#source-stack");
const destinationStack = document.querySelector("#destination-stack");
const orderButtons = [...document.querySelectorAll("[data-order]")];
const orderFeedback = document.querySelector("#order-feedback");

const PART_NAME = {
    HULL: "Корпус", FLIGHT_ENGINE: "Лётный двигатель", POWER_CELL: "Блок питания",
    PROCESSOR: "Процессор", LOCATOR: "Локатор", SCRAP: "Лом"
};
const STAGE_NAME = {
    FIND_PILE: "Поиск кучи", ORDER_COLLECTOR: "Вызов сборщика", RECOVER_PARTS: "Доставка деталей",
    ASSEMBLE: "Готово к сборке", COMPLETE: "Дрон собран"
};
const PHASE_NAME = { RUNNING: "Идёт", SUCCEEDED: "Выполнена", FAILED: "Провалена" };
const GOAL = {
    FIND_PILE: "Найдите кучу разведдроном и передайте её координаты.",
    ORDER_COLLECTOR: "Вызовите сборщика на площадку у базы.",
    RECOVER_PARTS: "Подведите сборщика к куче, разверните его и доставьте нужные детали на склад.",
    ASSEMBLE: "Детали на складе. Отправьте приказ на сборку.",
    COMPLETE: "Дрон собран."
};
const MARKER = {
    center: { color: "#81bbef", name: "Главный центр" },
    scout: { color: "#9fe1c6", name: "Разведдрон" },
    collector: { color: "#efa183", name: "Сборщик" },
    wagon: { color: "#efa183", name: "Буксируемая деталь" },
    built: { color: "#c6b6ff", name: "Собранный дрон" },
    pile: { color: "#edc983", name: "Видимая куча" },
    reported: { color: "#edc983", name: "Переданные координаты" },
    wall: { color: "#72898e", name: "Видимое препятствие" }
};
const EMPTY_SCENE = { markers: [], walls: [] };

let session = null;
let creation = null;
let scene = EMPTY_SCENE;
let projection = null;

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

function observation(state, scenario) {
    const assembly = scenario === "assembly";
    const reported = assembly ? state.reportedPile : state.reportedParts;
    const physical = assembly && Array.isArray(state.piles);
    const visible = assembly ? state.visiblePile : state.drone?.visibleParts;
    const center = assembly ? state.workshop?.position : state.center?.position;
    const scout = assembly ? state.scout : state.drone?.position;
    const markers = [
        ["center", center], ["scout", scout], ["collector", assembly ? state.collector : null],
        ["built", assembly ? state.assembledDrone?.position : null],
        ["reported", (physical ? !state.piles.some(pile => pile.id === state.reportedPileId) : !visible)
            ? reported : null]
    ].filter(([, point]) => validPoint(point)).map(([kind, point]) => ({ kind, ...point }));
    if (physical) {
        for (const pile of state.piles) {
            markers.push({ kind: "pile", ...pile.position, radius: pile.radiusMeters, label: String(pile.id) });
        }
        for (const wagon of state.wagons) {
            markers.push({ kind: "wagon", ...wagon.position, radius: wagon.radiusMeters });
        }
    } else if (validPoint(visible)) {
        markers.push({ kind: "pile", ...visible, radius: state.drone?.visiblePartsRadiusMeters });
    }
    const walls = (assembly ? [] : state.drone?.visibleWalls ?? []).filter(
        wall => validPoint(wall) && Number.isFinite(wall.width) && Number.isFinite(wall.height)
    );
    return { markers, walls };
}

function drawMap() {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height) return;
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.fillStyle = "#111b1e";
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
    context.strokeStyle = "#27383c";
    context.fillStyle = "#819599";
    context.font = "11px Segoe UI, sans-serif";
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

    context.fillStyle = MARKER.wall.color;
    for (const wall of scene.walls) {
        context.fillRect(xAt(wall.x - wall.width / 2), yAt(wall.y - wall.height / 2),
            wall.width * scale, wall.height * scale);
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
        context.arc(x, y, radius, 0, Math.PI * 2);
        context.fillStyle = MARKER[marker.kind].color;
        if (marker.kind === "reported") {
            context.strokeStyle = context.fillStyle;
            context.lineWidth = 2;
            context.stroke();
        } else {
            context.fill();
        }
        if (marker.label) context.fillText(marker.label, x + radius + 4, y - radius);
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
    return `№ ${order.id} · ${command.type}`;
}

function partNames(parts = []) {
    return parts.map(part => PART_NAME[part.type] ?? part.type).join(", ") || "—";
}

function renderState(state, scenario) {
    scene = state ? observation(state, scenario) : EMPTY_SCENE;
    renderLegend();
    drawMap();
    rawDetails.hidden = !state;
    rawState.textContent = state ? JSON.stringify(state, null, 2) : "";
    if (!state) {
        details.replaceChildren(text("p", "Состояние появится после подключения.", "notice"));
        return;
    }

    const assembly = scenario === "assembly";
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
    } else {
        rows.push(["Разведдрон", state.droneLinked ? position(state.drone?.position) : "Вне связи"],
            ["Видимые препятствия", state.drone?.visibleWalls.length ?? "—"]);
    }
    rows.push(["Куча в поле зрения", position(observed)], ["Передано центру", position(reported)],
        ["Текущий приказ", orderName(actor?.active)], ["В очереди", actor?.pending.length ?? "—"],
        ["Последний результат", actor?.lastOutcome ? `№ ${actor.lastOutcome.orderId} · ${actor.lastOutcome.outcome}` : "—"]);
    details.replaceChildren(stateRows(rows));

    if (assembly) {
        const physical = Array.isArray(state.piles);
        const cargoRows = [
            ["Кузов", physical ? `${state.cargoAreaM2.toFixed(2)} / ${state.cargoCapacityM2} м²`
                : `${state.cargo.length} / ${state.cargoCapacity}`], ["Груз", partNames(state.cargo)],
            ["Склад", partNames(state.stock)], ["Не хватает", state.missing.map(part => PART_NAME[part] ?? part).join(", ") || "—"]
        ];
        if (physical) {
            cargoRows.splice(2, 0, ["Масса в кузове", `${state.cargoMassKg.toFixed(1)} кг`],
                ["Буксир", `${state.wagons.length} шт. · ${state.towMassKg.toFixed(1)} кг`],
                ["На буксире", partNames(state.wagons.map(wagon => wagon.part))],
                ["Макс. скорость", state.collector ? `${state.collectorMaxSpeedMps.toFixed(1)} м/с` : "—"]);
        }
        details.append(text("h3", "Сборочный пункт"), stateRows(cargoRows));
        if (physical && state.piles.length) {
            details.append(text("h3", "Видимые кучи"), stateRows(state.piles.map(pile => [
                `Куча № ${pile.id} · ${pile.count} шт.`,
                `${position(pile.position)} · радиус ${pile.radiusMeters.toFixed(2)} м${pile.inspectedTop
                    ? ` · сверху ${partNames([pile.inspectedTop])}` : ""}`
            ])));
        } else if (state.stacks?.length) {
            const stacks = state.stacks.map(stack => [
                `Стек ${stack.index} · ${stack.count} шт.`,
                stack.inspectedTop ? partNames([stack.inspectedTop]) : stack.count ? "Не исследован" : "Пуст"
            ]);
            details.append(text("h3", "Куча запчастей"), stateRows(stacks));
        }
        if (state.assembledDrone) {
            const drone = state.assembledDrone;
            details.append(text("h3", "Собранный дрон"), stateRows([
                ["Позиция", position(drone.position)], ["Масса", `${drone.build.massKg} кг`],
                ["Подъёмная сила", `${drone.build.liftNewtons} Н`], ["Детали", partNames(drone.build.parts)]
            ]));
        }
    }
}

function endPolling() {
    if (session) {
        clearTimeout(session.timer);
        session.controller.abort();
        session = null;
    }
}

function feedback(message, tone = "") {
    orderFeedback.textContent = message;
    orderFeedback.dataset.tone = tone;
}

function updateStackChoices(piles, physical) {
    for (const select of [sourceStack, destinationStack]) {
        const choices = piles.map(pile => String(physical ? pile.id : pile.index));
        if (physical && select === destinationStack && choices.length) choices.unshift("new");
        if (choices.join(",") === [...select.options].map(option => option.value).join(",")
            && select.dataset.physical === String(physical)) continue;
        const previous = select.value;
        select.dataset.physical = String(physical);
        select.replaceChildren(...choices.map(value => new Option(value === "new" ? "Новая куча в X/Y"
            : physical ? `Куча № ${value}` : `Стек ${value}`, value)));
        if (choices.includes(previous)) select.value = previous;
        else if (!physical && select === destinationStack && choices.length) select.value = choices.at(-1);
    }
}

function updateControls() {
    const state = session?.latest;
    const assembly = session?.scenario === "assembly";
    const actor = assembly ? state : state?.drone;
    const running = state?.phase === "RUNNING" && state.centerOnline;
    const showCommands = running && !session.demo;
    const manual = showCommands && !session.sending && (assembly || state.droneLinked);
    const physical = assembly && Array.isArray(state?.piles);
    const piles = assembly ? state?.piles ?? state?.stacks ?? [] : [];
    controls.hidden = !state;
    stopDemoButton.hidden = !session?.demo;
    unitLabel.hidden = !assembly;
    moveForm.hidden = commandRow.hidden = !showCommands;
    stackControls.hidden = !showCommands || !piles.length;
    disconnectButton.disabled = !session && !creation;
    newMissionButton.disabled = demoMissionButton.disabled = !!creation;
    canvas.dataset.target = String(!!manual);
    unit.options[1].disabled = !state?.collector;
    if (unit.options[1].disabled) unit.value = "SCOUT";
    for (const element of moveForm.elements) element.disabled = !manual;
    cancelButton.disabled = !manual || !(actor?.active || actor?.pending.length);
    if (!state) return;

    missionGoal.textContent = state.phase === "FAILED" ? "Связь с главным центром потеряна."
        : assembly ? GOAL[state.stage] ?? ""
        : state.phase === "SUCCEEDED" ? "Координаты переданы главному центру."
            : "Найдите кучу и передайте её координаты главному центру.";
    updateStackChoices(piles, physical);
    sourceStack.disabled = destinationStack.disabled = !manual;
    const selected = piles.find(pile => String(physical ? pile.id : pile.index) === sourceStack.value);
    const top = selected?.inspectedTop;
    const canInteract = physical ? selected?.canInteract && state.reportedPile : selected?.count;
    const coordinatesGiven = Number.isFinite(targetX.valueAsNumber) && Number.isFinite(targetY.valueAsNumber);
    const eligible = {
        REPORT: assembly ? state.visiblePile : state.drone?.visibleParts,
        DEPLOY_COLLECTOR: !state.collector,
        FACE_PILE: state.collector && state.reportedPile && (!physical || selected?.canReach),
        UNLOAD: state.cargo?.length || state.wagons?.length,
        DETACH: state.wagons?.length,
        ASSEMBLE: state.missing?.length === 0,
        INSPECT: canInteract,
        LOAD: canInteract && top && (!physical || !top.towOnly && state.cargoAreaM2 + top.areaM2 <= state.cargoCapacityM2 + 1e-9),
        HITCH: canInteract && top && physical,
        MOVE_PART: canInteract && (destinationStack.value === "new" ? coordinatesGiven
            : sourceStack.value !== destinationStack.value)
    };
    for (const button of orderButtons) {
        button.hidden = button.hasAttribute("data-assembly") && !assembly
            || button.hasAttribute("data-physical") && !physical;
        button.disabled = !manual || !eligible[button.dataset.order];
    }
}

function failMessage(code, reason) {
    if (reason === "NO_LINK") return "Дрон вне зоны связи";
    if (reason === "MISSION_ENDED") return "Миссия уже завершена";
    if (reason === "ORDER_QUEUE_FULL" || reason === "INBOX_FULL") return "Очередь приказов заполнена";
    if (reason === "INVALID_ORDER") return "Сервер отклонил параметры приказа";
    if (code === 401) return "Токен игрока отклонён";
    if (code === 404) return "Миссия не найдена. Проверьте ID и тип.";
    if (code === 400) return "Проверьте адрес сервера и ID миссии";
    if (code === 403) return "Доступ отклонён";
    return "Игровой сервер временно недоступен";
}

async function gameRequest(path, connection, method = "GET", order) {
    const query = { server: connection.server, mission: connection.scenario };
    const headers = {};
    if (connection.id) {
        query.id = connection.id;
        headers.Authorization = "Bearer " + connection.token;
    }
    if (order) headers["Content-Type"] = "application/json";
    const response = await fetch(path + "?" + new URLSearchParams(query), {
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
    renderState(state, current.scenario);
    updateControls();
}

async function poll(current) {
    let nextDelay = 500;
    try {
        const state = await gameRequest("/state", current);
        if (session !== current) return;
        if (!state || !Object.hasOwn(PHASE_NAME, state.phase) || !Number.isSafeInteger(state.tick)) {
            endPolling();
            showSnapshot(current, null);
            status("По этому адресу получен ответ другого API", "error");
            return;
        }
        showSnapshot(current, state);
        status(state.phase === "RUNNING" ? "Подключено" : "Миссия завершена", "live");
        if (state.phase !== "RUNNING") return;
        if (current.demo && !current.demo.started) {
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

function beginSession(connection, auto = false) {
    endPolling();
    session = { ...connection, controller: new AbortController(), demo: auto ? {} : null };
    moveForm.reset();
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
    creation = request;
    renderState(null);
    updateControls();
    status("Создаём миссию…");
    try {
        const mission = await gameRequest("/missions", request, "POST");
        if (creation !== request) return;
        if (typeof mission?.missionId !== "string" || typeof mission?.token !== "string") {
            throw new Error("Сервер не вернул данные новой миссии");
        }
        form.elements.id.value = mission.missionId;
        form.elements.token.value = mission.token;
        form.elements.mission.value = request.scenario;
        beginSession({ server: request.server, scenario: request.scenario, id: mission.missionId, token: mission.token }, auto);
    } catch (error) {
        if (creation === request) {
            status(error.status === 404 ? "На этом сервере выбранная миссия недоступна" : error.message, "error");
        }
    } finally {
        if (creation === request) creation = null;
        updateControls();
    }
}

function cancelCreation() {
    creation?.controller.abort();
    creation = null;
}

async function sendManual(order) {
    const current = session;
    if (!current?.latest || current.sending || current.demo) return;
    current.sending = true;
    updateControls();
    try {
        const receipt = await gameRequest("/orders", current, order ? "POST" : "DELETE", order);
        if (session !== current) return;
        feedback(order ? `Приказ № ${receipt.orderId} принят` : "Очередь очищена");
    } catch (error) {
        if (session === current) feedback(error.message, "error");
    } finally {
        current.sending = false;
        updateControls();
    }
}

function latestOutcome(current) {
    return current.scenario === "assembly" ? current.latest?.lastOutcome : current.latest?.drone?.lastOutcome;
}

async function runDemo(current, demo) {
    const active = () => session === current && current.demo === demo;
    const checkActive = () => {
        if (!active()) throw new Error("Автопрохождение остановлено");
    };
    try {
        await playMission(current.scenario, {
            state() {
                checkActive();
                if (!current.latest) throw new Error("Телеметрия недоступна");
                return current.latest;
            },
            async command(order) {
                checkActive();
                const { orderId } = await gameRequest("/orders", current, "POST", order);
                const deadline = Date.now() + 30000;
                while (Date.now() < deadline) {
                    checkActive();
                    const result = latestOutcome(current);
                    if (result?.orderId === orderId) return result;
                    if (current.latest && (current.latest.phase !== "RUNNING" || result?.orderId > orderId)) {
                        throw new Error("Результат приказа не получен. Проверьте состояние миссии.");
                    }
                    await new Promise(resolve => setTimeout(resolve, 100));
                }
                throw new Error("Время ожидания результата приказа истекло");
            },
            progress(message) { if (active()) feedback(message); }
        });
        if (active()) feedback("Автопрохождение завершено");
    } catch (error) {
        if (active()) feedback(error.message, "error");
    } finally {
        if (active()) {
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
        id: values.get("id").trim(), token: values.get("token").trim()
    });
});

newMissionButton.addEventListener("click", () => createMission(false));
demoMissionButton.addEventListener("click", () => createMission(true));
disconnectButton.addEventListener("click", () => {
    cancelCreation();
    endPolling();
    document.querySelector("#token").value = "";
    renderState(null);
    updateControls();
    status("Отключено");
});

moveForm.addEventListener("submit", event => {
    event.preventDefault();
    const target = { x: targetX.valueAsNumber, y: targetY.valueAsNumber };
    const order = session?.scenario === "assembly" ? { type: "GO", unit: unit.value, target } : { type: "GO", target };
    void sendManual(order);
});

for (const button of orderButtons) {
    button.addEventListener("click", () => {
        const type = button.dataset.order;
        const order = { type };
        if (Array.isArray(session?.latest?.piles)) {
            if (["FACE_PILE", "INSPECT", "LOAD", "HITCH", "MOVE_PART"].includes(type)) {
                order.pileId = Number(sourceStack.value);
            }
            if (type === "MOVE_PART") {
                if (destinationStack.value === "new") {
                    order.target = { x: targetX.valueAsNumber, y: targetY.valueAsNumber };
                } else {
                    order.toPileId = Number(destinationStack.value);
                }
            }
        } else {
            if (["INSPECT", "LOAD", "MOVE_PART"].includes(type)) order.stack = Number(sourceStack.value);
            if (type === "MOVE_PART") order.toStack = Number(destinationStack.value);
        }
        void sendManual(order);
    });
}

sourceStack.addEventListener("change", updateControls);
destinationStack.addEventListener("change", updateControls);
targetX.addEventListener("input", updateControls);
targetY.addEventListener("input", updateControls);
cancelButton.addEventListener("click", () => sendManual());
stopDemoButton.addEventListener("click", () => {
    if (!session?.demo) return;
    session.demo = null;
    feedback("Автопрохождение остановлено. Можно продолжить вручную.");
    updateControls();
});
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
