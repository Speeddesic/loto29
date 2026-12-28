(() => {
  const LINK_KEY = "loto29_links_v1", MONEY_KEY = "loto29_money_v1";
  let links = loadJson(LINK_KEY, {}), money = loadJson(MONEY_KEY, []);
  const $ = id => document.getElementById(id);
  const latin = s => s.replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/[\u200e\u200f\u061c]/g, "");
  const card = html => {
    const s = document.createElement("section");
    s.className = "card";
    s.innerHTML = html;
    document.querySelector("main").prepend(s);
  };

  card(`<h2>سجل المصروف والأرباح</h2>
    <div class="row">
      <div><label for="mCost">المصروف (د.ع)</label><input id="mCost" type="number" min="0"></div>
      <div><label for="mWin">الربح (د.ع)</label><input id="mWin" type="number" min="0"></div>
    </div>
    <button type="button" id="mAdd">إضافة</button>
    <div id="mTotal" class="notice"></div>
    <div id="mList"></div>`);

  card(`<h2>ربط تذكرة بسحبة</h2>
    <label for="lTicket">التذكرة</label><select id="lTicket"></select>
    <label for="lDraw">رقم السحبة</label><input id="lDraw" type="number" min="1">
    <button type="button" id="lAdd">ربط</button>
    <div id="lList"></div>`);

  card(`<h2>لصق النتيجة من الموقع</h2>
    <textarea id="pText" rows="4" style="width:100%" placeholder="الصق نص النتيجة هنا"></textarea>
    <button type="button" id="pBtn">تعبئة حقول السحبة</button>
    <div id="pMsg" class="notice"></div>`);

  $("pBtn").onclick = () => {
    let t = latin($("pText").value), date = "";
    t = t.replace(/(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})|(\d{1,2})[-\/](\d{1,2})[-\/](\d{4})/, (m, y, mo, d, d2, mo2, y2) => {
      date = `${y || y2}-${String(mo || mo2).padStart(2, "0")}-${String(d || d2).padStart(2, "0")}`;
      return " ";
    });
    t = t.replace(/\d{1,3}([,٬]\d{3})+/g, " ").replace(/(لوتو|lotto|loto)(\s*العراق)?\s*29/gi, " ").replace(/\d{1,2}:\d{2}/g, " ");
    const all = (t.match(/\d+/g) || []).map(Number);
    const draw = all.find(n => n >= 100 && n <= 9999);
    const nums = all.filter(n => n >= 1 && n <= 29);
    const ok = nums.length === 6 && new Set(nums).size === 6;
    if (draw) $("drawNo").value = draw;
    if (date) $("drawDate").value = date;
    $("drawNums").value = ok ? nums.join(", ") : "";
    $("pMsg").textContent = ok ? "راجع الحقول في «إضافة سحبة جديدة» ثم اضغط حفظ." : "لم أتعرف على 6 أرقام بوضوح. الصق سطر الأرقام فقط أو أدخلها يدوياً.";
  };

  function renderLinks() {
    const sel = $("lTicket"), keep = sel.value;
    sel.innerHTML = wallet.map(t => `<option value="${escapeHtml(t.id)}">${escapeHtml(t.label)}</option>`).join("");
    if (wallet.some(t => t.id === keep)) sel.value = keep;
    $("lList").innerHTML = wallet.filter(t => links[t.id]).map(t => {
      const d = draws.find(x => x.draw === links[t.id]);
      const result = d ? `${t.numbers.filter(n => d.numbers.includes(n)).length}/6` : "بانتظار النتيجة";
      return `<div class="notice">${escapeHtml(t.label)} ← سحبة #${links[t.id]}: <strong>${result}</strong></div>`;
    }).join("");
  }
  $("lAdd").onclick = () => {
    const id = $("lTicket").value, n = Number($("lDraw").value);
    if (!id || !Number.isInteger(n) || n < 1) return alert("اختر تذكرة وأدخل رقم السحبة.");
    links[id] = n;
    localStorage.setItem(LINK_KEY, JSON.stringify(links));
    renderLinks();
  };

  const fmt = n => n.toLocaleString("en-US") + " د.ع";
  const saveMoney = () => { localStorage.setItem(MONEY_KEY, JSON.stringify(money)); renderMoney(); };
  function renderMoney() {
    const cost = money.reduce((a, e) => a + e.cost, 0), win = money.reduce((a, e) => a + e.win, 0);
    $("mTotal").textContent = `المصروف: ${fmt(cost)} | الأرباح: ${fmt(win)} | الصافي: \u200E${fmt(win - cost)}`;
    $("mList").innerHTML = money.map((e, i) => `<div class="notice">${escapeHtml(e.date)} — صرف ${fmt(e.cost)}، ربح ${fmt(e.win)}
      <button type="button" class="danger" data-i="${i}">حذف</button></div>`).join("");
  }
  $("mAdd").onclick = () => {
    const cost = Number($("mCost").value), win = Number($("mWin").value);
    if (cost < 0 || win < 0 || !(cost || win)) return alert("أدخل مبلغاً صحيحاً.");
    money.unshift({ date: new Date().toLocaleDateString("en-CA"), cost, win });
    $("mCost").value = $("mWin").value = "";
    saveMoney();
  };
  $("mList").onclick = e => {
    const i = e.target.dataset.i;
    if (i === undefined || !confirm("حذف هذا القيد؟")) return;
    money.splice(Number(i), 1);
    saveMoney();
  };

  // النسخ الاحتياطي: يشمل ربط التذاكر وسجل المصروف
  const oldExport = $("exportBtn"), exportBtn = oldExport.cloneNode(true);
  oldExport.replaceWith(exportBtn);
  exportBtn.onclick = () => {
    const blob = new Blob([JSON.stringify({ version: 2, draws, wallet, links, money }, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "loto29-backup.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  $("importFile").addEventListener("change", async e => {
    const file = e.target.files?.[0];
    if (!file) return;
    const merge = $("mergeImportChk").checked;
    let raw;
    try { raw = JSON.parse(await file.text()); } catch { return; }
    if (raw?.links && typeof raw.links === "object") {
      const valid = Object.fromEntries(Object.entries(raw.links).filter(([, n]) => Number.isInteger(n) && n > 0));
      links = merge ? { ...links, ...valid } : valid;
      localStorage.setItem(LINK_KEY, JSON.stringify(links));
      renderLinks();
    }
    if (Array.isArray(raw?.money)) {
      const valid = raw.money.filter(x => x && typeof x.date === "string" && x.cost >= 0 && x.win >= 0)
        .map(x => ({ date: x.date, cost: Number(x.cost), win: Number(x.win) }));
      if (merge) {
        // لا تكرر القيود الموجودة أصلاً
        const left = money.map(x => JSON.stringify(x));
        for (const x of valid) {
          const i = left.indexOf(JSON.stringify(x));
          if (i >= 0) left.splice(i, 1);
          else money.push(x);
        }
      } else money = valid;
      saveMoney();
    }
  });

  // المحفظة أعلى الصفحة وتحتها لوحة الاختيار، مع نتيجة آخر سحبة
  const walletCard = $("walletBody").closest("section");
  const pickerCard = $("pickerGrid").closest("section");
  const latest = document.createElement("div");
  walletCard.querySelector("h2").parentElement.after(latest);
  document.querySelector("main").prepend(walletCard, pickerCard);
  function renderLatest() {
    const d = [...draws].sort((a, b) => b.draw - a.draw)[0];
    latest.innerHTML = d ? `<div class="notice">آخر سحبة #${d.draw}: ${d.numbers.join(" - ")}</div>` +
      wallet.map(t => `<div class="notice">${escapeHtml(t.label)}: <strong>${t.numbers.filter(n => d.numbers.includes(n)).length}/6</strong></div>`).join("") : "";
  }
  new MutationObserver(renderLatest).observe($("walletBody"), { childList: true });
  renderLatest();

  // ===== التحليل الذكي: 30 ثانية ثم بطاقة جديدة =====
  const style = document.createElement("style");
  style.textContent = `section.closed>*:not(.head){display:none!important}.head{cursor:pointer}
  #smart{border:2px solid #10b981;text-align:center}
  #sGo{width:100%;font-size:1.3rem;padding:18px}
  #sBar{height:12px;background:#10b981;width:0;border-radius:6px;margin:12px 0}
  #sGrid{display:grid;grid-template-columns:repeat(6,1fr);gap:6px;direction:ltr}
  #sGrid span{padding:8px 0;border-radius:8px;border:1px solid #334155}
  #sGrid span.on{background:#10b981;color:#000;font-weight:bold}
  body.simple main>*:not(#smart):not(.show),body.simple header,body.simple footer{display:none!important}
  #sIn{width:100%;font-size:1.3rem;text-align:center;margin-bottom:8px;direction:ltr}
  #sOut{font-size:1.8rem;font-weight:bold;direction:ltr;margin:12px 0}`;
  document.head.append(style);

  const main = document.querySelector("main");
  main.querySelectorAll("section").forEach(sec => {
    if (sec === walletCard) return;
    const h = sec.querySelector("h2");
    if (!h) return;
    const head = h.parentElement === sec ? h : h.parentElement;
    head.classList.add("head");
    sec.classList.add("closed");
    h.textContent && h.insertAdjacentText("afterbegin", "▾ ");
    head.addEventListener("click", e => { if (!e.target.closest("button")) sec.classList.toggle("closed"); });
  });
  $("pBtn").addEventListener("click", () => $("drawForm").closest("section").classList.remove("closed"));

  const smart = document.createElement("section");
  smart.className = "card";
  smart.id = "smart";
  smart.innerHTML = `<h2>حلّل بطاقتي</h2>
    <input id="sIn" inputmode="decimal" placeholder="6 16 19 24 25 29">
    <div>اكتب 6 أرقام من 1 إلى 29 وافصل بينها بمسافة أو نقطة</div>
    <button type="button" id="sGo">حلّل</button>
    <div id="sRes" class="notice"></div>
    <div id="sBar"></div><div id="sMsg"></div><div id="sGrid"></div><div id="sOut"></div>
    <button type="button" id="sSave" hidden>حفظ في المحفظة</button>
    <div class="notice">للتسلية والتنظيم فقط: السحب عشوائي، ولكل تركيبة نفس فرصة الفوز.</div>
    <button type="button" class="secondary" id="sMore">➕ إدخال نتيجة السحب</button>`;
  main.prepend(smart);
  document.body.classList.add("simple");
  const drawCard = $("drawForm").closest("section");
  smart.after(drawCard);
  $("sMore").onclick = () => {
    drawCard.classList.remove("closed");
    if (drawCard.classList.toggle("show")) drawCard.scrollIntoView();
  };
  const ALL = Array.from({ length: 29 }, (_, i) => i + 1);
  $("sGrid").innerHTML = ALL.map(n => `<span>${n}</span>`).join("");
  const light = list => [...$("sGrid").children].forEach((c, i) => c.classList.toggle("on", list.includes(i + 1)));

  function analyse() {
    const sorted = [...draws].sort((a, b) => b.draw - a.draw);
    const freq = ALL.map(n => sorted.filter(d => d.numbers.includes(n)).length);
    const gap = ALL.map(n => { const i = sorted.findIndex(d => d.numbers.includes(n)); return i < 0 ? sorted.length : i; });
    const weight = ALL.map((_, i) => 1 + freq[i] / (sorted.length || 1) * 2 + Math.min(gap[i], 10) / 10);
    const pairs = {};
    sorted.forEach(d => d.numbers.forEach(a => d.numbers.forEach(b => { if (a < b) pairs[a + "-" + b] = (pairs[a + "-" + b] || 0) + 1; })));
    return { sorted, freq, gap, weight, pairs };
  }

  function candidate(a) {
    const pool = [...ALL], pick = [];
    while (pick.length < 6) {
      let r = Math.random() * pool.reduce((t, n) => t + a.weight[n - 1], 0), i = 0;
      while (i < pool.length - 1 && (r -= a.weight[pool[i] - 1]) > 0) i++;
      pick.push(pool.splice(i, 1)[0]);
    }
    pick.sort((x, y) => x - y);
    const odd = pick.filter(n => n % 2).length, low = pick.filter(n => n <= 14).length, sum = pick.reduce((t, n) => t + n, 0);
    let score = pick.reduce((t, n) => t + a.weight[n - 1], 0);
    pick.forEach(x => pick.forEach(y => { score += (a.pairs[x + "-" + y] || 0) * 0.1; }));
    if (odd >= 2 && odd <= 4) score += 3;
    if (low >= 2 && low <= 4) score += 3;
    if (sum >= 70 && sum <= 110) score += 3;
    if (a.sorted.some(d => pick.every(n => d.numbers.includes(n)))) score -= 20;
    return { pick, score };
  }

  let chosen = [];
  $("sGo").onclick = () => {
    const mine = latin($("sIn").value).split(/\D+/).filter(Boolean).map(Number);
    if (mine.length !== 6 || new Set(mine).size !== 6 || mine.some(n => n < 1 || n > 29)) return alert("أدخل 6 أرقام مختلفة من 1 إلى 29.");
    mine.sort((x, y) => x - y);
    // حفظ بطاقتك في الخلفية دون تكرار
    if (!wallet.some(w => [...w.numbers].sort((x, y) => x - y).join() === mine.join()))
      addTicket(mine, "بطاقتي " + new Date().toLocaleDateString("en-CA"));
    $("sRes").textContent = "";
    $("sIn").disabled = true;
    const a = analyse(), start = Date.now(), MS = 120000;
    let best = { score: -1e9 }, tried = 0;
    const top = v => ALL.slice().sort((x, y) => v[y - 1] - v[x - 1]).slice(0, 6);
    $("sGo").disabled = true;
    $("sSave").hidden = true;
    $("sOut").textContent = "";
    const timer = setInterval(() => {
      const t = Math.min((Date.now() - start) / MS, 1);
      for (let i = 0; i < 100; i++) {
        const c = candidate(a);
        tried++;
        if (c.score > best.score) best = c;
      }
      $("sBar").style.width = t * 100 + "%";
      let msg, show;
      if (t < 0.25) { msg = `الأرقام الأكثر تكراراً في ${a.sorted.length} سحبة`; show = top(a.freq); }
      else if (t < 0.5) { msg = "الأرقام الغائبة منذ مدة"; show = top(a.gap); }
      else if (t < 0.75) { msg = "توازن الزوجي والفردي والأزواج المتكررة"; show = candidate(a).pick; }
      else { msg = `مقارنة التركيبات: ${tried.toLocaleString("en-US")}`; show = best.pick; }
      $("sMsg").textContent = `${msg} — ${Math.ceil((1 - t) * MS / 1000)} ثانية`;
      light(show);
      if (t < 1) return;
      clearInterval(timer);
      chosen = best.pick;
      light(chosen);
      $("sMsg").textContent = `اختيرت من ${tried.toLocaleString("en-US")} تركيبة`;
      $("sOut").textContent = chosen.join(" - ");
      const d = a.sorted[0];
      if (d) {
        const hit = mine.filter(n => d.numbers.includes(n)), miss = mine.filter(n => !d.numbers.includes(n));
        $("sRes").innerHTML = `بطاقتك مقابل السحبة #${d.draw} (${d.date})<br>المتطابقة (${hit.length}): <strong>${hit.join(" - ") || "لا يوجد"}</strong><br>غير المتطابقة: ${miss.join(" - ") || "لا يوجد"}<br>الأرقام المقترحة لبطاقة جديدة:`;
        $("sRes").after($("sOut"));
      }
      $("sIn").disabled = false;
      $("sIn").value = "";
      $("sGo").disabled = false;
      $("sSave").hidden = false;
    }, 200);
  };

  function addTicket(numbers, label) {
    $("clearPickerBtn").click();
    const cells = [...$("pickerGrid").children];
    numbers.forEach(n => cells.find(c => c.textContent.trim() === String(n)).click());
    $("ticketLabel").value = label;
    $("saveTicketBtn").click();
  }
  $("sSave").onclick = () => {
    addTicket(chosen, "بطاقة التحليل " + new Date().toLocaleDateString("en-CA"));
    $("sSave").hidden = true;
  };

  // تحديث الروابط كلما تغيرت المحفظة
  new MutationObserver(renderLinks).observe($("walletBody"), { childList: true });
  renderLinks();
  renderMoney();
})();
