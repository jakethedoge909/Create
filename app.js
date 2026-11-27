const $ = s => document.querySelector(s);
const $$ = s => document.querySelectorAll(s);

let elements = [];
let selectedId = null;
let nextId = 1;
let deferredPrompt = null;

// ---------- Tabs ----------
$$(".tab").forEach(t => {
  t.addEventListener("click", () => {
    $$(".tab").forEach(x => x.classList.remove("active"));
    t.classList.add("active");
    $$(".tab-panel").forEach(p => p.classList.add("hidden"));
    $(`#tab-${t.dataset.tab}`).classList.remove("hidden");
  });
});

// ---------- Install ----------
window.addEventListener("beforeinstallprompt", e => {
  e.preventDefault();
  deferredPrompt = e;
  $("#installBtn").hidden = false;
});
$("#installBtn").addEventListener("click", async () => {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  await deferredPrompt.userChoice;
  deferredPrompt = null;
  $("#installBtn").hidden = true;
});

// ---------- Design (offline) ----------
$$(".tool").forEach(btn => {
  if (btn.id === "clearBtn") return;
  btn.addEventListener("click", () => addElement(btn.dataset.type));
});
$("#clearBtn").addEventListener("click", () => {
  if (confirm("Clear all?")) { elements = []; selectedId = null; render(); }
});

function addElement(type) {
  const labels = { category: "New Category", button: "New Button", toggle: "New Toggle", slider: "New Slider", mod: "Mod Slot" };
  elements.push({ id: nextId++, type, label: labels[type] || "Item" });
  selectedId = elements[elements.length - 1].id;
  render();
}

function render() {
  const canvas = $("#canvas");
  if (!elements.length) {
    canvas.innerHTML = `<div class="empty">Add elements above — works offline</div>`;
    return;
  }
  canvas.innerHTML = elements.map(el => `
    <div class="item ${el.type} ${el.id === selectedId ? "selected" : ""}" data-id="${el.id}">
      <span>${escape(el.label)}</span>
      <span class="badge">${el.type}</span>
    </div>`).join("");
  canvas.querySelectorAll(".item").forEach(node => {
    node.addEventListener("click", () => {
      selectedId = +node.dataset.id;
      const el = elements.find(e => e.id === selectedId);
      const newLabel = prompt("Edit label:", el.label);
      if (newLabel !== null) { el.label = newLabel; render(); }
    });
  });
}

function escape(s) {
  return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
}

// ---------- Recreate from Image ----------
$("#imgInput").addEventListener("change", e => {
  const file = e.target.files[0];
  if (!file) return;
  const url = URL.createObjectURL(file);
  $("#imgPreview").innerHTML = `<img src="${url}" alt="preview">`;
  $("#imgPreview").classList.remove("hidden");
});

$("#recreateBtn").addEventListener("click", async () => {
  const file = $("#imgInput").files[0];
  const key = $("#apiKeyRecreate").value.trim() || localStorage.getItem("openai_key") || "";
  const extra = $("#recreatePrompt").value.trim();
  const status = $("#recreateStatus");

  if (!file) { status.textContent = "Choose an image first"; status.className = "status error"; return; }
  if (!key) { status.textContent = "Enter your OpenAI key"; status.className = "status error"; return; }
  localStorage.setItem("openai_key", key);

  status.textContent = "Uploading image & asking AI to recreate…";
  status.className = "status";
  $("#recreateBtn").disabled = true;

  try {
    const base64 = await fileToBase64(file);
    const prompt = `You are a UI expert. Look at this menu screenshot and describe it as a structured JSON so I can rebuild it.

Return ONLY valid JSON in this exact shape (no markdown):
{
  "title": "menu title",
  "style": "imgui" or "holdable" or "list" or "frida",
  "background": "short description of background/colors",
  "theme": "color theme description",
  "elements": [
    {"type": "category|button|toggle|slider|mod", "label": "text"}
  ]
}

${extra ? "Extra instructions: " + extra : "Recreate the menu as closely as possible including layout order."}`;

    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": `Bearer ${key}` },
      body: JSON.stringify({
        model: "gpt-4o",
        messages: [{
          role: "user",
          content: [
            { type: "text", text: prompt },
            { type: "image_url", image_url: { url: base64, detail: "high" } }
          ]
        }],
        max_tokens: 1500
      })
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error?.message || `HTTP ${res.status}`);
    }

    const data = await res.json();
    let text = data.choices?.[0]?.message?.content || "";
    text = text.replace(/```json|```/g, "").trim();
    const design = JSON.parse(text);

    // Apply to designer
    $("#menuTitle").value = design.title || "Recreated Menu";
    if (design.style) $("#menuStyle").value = design.style;
    elements = (design.elements || []).map((e, i) => ({
      id: nextId++,
      type: e.type || "button",
      label: e.label || "Item"
    }));
    selectedId = null;
    render();

    // Switch to Design tab
    $$(".tab").forEach(t => t.classList.remove("active"));
    document.querySelector('[data-tab="design"]').classList.add("active");
    $$(".tab-panel").forEach(p => p.classList.add("hidden"));
    $("#tab-design").classList.remove("hidden");

    status.textContent = `Recreated: ${elements.length} elements. Background: ${design.background || "n/a"} | Theme: ${design.theme || "n/a"}`;
    status.className = "status success";
  } catch (err) {
    status.textContent = "Error: " + err.message;
    status.className = "status error";
  } finally {
    $("#recreateBtn").disabled = false;
  }
});

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// ---------- Generate Code ----------
$("#genBtn").addEventListener("click", () => {
  $$(".tab").forEach(t => t.classList.remove("active"));
  document.querySelector('[data-tab="export"]').classList.add("active");
  $$(".tab-panel").forEach(p => p.classList.add("hidden"));
  $("#tab-export").classList.remove("hidden");
  const saved = localStorage.getItem("openai_key") || "";
  if (saved) $("#apiKeyGen").value = saved;
});

$("#runGenBtn").addEventListener("click", async () => {
  const key = $("#apiKeyGen").value.trim() || localStorage.getItem("openai_key") || "";
  const lang = $("#targetLang").value;
  const title = $("#menuTitle").value.trim() || "My Menu";
  const style = $("#menuStyle").value;
  const status = $("#genStatus");
  const codeOut = $("#codeOut");
  const copyBtn = $("#copyBtn");

  if (!key) { status.textContent = "Enter OpenAI key"; status.className = "status error"; return; }
  localStorage.setItem("openai_key", key);
  if (!elements.length) { status.textContent = "Add some elements first (Design tab)"; status.className = "status error"; return; }

  const design = {
    title, style,
    elements: elements.map(e => ({ type: e.type, label: e.label }))
  };

  const langNames = {
    frida: "Frida JavaScript (Android/iOS instrumentation menu overlay style, use Java.perform etc. where appropriate, create a simple on-screen menu)",
    "imgui-cpp": "Dear ImGui C++",
    html: "clean HTML + CSS + vanilla JS",
    react: "React component",
    lua: "Lua (FiveM/Roblox style)"
  };

  const prompt = `Generate a complete ready-to-use MENU TEMPLATE only (no real cheat/mod logic) for this design:

${JSON.stringify(design, null, 2)}

Target: ${langNames[lang] || lang}

Rules:
- Output ONLY the code, no explanations.
- For any "mod" type element put a clear placeholder comment // TODO: mod logic here
- Make it look polished and match the style.
- If target is Frida, produce a .js script that can be loaded with Frida and draws/handles a simple menu.`;

  status.textContent = "Generating…";
  status.className = "status";
  codeOut.classList.add("hidden");
  copyBtn.classList.add("hidden");
  $("#runGenBtn").disabled = true;

  try {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": `Bearer ${key}` },
      body: JSON.stringify({
        model: "gpt-4o",
        messages: [{ role: "user", content: prompt }],
        temperature: 0.3,
        max_tokens: 3500
      })
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error?.message || `HTTP ${res.status}`);
    }
    const data = await res.json();
    let code = data.choices?.[0]?.message?.content || "";
    code = code.replace(/^```[\w]*\n?/, "").replace(/\n?```$/, "").trim();
    codeOut.textContent = code;
    codeOut.classList.remove("hidden");
    copyBtn.classList.remove("hidden");
    status.textContent = "Done – copy the code";
    status.className = "status success";
  } catch (err) {
    status.textContent = "Error: " + err.message;
    status.className = "status error";
  } finally {
    $("#runGenBtn").disabled = false;
  }
});

$("#copyBtn").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText($("#codeOut").textContent);
    $("#genStatus").textContent = "Copied!";
    $("#genStatus").className = "status success";
  } catch {
    $("#genStatus").textContent = "Select & copy manually";
  }
});

// ---------- SW ----------
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(console.error));
}

render();
