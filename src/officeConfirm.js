// A separate top-layer dialog also works while the listing editor is modal.
export function confirmOffice(message, label = "Confirm") {
  return new Promise((resolve) => {
    const dialog = document.createElement("dialog");
    dialog.className = "officeConfirm";
    dialog.setAttribute("aria-label", "Confirm council action");
    const title = document.createElement("h3");
    title.textContent = message;
    const actions = document.createElement("div");
    for (const caption of ["Cancel", label]) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = caption;
      button.onclick = () => finish(caption === label);
      actions.append(button);
    }
    dialog.append(title, actions);
    const parent =
      document.querySelector(".office .sheet[open]") ||
      document.querySelector(".office");
    if (!parent) return resolve(false);
    parent.append(dialog);
    function finish(result) {
      window.removeEventListener("office-dismiss", cancel);
      dialog.close();
      dialog.remove();
      resolve(result);
    }
    const cancel = () => finish(false);
    dialog.addEventListener("cancel", cancel);
    window.addEventListener("office-dismiss", cancel);
    dialog.showModal();
  });
}
