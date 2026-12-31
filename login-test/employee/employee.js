(() => {
  const { db, ask, labels, el, table, when, open } = window.portal;
  const $ = (id) => document.getElementById(id);
  const money = (n) => "$" + Number(n).toLocaleString("en-US", { maximumFractionDigits: 0 });
  const month = (d, style) => new Date(d + "T00:00:00Z").toLocaleDateString("en-US", { timeZone: "UTC", month: style });

  let clear;
  const say = (text) => {
    $("save-message").textContent = text;
    clearTimeout(clear);
    clear = setTimeout(() => { $("save-message").textContent = ""; }, 5000);
  };
  let projects = [], requests = [], filter = "all";

  const today = () => new Date().toLocaleDateString("en-CA");
  const isLate = (p) => p.status !== "live" && p.target_date && p.target_date < today();

  function showSummary() {
    const tiles = [
      ["New requests", requests.filter((r) => r.status === "new").length],
      ["Requests in progress", requests.filter((r) => r.status === "in progress").length],
      ["Projects under way", projects.filter((p) => p.status !== "live").length],
      ["Past their target date", projects.filter(isLate).length],
    ];
    $("summary").replaceChildren(...tiles.map(([k, v]) => el("div", {}, el("dt", { textContent: k }), el("dd", { textContent: String(v) }))));
  }

  async function showActivity() {
    const rows = await ask(db.from("activity_log").select("at, actor, summary, clients(name)").order("at", { ascending: false }).order("id", { ascending: false }).limit(20));
    const time = (t) => new Date(t).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
    $("activity").replaceChildren(table(["When", "Who", "Client", "What happened"],
      rows.map((r) => [time(r.at), r.actor, r.clients?.name ?? "", r.summary]), "Nothing yet. Changes will show up here."));
  }

  // The change is already saved, so a failure here only means the lists are out of date.
  async function refresh() {
    showSummary();
    try { await showActivity(); } catch (err) { console.error(err); }
  }

  async function save(tableName, row, column, value) {
    const rows = await ask(db.from(tableName).update({ [column]: value }).eq("id", row.id).select("id"));
    if (!rows.length) throw new Error("Nothing was updated");
    row[column] = value;
    say("Saved.");
  }

  // Saves on change, and puts the old value back if the save fails.
  function saves(input, tableName, row, column, after) {
    let saved = input.value;
    input.addEventListener("change", async () => {
      input.disabled = true;
      try {
        await save(tableName, row, column, input.value || null);
        saved = input.value;
        after?.();
        refresh();
      } catch (err) {
        console.error(err);
        input.value = saved;
        say("That change wasn't saved. Please try again.");
      } finally {
        input.disabled = false;
      }
    });
    return input;
  }

  function choice(options, value, label) {
    const select = el("select", { attrs: { "aria-label": label } },
      ...options.map((o) => el("option", { value: o, textContent: labels[o] })));
    select.value = value;
    return select;
  }

  function svg(tag, attrs, text) {
    const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    if (text) node.textContent = text;
    return node;
  }

  function chart(rows) {
    // A narrower drawing on phones keeps the labels readable.
    const W = window.innerWidth < 720 ? 340 : 640, H = 260, left = 56, top = 24, bottom = 32;
    const peak = Math.max(...rows.map((r) => Number(r.revenue)));
    const step = [100, 250, 500, 1000, 2500, 5000, 10000, 25000, 50000, 100000].find((s) => peak / s <= 4) || peak;
    const max = Math.ceil(peak / step) * step || step;
    const y = (v) => H - bottom - (v / max) * (H - top - bottom);
    const slot = (W - left) / rows.length, bar = 24;
    const root = svg("svg", { viewBox: `0 0 ${W} ${H}`, role: "group", "aria-labelledby": "chart-title" });
    for (let v = 0; v <= max; v += step) {
      root.append(svg("line", { x1: left, x2: W, y1: y(v), y2: y(v), class: "grid" }),
        svg("text", { x: left - 10, y: y(v) + 4, "text-anchor": "end" }, money(v)));
    }
    const tip = el("div", { className: "tip", hidden: true });
    rows.forEach((r, i) => {
      const cx = left + slot * (i + 0.5), x = cx - bar / 2, t = y(Number(r.revenue)), b = y(0), c = Math.min(4, b - t);
      const text = `${month(r.month, "long")}: ${money(r.revenue)}, ${r.new_clients} new client${r.new_clients === 1 ? "" : "s"}`;
      const group = svg("g", { tabindex: 0, role: "img", "aria-label": text, class: "bar" });
      group.append(svg("rect", { x: left + slot * i, y: top, width: slot, height: H - top - bottom, class: "hit" }),
        svg("path", { d: `M${x} ${b}V${t + c}q0 ${-c} ${c} ${-c}H${x + bar - c}q${c} 0 ${c} ${c}V${b}Z` }));
      const show = () => {
        tip.textContent = text;
        tip.hidden = false;
        // Keep the tooltip inside the chart on narrow screens.
        const box = root.parentNode, half = tip.offsetWidth / 2;
        tip.style.left = Math.min(Math.max((cx / W) * box.clientWidth, half), box.clientWidth - half) + "px";
        tip.style.top = (t / H) * root.clientHeight + "px";
      };
      const hide = () => { tip.hidden = true; };
      group.addEventListener("pointerenter", show);
      group.addEventListener("pointerleave", hide);
      group.addEventListener("focus", show);
      group.addEventListener("blur", hide);
      root.append(group, svg("text", { x: cx, y: H - 8, "text-anchor": "middle" }, month(r.month, "short")));
      if (i === rows.length - 1) root.append(svg("text", { x: cx, y: t - 8, "text-anchor": "middle", class: "bar-value" }, money(r.revenue)));
    });
    return [root, tip];
  }

  function requestCard(r) {
    const reply = el("textarea", { rows: 2, maxLength: 2000, value: r.reply || "", attrs: { "aria-label": `Reply to request #${r.id}` } });
    const button = el("button", { type: "submit", className: "btn btn-sm", textContent: r.reply ? "Update reply" : "Send reply" });
    const form = el("form", { className: "reply-form", method: "post" }, reply, button);
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const text = reply.value.trim() || null;
      if (text === r.reply) return;
      button.disabled = true;
      try {
        await save("edit_requests", r, "reply", text);
        button.textContent = text ? "Update reply" : "Send reply";
        refresh();
      } catch (err) {
        console.error(err);
        say("That reply wasn't saved. Please try again.");
      } finally {
        button.disabled = false;
      }
    });
    return el("article", { className: "item" },
      el("div", { className: "row between" },
        el("p", { className: "meta", textContent: `#${r.id} · ${r.clients.name} · ${when(r.created_at)}` }),
        saves(choice(["new", "in progress", "done"], r.status, `Status of request #${r.id} from ${r.clients.name}`), "edit_requests", r, "status", showRequests)),
      el("p", { className: "body", textContent: r.message }), form);
  }

  function showRequests() {
    const options = ["all", "new", "in progress", "done"];
    $("filters").replaceChildren(...options.map((o) => {
      const n = o === "all" ? requests.length : requests.filter((r) => r.status === o).length;
      const b = el("button", { type: "button", textContent: `${o === "all" ? "All" : labels[o]} (${n})`, attrs: { "aria-pressed": String(o === filter) } });
      b.addEventListener("click", () => {
        filter = o;
        showRequests();
        $("filters").children[options.indexOf(o)].focus();
      });
      return b;
    }));
    const shown = requests.filter((r) => filter === "all" || r.status === filter);
    // Reuse each card, so a half-written reply survives filtering and status changes.
    $("requests").replaceChildren(...(shown.length ? shown.map((r) => (r.card ??= requestCard(r))) : ["No requests here."]));
  }

  function showProjects() {
    $("projects").replaceChildren(table(["Client", "Package", "Project", "Status", "Target date"], projects.map((p) => {
      const late = el("span", { className: "late" });
      const mark = () => { late.textContent = isLate(p) ? "Past target date" : ""; };
      mark();
      return [p.clients.name, p.clients.package, p.name,
        saves(choice(["planning", "design", "revisions", "live"], p.status, `Status of ${p.name}, ${p.clients.name}`), "projects", p, "status", mark),
        el("div", {}, saves(el("input", { type: "date", value: p.target_date || "", attrs: { "aria-label": `Target date of ${p.name}, ${p.clients.name}` } }), "projects", p, "target_date", mark), late)];
    }), "No projects yet."));
  }

  open("employee", async () => {
    let sales;
    [projects, requests, sales] = await Promise.all([
      ask(db.from("projects").select("id, name, status, target_date, clients(name, package)").order("target_date")),
      ask(db.from("edit_requests").select("id, message, status, created_at, reply, clients(name)").order("created_at", { ascending: false })),
      ask(db.from("sales_metrics").select("month, revenue, new_clients").order("month")),
      showActivity(),
    ]);
    showSummary();
    showProjects();
    showRequests();

    if (!sales.length) return $("chart").replaceChildren("No sales yet.");
    const last = sales.at(-1), before = sales.at(-2);
    const change = before && Number(before.revenue) ? Math.round((last.revenue / before.revenue - 1) * 100) : null;
    const tiles = [
      [`Revenue in ${month(last.month, "long")}`, money(last.revenue)],
      ["Change from the month before", change === null ? "n/a" : `${change > 0 ? "+" : ""}${change}%`],
      [`New clients in ${sales.length} months`, String(sales.reduce((n, s) => n + s.new_clients, 0))],
    ];
    $("tiles").replaceChildren(...tiles.map(([k, v]) => el("div", {}, el("dt", { textContent: k }), el("dd", { textContent: v }))));
    $("chart").replaceChildren(...chart(sales));
    $("sales-table").replaceChildren(table(["Month", "Revenue", "New clients"],
      sales.map((s) => [month(s.month, "long"), money(s.revenue), String(s.new_clients)]), ""));
  });
})();
