(() => {
  const { db, homes, open } = window.portal;
  const $ = (id) => document.getElementById(id);

  open(null, async (account) => {
    $("home").href = homes[account.role];
    $("who").textContent = `Logged in as ${account.email} (${account.role})`;

    const form = $("password-form");
    const field = form.elements;
    field.username.value = account.email;
    const say = (text) => { $("password-message").textContent = text; };
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (field.next.value !== field.again.value) return say("The new passwords don't match.");
      if (field.next.value === field.current.value) return say("Choose a password that's different from your current one.");
      const button = form.querySelector("button");
      button.disabled = true;
      say("Changing…");
      try {
        // Check the current password on a separate connection, so this login isn't disturbed.
        const checker = window.btgCreateClient({ persistSession: false, autoRefreshToken: false, storageKey: "btg-password-check" });
        const check = await checker.auth.signInWithPassword({ email: account.email, password: field.current.value });
        if (check.error) {
          return say(check.error.code === "invalid_credentials"
            ? "Your current password isn't right."
            : "We couldn't check your current password. Please try again in a few minutes.");
        }
        await checker.auth.signOut({ scope: "local" });
        const { error } = await db.auth.updateUser({ password: field.next.value });
        if (error) {
          console.error(error);
          return say(error.code === "weak_password"
            ? "That password is too easy to guess. Please choose a stronger one."
            : "Your password wasn't changed. Log out, log back in, and try again.");
        }
        form.reset();
        field.username.value = account.email;
        const others = await db.auth.signOut({ scope: "others" });
        say(others.error
          ? "Password changed, but we couldn't log out your other devices."
          : "Password changed. Any other devices were logged out.");
      } catch (err) {
        console.error(err);
        say("Something went wrong. Please try again.");
      } finally {
        button.disabled = false;
      }
    });

    const mfaSay = (text) => { $("mfa-message").textContent = text; };
    const setup = $("mfa-form");
    let pending = null;

    async function factors() {
      const { data, error } = await db.auth.mfa.listFactors();
      if (error) throw error;
      return data.all.filter((f) => f.factor_type === "totp");
    }
    async function remove(id) {
      const { error } = await db.auth.mfa.unenroll({ factorId: id });
      if (error) throw error;
    }
    async function showStatus() {
      const on = (await factors()).some((f) => f.status === "verified");
      $("mfa-status").textContent = on
        ? "On. You'll need a code from your authenticator app each time you log in."
        : "Off. Turn it on to require a code from your phone as well as your password.";
      $("mfa-on").hidden = on;
      $("mfa-off").hidden = !on;
      setup.hidden = true;
      setup.reset();
      $("qr").removeAttribute("src");
      $("secret").textContent = "";
    }
    // Runs one two-step action at a time and reports any failure.
    const run = (action) => async (event) => {
      event.preventDefault();
      const button = event.submitter || event.currentTarget;
      button.disabled = true;
      mfaSay("");
      try {
        await action();
      } catch (err) {
        console.error(err);
        mfaSay("Something went wrong. Please try again.");
      } finally {
        button.disabled = false;
      }
    };

    $("mfa-on").addEventListener("click", run(async () => {
      // Clear out any setup that was started and never finished.
      for (const f of await factors()) if (f.status !== "verified") await remove(f.id);
      const { data, error } = await db.auth.mfa.enroll({ factorType: "totp", issuer: "Bridge The Gap", friendlyName: "Authenticator app" });
      if (error) throw error;
      pending = data.id;
      $("qr").src = data.totp.qr_code;
      $("secret").textContent = data.totp.secret;
      $("mfa-on").hidden = true;
      setup.hidden = false;
      setup.elements.code.focus();
    }));
    setup.addEventListener("submit", run(async () => {
      const { error } = await db.auth.mfa.challengeAndVerify({ factorId: pending, code: setup.elements.code.value });
      if (error) {
        console.error(error);
        return mfaSay("That code didn't work. Wait for a new one and try again.");
      }
      await showStatus();
      mfaSay("Two-step login is on.");
    }));
    $("mfa-cancel").addEventListener("click", run(async () => {
      await remove(pending);
      await showStatus();
    }));
    $("mfa-off").addEventListener("click", run(async () => {
      for (const f of await factors()) await remove(f.id);
      // Refresh so this login no longer counts as two-step.
      await db.auth.refreshSession();
      await showStatus();
      mfaSay("Two-step login is off.");
    }));
    await showStatus();
  });
})();
