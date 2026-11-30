export const android = globalThis.W22ndcAndroid;

const pending = new Map();
let sequence = 0;

if (android) {
    globalThis.w22ndcAndroidResponse = (id, status, body) => {
        const finish = pending.get(id);
        if (finish) finish(new Response(status === 204 ? null : body, { status }));
    };
}

export function requestOnAndroid(path, connection, method, order) {
    const { signal } = connection.controller;
    if (signal.aborted) return Promise.reject(signal.reason);

    return new Promise((resolve, reject) => {
        const id = ++sequence;
        const remove = () => {
            pending.delete(id);
            signal.removeEventListener("abort", abort);
        };
        const abort = () => {
            remove();
            reject(signal.reason);
        };
        pending.set(id, response => {
            remove();
            resolve(response);
        });
        signal.addEventListener("abort", abort, { once: true });
        try {
            android.request(id, path, connection.server, connection.scenario, connection.id ?? null,
                connection.token ?? null, method, order ? JSON.stringify(order) : null);
        } catch (error) {
            remove();
            reject(error);
        }
    });
}
