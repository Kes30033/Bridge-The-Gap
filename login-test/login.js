(() => {
  const { db, homes, getAccount, needsCode, isIdle, touch, signOut } = window.portal;
  const form = document.getElementById("login");
  const codeForm = document.getElementById("code-form");
  const message = document.getElementById("message");
  const button = form.querySelector("button");

  function showCode(on) {
    form.hidden = on;
    codeForm.hidden = !on;
    codeForm.reset();
    if (on) codeForm.elements.code.focus();
  }

  // Sends a logged-in account to its page, or logs it out if it chose the wrong option.
  async function enter(chosen) {
    const account = await getAccount();
    if (account?.role && (!chosen || account.role === chosen)) {
      touch();
      return location.replace(homes[account.role]);
    }
    await signOut();
    showCode(false);
    message.textContent = account?.role
      ? `This isn't ${chosen === "employee" ? "an employee" : "a customer"} account. Choose the other option and try again.`
      : "This account hasn't been set up yet.";
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    button.disabled = true;
    message.textContent = "Logging in…";
    try {
      const { error } = await db.auth.signInWithPassword({
        email: form.elements.email.value.trim(),
        password: form.elements.password.value,
      });
      if (error) {
        message.textContent = error.code === "invalid_credentials"
          ? "That email and password don't match an account."
          : "We couldn't log you in. Please try again in a few minutes.";
        return;
      }
      touch();
      if (await needsCode()) {
        message.textContent = "";
        return showCode(true);
      }
      await enter(form.elements.role.value);
    } catch (err) {
      console.error(err);
      await signOut();
      message.textContent = "We couldn't log you in. Please try again.";
    } finally {
      form.elements.password.value = "";
      button.disabled = false;
    }
  });

  codeForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const submit = codeForm.querySelector("[type=submit]");
    submit.disabled = true;
    try {
      const { data, error } = await db.auth.mfa.listFactors();
      if (error) throw error;
      const result = await db.auth.mfa.challengeAndVerify({ factorId: data.totp[0].id, code: codeForm.elements.code.value });
      if (result.error) {
        console.error(result.error);
        message.textContent = "That code didn't work. Wait for a new one and try again.";
        codeForm.reset();
        return;
      }
      message.textContent = "Logging in…";
      await enter(form.elements.role.value);
    } catch (err) {
      console.error(err);
      message.textContent = "We couldn't check that code. Please try again.";
    } finally {
      submit.disabled = false;
    }
  });

  document.getElementById("cancel").addEventListener("click", async () => {
    await signOut();
    showCode(false);
    message.textContent = "";
  });

  async function start() {
    if (new URLSearchParams(location.search).has("idle")) {
      message.textContent = "You were logged out after 30 minutes without activity.";
      history.replaceState(null, "", location.pathname);
    }
    const { data: { session } } = await db.auth.getSession();
    if (!session) return;
    // An unfinished or expired login starts over, so the role choice is made again.
    if (isIdle() || await needsCode()) return signOut();
    const account = await getAccount();
    if (account?.role) location.replace(homes[account.role]);
  }
  start().catch(console.error).finally(() => { button.disabled = false; });
})();
