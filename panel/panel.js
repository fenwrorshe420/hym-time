// Додавање и бришење редови, „затворено“, предупредување за незачувани промени
{
  const form = document.getElementById("edit"), state = document.getElementById("state");
  let next = 1000, dirty = false, leaving = false;
  const mark = () => { dirty = true; state.textContent = "Има незачувани промени"; };
  const closed = (box) => box.closest(".span").querySelectorAll('input[type="time"]').forEach((i) => { i.disabled = box.checked; });
  const sync = (el) => el.querySelectorAll("[data-closed]").forEach(closed);

  document.addEventListener("click", (e) => {
    const add = e.target.closest("[data-add]"), del = e.target.closest("[data-del]");
    if (add) {
      const kind = add.dataset.add, t = document.querySelector(`template[data-new="${kind}"]`).content.cloneNode(true), n = String(next++);
      t.querySelectorAll("[name]").forEach((i) => { i.name = i.name.replace("__", n); if (i.value === "__") i.value = n; });
      const row = t.querySelector("[data-row]");
      sync(row);
      document.querySelector(`[data-list="${kind}"]`).append(row);
      row.querySelector("input, textarea").focus();
      mark();
    } else if (del) {
      const row = del.closest("[data-row]"), back = row.closest(".card").querySelector("[data-add]");
      row.remove(); back.focus(); mark();
    }
  });
  form.addEventListener("input", (e) => { if (e.target.matches("[data-closed]")) closed(e.target); mark(); });
  form.addEventListener("submit", () => { leaving = true; state.textContent = "Се зачувува…"; });
  document.querySelectorAll("form[data-ask]").forEach((f) => f.addEventListener("submit", (e) => { if (!confirm(f.dataset.ask)) e.preventDefault(); }));
  addEventListener("beforeunload", (e) => { if (dirty && !leaving) e.preventDefault(); });
  addEventListener("pageshow", () => { leaving = false; });
  sync(document);
  if (form.hasAttribute("data-dirty")) mark();
}
