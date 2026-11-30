const utf8 = new TextEncoder();
const unicode = new TextDecoder("utf-8", { fatal: true });

export function encodeCbor(packet) {
    const bytes = [];
    function header(kind, value) {
        const base = kind * 32;
        if (value < 24) {
            bytes.push(base + value);
            return;
        }
        const width = value <= 255 ? 1 : value <= 65535 ? 2 : value <= 4294967295 ? 4 : 8;
        bytes.push(base + ({ 1: 24, 2: 25, 4: 26, 8: 27 })[width]);
        for (let offset = width - 1; offset >= 0; offset--) {
            bytes.push(Math.floor(value / 256 ** offset) % 256);
        }
    }

    function write(value) {
        if (Array.isArray(value)) {
            header(4, value.length);
            value.forEach(write);
        } else if (typeof value === "string") {
            const text = utf8.encode(value);
            header(3, text.length);
            bytes.push(...text);
        } else if (Number.isSafeInteger(value)) {
            header(value < 0 ? 1 : 0, value < 0 ? -1 - value : value);
        } else if (value === null) {
            bytes.push(246);
        } else {
            throw new Error("Недопустимый тип пакета");
        }
    }
    write(packet);
    return Uint8Array.from(bytes);
}

export function decodeCbor(buffer) {
    const bytes = new Uint8Array(buffer);
    let position = 0;
    function byte() {
        if (position === bytes.length) throw new Error("Неполный пакет");
        return bytes[position++];
    }
    function read(depth) {
        if (depth > 16) throw new Error("Слишком глубокий пакет");
        const type = byte();
        const kind = type >> 5;
        const format = type & 31;
        if (type === 246) return null;
        if (kind === 4 && format === 31) {
            const result = [];
            while (bytes[position] !== 255) result.push(read(depth + 1));
            position++;
            return result;
        }
        let value = format;
        if (format >= 24) {
            if (format > 27) throw new Error("Неизвестный формат пакета");
            value = 0;
            for (let i = 0; i < 2 ** (format - 24); i++) value = value * 256 + byte();
            if (!Number.isSafeInteger(value)) throw new Error("Число вне диапазона");
        }
        if (kind === 0) return value;
        if (kind === 1) return -1 - value;
        if (kind === 3 && value <= bytes.length - position) {
            const result = unicode.decode(bytes.subarray(position, position + value));
            position += value;
            return result;
        }
        if (kind === 4 && value <= bytes.length - position) {
            return Array.from({ length: value }, () => read(depth + 1));
        }
        throw new Error("Недопустимый тип пакета");
    }
    const result = read(0);
    if (position !== bytes.length || !Array.isArray(result)) throw new Error("Недопустимый пакет");
    return result;
}
