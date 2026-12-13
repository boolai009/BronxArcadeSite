const NOTE_NAME = "bronxarcade:note-name";

function storageGet(key) {
  try {
    return localStorage.getItem(key) || "";
  } catch {
    return "";
  }
}

function storageSet(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* Private browsing can block storage. The board still works. */
  }
}

function likeLabel(count) {
  const likes = Number(count) || 0;
  return likes === 1 ? "1 like" : `${likes} likes`;
}

function formatWhen(ms) {
  const when = new Date(ms);
  if (Number.isNaN(when.getTime())) return "";
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(when);
}

function mountBoard(slug) {
  const wrap = document.querySelector("main.doc-main");
  if (!wrap || wrap.querySelector(".play-feedback")) return;

  const section = document.createElement("section");
  section.className = "paper accent-yellow play-feedback";
  section.setAttribute("aria-labelledby", "feedback-title");

  const eyebrow = document.createElement("p");
  eyebrow.className = "eyebrow";
  eyebrow.textContent = "The board";
  const title = document.createElement("h2");
  title.id = "feedback-title";
  title.textContent = "Like it, or leave a note";

  const likeRow = document.createElement("div");
  likeRow.className = "like-row";
  const likeBtn = document.createElement("button");
  likeBtn.type = "button";
  likeBtn.className = "like";
  const count = document.createElement("p");
  count.className = "like-count";
  count.textContent = "…";
  likeRow.append(likeBtn, count);

  const form = document.createElement("form");
  form.className = "note-form";
  const name = document.createElement("input");
  name.name = "name";
  name.maxLength = 24;
  name.autocomplete = "nickname";
  name.placeholder = "Name";
  name.setAttribute("aria-label", "Name");
  name.value = storageGet(NOTE_NAME);
  const body = document.createElement("textarea");
  body.name = "body";
  body.required = true;
  body.maxLength = 500;
  body.rows = 3;
  body.placeholder = "Leave a note.";
  body.setAttribute("aria-label", "Comment");
  const submit = document.createElement("button");
  submit.type = "submit";
  submit.textContent = "Post";
  const status = document.createElement("p");
  status.className = "feedback-status";
  status.setAttribute("role", "status");
  form.append(name, body, submit, status);

  const list = document.createElement("ol");
  list.className = "notes";
  section.append(eyebrow, title, likeRow, form, list);
  wrap.append(section);

  const likeKey = `bronxarcade:like:${slug}`;

  function setLiked(on) {
    likeBtn.setAttribute("aria-pressed", on ? "true" : "false");
    likeBtn.textContent = on ? "Liked" : "Like";
  }
  setLiked(storageGet(likeKey) === "1");

  function paint(data) {
    count.textContent = likeLabel(data.likes);
    list.replaceChildren();
    const comments = Array.isArray(data.comments) ? data.comments : [];
    if (!comments.length) {
      const empty = document.createElement("li");
      empty.className = "empty-note";
      empty.textContent = "No notes yet.";
      list.append(empty);
      return;
    }
    for (const comment of comments) {
      const item = document.createElement("li");
      const who = document.createElement("p");
      who.className = "who";
      const stamp = document.createElement("time");
      if (comment.created_at) stamp.dateTime = new Date(comment.created_at).toISOString();
      stamp.textContent = formatWhen(comment.created_at);
      who.append(comment.name || "Player");
      if (stamp.textContent) who.append(" · ", stamp);
      const text = document.createElement("p");
      text.textContent = comment.body || "";
      item.append(who, text);
      list.append(item);
    }
  }

  async function load() {
    const res = await fetch(`/api/feedback?game=${encodeURIComponent(slug)}`);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "The board didn't load.");
    paint(data);
  }

  likeBtn.addEventListener("click", async () => {
    if (storageGet(likeKey) === "1") return;
    likeBtn.disabled = true;
    status.textContent = "";
    try {
      const res = await fetch(`/api/feedback/like?game=${encodeURIComponent(slug)}`, { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "The like didn't land.");
      storageSet(likeKey, "1");
      setLiked(true);
      count.textContent = likeLabel(data.likes);
    } catch (err) {
      status.textContent = err.message || "The like didn't land.";
    } finally {
      likeBtn.disabled = false;
    }
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    status.textContent = "";
    submit.disabled = true;
    try {
      const res = await fetch(`/api/feedback/comment?game=${encodeURIComponent(slug)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.value, body: body.value })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "The note didn't post.");
      if (name.value.trim()) storageSet(NOTE_NAME, name.value.trim().slice(0, 24));
      body.value = "";
      paint(data);
      status.textContent = "Posted.";
    } catch (err) {
      status.textContent = err.message || "The note didn't post.";
    } finally {
      submit.disabled = false;
    }
  });

  load().catch((err) => {
    count.textContent = "Likes didn't load.";
    status.textContent = err.message || "The board didn't load.";
  });
}

const slug = document.body && document.body.dataset.board;
if (slug) mountBoard(slug);
