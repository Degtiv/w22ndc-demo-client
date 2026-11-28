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

const PART_NAME = {
    HULL: "Корпус", FLIGHT_ENGINE: "Лётный двигатель", POWER_CELL: "Блок питания",
    PROCESSOR: "Процессор", LOCATOR: "Локатор", SCRAP: "Лом"
};
const STAGE_NAME = {
    FIND_PILE: "Поиск кучи", ORDER_COLLECTOR: "Вызов сборщика", RECOVER_PARTS: "Доставка деталей",
    ASSEMBLE: "Готово к сборке", COMPLETE: "Дрон собран"
};
const PHASE_NAME = { RUNNING: "Идёт", SUCCEEDED: "Выполнена", FAILED: "Провалена" };
const MARKER = {
    center: { color: "#81bbef", name: "Главный центр" },
    scout: { color: "#9fe1c6", name: "Разведдрон" },
    collector: { color: "#efa183", name: "Сборщик" },
    built: { color: "#c6b6ff", name: "Собранный дрон" },
    pile: { color: "#edc983", name: "Видимая куча" },
    reported: { color: "#edc983", name: "Переданные координаты" },
    wall: { color: "#72898e", name: "Видимое препятствие" }
};
const EMPTY_SCENE = { markers: [], walls: [] };

let session = null;
let scene = EMPTY_SCENE;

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
    const visible = assembly ? state.visiblePile : state.drone?.visibleParts;
    const center = assembly ? state.workshop?.position : state.center?.position;
    const scout = assembly ? state.scout : state.drone?.position;
    const markers = [
        ["center", center], ["scout", scout], ["collector", assembly ? state.collector : null],
        ["built", assembly ? state.assembledDrone?.position : null], ["pile", visible],
        ["reported", reported && !visible ? reported : null]
    ].filter(([, point]) => validPoint(point)).map(([kind, point]) => ({ kind, ...point }));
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

    const extents = scene.markers.map(({ x, y }) => ({ left: x, right: x, top: y, bottom: y }));
    for (const wall of scene.walls) {
        extents.push({
            left: wall.x - wall.width / 2, right: wall.x + wall.width / 2,
            top: wall.y - wall.height / 2, bottom: wall.y + wall.height / 2
        });
    }
    mapEmpty.hidden = extents.length !== 0;
    if (!extents.length) {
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
    for (const marker of scene.markers) {
        const x = xAt(marker.x);
        const y = yAt(marker.y);
        context.beginPath();
        context.arc(x, y, marker.kind === "center" ? 7 : 6, 0, Math.PI * 2);
        context.fillStyle = MARKER[marker.kind].color;
        if (marker.kind === "reported") {
            context.strokeStyle = context.fillStyle;
            context.lineWidth = 2;
            context.stroke();
        } else {
            context.fill();
        }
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
    disconnectButton.disabled = !session && !state;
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
        details.append(text("h3", "Сборочный пункт"), stateRows([
            ["Кузов", `${state.cargo.length} / ${state.cargoCapacity}`], ["Груз", partNames(state.cargo)],
            ["Склад", partNames(state.stock)], ["Не хватает", state.missing.map(part => PART_NAME[part] ?? part).join(", ") || "—"]
        ]));
        if (state.stacks.length) {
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

function failMessage(code) {
    if (code === 401) return "Токен игрока отклонён";
    if (code === 404) return "Миссия не найдена. Проверьте ID и тип.";
    if (code === 400) return "Проверьте адрес сервера и ID миссии";
    if (code === 403) return "Доступ отклонён";
    return "Игровой сервер временно недоступен";
}

async function poll(current) {
    let nextDelay = 500;
    try {
        const query = new URLSearchParams({ server: current.server, mission: current.scenario, id: current.id });
        const response = await fetch("/state?" + query, {
            signal: current.controller.signal,
            headers: { Authorization: "Bearer " + current.token },
            cache: "no-store"
        });
        if (session !== current) return;
        if (!response.ok) {
            if (response.status < 500 && response.status !== 429) endPolling();
            renderState(null, current.scenario);
            status(failMessage(response.status), "error");
            nextDelay = 2000;
        } else {
            const state = await response.json();
            if (session !== current) return;
            if (!state || !Object.hasOwn(PHASE_NAME, state.phase) || !Number.isSafeInteger(state.tick)) {
                endPolling();
                renderState(null, current.scenario);
                status("По этому адресу получен ответ другого API", "error");
                return;
            }
            renderState(state, current.scenario);
            if (state.phase !== "RUNNING") endPolling();
            status(state.phase === "RUNNING" ? "Подключено" : "Миссия завершена", "live");
        }
    } catch {
        if (session !== current) return;
        renderState(null, current.scenario);
        status("Телеметрия временно недоступна. Повторяем запрос.", "error");
        nextDelay = 2000;
    }
    if (session === current) current.timer = setTimeout(() => poll(current), nextDelay);
}

form.addEventListener("submit", event => {
    event.preventDefault();
    endPolling();
    const values = new FormData(form);
    session = {
        server: values.get("server").trim(), scenario: values.get("mission"),
        id: values.get("id").trim(), token: values.get("token").trim(), controller: new AbortController()
    };
    renderState(null, session.scenario);
    status("Подключение…");
    poll(session);
});

disconnectButton.addEventListener("click", () => {
    endPolling();
    document.querySelector("#token").value = "";
    renderState(null);
    status("Отключено");
});

new ResizeObserver(drawMap).observe(canvas);
renderState(null);
