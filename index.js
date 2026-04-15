// app.js — Frontend JS for LinguaAI
// Talks to Python Flask backend at http://localhost:5000

const BACKEND = "http://127.0.0.1:5000";

// ── DOM ─────────────────────────────────────────────────────────────────────
const sourceLangEl = document.getElementById("sourceLang");
const targetLangEl = document.getElementById("targetLang");
const inputTextEl = document.getElementById("inputText");
const outputTextEl = document.getElementById("outputText");
const translateBtn = document.getElementById("translateBtn");
const btnText = document.getElementById("btnText");
const spinner = document.getElementById("spinner");
const charCountEl = document.getElementById("charCount");
const clearBtn = document.getElementById("clearBtn");
const pasteBtn = document.getElementById("pasteBtn");
const copyBtn = document.getElementById("copyBtn");
const swapBtn = document.getElementById("swapBtn");
const ttsSourceBtn = document.getElementById("ttsSourceBtn");
const ttsTargetBtn = document.getElementById("ttsTargetBtn");
const detectedLangEl = document.getElementById("detectedLang");
const historyList = document.getElementById("historyList");
const clearHistoryBtn = document.getElementById("clearHistoryBtn");
const toastEl = document.getElementById("toast");
const backendBadge = document.getElementById("backendBadge");
const micBtn = document.getElementById("micBtn");
const imageInput = document.getElementById("imageInput");


// ── State ────────────────────────────────────────────────────────────────────
let lastTranslated = "";
let isLoading = false;
let debounceTimer = null;

// ── Populate Dropdowns ───────────────────────────────────────────────────────
function populateLanguages() {
    // Clear any existing options first
    sourceLangEl.innerHTML = "";
    targetLangEl.innerHTML = "";

    LANGUAGES.forEach(function (lang) {
        // Source dropdown: all languages including Auto Detect
        var o1 = document.createElement("option");
        o1.value = lang.code;
        o1.textContent = lang.name;
        sourceLangEl.appendChild(o1);

        // Target dropdown: everything EXCEPT Auto Detect
        if (lang.code !== "auto") {
            var o2 = document.createElement("option");
            o2.value = lang.code;
            o2.textContent = lang.name;
            targetLangEl.appendChild(o2);
        }
    });

    // Defaults: English → Spanish
    sourceLangEl.value = "en";
    targetLangEl.value = "es";
}

// ── Check Backend Status ─────────────────────────────────────────────────────
async function checkBackend() {
    try {
        const res = await fetch(BACKEND + "/", { signal: AbortSignal.timeout(3000) });
        if (res.ok) {
            backendBadge.textContent = "⚡ Backend Online";
            backendBadge.className = "backend-badge online";
            loadHistory();
        } else throw new Error();
    } catch {
        backendBadge.textContent = "❌ Backend Offline";
        backendBadge.className = "backend-badge offline";
    }
}

// ── Translate (calls Python Flask) ───────────────────────────────────────────
async function translate() {
    const text = inputTextEl.value.trim();
    if (!text || isLoading) return;

    const source = sourceLangEl.value;
    const target = targetLangEl.value;

    setLoading(true);
    detectedLangEl.textContent = "";

    try {
        const res = await fetch(BACKEND + "/translate", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ text, source, target }),
        });

        const data = await res.json();

        if (!res.ok || data.error) {
            showOutput("⚠ " + (data.error || "Translation failed."), true);
        } else {
            lastTranslated = data.translated;
            showOutput(data.translated);
            if (data.detected) {
                const lang = LANGUAGES.find(function (l) { return l.code === data.detected; });
                detectedLangEl.textContent = "Detected: " + (lang ? lang.name : data.detected);
            }
            loadHistory();
        }
    } catch (err) {
        showOutput("⚠ Could not reach the Python backend. Is Flask running on port 5000?", true);
    } finally {
        setLoading(false);
    }
}

// ── History ──────────────────────────────────────────────────────────────────
async function loadHistory() {
    try {
        const res = await fetch(BACKEND + "/history");
        const data = await res.json();
        renderHistory(data);
    } catch {
        historyList.innerHTML = '<p class="placeholder-msg" style="padding:16px">Could not load history.</p>';
    }
}

function renderHistory(records) {
    if (!records.length) {
        historyList.innerHTML = '<p class="placeholder-msg" style="padding:16px">No history yet.</p>';
        return;
    }
    historyList.innerHTML = records.map(function (r, i) {
        return '<div class="history-item" data-i="' + i + '" data-src="' + escHtml(r.source_text) + '" data-tgt="' + escHtml(r.translated) + '" data-srclang="' + r.source_lang + '" data-tgtlang="' + r.target_lang + '">'
            + '<div class="history-meta"><strong>' + r.source_lang + ' → ' + r.target_lang + '</strong>' + r.timestamp + '</div>'
            + '<div class="history-src">' + escHtml(r.source_text.slice(0, 60)) + (r.source_text.length > 60 ? '…' : '') + '</div>'
            + '<div class="history-tgt">' + escHtml(r.translated.slice(0, 60)) + (r.translated.length > 60 ? '…' : '') + '</div>'
            + '</div>';
    }).join("");

    historyList.querySelectorAll(".history-item").forEach(function (el) {
        el.addEventListener("click", function () {
            inputTextEl.value = el.dataset.src;
            lastTranslated = el.dataset.tgt;
            sourceLangEl.value = el.dataset.srclang;
            targetLangEl.value = el.dataset.tgtlang;
            charCountEl.textContent = el.dataset.src.length + " / 5000";
            showOutput(el.dataset.tgt);
        });
    });
}

clearHistoryBtn.addEventListener("click", async function () {
    await fetch(BACKEND + "/history", { method: "DELETE" });
    loadHistory();
    showToast("History cleared.");
});

// ── Output Helpers ───────────────────────────────────────────────────────────
function showOutput(text, isError) {
    outputTextEl.innerHTML = "";
    const p = document.createElement("p");
    p.textContent = text;
    if (isError) p.className = "error-msg";
    outputTextEl.appendChild(p);
}

function resetOutput() {
    outputTextEl.innerHTML = '<span class="placeholder-msg">Your translation will appear here…</span>';
    lastTranslated = "";
    detectedLangEl.textContent = "";
}

// ── Loading State ────────────────────────────────────────────────────────────
function setLoading(state) {
    isLoading = state;
    translateBtn.disabled = state;
    spinner.style.display = state ? "inline-block" : "none";
    btnText.textContent = state ? "Translating…" : "Translate";
}

// ── Char Counter + Debounce ──────────────────────────────────────────────────
inputTextEl.addEventListener("input", function () {
    const len = inputTextEl.value.length;
    charCountEl.textContent = len + " / 5000";
    charCountEl.style.color = len > 4500 ? "#f87171" : "";

    clearTimeout(debounceTimer);
    if (len > 0) debounceTimer = setTimeout(translate, 800);
    else resetOutput();
});

// ── Swap ─────────────────────────────────────────────────────────────────────
swapBtn.addEventListener("click", function () {
    const src = sourceLangEl.value;
    const tgt = targetLangEl.value;
    if (src === "auto") { showToast("Set a source language first!"); return; }

    sourceLangEl.value = tgt;
    targetLangEl.value = src;

    inputTextEl.value = lastTranslated;
    charCountEl.textContent = inputTextEl.value.length + " / 5000";

    swapBtn.classList.add("spin");
    setTimeout(function () { swapBtn.classList.remove("spin"); }, 400);

    if (inputTextEl.value.trim()) translate();
    else resetOutput();
});

// ── Clear ─────────────────────────────────────────────────────────────────────
clearBtn.addEventListener("click", function () {
    inputTextEl.value = "";
    charCountEl.textContent = "0 / 5000";
    resetOutput();
    inputTextEl.focus();
});

// ── Paste ────────────────────────────────────────────────────────────────────
pasteBtn.addEventListener("click", async function () {
    try {
        const text = await navigator.clipboard.readText();
        inputTextEl.value = text.slice(0, 5000);
        charCountEl.textContent = inputTextEl.value.length + " / 5000";
        translate();
        showToast("Pasted!");
    } catch { showToast("Clipboard access denied."); }
});

// ── Copy ─────────────────────────────────────────────────────────────────────
copyBtn.addEventListener("click", async function () {
    if (!lastTranslated) { showToast("Nothing to copy!"); return; }
    await navigator.clipboard.writeText(lastTranslated);
    showToast("Copied ✓");
});

// ── Translate Button + Ctrl+Enter ─────────────────────────────────────────────
translateBtn.addEventListener("click", translate);
inputTextEl.addEventListener("keydown", function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); translate(); }
});

// ── Language Change → Re-translate ───────────────────────────────────────────
sourceLangEl.addEventListener("change", function () { if (inputTextEl.value.trim()) translate(); });
targetLangEl.addEventListener("change", function () { if (inputTextEl.value.trim()) translate(); });

// ── TTS ──────────────────────────────────────────────────────────────────────
function speak(text, lang) {
    if (!text) { showToast("Nothing to speak!"); return; }
    if (!window.speechSynthesis) { showToast("TTS not supported."); return; }
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = (lang === "auto") ? "en" : lang;
    window.speechSynthesis.speak(u);
}
ttsSourceBtn.addEventListener("click", function () { speak(inputTextEl.value, sourceLangEl.value); });
ttsTargetBtn.addEventListener("click", function () { speak(lastTranslated, targetLangEl.value); });

// ── Toast ─────────────────────────────────────────────────────────────────────
function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    setTimeout(function () { toastEl.classList.remove("show"); }, 2600);
}

// ── Escape HTML ───────────────────────────────────────────────────────────────
function escHtml(str) {
    return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}

// ── Init ─────────────────────────────────────────────────────────────────────
populateLanguages();
spinner.style.display = "none";
checkBackend();


function getSpeechLang(lang) {
    const map = {
        en: "en-US",
        ur: "ur-PK",
        hi: "hi-IN",
        ar: "ar-SA",
        fr: "fr-FR",
        es: "es-ES"
    };

    return map[lang] || "en-US"; // fallback English
}

// 🎤 MIC FEATURE
micBtn.addEventListener("click", function () {
    const recognition = new webkitSpeechRecognition();
    recognition.lang = getSpeechLang(sourceLangEl.value);
    recognition.onresult = function (event) {
        const text = event.results[0][0].transcript;
        inputTextEl.value = text;
        charCountEl.textContent = text.length + " / 5000";
        translate();
    };

    recognition.start();
});

// 🖼️ IMAGE OCR
imageInput.addEventListener("change", function () {
    const file = imageInput.files[0];
    if (!file) return;

    showToast("Reading image...");

    Tesseract.recognize(file, "eng")
        .then(result => {
            const text = result.data.text;
            inputTextEl.value = text;
            charCountEl.textContent = text.length + " / 5000";
            translate();
        })
        .catch(() => showToast("Image read failed"));
});