const endpoints = new Map(Object.entries({
    "/missions": "/games",
    "/join-code": "/rooms/join",
    "/handoff": "/rooms/handoff",
    "/start-match": "/rooms/start",
    "/advance": "/campaign/advance",
    "/public-rooms": "/public/rooms",
    "/public-maps": "/public/maps",
    "/room-setup": "/rooms/setup",
    "/resign": "/center/link",
    "/state": "/session",
    "/field": "/field",
    "/slots": "/rooms/slots",
    "/observations": "/locators/observations?compact=true",
    "/room-team": "/rooms/team",
    "/room-membership": "/rooms/membership",
    "/locators": "/locators",
    "/workshop-actions": "/workshop/actions",
    "/camera-aim": "/camera/aim",
    "/camera-photo": "/camera/photo"
}));

function endpoint(path, gameId) {
    if (endpoints.has(path)) return endpoints.get(path);
    if (path === "/join-room") return "/games/" + encodeURIComponent(gameId) + "/join";
    const [, operation, id] = /^\/([a-z-]+)\/([a-zA-Z0-9_-]+)$/.exec(path) ?? [];
    switch (operation) {
        case "queue":
        case "orders": return "/units/" + id + "/" + operation;
        case "locator-view": return "/locators/" + id;
        case "drone-info": return "/locators/" + id + "/drones/query";
        case "locator-scan": return "/locators/" + id + "/report";
        case "workshop-cancel": return "/workshop/actions/" + id;
        case "order-result": return "/orders/" + id;
        default: throw new Error("Неизвестный запрос клиента");
    }
}

export async function requestOnSite(path, connection, method, order) {
    if (connection.server !== location.origin) throw new Error("Проверьте адрес сервера");
    const headers = {};
    if (connection.token) {
        headers.Authorization = "Bearer " + connection.token;
        headers["X-Game-Id"] = connection.id;
    }
    if (order) headers["Content-Type"] = "application/json";
    const response = await fetch("/api/v2" + endpoint(path, connection.id), {
        method, headers, body: JSON.stringify(order), signal: connection.controller.signal,
        mode: "same-origin", cache: "no-store"
    });
    if (path !== "/camera-photo" || !response.ok || !response.headers.get("Content-Type")?.startsWith("image/jpeg")) {
        return response;
    }
    const reader = new FileReader();
    const jpeg = await new Promise((resolve, reject) => {
        reader.onload = () => resolve(reader.result.split(",")[1]);
        reader.onerror = () => reject(reader.error);
        response.blob().then(blob => reader.readAsDataURL(blob), reject);
    });
    return Response.json({ jpeg, tick: response.headers.get("X-Game-Tick") });
}
