(() => {
  const { db, ask, labels, el, table, when, open } = window.portal;
  const $ = (id) => document.getElementById(id);
  const money = (n) => "$" + Number(n).toLocaleString("en-US", { maximumFractionDigits: 0 });
  const month = (d, style) => new Date(d + "T00:00:00Z").toLocaleDateString("en-US", { timeZone: "UTC", month: style });

  // Saves on change, and puts the old value back if the save fails.
  function saves(input, tableName, id, column) {
    let saved = input.value;
    input.addEventListener("change", async () => {
      input.disabled = true;
      try {
        const rows = await ask(db.from(tableName).update({ [column]: input.value || null }).eq("id", id).select("id"));
        if (!rows.length) throw new Error("Nothing was updated");
        saved = input.value;
        $("save-message").textContent = "Saved.";
      } catch (err) {
        console.error(err);
        input.value = saved;
        $("save-message").textContent = "That change wasn't saved. Please try again.";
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

  open("employee", async () => {
    const [projects, requests, sales] = await Promise.all([
      ask(db.from("projects").select("id, name, status, target_date, clients(name, package)").order("target_date")),
      ask(db.from("edit_requests").select("id, message, status, created_at, clients(name)").order("created_at", { ascending: false })),
      ask(db.from("sales_metrics").select("month, revenue, new_clients").order("month")),
    ]);

    $("projects").replaceChildren(table(["Client", "Package", "Project", "Status", "Target date"], projects.map((p) => [
      p.clients.name, p.clients.package, p.name,
      saves(choice(["planning", "design", "revisions", "live"], p.status, `Status of ${p.name}, ${p.clients.name}`), "projects", p.id, "status"),
      saves(el("input", { type: "date", value: p.target_date || "", attrs: { "aria-label": `Target date of ${p.name}, ${p.clients.name}` } }), "projects", p.id, "target_date"),
    ]), "No projects yet."));

    $("requests").replaceChildren(table(["Sent", "Client", "Request", "Status"], requests.map((r) => [
      when(r.created_at), r.clients.name, r.message,
      saves(choice(["new", "in progress", "done"], r.status, `Status of request from ${r.clients.name}`), "edit_requests", r.id, "status"),
    ]), "No requests yet."));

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
