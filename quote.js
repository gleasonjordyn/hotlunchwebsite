// The quote form. Netlify receives what it sends; see README.md.
const form = $("quote-form");
const field = form.elements;
const MAX_LOGO = 7 * 1024 * 1024; // Netlify refuses anything over 8 MB in total

function fill(select, first, names) {
  select.replaceChildren(new Option(first, ""), ...names.map((n) => new Option(n)), new Option("Not sure yet"));
}
function fillColors() {
  const p = products.find((x) => x.name === field.product.value);
  fill(field.color, "Choose a color", p ? p.colors.map((c) => c.name) : []);
}
fill(field.product, "Choose a product", products.map((p) => p.name));
fillColors();
field.product.onchange = fillColors;

// Each "Request a quote" link opens the form. From a product, that product and color are filled in.
for (const link of document.querySelectorAll(".quote-link")) {
  link.onclick = (e) => {
    e.preventDefault();
    if (product) {
      field.product.value = product.name;
      fillColors();
      field.color.value = product.colors[index].name;
    }
    history.pushState({ inside: true }, "", "#quote");
    route();
  };
}

function openQuote() {
  if (!$("quote").hidden) return;
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  field["needed-by"].min = now.toISOString().slice(0, 10); // today, in the visitor's time zone
  form.hidden = false;
  $("quote-sent").hidden = true;
  $("quote").hidden = false;
  $("home").inert = true;
  document.body.classList.add("open");
  document.title = "Request a quote · Hot Lunch";
  $("quote").scrollTop = 0;
  $("quote").focus({ preventScroll: true });
}

function closeQuote() {
  if ($("quote").hidden) return;
  $("quote").hidden = true;
  $("home").inert = false;
  document.body.classList.remove("open");
  document.title = "Hot Lunch Embroidery + Printing";
  document.querySelector("header .quote-link").focus({ preventScroll: true });
}

$("quote-close").onclick = $("quote-done").onclick = leave;
addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("quote").hidden) leave(); });

// Questions that depend on another answer
function update() {
  const logo = field["has-logo"].value === "Yes";
  $("logo-upload").hidden = !logo;
  field.logo.disabled = !logo;
  field.logo.required = logo;
  field["needed-by"].disabled = field["no-deadline"].checked;
}
form.addEventListener("change", update);
field.logo.addEventListener("change", () => {
  const big = field.logo.files[0]?.size > MAX_LOGO;
  field.logo.setCustomValidity(big ? "This file is over 7 MB. Please choose a smaller one." : "");
  if (big) field.logo.reportValidity();
});

form.onsubmit = async (e) => {
  e.preventDefault();
  $("q-error").textContent = "";
  $("q-send").disabled = true;
  $("q-send").textContent = "Sending…";
  try {
    const reply = await fetch("/", { method: "POST", body: new FormData(form) });
    if (!reply.ok) throw new Error(reply.status);
    form.reset();
    fillColors();
    update();
    form.hidden = true;
    $("quote-sent").hidden = false;
    $("quote-sent").focus();
  } catch {
    $("q-error").textContent = "Your request didn't send. Your answers are still here, so please try again.";
  }
  $("q-send").disabled = false;
  $("q-send").textContent = "Send request";
};

route(); // show whatever the address asks for, now that every view is ready
