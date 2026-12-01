// Blog van DysonStation (www.technischedienstamsterdam.com), in het Nederlands. De artikelen staan NIET in deze repository: ze worden
// geschreven door de SEO-agent van Kelatos (organisatie «dysonstationamsterdam», taal «nl») en live gelezen uit de publieke API van Kelatos
// (alleen lezen, zonder sleutels), net als bij de andere sites van de familie.
//   GET {API}/publico/blog?org=dysonstationamsterdam          -> lijst met gepubliceerde artikelen
//   GET {API}/publico/blog/<slug>?org=dysonstationamsterdam   -> één artikel (met de tekst in Markdown)
// De pagina's worden op de server gemaakt (volledige HTML, goed voor Google) en Vercel bewaart ze een paar minuten in de cache; als de API
// van Kelatos niet antwoordt, blijft de laatste kopie uit de cache online.
//
// De header, de onafhankelijkheidsmelding, de footer, de WhatsApp-knop, de cookiebanner en de chat worden uit index.html gekopieerd,
// dus elke wijziging op de homepage komt hier ook terug.

const fs = require("node:fs");
const path = require("node:path");

const API = (process.env.KELATOS_BLOG_API || "https://db.affirmatechnology.com/kelatos-api/publico/blog").replace(/\/$/, "");
const ORG = process.env.BLOG_ORG || "dysonstationamsterdam";
const SITIO = "https://www.technischedienstamsterdam.com";
const NOMBRE = "DysonStation";
const LOGO = "/img/dysonstation-isotype.svg";
const WHATSAPP = "https://wa.me/31684635001?text=Hallo%20DyStation%2C%20ik%20wil%20graag%20mijn%20Dyson%20laten%20repareren.";

const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const fechaLarga = (iso) => new Date(`${String(iso).slice(0, 10)}T12:00:00Z`).toLocaleDateString("nl-NL", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

// ── API van Kelatos ──
async function pedir(ruta) {
  const r = await fetch(`${API}${ruta}${ruta.includes("?") ? "&" : "?"}org=${encodeURIComponent(ORG)}`, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(8000) });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`De blog-API antwoordde ${r.status}`);
  return r.json();
}
/** Lijst met artikelen (nieuwste eerst). Gooit een fout als de API niet antwoordt. */
async function listaArticulos() {
  const j = await pedir("");
  return (j && Array.isArray(j.posts) ? j.posts : []).filter((p) => p && p.slug && p.title);
}
/** Eén artikel, of null als het niet bestaat. Gooit een fout als de API niet antwoordt. */
async function articulo(slug) {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return null;
  const j = await pedir(`/${slug}`);
  return j && j.post && j.post.body ? j.post : null;
}

// ── Markdown → HTML (ruwe HTML wordt weggegooid: de artikelen zijn alleen tekst en Markdown) ──
let marked = null;
async function aHtml(md) {
  if (!marked) { const { Marked } = await import("marked"); marked = new Marked({ gfm: true, breaks: false, renderer: { html: () => "" } }); }
  return marked.parse(String(md || ""))
    .replace(/<a href="(https?:\/\/[^"]+)"/g, '<a rel="noopener" target="_blank" href="$1"')
    .replace(/<h1>/g, "<h2>").replace(/<\/h1>/g, "</h2>");
}

// ── Onderdelen gekopieerd van de homepage ──
// Het mobiele menu, de schaduw van de header, de cookiebanner en de chat worden geregeld door dysonstation.js en dysonstation-n8n-chat.js,
// die in het laatste stuk van de homepage staan dat wordt gekopieerd (van de chat tot </body>).
const MENU = "";

let piezas = null;
function cargarPiezas() {
  if (piezas) return piezas;
  let index = "";
  for (const ruta of [path.join(process.cwd(), "index.html"), path.join(__dirname, "..", "index.html")]) { try { index = fs.readFileSync(ruta, "utf8"); break; } catch { /* volgende */ } }
  const tomar = (re, respaldo = "") => { const m = index.match(re); return m ? m[0] : respaldo; };
  const arreglar = (html) => html.replace(/href="#/g, 'href="/#');
  const iCookies = index.indexOf('<div id="n8n-chat"');
  piezas = {
    analytics: tomar(/<script async src="https:\/\/www\.googletagmanager\.com\/(?:gtag\/js|gtm\.js)\?id=[^"]+"><\/script>\s*<script>[\s\S]*?<\/script>/),
    cabecera: arreglar(tomar(/<header>[\s\S]*?<\/header>/, `<header><div class="nav-wrap"><a href="/" class="logo"><img class="logo-icon" src="${LOGO}" width="42" height="42" alt="${NOMBRE}"></a></div></header>`)).replace(' class="active"', ""),
    aviso: tomar(/<div class="disclaimer-bar">[\s\S]*?<\/div>/),
    pie: arreglar(tomar(/<footer[ >][\s\S]*?<\/footer>/)),
    whatsapp: tomar(/<a [^>]*class="floating-cta"[\s\S]*?<\/a>/),
    cookies: iCookies >= 0 ? index.slice(iCookies, index.lastIndexOf("</body>")).replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g, "") : "",
  };
  return piezas;
}

function pagina({ titulo, descripcion, canonical, imagen, tipoOg = "website", jsonld = [], cuerpo, noindex = false }) {
  const p = cargarPiezas();
  const og = imagen ? `<meta property="og:image" content="${esc(imagen)}">` : "";
  return `<!doctype html><html lang="nl"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><base href="/">
<title>${esc(titulo)}</title>
<meta name="description" content="${esc(descripcion)}">
<link rel="canonical" href="${esc(canonical)}"><meta property="og:title" content="${esc(titulo)}"><meta property="og:description" content="${esc(descripcion)}"><meta property="og:type" content="${tipoOg}"><meta property="og:url" content="${esc(canonical)}"><meta property="og:locale" content="nl_NL">${og}
<link rel="icon" href="/img/dysonstation-isotype.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&family=Poppins:wght@600;700;800;900&display=swap" rel="stylesheet">
<meta name="robots" content="${noindex ? "noindex,follow" : "index,follow"}">
${p.analytics}
${jsonld.map((j) => `<script type="application/ld+json">${JSON.stringify(j).replace(/</g, "\\u003c")}</script>`).join("\n")}
<link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/mobile-navigation.css"><link rel="stylesheet" href="/social-footer.css"><link rel="stylesheet" href="/dysonstation.css"><link rel="stylesheet" href="/dysonstation-header-hero.css"><link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@n8n/chat/dist/style.css"><link rel="stylesheet" href="/dysonstation-n8n-chat.css"><link rel="stylesheet" href="/blog.css">
</head><body>
${p.cabecera}${p.aviso}
<main>
${cuerpo}
</main>
${p.pie}
${p.whatsapp}
${MENU}
${p.cookies}
</body></html>
`;
}

const botones = `<div class="post-cta-actions"><a class="btn btn-primary" href="${WHATSAPP}" target="_blank" rel="noopener">Stuur ons een WhatsApp</a><a class="btn post-cita" href="/#contact">Vraag een gratis diagnose aan</a></div>`;

function tarjeta(a) {
  return `<article class="blog-card"><a class="blog-card-link" href="/blog/${esc(a.slug)}">
${a.image ? `<img class="blog-card-img" src="${esc(a.image)}" alt="${esc(a.imageAlt || a.title)}" loading="lazy">` : ""}
<div class="blog-card-body"><div class="kicker">${esc(a.category)}</div><h2>${esc(a.title)}</h2><p>${esc(a.description)}</p><span class="blog-card-meta">${fechaLarga(a.date)}${a.readingMinutes ? ` · ${Number(a.readingMinutes)} min` : ""} · Lees meer →</span></div></a></article>`;
}

function renderPortada(articulos) {
  const lista = articulos.length
    ? `<div class="blog-grid">${articulos.map(tarjeta).join("\n")}</div>`
    : `<div class="blog-empty"><h2>We werken aan de eerste artikelen</h2><p>Vertel ons intussen wat er mis is met je Dyson: de diagnose is gratis en we halen je apparaat op, waar je ook woont in Nederland.</p>${botones}</div>`;
  const cuerpo = `<section class="blog-hero"><div class="wrap"><div class="eyebrow">Blog van ${NOMBRE}</div><h1>Doet je Dyson het niet goed? Zo kom je erachter wat er mis is</h1><p class="blog-lead">Storingen aan Dyson stofzuigers, Supersonic föhns, Airwrap, luchtreinigers en ventilatoren, uitgelegd zonder vakjargon: wat er aan de hand kan zijn, wat je zelf veilig kunt controleren en wanneer een diagnose verstandig is.</p></div></section>
<section class="blog-list"><div class="wrap">${lista}</div></section>`;
  return pagina({
    titulo: `Dyson reparatie blog | ${NOMBRE} Amsterdam`,
    descripcion: "Heldere uitleg over storingen en onderhoud van Dyson stofzuigers, föhns, Airwrap, luchtreinigers en ventilatoren. DysonStation: onafhankelijke reparatieservice met gratis diagnose en ophalen in heel Nederland.",
    canonical: `${SITIO}/blog`,
    jsonld: [{ "@context": "https://schema.org", "@type": "Blog", name: `Blog van ${NOMBRE}`, url: `${SITIO}/blog`, inLanguage: "nl" }],
    cuerpo,
  });
}

async function renderArticulo(a, todos) {
  const url = `${SITIO}/blog/${a.slug}`;
  const relacionados = todos.filter((x) => x.slug !== a.slug).slice(0, 3);
  const cuerpo = `<article class="post"><div class="wrap post-wrap">
<nav class="crumbs" aria-label="Kruimelpad"><a href="/">Home</a> › <a href="/blog">Blog</a> › <span>${esc(a.title)}</span></nav>
<div class="kicker">${esc(a.category)}</div>
<h1>${esc(a.title)}</h1>
<p class="post-meta">Gepubliceerd op ${fechaLarga(a.date)}${a.readingMinutes ? ` · ${Number(a.readingMinutes)} min leestijd` : ""} · ${NOMBRE}, onafhankelijke Dyson reparatieservice in Nederland</p>
${a.image ? `<img class="post-img" src="${esc(a.image)}" alt="${esc(a.imageAlt || a.title)}">${a.imageCredit ? `<p class="post-meta">Foto: ${esc(a.imageCredit)}</p>` : ""}` : ""}
<div class="post-body">${await aHtml(a.body)}</div>
<aside class="post-cta"><h2>Heeft je Dyson dit probleem?</h2><p>Vertel ons wat er aan de hand is. De diagnose is gratis, we halen je Dyson op waar je ook woont in Nederland en je hoort wat er mis is voordat we iets repareren.</p>${botones}</aside>
</div>
${relacionados.length ? `<div class="wrap post-related"><h2>Lees ook</h2><div class="blog-grid">${relacionados.map(tarjeta).join("\n")}</div></div>` : ""}
</article>`;
  return pagina({
    titulo: `${a.title} | ${NOMBRE}`, descripcion: a.description || a.title, canonical: url, imagen: a.image, tipoOg: "article",
    jsonld: [
      { "@context": "https://schema.org", "@type": "BlogPosting", headline: a.title, description: a.description, datePublished: String(a.date).slice(0, 10), dateModified: String(a.updated || a.date).slice(0, 10), inLanguage: "nl", mainEntityOfPage: url,
        ...(a.image ? { image: a.image } : {}), keywords: Array.isArray(a.tags) ? a.tags.join(", ") : undefined,
        author: { "@type": "Organization", name: NOMBRE, url: SITIO }, publisher: { "@type": "Organization", name: NOMBRE, url: SITIO, logo: { "@type": "ImageObject", url: `${SITIO}${LOGO}` } } },
      { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: `${SITIO}/` }, { "@type": "ListItem", position: 2, name: "Blog", item: `${SITIO}/blog` }, { "@type": "ListItem", position: 3, name: a.title, item: url } ] },
    ],
    cuerpo,
  });
}

function renderNoEncontrado() {
  return pagina({
    titulo: `Artikel niet gevonden | ${NOMBRE}`, descripcion: "Dit artikel bestaat niet of is niet meer beschikbaar.", canonical: `${SITIO}/blog`, noindex: true,
    cuerpo: `<section class="blog-hero"><div class="wrap"><div class="eyebrow">Blog van ${NOMBRE}</div><h1>Dit artikel hebben we niet gevonden</h1><p class="blog-lead">Misschien is het verplaatst. Bekijk de andere artikelen op de <a href="/blog" style="text-decoration:underline">blog</a>.</p></div></section>`,
  });
}

function renderSitemap(articulos) {
  const urls = [`<url><loc>${SITIO}/</loc></url>`, `<url><loc>${SITIO}/blog</loc>${articulos[0] ? `<lastmod>${String(articulos[0].updated || articulos[0].date).slice(0, 10)}</lastmod>` : ""}</url>`,
    ...articulos.map((a) => `<url><loc>${SITIO}/blog/${esc(a.slug)}</loc><lastmod>${String(a.updated || a.date).slice(0, 10)}</lastmod></url>`)];
  return `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.join("")}</urlset>`;
}

module.exports = { listaArticulos, articulo, renderPortada, renderArticulo, renderNoEncontrado, renderSitemap };
