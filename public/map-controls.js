const CLICK_RADIUS = 12;
export const DRAG_THRESHOLD = 5;

export function rectangle(a, b) {
    return { left:Math.min(a.x, b.x), top:Math.min(a.y, b.y), width:Math.abs(a.x - b.x), height:Math.abs(a.y - b.y) };
}

export function toWorld(point, projection) {
    return { x:projection.minX + point.x / projection.scale, y:projection.minY + point.y / projection.scale };
}

function toScreen(marker, projection) {
    return { x:(marker.x - projection.minX) * projection.scale, y:(marker.y - projection.minY) * projection.scale };
}

export function hitMarker(markers, point, projection) {
    let closest;
    let bestDistance = Infinity;
    for (const marker of markers) {
        const position = toScreen(marker, projection);
        const dx = Math.abs(position.x - point.x), dy = Math.abs(position.y - point.y);
        const radius = Math.max(CLICK_RADIUS, (marker.radius ?? 0) * projection.scale);
        const distance = Math.hypot(dx, dy);
        const hit = marker.width && marker.depth && !marker.radius
            ? dx <= Math.max(CLICK_RADIUS, marker.width * projection.scale / 2)
                && dy <= Math.max(CLICK_RADIUS, marker.depth * projection.scale / 2)
            : distance <= radius;
        if (hit && distance < bestDistance) { closest = marker; bestDistance = distance; }
    }
    return closest;
}

export function unitsInRectangle(markers, area, projection) {
    return markers.filter(marker => {
        const {x, y} = toScreen(marker, projection);
        return x >= area.left && x <= area.left + area.width && y >= area.top && y <= area.top + area.height;
    }).map(marker => marker.unitId);
}

// Use separate waypoints for a group so flying and ground units are not sent to one point.
export function formation(markers, destination, bounds) {
    if (markers.length < 2) return markers.map(marker => ({ unitId:marker.unitId, target:destination }));
    const ordered = [...markers].sort((a,b) => a.y - b.y || a.x - b.x || a.unitId.localeCompare(b.unitId));
    const spacing = Math.max(4, ...ordered.map(marker => Math.max(2 * (marker.radius ?? 0), marker.width ?? 0, marker.depth ?? 0) + 1));
    const columns = Math.ceil(Math.sqrt(ordered.length));
    const rows = Math.ceil(ordered.length / columns);
    const margin = spacing / 2;
    const center = bounds ? {
        x:fitAxis(destination.x, bounds.left, bounds.right, (columns - 1) * spacing / 2 + margin),
        y:fitAxis(destination.y, bounds.top, bounds.bottom, (rows - 1) * spacing / 2 + margin)
    } : destination;
    return ordered.map((marker,i) => {
        const row = Math.floor(i / columns);
        const inRow = Math.min(columns, ordered.length - row * columns);
        return { unitId:marker.unitId, target:{
            x:center.x + (i % columns - (inRow - 1) / 2) * spacing,
            y:center.y + (row - (rows - 1) / 2) * spacing
        } };
    });
}

function fitAxis(value, min, max, margin) {
    return min + margin <= max - margin ? Math.min(max - margin, Math.max(min + margin, value)) : (min + max) / 2;
}
