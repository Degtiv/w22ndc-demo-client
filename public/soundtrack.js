const desktop = location.protocol === "http:" && ["localhost", "127.0.0.1"].includes(location.hostname);
const base = desktop ? "/soundtrack/v1/" : "https://w22ndc.sknt.ru/soundtrack/v1/";
const storageKey = "w22ndc-radio-v1";

const stations = {
    dust: [
        "Тёплый дождь", "Окна напротив", "Первая линия", "Мягкий свет", "Кафе у воды", "Пятый этаж",
        "Шорох иглы", "Сонный парк", "Пауза", "Зелёный чай", "Медленный лифт", "Набережная",
        "За стеклом", "Тихий час", "Выходной", "Дымка", "Пустой трамвай", "Сахарная пудра",
        "Первый рейс", "Балкон", "Блики на стене", "Северный сад", "Письмо", "Мокрые крыши",
        "После шести", "Старый плед", "Под мостом", "Книжная полка", "Чай со льдом", "Шёпот улиц",
        "Бумажный змей", "Лёгкий ветер", "Издалека", "Белые ночи", "Тень листвы", "Без будильника",
        "Кассета", "Старый двор", "Тёплый асфальт", "Тихая бухта", "Вечерний свет", "До завтра"
    ],
    pulse: [
        "Полоса разгона", "Неон", "По кольцу", "Смена частоты", "Красная линия", "Турбина",
        "Короткая волна", "Огни тоннеля", "Поток", "Ритм города", "Вне сети", "Скольжение",
        "Магистраль", "Северный ход", "На старте", "Сдвиг фазы", "Высокий ток", "Маршрут 22",
        "Ускорение", "Прямой эфир", "Горизонт", "Станция метро", "Попутный ветер", "Скорость света",
        "Второй круг", "Зеркала", "На подъёме", "Реле", "Поворот", "Мимо витрин",
        "Дальний свет", "Красный закат", "Переход", "Короткий путь", "Пульс района", "Дубль два",
        "Линии связи", "Движение", "Светофоры", "Ночной экспресс", "Финишная прямая", "После полуночи"
    ],
    orbit: [
        "Вне орбиты", "Пыль кометы", "Земная тень", "Ближний космос", "Ледяное море", "Спектр",
        "Лунная база", "Радиомаяк", "Световой год", "Атмосфера", "Синий закат", "Кольца Сатурна",
        "Глубина", "Тёмная материя", "Вега", "Точка Лагранжа", "Край облака", "Первый контакт",
        "Линия Кармана", "Плавный дрейф", "Карта неба", "Вспышка", "Гравитация", "Параллакс",
        "Сигнал вдали", "Эхо", "Туманность", "Гало", "Падающая звезда", "Полярное сияние",
        "Два солнца", "Тень кратера", "Затмение", "Солнечный ветер", "Невесомость", "Дальний зонд",
        "Тихий океан", "Сближение", "Нулевая точка", "Стратосфера", "Голубая планета", "Возвращение"
    ]
};

function loadSettings() {
    try { return JSON.parse(localStorage.getItem(storageKey)) ?? {}; }
    catch { return {}; }
}

const radio = document.querySelector("#soundtrack");
const toggle = radio.querySelector("#music-toggle");
const volume = radio.querySelector("#music-volume");
const mute = radio.querySelector("#music-mute");
const status = radio.querySelector("#music-status");
const button = document.querySelector("#music-button");
const tip = document.querySelector("#music-tip");
const hint = radio.querySelector("#music-hint");
const channelInfo = {
    dust: "Спокойный бит, тёплое электропиано и джазовые аккорды.",
    pulse: "Энергичный хаус с упругим басом и синкопами.",
    orbit: "Космический эмбиент, длинные созвучия и мягкое эхо."
};
const saved = loadSettings();
let station = Object.hasOwn(stations, saved.station) ? saved.station : "dust";
let index = Number.isInteger(saved.index) && saved.index >= 0 && saved.index < stations[station].length ? saved.index : 0;
let offset = 0;
let active = false;
let generation = 0;
const audio = new Audio();
audio.preload = "none";
volume.value = Number.isInteger(saved.volume) ? saved.volume : 34;
audio.volume = Number(volume.value) / 100;
audio.muted = saved.muted === true;
radio.querySelector(`[value="${station}"]`).checked = true;

function save() {
    try {
        localStorage.setItem(storageKey, JSON.stringify({
            station, index, volume: Number(volume.value), muted: audio.muted
        }));
    } catch { /* Playback is independent of persistent storage. */ }
}

function label(button, text) {
    button.setAttribute("aria-label", text);
}

function display(message) {
    radio.querySelector("#music-title").textContent = stations[station][index];
    radio.querySelector("#music-number").textContent = `${index+1} / ${stations[station].length}`;
    radio.dataset.station = station;
    button.dataset.active = radio.dataset.active = String(active);
    if (!offset) radio.style.setProperty("--played", "0%");
    document.querySelector("#music-now").textContent = (active ? "В эфире · " : "Выбрано · ") + stations[station][index];
    showHint();
    label(toggle, active ? "Пауза" : "Играть");
    status.textContent = message;
}

function showVolume() {
    const silent = audio.muted || audio.volume === 0;
    mute.dataset.silent = button.dataset.silent = String(silent);
    volume.style.setProperty("--volume", volume.value + "%");
    label(mute, silent ? "Включить звук" : "Выключить звук");
    radio.querySelector("#music-level").textContent = (silent ? 0 : volume.value) + "%";
}

function time(seconds) {
    return Math.floor(seconds/60) + ":" + String(Math.floor(seconds%60)).padStart(2,"0");
}

function updateTime() {
    if (active && !audio.paused && audio.readyState >= 2 && Number.isFinite(audio.duration)) {
        radio.style.setProperty("--played", (audio.currentTime/audio.duration*100) + "%");
        status.textContent = time(audio.currentTime) + " / " + time(audio.duration);
    }
}

// Release the media request as well as the decoder. A paused <audio> can keep buffering.
function stop(message, remember = false) {
    generation++;
    active = false;
    offset = remember ? audio.currentTime : 0;
    audio.pause();
    audio.removeAttribute("src");
    audio.load();
    display(message);
}

function fail() {
    stop("Трек недоступен. Повторите запуск");
}

async function play() {
    const id = ++generation;
    active = true;
    display("Загрузка…");
    audio.src = base + station + "-" + String(index+1).padStart(2,"0") + ".ogg";
    if (offset > 0) audio.currentTime = offset;
    try {
        await audio.play();
        if (id === generation) updateTime();
    } catch (error) {
        if (id !== generation) return;
        if (error.name === "NotAllowedError") stop("Нажмите «Играть»");
        else fail();
    }
}

function select(channel, number) {
    station = channel;
    index = (number + stations[channel].length) % stations[channel].length;
    offset = 0;
    if (!radio.hidden && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
        radio.querySelector(".music-track").animate([
            { opacity:0, transform:"translateY(7px)" }, { opacity:1, transform:"translateY(0)" }
        ], {duration:280,easing:"cubic-bezier(.2,1.3,.4,1)"});
    }
    save();
    if (active) void play();
    else display("Нажмите «Играть»");
}

toggle.onclick = () => {
    if (active) stop("Пауза", true);
    else void play();
};
radio.querySelector("#music-prev").onclick = () => select(station, index-1);
radio.querySelector("#music-next").onclick = () => select(station, index+1);
radio.querySelectorAll("input[type=radio]").forEach(input => {
    input.onchange = () => select(input.value, 0);
});
volume.oninput = () => {
    audio.muted = false;
    audio.volume = Number(volume.value)/100;
    showVolume();
};
volume.onchange = save;
mute.onclick = () => {
    if (!audio.volume) {
        volume.value = 34;
        volume.oninput();
    } else {
        audio.muted = !audio.muted;
        showVolume();
    }
    save();
};
audio.ontimeupdate = updateTime;
audio.onplaying = updateTime;
audio.onwaiting = () => { if (active) status.textContent = "Буферизация…"; };
audio.onended = () => { if (active && audio.ended) select(station, index+1); };
audio.onerror = () => { if (active && audio.error) fail(); };

const hints = {
    "music-close": "Свернуть плеер. Музыка продолжит играть.",
    "music-prev": "Предыдущий трек в выбранном стиле.",
    "music-next": "Следующий трек в выбранном стиле.",
    "music-volume": "Громкость музыки сохраняется на этом устройстве.",
    "music-mute": "Включить или выключить звук без остановки потока."
};
function showHint() {
    const control = radio.querySelector("button:hover, input:hover") ??
        radio.querySelector("button:focus-visible, input:focus-visible");
    if (control === toggle) {
        hint.textContent = active ? "Приостановить музыку и передачу данных." : "Начать прослушивание. Около 22 МБ за час.";
    } else {
        hint.textContent = hints[control?.id] ?? channelInfo[control?.value] ?? channelInfo[station];
    }
}
for (const event of ["pointerover","pointerleave","focusin","focusout"]) {
    radio.addEventListener(event, showHint);
}

function placePanel() {
    const panel = radio.hidden ? tip : radio;
    if (panel.hidden) return;
    const rect = button.getBoundingClientRect();
    const right = Math.max(10, Math.min(innerWidth - panel.offsetWidth - 10, innerWidth - rect.right - 32));
    panel.style.right = right + "px";
    panel.style.top = Math.max(8, Math.min(innerHeight - panel.offsetHeight - 8, rect.bottom + 10)) + "px";
}
let helpTimer;
function hideHelp() {
    clearTimeout(helpTimer);
    tip.hidden = true;
}
function showHelp() {
    clearTimeout(helpTimer);
    if (!radio.hidden) return;
    tip.hidden = false;
    placePanel();
}
function dismissHelp() {
    helpTimer = setTimeout(hideHelp, 180);
}
button.addEventListener("pointerenter", e => {
    if (e.pointerType === "mouse") showHelp();
});
button.addEventListener("focus", () => { if (button.matches(":focus-visible")) showHelp(); });
button.addEventListener("pointerleave", dismissHelp);
button.addEventListener("blur", hideHelp);
tip.addEventListener("pointerenter", showHelp);
tip.addEventListener("pointerleave", dismissHelp);

function collapse(restoreFocus = false) {
    radio.hidden = true;
    button.setAttribute("aria-expanded", "false");
    if (restoreFocus) button.focus({preventScroll:true});
    hideHelp();
}
button.onclick = () => {
    if (!radio.hidden) return collapse();
    hideHelp();
    radio.hidden = false;
    button.setAttribute("aria-expanded", "true");
    placePanel();
    toggle.focus({preventScroll:true});
    showHint();
};
radio.querySelector("#music-close").onclick = () => collapse(true);
for (const event of ["pointerdown","focusin"]) {
    document.addEventListener(event, e => {
        if (!radio.hidden && !button.contains(e.target) && !radio.contains(e.target)) collapse();
    });
}
document.addEventListener("keydown", e => {
    if (e.key === "Escape" && (!radio.hidden || !tip.hidden)) {
        e.preventDefault();
        e.stopPropagation();
        collapse(!radio.hidden);
    }
}, true);
window.addEventListener("resize", placePanel);
window.addEventListener("scroll", () => {
    if (!radio.hidden || !tip.hidden) collapse();
});

function leave() {
    collapse();
    if (active || offset) stop("Нажмите «Играть»");
}
window.addEventListener("pagehide", leave);
document.addEventListener("visibilitychange", () => {
    if (document.hidden && active) stop("Пауза", true);
});
new MutationObserver(records => {
    if (document.documentElement.dataset.view === "lobby" && records.some(r => r.oldValue === "game")) leave();
}).observe(document.documentElement, {attributeFilter:["data-view"], attributeOldValue:true});

display("Нажмите «Играть»");
showVolume();
