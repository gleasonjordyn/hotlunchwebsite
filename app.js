// Landing grid and full-screen product view. Products live in products.js.
const $ = (id) => document.getElementById(id);
const products = window.PRODUCTS;
const photo = $("photo");
let product = null; // the open product, or null on the landing page
let index = 0;      // which of its colors is showing
let openedHere = false; // true when the product was opened from the grid

const file = (p, name) => `images/${p.id}/${name}.webp`;
const priceText = (p) => (p.price ? `Starting at $${Number(p.price).toFixed(2)}` : "");

/* Landing page */
for (const p of products) {
  const card = document.createElement("button");
  card.className = "card";
  card.dataset.id = p.id;
  const img = document.createElement("img");
  img.alt = "";
  img.width = img.height = 540;
  img.loading = "lazy";
  img.src = file(p, "thumb");
  const name = document.createElement("strong");
  name.textContent = p.name;
  const price = document.createElement("span");
  price.textContent = priceText(p);
  card.append(img, name, price);
  card.onclick = () => {
    openedHere = true;
    history.pushState(null, "", "#" + p.id);
    morph(card, () => open(p, 0));
  };
  $("grid").append(card);
}
const cardFor = (p) => document.querySelector(`.card[data-id="${p.id}"]`);

/* Product view */
function open(p, i) {
  product = p;
  $("name").textContent = p.name;
  $("price").textContent = priceText(p);
  $("swatches").replaceChildren(...p.colors.map((c, n) => {
    const b = document.createElement("button");
    b.className = "swatch";
    b.title = c.name;
    b.setAttribute("aria-label", c.name);
    const dot = document.createElement("i");
    const [a, z = a] = c.hex;
    dot.style.background = a === z ? a : `linear-gradient(135deg, ${a} 50%, ${z} 50%)`;
    b.append(dot);
    b.onclick = () => show(n);
    return b;
  }));
  const single = p.colors.length < 2;
  $("prev").hidden = $("next").hidden = $("swatches").hidden = $("count").hidden = single;
  $("stage").style.cursor = single ? "default" : "";
  photo.removeAttribute("src");
  [photo.width, photo.height] = p.size;
  $("product").hidden = false;
  $("home").inert = true;
  document.body.classList.add("open");
  document.title = `${p.name} · Hot Lunch`;
  $("product").focus({ preventScroll: true });
  return show(i);
}

function show(i) {
  const p = product, n = p.colors.length;
  index = (i + n) % n;
  const c = p.colors[index], at = index;
  $("color").textContent = c.name;
  $("count").textContent = `${index + 1}/${n}`;
  photo.alt = `${p.name} in ${c.name}`;
  [...$("swatches").children].forEach((b, k) => b.setAttribute("aria-pressed", k === index));
  const row = $("swatches"), dot = row.children[index];
  row.scrollLeft = dot.offsetLeft - row.offsetLeft - (row.clientWidth - dot.offsetWidth) / 2;
  history.replaceState(null, "", "#" + p.id + (index ? "--" + c.id : ""));

  // Keep the current photo up until the next one has loaded, so nothing flashes.
  const img = new Image();
  img.src = file(p, c.id);
  return new Promise((done) => {
    img.onload = img.onerror = () => {
      if (product === p && index === at) {
        photo.src = img.src;
        for (const k of [at + 1, at - 1]) new Image().src = file(p, p.colors[(k + n) % n].id);
      }
      done();
    };
  });
}

function close() {
  const card = product && cardFor(product);
  product = null;
  openedHere = false;
  $("product").hidden = true;
  $("home").inert = false;
  document.body.classList.remove("open");
  document.title = "Hot Lunch Embroidery + Printing";
  card?.focus({ preventScroll: true });
}

function leave() {
  if (openedHere) return history.back(); // the address change closes it
  history.replaceState(null, "", location.pathname + location.search);
  route();
}

// Grow the photo out of its card, or shrink it back, where the browser can.
function morph(card, change) {
  if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) return change();
  const small = card.querySelector("img"), opening = !product;
  (opening ? small : photo).style.viewTransitionName = "photo";
  const t = document.startViewTransition(async () => {
    small.style.viewTransitionName = photo.style.viewTransitionName = "";
    const ready = change();
    (opening ? photo : small).style.viewTransitionName = "photo";
    await Promise.race([ready, new Promise((r) => setTimeout(r, 600))]);
  });
  t.ready.catch(() => {});
  t.finished.finally(() => { small.style.viewTransitionName = photo.style.viewTransitionName = ""; });
}

// Addresses look like #mesh-polo or #mesh-polo--red, so any color can be linked to.
function route() {
  const [id, color] = location.hash.slice(1).split("--");
  const p = products.find((x) => x.id === id);
  if (!p) return product && morph(cardFor(product), close);
  const i = Math.max(0, p.colors.findIndex((c) => c.id === color));
  if (product === p) { if (i !== index) show(i); } else open(p, i);
}
addEventListener("popstate", route);
addEventListener("hashchange", route);

$("close").onclick = leave;
$("prev").onclick = () => show(index - 1);
$("next").onclick = () => show(index + 1);
addEventListener("keydown", (e) => {
  if (!product || e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.key === "Escape") leave();
  if (e.key === "ArrowLeft") show(index - 1);
  if (e.key === "ArrowRight") show(index + 1);
});

// Tap the photo for the next color, or swipe either way.
let startX = null;
$("stage").onpointerdown = (e) => { startX = e.clientX; };
$("stage").onpointercancel = () => { startX = null; };
$("stage").onpointerup = (e) => {
  if (startX === null || e.button) return;
  const moved = e.clientX - startX;
  startX = null;
  show(index + (moved > 40 ? -1 : 1));
};

route();
