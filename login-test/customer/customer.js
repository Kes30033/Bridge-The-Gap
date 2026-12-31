(() => {
  const { db, ask, labels, table, day, when, open } = window.portal;
  const $ = (id) => document.getElementById(id);

  async function showRequests() {
    const rows = await ask(db.from("edit_requests").select("message, status, created_at").order("created_at", { ascending: false }));
    $("requests").replaceChildren(table(["Sent", "Request", "Status"],
      rows.map((r) => [when(r.created_at), r.message, labels[r.status]]), "No requests yet."));
  }

  open("customer", async (account) => {
    const [client, projects] = await Promise.all([
      ask(db.from("clients").select("name, package").eq("id", account.clientId).single()),
      ask(db.from("projects").select("name, status, target_date").order("target_date")),
      showRequests(),
    ]);
    $("client-name").textContent = client.name;
    $("plan").textContent = client.package;
    $("projects").replaceChildren(table(["Project", "Status", "Target date"],
      projects.map((p) => [p.name, labels[p.status], day(p.target_date)]), "No projects yet."));

    const form = $("request");
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const message = form.elements.message.value.trim();
      if (!message) return;
      const button = form.querySelector("button");
      button.disabled = true;
      try {
        await ask(db.from("edit_requests").insert({ client_id: account.clientId, message }));
        form.reset();
        $("request-message").textContent = "Request sent.";
      } catch (err) {
        console.error(err);
        $("request-message").textContent = "Your request wasn't sent. Please try again.";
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
