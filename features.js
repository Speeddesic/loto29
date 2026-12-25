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

  // تحديث الروابط كلما تغيرت المحفظة
  new MutationObserver(renderLinks).observe($("walletBody"), { childList: true });
  renderLinks();
  renderMoney();
})();
