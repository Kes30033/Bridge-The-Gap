(async () => {
  const status = document.getElementById("status");
  const list = document.getElementById("rows");
  try {
    const { data, error } = await window.btgSupabase.from("todos").select("id, title").order("id");
    if (error) throw error;
    if (!data.length) throw new Error("Connected, but the sample row is missing.");
    status.textContent = "Connected. Supabase sent this back:";
    for (const row of data) {
      const li = document.createElement("li");
      li.textContent = row.title;
      list.append(li);
    }
  } catch (err) {
    status.textContent = "Not connected: " + (err.message || "unknown error");
  }
})();
