function pageUrl() {
  return location.href.split("#")[0];
}

function mountShare() {
  if (document.querySelector(".share-page")) return;
  const root = document.createElement("div");
  root.className = "share-page";

  const open = document.createElement("button");
  open.type = "button";
  open.className = "share-open";
  open.textContent = "Share";
  open.setAttribute("aria-expanded", "false");

  const panel = document.createElement("div");
  panel.className = "share-panel";
  panel.hidden = true;

  const label = document.createElement("p");
  label.textContent = "Share this page";

  const field = document.createElement("input");
  field.type = "text";
  field.readOnly = true;
  field.value = pageUrl();
  field.setAttribute("aria-label", "Page link");

  const row = document.createElement("div");
  row.className = "share-actions";

  const copy = document.createElement("button");
  copy.type = "button";
  copy.textContent = "Copy link";
  copy.addEventListener("click", async () => {
    field.value = pageUrl();
    try {
      await navigator.clipboard.writeText(field.value);
      copy.textContent = "Copied";
    } catch {
      field.focus();
      field.select();
      copy.textContent = "Select the link";
    }
  });
  row.append(copy);

  if (typeof navigator.share === "function") {
    const send = document.createElement("button");
    send.type = "button";
    send.textContent = "Send";
    send.addEventListener("click", async () => {
      try {
        await navigator.share({ title: document.title, url: pageUrl() });
      } catch (err) {
        if (!err || err.name !== "AbortError") send.textContent = "Try copy";
      }
    });
    row.append(send);
  }

  panel.append(label, field, row);

  function setOpen(on) {
    panel.hidden = !on;
    open.setAttribute("aria-expanded", on ? "true" : "false");
    if (on) {
      field.value = pageUrl();
      copy.textContent = "Copy link";
    }
  }

  open.addEventListener("click", () => setOpen(panel.hidden));
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") setOpen(false);
  });
  document.addEventListener("click", (event) => {
    if (!root.contains(event.target)) setOpen(false);
  });

  root.append(open, panel);
  document.body.append(root);
}

mountShare();
