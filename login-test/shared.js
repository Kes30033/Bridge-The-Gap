/* Shared by the login, customer, and employee pages.
   The redirects here are for convenience. What an account can actually read or
   change is enforced by the database rules in supabase/migrations. */
window.portal = (() => {
  // Never run inside another site's frame, where clicks could be hijacked.
  if (window.top !== window.self) {
    document.documentElement.hidden = true;
    throw new Error("The login pages can't be shown inside another page.");
  }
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

  // Log out after 30 minutes without activity, across all open tabs.
  const IDLE_MS = 30 * 60 * 1000, IDLE_KEY = "btg-last-active";
  const touch = () => localStorage.setItem(IDLE_KEY, String(Date.now()));
  const isIdle = () => Date.now() - Number(localStorage.getItem(IDLE_KEY) || 0) > IDLE_MS;

  function watchIdle() {
    let last = 0;
    const active = () => {
      // Back after a long break (a closed laptop, say): log out, don't renew.
      if (isIdle()) return expire();
      if (Date.now() - last < 5000) return;
      last = Date.now();
      touch();
    };
    for (const e of ["pointerdown", "pointermove", "keydown", "scroll"]) addEventListener(e, active, { passive: true });
    document.addEventListener("visibilitychange", () => { if (!document.hidden && isIdle()) expire(); });
    setInterval(() => { if (isIdle()) expire(); }, 15000);
  }
  let leaving = false;
  async function expire() {
    if (leaving) return;
    leaving = true;
    document.getElementById("content")?.remove();
    await signOut();
    location.replace("/login-test/?idle=1");
  }

  // True when this account has two-step login on and hasn't entered its code yet.
  async function needsCode() {
    const { data, error } = await db.auth.mfa.getAuthenticatorAssuranceLevel();
    if (error) throw error;
    return data.nextLevel === "aal2" && data.currentLevel !== "aal2";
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

  // Opens a page for one role, or for any role when role is null.
  // Anyone else goes to the login page or their own page.
  async function open(role, render) {
    const message = document.getElementById("message");
    document.getElementById("sign-out").addEventListener("click", async () => {
      leaving = true;
      await signOut();
      location.replace("/login-test/");
    });
    // Logging out in another tab closes this one too.
    db.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT" && !leaving) location.replace("/login-test/");
    });
    try {
      const account = await getAccount();
      if (!account?.role) return location.replace("/login-test/");
      if (isIdle()) return expire();
      if (await needsCode()) return location.replace("/login-test/");
      watchIdle();
      if (role && account.role !== role) return location.replace(homes[account.role]);
      await render(account);
      message.textContent = "";
      document.getElementById("content").hidden = false;
    } catch (err) {
      console.error(err);
      message.textContent = "We couldn't load this page. Please refresh to try again.";
    }
  }

  return { db, ask, homes, labels, getAccount, needsCode, isIdle, touch, signOut, el, table, day, when, open };
})();
