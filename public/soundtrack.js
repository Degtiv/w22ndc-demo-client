import {radioWaves} from "./radio-waves.js";

const desktop = location.protocol === "http:" && ["localhost", "127.0.0.1"].includes(location.hostname);
const source = desktop ? "" : "https://w22ndc.sknt.ru";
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
        "Низкий старт", "Сухой щелчок", "Пульс района", "Сплит", "Ночная смена", "Неровный шаг",
        "Упругий бас", "Последний поезд", "Разметка", "Тройной ход", "Без оглядки", "Сцепление",
        "Точка входа", "Зеркальный пол", "Не сбавляя", "Резкий поворот", "Пятый ряд", "Неон во дворе",
        "Большая дуга", "Стартовая сетка", "По мостовой", "Полный такт", "Тёмный блеск", "Двойной темп",
        "Давление", "Короткий вдох", "Из переулка", "Свободный ход", "Тяжёлый воздух", "Сломанный метр",
        "Мимо камер", "Сдвиг", "Северный поток", "Через квартал", "Высокий бордюр", "Бетонный скейтпарк",
        "Вираж", "Под эстакадой", "В такт", "Без пауз", "Разгонная полоса", "Эхо трибун"
    ],
    orbit: [
        "За шлюзом", "Нижний ярус", "Резервуар", "Под толщей земли", "Неясный сигнал", "Остывший зал",
        "Полый камень", "Чужие частоты", "Смена воздуха", "Белый шум", "Затопленный лифт", "След на стене",
        "Своды", "Уровень минус семь", "Сквозь бетон", "Один огонёк", "Техническая дверь", "Глухой коридор",
        "Глубокая станция", "Чёрная вода", "Мёртвая зона", "Остаточное тепло", "Следы в пыли", "Дальний дребезг",
        "Пустые комнаты", "Старая плёнка", "Провал", "Вентиляция", "Тихий разряд", "Давний отзвук",
        "Поле помех", "Ночная вахта", "Дверь без номера", "Соль на трубах", "Одинокий датчик", "Огни внизу",
        "Слышимость", "Спящий город", "Подземная река", "Погасший экран", "Колебание", "Выход к свету"
    ],
    works: [
        "Нулевая отметка", "Первый чертёж", "Сборочная линия", "Координатная сетка", "Ролики", "Поток руды",
        "Тепловой контур", "Цех на рассвете", "Ходовой винт", "Холодный прокат", "Тонкая настройка", "Старый кран",
        "Балансировка", "Схема питания", "Гудок смены", "Стальные фермы", "Пробная партия", "Токарный станок",
        "Плавильный зал", "Шина данных", "Запас прочности", "Керамика", "Лента подачи", "Калибровка",
        "Третий участок", "Смена масштаба", "Ночной цех", "Новая ветка", "Направляющие", "Размерная цепь",
        "Часовая передача", "Пусковой ток", "Поршень", "Контроль допуска", "Плоскость сечения", "Ось вращения",
        "Диспетчерская", "Сигнальная лампа", "Расширение", "Тихий конвейер", "Контрольная точка", "Пробный запуск"
    ],
    threat: ["До сирены", "Красная зона", "Затмение"]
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
    dust: "Lo-fi с мягким битом, электропиано и джазовыми аккордами.",
    pulse: "Жёсткие биты для фристайла, скользящий 808-бас, ломаные ритмы и вокальные срезы.",
    orbit: "Тёмный постиндустриальный эмбиент. Стук прессов, обрывки радиосвязи и далёкий хор.",
    works: "Короткие мелодии с длинным эхом. Среди шума ветра нарастают струнные и валторны.",
    threat: "Тяжёлые гитарные риффы, низкий бас и ударные."
};
const saved = loadSettings();
let station = Object.hasOwn(stations, saved.station) ? saved.station : "dust";
let index = Number.isInteger(saved.index) && saved.index >= 0 && saved.index < stations[station].length ? saved.index : 0;
let offset = 0;
let active = false;
let generation = 0;
const audio = new Audio();
audio.preload = "none";
const drawWaves = radioWaves(audio, radio, button, stations);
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
    void drawWaves(station, index, active);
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

const seek = radio.querySelector("#music-seek");
let dragging = false;

function position(seconds, duration) {
    trackDuration = duration;
    const at = Math.max(0, Math.min(duration, seconds));
    const label = time(at) + " / " + time(duration);
    seek.disabled = false;
    seek.max = String(Math.max(1, Math.ceil(duration)-1));
    seek.value = String(Math.floor(at));
    seek.setAttribute("aria-valuetext", label);
    radio.style.setProperty("--played", (at/duration*100) + "%");
    status.textContent = label;
}

function resetPosition() {
    dragging = false;
    trackDuration = 0;
    seek.disabled = true;
    seek.value = "0";
    seek.removeAttribute("aria-valuetext");
    radio.style.setProperty("--played","0%");
}

function updateTime() {
    if (!active || audio.paused || audio.readyState < 2 || dragging) return;
    if (Number.isFinite(audio.duration) && audio.duration > 0) position(audio.currentTime, audio.duration);
    else status.textContent = time(audio.currentTime);
}

// Preview the time while dragging. Commit one network seek on release.
let trackDuration = 0;
seek.oninput = () => {
    if (seek.disabled) return;
    dragging = true;
    position(Number(seek.value), trackDuration);
};
seek.onchange = () => {
    if (seek.disabled) return;
    dragging = false;
    const at = Number(seek.value);
    if (active) audio.currentTime = at;
    else offset = at;
    position(at, trackDuration);
    save();
};
seek.onpointercancel = seek.onblur = () => {
    if (!dragging) return;
    dragging = false;
    position(active ? audio.currentTime : offset, trackDuration);
};

// Release the media request as well as the decoder. A paused <audio> can keep buffering.
function stop(message, remember = false) {
    generation++;
    active = false;
    offset = remember ? audio.currentTime : 0;
    dragging = false;
    if (!remember) resetPosition();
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
    const base=source+(station==="threat"?"/soundtrack/v6/":"/soundtrack/v5/");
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
    resetPosition();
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
    "music-seek": "Потяните маркер или нажмите на волну, чтобы перейти к нужному моменту.",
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
