const $ = s => document.querySelector(s);
const $$ = s => document.querySelectorAll(s);

let categories = [
  { id: 1, name: "Main", open: true, items: [
    { id: 101, type: "toggle", label: "Enabled Mods" },
    { id: 102, type: "button", label: "Notifications" },
    { id: 103, type: "slider", label: "Speed" }
  ]},
  { id: 2, name: "Movement", open: false, items: [] },
  { id: 3, name: "Visuals", open: false, items: [] },
  { id: 4, name: "Settings", open: false, items: [] }
];
let nextCatId = 10, nextItemId = 200;
let activeCatId = 1;
let themeColor = "#ff2d6a";
let menuStyle = "imgui";
let deferredPrompt = null;

$$(".tab").forEach(t => {
  t.addEventListener("click", () => {
    $$(".tab").forEach(x => x.classList.remove("active"));
    t.classList.add("active");
    $$(".panel").forEach(p => p.classList.add("hidden"));
    $(`#tab-${t.dataset.tab}`).classList.remove("hidden");
  });
});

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

$$(".seg-btn").forEach(b => {
  b.addEventListener("click", () => {
    $$(".seg-btn").forEach(x => x.classList.remove("active"));
    b.classList.add("active");
    menuStyle = b.dataset.style;
    renderPreview();
  });
});
$$(".dot").forEach(d => {
  d.addEventListener("click", () => {
    $$(".dot").forEach(x => x.classList.remove("active"));
    d.classList.add("active");
    themeColor = d.dataset.c;
    document.documentElement.style.setProperty("--accent", themeColor);
    renderPreview();
  });
});
$("#menuTitle").addEventListener("input", () => {
  $("#previewTitle").textContent = $("#menuTitle").value || "My Menu";
});
$("#bgOpacity").addEventListener("input", e => {
  const o = e.target.value / 100;
  $("#previewWin").style.background = `rgba(20,8,16,${0.5 + o * 0.5})`;
});

$("#addCatBtn").addEventListener("click", () => {
  const name = prompt("Category name:", "New Category");
  if (!name) return;
  categories.push({ id: nextCatId++, name, open: true, items: [] });
  activeCatId = categories[categories.length - 1].id;
  renderCats();
  renderPreview();
});

$$(".chip").forEach(btn => {
  btn.addEventListener("click", () => {
    const cat = categories.find(c => c.id === activeCatId) || categories[0];
    if (!cat) return;
    const type = btn.dataset.type;
    const labels = { button: "New Button", toggle: "New Toggle", slider: "New Slider", mod: "Mod Slot" };
    cat.items.push({ id: nextItemId++, type, label: labels[type] || "Item" });
    cat.open = true;
    renderCats();
    renderPreview();
  });
});

function renderCats() {
  const list = $("#catList");
  list.innerHTML = categories.map(c => `
    <div class="cat ${c.open ? "open" : ""}" data-id="${c.id}">
      <div class="cat-head">
        <span>${c.open ? "▼" : "▶"} ${escape(c.name)}</span>
        <span style="color:var(--muted);font-size:0.75rem">${c.items.length}</span>
      </div>
      <div class="cat-items">
        ${c.items.map(it => `
          <div class="item-row" data-item="${it.id}">
            <span><span class="type">${it.type[0]}</span> ${escape(it.label)}</span>
          </div>`).join("")}
      </div>
    </div>`).join("");

  list.querySelectorAll(".cat-head").forEach(h => {
    h.addEventListener("click", () => {
      const id = +h.parentElement.dataset.id;
      const cat = categories.find(c => c.id === id);
      cat.open = !cat.open;
      activeCatId = id;
      renderCats();
      renderPreview();
    });
  });
  list.querySelectorAll(".item-row").forEach(row => {
    row.addEventListener("click", () => {
      const id = +row.dataset.item;
      for (const c of categories) {
        const it = c.items.find(i => i.id === id);
        if (it) {
          const n = prompt("Edit label:", it.label);
          if (n !== null) { it.label = n; renderCats(); renderPreview(); }
          break;
        }
      }
    });
  });
}

function renderPreview() {
  $("#previewTitle").textContent = $("#menuTitle").value || "My Menu";
  const tabs = $("#previewTabs");
  tabs.innerHTML = categories.map(c =>
    `<button class="win-tab ${c.id === activeCatId ? "active" : ""}" data-id="${c.id}">${escape(c.name)}</button>`
  ).join("");
  tabs.querySelectorAll(".win-tab").forEach(t => {
    t.addEventListener("click", () => {
      activeCatId = +t.dataset.id;
      renderCats();
      renderPreview();
    });
  });

  const cat = categories.find(c => c.id === activeCatId);
  const body = $("#previewBody");
  if (!cat || !cat.items.length) {
    body.innerHTML = `<div class="empty-preview">click tabs to open categories</div>`;
    return;
  }
  body.innerHTML = cat.items.map(it => {
    if (it.type === "toggle") {
      return `<div class="pv-item"><span>${escape(it.label)}</span><div class="pv-toggle"></div></div>`;
    }
    if (it.type === "button" || it.type === "mod") {
      return `<div class="pv-item"><span>${escape(it.label)}</span><button class="pv-btn">run</button></div>`;
    }
    return `<div class="pv-item"><span>${escape(it.label)}</span><span style="color:var(--muted);font-size:0.75rem">slider</span></div>`;
  }).join("");
  body.querySelectorAll(".pv-toggle").forEach(t => {
    t.addEventListener("click", () => t.classList.toggle("on"));
  });
}

function escape(s) {
  return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
}

function getDesign() {
  return {
    title: $("#menuTitle").value || "My Menu",
    style: menuStyle,
    theme: themeColor,
    categories: categories.map(c => ({
      name: c.name,
      items: c.items.map(i => ({ type: i.type, label: i.label }))
    }))
  };
}

$("#imgInput").addEventListener("change", e => {
  const f = e.target.files[0];
  if (!f) return;
  $("#imgPreview").innerHTML = `<img src="${URL.createObjectURL(f)}" alt="preview">`;
  $("#imgPreview").classList.remove("hidden");
});

$("#recreateBtn").addEventListener("click", async () => {
  const file = $("#imgInput").files[0];
  const key = $("#apiKeyRecreate").value.trim() || localStorage.getItem("groq_key") || "";
  const extra = $("#recreatePrompt").value.trim();
  const status = $("#recreateStatus");
  if (!file) { status.textContent = "choose an image"; status.className = "status error"; return; }
  if (!key) { status.textContent = "enter groq key"; status.className = "status error"; return; }
  localStorage.setItem("groq_key", key);
  status.textContent = "sending to groq…"; status.className = "status";
  $("#recreateBtn").disabled = true;
  try {
    const b64 = await fileToBase64(file);
    const prompt = `Look at this menu screenshot. Return ONLY valid JSON (no markdown):
{"title":"...","style":"imgui or holdable","theme":"#hex","categories":[{"name":"...","items":[{"type":"button|toggle|slider|mod","label":"..."}]}]}
${extra ? "Extra: " + extra : ""}`;
    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": `Bearer ${key}` },
      body: JSON.stringify({
        model: "llama-3.2-11b-vision-preview",
        messages: [{ role: "user", content: [
          { type: "text", text: prompt },
          { type: "image_url", image_url: { url: b64 } }
        ]}],
        max_tokens: 2000
      })
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error?.message || `HTTP ${res.status}`);
    }
    let text = (await res.json()).choices?.[0]?.message?.content || "";
    text = text.replace(/```json|```/g, "").trim();
    const design = JSON.parse(text);
    $("#menuTitle").value = design.title || "Recreated";
    if (design.theme) {
      themeColor = design.theme;
      document.documentElement.style.setProperty("--accent", themeColor);
    }
    categories = (design.categories || []).map((c, i) => ({
      id: nextCatId++,
      name: c.name || `Cat ${i+1}`,
      open: i === 0,
      items: (c.items || []).map(it => ({
        id: nextItemId++,
        type: it.type || "button",
        label: it.label || "Item"
      }))
    }));
    activeCatId = categories[0]?.id;
    renderCats();
    renderPreview();
    $$(".tab").forEach(t => t.classList.remove("active"));
    document.querySelector('[data-tab="design"]').classList.add("active");
    $$(".panel").forEach(p => p.classList.add("hidden"));
    $("#tab-design").classList.remove("hidden");
    status.textContent = "recreated successfully"; status.className = "status success";
  } catch (err) {
    status.textContent = "error: " + err.message; status.className = "status error";
  } finally {
    $("#recreateBtn").disabled = false;
  }
});

function fileToBase64(file) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result);
    r.onerror = rej;
    r.readAsDataURL(file);
  });
}

$("#genBtn").addEventListener("click", () => {
  $$(".tab").forEach(t => t.classList.remove("active"));
  document.querySelector('[data-tab="export"]').classList.add("active");
  $$(".panel").forEach(p => p.classList.add("hidden"));
  $("#tab-export").classList.remove("hidden");
  const saved = localStorage.getItem("groq_key") || "";
  if (saved) $("#apiKeyGen").value = saved;
});

$("#runGenBtn").addEventListener("click", async () => {
  const key = $("#apiKeyGen").value.trim() || localStorage.getItem("groq_key") || "";
  const lang = $("#targetLang").value;
  const status = $("#genStatus");
  const codeOut = $("#codeOut");
  const copyBtn = $("#copyBtn");
  if (!key) { status.textContent = "enter groq key"; status.className = "status error"; return; }
  localStorage.setItem("groq_key", key);
  const design = getDesign();
  const langNames = {
    frida: "Frida JavaScript menu overlay",
    "imgui-cpp": "Dear ImGui C++",
    html: "HTML + CSS + JS",
    react: "React component",
    lua: "Lua"
  };
  const prompt = `Generate a complete MENU TEMPLATE only (no real mod logic) for:
${JSON.stringify(design, null, 2)}
Target: ${langNames[lang]}
Output ONLY code. For mod items put // TODO: mod logic.`;
  status.textContent = "generating…"; status.className = "status";
  codeOut.classList.add("hidden"); copyBtn.classList.add("hidden");
  $("#runGenBtn").disabled = true;
  try {
    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": `Bearer ${key}` },
      body: JSON.stringify({
        model: "llama-3.3-70b-versatile",
        messages: [{ role: "user", content: prompt }],
        temperature: 0.3,
        max_tokens: 3500
      })
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error?.message || `HTTP ${res.status}`);
    }
    let code = (await res.json()).choices?.[0]?.message?.content || "";
    code = code.replace(/^```[\\w]*\\n?/, "").replace(/\\n?```$/, "").trim();
    codeOut.textContent = code;
    codeOut.classList.remove("hidden");
    copyBtn.classList.remove("hidden");
    status.textContent = "done"; status.className = "status success";
  } catch (err) {
    status.textContent = "error: " + err.message; status.className = "status error";
  } finally {
    $("#runGenBtn").disabled = false;
  }
});

$("#copyBtn").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText($("#codeOut").textContent);
    $("#genStatus").textContent = "copied";
    $("#genStatus").className = "status success";
  } catch { $("#genStatus").textContent = "copy manually"; }
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(console.error));
}

renderCats();
renderPreview();
