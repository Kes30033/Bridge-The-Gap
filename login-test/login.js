(() => {
  const { db, homes, getAccount, signOut } = window.portal;
  const form = document.getElementById("login");
  const message = document.getElementById("message");
  const button = form.querySelector("button");

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const chosen = form.elements.role.value;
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
      const account = await getAccount();
      if (account?.role === chosen) return location.assign(homes[chosen]);
      await signOut();
      message.textContent = account?.role
        ? `This isn't ${chosen === "employee" ? "an employee" : "a customer"} account. Choose the other option and try again.`
        : "This account hasn't been set up yet.";
    } catch (err) {
      console.error(err);
      await signOut();
      message.textContent = "We couldn't log you in. Please try again.";
    } finally {
      form.elements.password.value = "";
      button.disabled = false;
    }
  });

  button.disabled = false;
  // Already logged in: go straight to the right page.
  getAccount().then((a) => { if (a?.role) location.replace(homes[a.role]); }).catch(console.error);
})();
