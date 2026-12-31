/* Shared by the login, customer, and employee pages.
   The redirects here are for convenience. What an account can actually read or
   change is enforced by the database rules in supabase/migrations. */
window.portal = (() => {
  const db = window.btgSupabase;
  const homes = { customer: "/login-test/customer/", employee: "/login-test/employee/" };
  const labels = {
    planning: "Planning", design: "Design", revisions: "Revisions", live: "Live",
    new: "New", "in progress": "In progress", done: "Done",
  };

  // Returns the query's data or throws, so no failure passes silently.
  async function ask(query) {
    const { data, error } = await query;
    if (error) throw error;
    return data;
  }

  async function getAccount() {
    const { data: { session } } = await db.auth.getSession();
    if (!session) return null;
    const role = await ask(db.from("user_roles").select("role, client_id").maybeSingle());
    return { email: session.user.email, role: role?.role ?? null, clientId: role?.client_id ?? null };
  }

  const signOut = () => db.auth.signOut({ scope: "local" });

  function el(tag, props = {}, ...children) {
    const node = document.createElement(tag);
    const { attrs, ...rest } = props;
    Object.assign(node, rest);
    for (const [k, v] of Object.entries(attrs || {})) node.setAttribute(k, v);
    node.append(...children);
    return node;
  }

  function table(headings, rows, empty) {
    if (!rows.length) return el("p", { textContent: empty });
    return el("table", {},
      el("thead", {}, el("tr", {}, ...headings.map((h) => el("th", { textContent: h, scope: "col" })))),
      el("tbody", {}, ...rows.map((cells) => el("tr", {}, ...cells.map((c) => el("td", {}, c))))));
  }

  // "2027-01-15" is a calendar day, so format it without a time zone shift.
  const day = (d) => d
    ? new Date(d + "T00:00:00Z").toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "numeric", year: "numeric" })
    : "Not set";
  const when = (t) => new Date(t).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

  // Opens a page for one role; anyone else goes to the login page or their own page.
  async function open(role, render) {
    const message = document.getElementById("message");
    document.getElementById("sign-out").addEventListener("click", async () => {
      await signOut();
      location.replace("/login-test/");
    });
    // Logging out in another tab closes this one too.
    db.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") location.replace("/login-test/");
    });
    try {
      const account = await getAccount();
      if (!account?.role) return location.replace("/login-test/");
      if (account.role !== role) return location.replace(homes[account.role]);
      await render(account);
      message.textContent = "";
      document.getElementById("content").hidden = false;
    } catch (err) {
      console.error(err);
      message.textContent = "We couldn't load this page. Please refresh to try again.";
    }
  }

  return { db, ask, homes, labels, getAccount, signOut, el, table, day, when, open };
})();
