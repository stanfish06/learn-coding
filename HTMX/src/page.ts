import { lessons, type Lesson } from "./lessons";

const esc = (text: string) => Bun.escapeHTML(text);

// hx-boost turns these links into htmx requests. They still work as links without it.
const menu = (active: Lesson, outOfBand: boolean) => `<nav id="menu" aria-label="Experiments"
  hx-boost="true" hx-target="#lesson" hx-swap="outerHTML show:none"${outOfBand ? ' hx-swap-oob="true"' : ""}>
  ${lessons
    .map(
      ({ id, title }) =>
        `<a id="link-${id}" href="/${id}"${id === active.id ? ' aria-current="page"' : ""}>${esc(title)}</a>`,
    )
    .join("\n  ")}
</nav>`;

const lessonView = ({ title, intro, variants }: Lesson) => `<main id="lesson">
  <section class="work">
    <h1>${esc(title)}</h1>
    <p>${esc(intro)}</p>
    <div class="variants" role="group" aria-label="Variations">
      ${variants
        .map(
          ({ label, note, markup }, index) =>
            `<button type="button" aria-pressed="${index === 0}" data-note="${esc(note)}" data-markup="${esc(markup)}">${esc(label)}</button>`,
        )
        .join("\n      ")}
    </div>
    <p id="note">${esc(variants[0]?.note ?? "")}</p>
    <h2><label for="markup">Markup</label></h2>
    <textarea id="markup" spellcheck="false" autocomplete="off" autocapitalize="off">
${esc(variants[0]?.markup ?? "")}</textarea>
    <h2>Result</h2>
    <iframe id="result" title="Result"></iframe>
  </section>
  <section class="wire" aria-labelledby="wire-title">
    <header>
      <h2 id="wire-title">HTTP log</h2>
      <button type="button" id="clear">Clear</button>
    </header>
    <p id="log-empty">Requests from the result will appear here.</p>
    <div id="log"></div>
  </section>
</main>`;

const pageTitle = (lesson: Lesson) => `<title>${esc(lesson.title)} - htmx playground</title>`;

/** The reply to a boosted link: the new lesson, plus the menu as an out-of-band swap. */
export const lessonFragment = (lesson: Lesson) =>
  `${pageTitle(lesson)}\n${lessonView(lesson)}\n${menu(lesson, true)}`;

// With the snapshot cache off, Back reloads the lesson from the server, and the editor starts clean.
export const lessonPage = (lesson: Lesson) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="htmx-config" content='{"historyCacheSize":0,"historyRestoreAsHxRequest":false}'>
<link rel="icon" href="data:,">
${pageTitle(lesson)}
<link rel="stylesheet" href="/style.css">
<script src="/htmx.js" defer></script>
<script src="/client.js" type="module"></script>
</head>
<body>
${menu(lesson, false)}
${lessonView(lesson)}
</body>
</html>`;

/** An empty page with htmx loaded. The client puts the edited markup in its body. */
export const framePage = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Result</title>
<link rel="stylesheet" href="/style.css">
<script src="/htmx.js"></script>
</head>
<body class="frame"></body>
</html>`;
