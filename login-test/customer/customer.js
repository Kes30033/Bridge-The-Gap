(() => {
  const { db, ask, labels, el, day, when, open } = window.portal;
  const $ = (id) => document.getElementById(id);
  const steps = ["planning", "design", "revisions", "live"];
  const MAX = 2000;

  function project(p) {
    const now = steps.indexOf(p.status);
    return el("article", { className: "item" },
      el("h3", { textContent: p.name }),
      el("ol", { className: "steps", attrs: { "aria-label": "Progress" } }, ...steps.map((s, i) => {
        const li = el("li", { textContent: labels[s], className: i < now || p.status === "live" ? "past" : i === now ? "now" : "" });
        if (i === now) li.setAttribute("aria-current", "step");
        return li;
      })),
      el("p", { className: "hint", textContent: p.status === "live" ? "Your site is live." : `Target date: ${day(p.target_date)}` }));
  }

  function request(r) {
    const item = el("article", { className: "item" },
      el("p", { className: "meta" }, el("span", { className: "pill", textContent: labels[r.status], attrs: { "data-status": r.status } }), ` Sent ${when(r.created_at)}`),
      el("p", { className: "body", textContent: r.message }));
    if (r.reply) item.append(el("div", { className: "reply" },
      el("p", { className: "meta", textContent: `Our reply, ${when(r.replied_at)}` }),
      el("p", { className: "body", textContent: r.reply })));
    return item;
  }

  async function showRequests() {
    const rows = await ask(db.from("edit_requests").select("message, status, created_at, reply, replied_at").order("created_at", { ascending: false }));
    $("requests").replaceChildren(...(rows.length ? rows.map(request) : ["No requests yet."]));
  }

  open("customer", async (account) => {
    const [client, projects] = await Promise.all([
      ask(db.from("clients").select("name, package").eq("id", account.clientId).single()),
      ask(db.from("projects").select("name, status, target_date").order("target_date")),
      showRequests(),
    ]);
    $("client-name").textContent = client.name;
    $("plan").textContent = client.package;
    $("projects").replaceChildren(...(projects.length ? projects.map(project) : ["No projects yet."]));

    const form = $("request");
    const field = form.elements.message;
    const count = () => { $("left").textContent = (MAX - field.value.length).toLocaleString("en-US"); };
    field.addEventListener("input", count);
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const message = field.value.trim();
      if (!message) return;
      const button = form.querySelector("button");
      button.disabled = true;
      try {
        await ask(db.from("edit_requests").insert({ client_id: account.clientId, message }));
        form.reset();
        count();
        $("request-message").textContent = "Request sent.";
      } catch (err) {
        console.error(err);
        $("request-message").textContent = err.message === "request_limit"
          ? "You've sent 10 requests in the last hour, which is the limit. Please try again later."
          : "Your request wasn't sent. Please try again.";
        return;
      } finally {
        button.disabled = false;
      }
      showRequests().catch((err) => {
        console.error(err);
        $("request-message").textContent = "Request sent. Refresh the page to see it in the list.";
      });
    });
  });
})();
