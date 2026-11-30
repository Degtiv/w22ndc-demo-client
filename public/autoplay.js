const SCAN_STEP_METERS = 20;
// Interaction limits and serviceability come from the documented mission rules.
const PILE_REACH_METERS = 3.2;
const WORKSHOP_REACH_METERS = 7;
const SERVICEABLE_CONDITION = 21;
const TWO_PI = 2 * Math.PI;

function distance(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y);
}

function offset(point, angle, meters) {
    return { x: point.x + Math.cos(angle) * meters, y: point.y + Math.sin(angle) * meters };
}

function bearing(from, to) {
    return Math.atan2(to.y - from.y, to.x - from.x);
}

function validWaypoint(point, radio) {
    return point.x > 0 && point.y > 0 && distance(point, radio.position) < radio.radioRadius;
}

export async function playMission(scenario, game) {
    const assembly = scenario === "assembly";
    const scout = () => {
        const position = assembly ? game.state().scout : game.state().drone?.position;
        if (!position) throw new Error("Пропала связь с разведдроном");
        return position;
    };
    const collector = () => {
        const position = game.state().collector;
        if (!position) throw new Error("Сборщик недоступен");
        return position;
    };
    const radio = assembly ? game.state().workshop : game.state().center;
    const visiblePile = () => assembly ? game.state().visiblePile : game.state().drone?.visibleParts;

    async function action(type, parameters = {}, expected = "DONE") {
        const result = await game.command({ type, ...parameters });
        const { outcome } = result;
        if (outcome !== expected) throw new Error(`Приказ ${type} завершился с результатом ${outcome}`);
        return result;
    }

    async function move(unit, target) {
        if (!validWaypoint(target, radio)) return "INVALID_ORDER";
        const command = assembly ? { type: "GO", unit, target } : { type: "GO", target };
        try {
            return (await game.command(command)).outcome;
        } catch (error) {
            if (error.status === 400) return "INVALID_ORDER";
            throw error;
        }
    }

    async function scanForPile() {
        const start = scout();
        const limit = Math.max(1, Math.ceil(radio.radioRadius / SCAN_STEP_METERS));
        const laneOffsets = [0];
        for (let i = 1; i <= limit; i += 2) {
            for (const direction of [-1, 1]) {
                laneOffsets.push(direction * i * SCAN_STEP_METERS);
                if (i + 1 <= limit) laneOffsets.push(direction * (i + 1) * SCAN_STEP_METERS);
            }
        }

        for (const direction of [1, -1]) {
            for (const relativeY of laneOffsets) {
                if (visiblePile()) return;
                const y = start.y + relativeY;
                if (y <= 0 || Math.abs(y - radio.position.y) >= radio.radioRadius - 1) continue;
                const halfWidth = Math.sqrt((radio.radioRadius - 1) ** 2 - (y - radio.position.y) ** 2);
                const entry = { x: Math.max(1, Math.min(radio.position.x + halfWidth,
                    Math.max(radio.position.x - halfWidth, scout().x))), y };
                if (distance(scout(), entry) > .05 && await move("SCOUT", entry) !== "ARRIVED") {
                    if (visiblePile()) return;
                    continue;
                }
                for (let i = 0; i < limit * 2 && !visiblePile(); i++) {
                    const current = scout();
                    const x = Math.max(1, Math.min(radio.position.x + halfWidth,
                        Math.max(radio.position.x - halfWidth, current.x + direction * SCAN_STEP_METERS)));
                    if (Math.abs(current.x - x) < .05 || await move("SCOUT", { x, y }) !== "ARRIVED") break;
                }
            }
        }
        if (!visiblePile()) throw new Error("Куча пока не обнаружена. Можно продолжить поиск вручную.");
    }

    async function navigateCollector(target) {
        const tried = [];
        for (let attempt = 0; attempt < 8; attempt++) {
            const outcome = await move("COLLECTOR", target);
            if (outcome === "ARRIVED") return true;
            if (outcome !== "COLLISION" && outcome !== "TRAILER_COLLISION") return false;

            const blockedAt = collector();
            const forward = bearing(blockedAt, target);
            const backedOff = offset(blockedAt, forward + Math.PI, 1.5);
            let detoured = false;
            for (const meters of [7, 11, 16]) {
                for (const side of [1, -1]) {
                    const detour = offset(backedOff, forward + side * Math.PI / 2, meters);
                    if (tried.some(point => distance(point, detour) < 2)) continue;
                    tried.push(detour);
                    if (await move("COLLECTOR", detour) === "ARRIVED") {
                        detoured = true;
                        break;
                    }
                }
                if (detoured) break;
            }
            if (!detoured) return false;
        }
        return false;
    }

    async function approach(point, reach, arrived = () => distance(collector(), point) <= reach) {
        if (arrived()) return;
        const from = bearing(point, collector());
        for (const turn of [0, 1, -1, 2, -2, 3, -3, 4]) {
            if (await navigateCollector(offset(point, from + turn * TWO_PI / 8, reach - .8)) && arrived()) return;
        }
        throw new Error("Подъехать не удалось. Можно выбрать точку вручную.");
    }

    function wantedParts() {
        const state = game.state();
        const loaded = new Set([...state.cargo, ...(state.wagons ?? []).map(wagon => wagon.part)].map(part => part.type));
        return new Set(state.missing.filter(type => !loaded.has(type)));
    }

    async function collectParts() {
        let buffer = game.state().stacks.find(stack => stack.count === 0)?.index;
        const skipped = new Set();
        for (let i = 0; i < 80; i++) {
            const state = game.state();
            const needed = wantedParts();
            if (needed.size === 0 || state.cargo.length >= state.cargoCapacity) return;
            const stack = state.stacks.find(item => item.count > 0 && item.index !== buffer && !skipped.has(item.index));
            if (!stack) return;
            if (!stack.inspectedTop) await action("INSPECT", { stack: stack.index });
            const part = game.state().stacks.find(item => item.index === stack.index)?.inspectedTop;
            if (!part) throw new Error("Данные о верхней детали исчезли");
            if (needed.has(part.type) && part.condition >= SERVICEABLE_CONDITION) {
                await action("LOAD", { stack: stack.index });
                skipped.clear();
            } else if (buffer === undefined) {
                skipped.add(stack.index);
            } else {
                await action("MOVE_PART", { stack: stack.index, toStack: buffer });
            }
            buffer ??= game.state().stacks.find(item => item.count === 0)?.index;
        }
        throw new Error("Разбор кучи остановлен. Можно продолжить вручную.");
    }

    const findPile = id => game.state().piles.find(pile => pile.id === id);

    async function putAside(pile, bufferId) {
        const pileId = pile.id;
        if (findPile(bufferId)) {
            const result = await game.command({ type: "MOVE_PART", pileId, toPileId: bufferId });
            if (result.outcome === "DONE") return result.pileId;
            if (!["PLACEMENT_BLOCKED", "TOO_FAR", "PILE_NOT_FOUND"].includes(result.outcome)) {
                throw new Error(`Не удалось переложить деталь: ${result.outcome}`);
            }
        }
        const heading = bearing(collector(), pile.position);
        for (const turn of [2, -2, 3, -3, 4, -4, 1, -1, 6]) {
            const target = offset(collector(), heading + turn * Math.PI / 6, PILE_REACH_METERS);
            if (target.x <= 0 || target.y <= 0) continue;
            const result = await game.command({ type: "MOVE_PART", pileId, target });
            if (result.outcome === "DONE") return result.pileId;
            if (!["PLACEMENT_BLOCKED", "TOO_FAR"].includes(result.outcome)) {
                throw new Error(`Не удалось переложить деталь: ${result.outcome}`);
            }
        }
        throw new Error("Рядом с кучей не нашлось места для детали");
    }

    async function collectFromPile() {
        const { reportedPileId: pileId, reportedPile } = game.state();
        let bufferId;
        for (let i = 0; i < 80; i++) {
            const needed = wantedParts();
            if (needed.size === 0) return;
            const pile = findPile(pileId);
            if (!pile && i) return;
            await approach(pile?.position ?? reportedPile, PILE_REACH_METERS + (pile?.radiusMeters ?? 0),
                () => findPile(pileId)?.canReach);
            if (!findPile(pileId).canInteract) await action("FACE_PILE", { pileId });
            if (!findPile(pileId).inspectedTop) await action("INSPECT", { pileId });
            const part = findPile(pileId).inspectedTop;
            if (!part) throw new Error("Данные о верхней детали недоступны");
            if (!needed.has(part.type) || part.condition < SERVICEABLE_CONDITION) {
                bufferId = await putAside(findPile(pileId), bufferId);
            } else {
                const { cargoAreaM2, cargoCapacityM2 } = game.state();
                const tow = part.towOnly || cargoAreaM2 + part.areaM2 > cargoCapacityM2 + 1e-9;
                await action(tow ? "HITCH" : "LOAD", { pileId });
            }
        }
        throw new Error("Разбор кучи остановлен. Можно продолжить вручную.");
    }

    game.progress("Автопрохождение · поиск кучи");
    await scanForPile();
    await action("REPORT", {}, assembly ? "DONE" : "REPORTED");
    if (!assembly) return;

    game.progress("Автопрохождение · вызов сборщика");
    await action("DEPLOY_COLLECTOR");
    for (let trip = 0; trip < 5 && game.state().missing.length; trip++) {
        game.progress("Автопрохождение · подъезд и разбор кучи");
        if (Array.isArray(game.state().piles)) {
            await collectFromPile();
        } else {
            await approach(game.state().reportedPile, PILE_REACH_METERS);
            await action("FACE_PILE");
            await collectParts();
        }
        if (!game.state().cargo.length && !game.state().wagons?.length) {
            throw new Error("В доступной куче не нашли нужных деталей");
        }
        game.progress("Автопрохождение · доставка деталей");
        await approach(radio.position, WORKSHOP_REACH_METERS);
        await action("UNLOAD");
    }
    game.progress("Автопрохождение · сборка дрона");
    await action("ASSEMBLE", {}, "ASSEMBLED");
}
