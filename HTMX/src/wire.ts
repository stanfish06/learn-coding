import type { RequestDetail, SwapDetail } from "./htmx-types";

const MAX_ENTRIES = 100;
const BODY_VERBS = new Set(["post", "put", "patch"]);

const describe = (element: Element) =>
  element.tagName.toLowerCase() + (element.id ? `#${element.id}` : "");

function block(title: string, text: string) {
  const heading = document.createElement("h3");
  heading.textContent = title;
  const body = document.createElement("pre");
  body.textContent = text;
  return [heading, body];
}

function line(text: string) {
  const paragraph = document.createElement("p");
  paragraph.textContent = text;
  return paragraph;
}

/** Says what htmx does with a response, based on the final decision in htmx:before-swap. */
function outcome({ xhr, target, shouldSwap, swapOverride, requestConfig }: SwapDetail) {
  if (!shouldSwap)
    return xhr.status === 204 || xhr.status >= 400
      ? `Not swapped. htmx ignores the body of a ${xhr.status} response by default.`
      : "Not swapped. A handler in the markup cancelled it.";
  const declared = requestConfig.elt.closest("[hx-swap], [data-hx-swap]");
  const style =
    swapOverride ??
    declared?.getAttribute("hx-swap") ??
    declared?.getAttribute("data-hx-swap") ??
    "innerHTML";
  if (style.startsWith("none")) return "Not swapped. The swap style is none.";
  if (style.startsWith("delete")) return `Removed ${describe(target)}. The swap style is delete.`;
  return `Swapped into ${describe(target)} using ${style}.`;
}

/** Follow the newest entry until the reader opens or closes one by hand. Clearing the log resumes. */
function add(log: HTMLElement, entry: HTMLElement) {
  if (!log.hasChildNodes()) delete log.dataset.held;
  const follow = log.dataset.held === undefined;
  if (follow)
    for (const open of log.querySelectorAll("details[open]")) open.removeAttribute("open");
  log.append(entry);
  if (log.childElementCount > MAX_ENTRIES) log.firstElementChild?.remove();
  if (follow && entry instanceof HTMLDetailsElement) entry.open = true;
  scrollToEnd(log);
}

function scrollToEnd(log: HTMLElement) {
  if (log.dataset.held === undefined) log.scrollTop = log.scrollHeight;
}

/** Writes every htmx request in the document to the log, with its response and what htmx did with it. */
export function watchRequests(doc: Document, log: HTMLElement) {
  type Entry = { details: HTMLDetailsElement; status: HTMLElement; startedAt: number };
  const entries = new WeakMap<XMLHttpRequest, Entry>();
  // Out-of-band events carry no request, so remember which response is being swapped.
  let swapping: Entry | undefined;
  // htmx repeats oobAfterSwap for each inserted element, so report each target once.
  const reported = new Set<Element>();

  const on = <T>(name: string, handler: (detail: T) => void) =>
    doc.addEventListener(name, (event) => handler((event as CustomEvent<T>).detail));

  const append = (entry: Entry | undefined, ...nodes: Node[]) => {
    entry?.details.append(...nodes);
    scrollToEnd(log);
  };

  on<RequestDetail>("htmx:beforeSend", ({ xhr, requestConfig, pathInfo }) => {
    const verb = requestConfig.verb.toUpperCase();
    const details = document.createElement("details");
    const summary = document.createElement("summary");
    const request = document.createElement("span");
    request.textContent = `${verb} ${pathInfo.finalRequestPath || pathInfo.requestPath}`;
    const status = document.createElement("span");
    status.textContent = "waiting";
    summary.append(request, status);
    summary.addEventListener("click", () => (log.dataset.held = ""));

    const headers = Object.entries(requestConfig.headers)
      .filter(([, value]) => value !== null)
      .map(([name, value]) => `${name}: ${value}`)
      .join("\n");
    details.append(
      summary,
      line(`Sent by ${describe(requestConfig.elt)}`),
      ...block("Request headers set by htmx", headers),
    );

    if (BODY_VERBS.has(requestConfig.verb)) {
      const body = new URLSearchParams();
      requestConfig.formData.forEach((value, name) => body.append(name, String(value)));
      if (body.size > 0) details.append(...block("Request body", body.toString()));
    }

    entries.set(xhr, { details, status, startedAt: performance.now() });
    add(log, details);
  });

  // Fires for every completed response, before htmx acts on it.
  on<RequestDetail>("htmx:beforeOnLoad", ({ xhr }) => {
    const entry = entries.get(xhr);
    if (!entry) return;
    const elapsed = Math.round(performance.now() - entry.startedAt);
    entry.status.textContent = `${xhr.status}, ${elapsed} ms`;
    entry.details.classList.toggle("failed", xhr.status >= 400);
    append(
      entry,
      ...block("Response headers", xhr.getAllResponseHeaders().trim()),
      ...block("Response body", xhr.responseText || "(empty)"),
    );
    if (xhr.getResponseHeader("HX-Refresh") === "true")
      append(entry, line("htmx reloaded the page."));
  });

  // htmx fires beforeSwap, then before-swap with the same detail. Read the second one,
  // after handlers for either name have had a chance to change shouldSwap.
  on<SwapDetail>("htmx:before-swap", (detail) => {
    swapping = entries.get(detail.xhr);
    reported.clear();
    append(swapping, line(outcome(detail)));
  });

  on<{ target: Element }>("htmx:oobAfterSwap", ({ target }) => {
    if (reported.has(target)) return;
    reported.add(target);
    append(swapping, line(`Also swapped ${describe(target)} out of band.`));
  });
  on<{ content: Element }>("htmx:oobErrorNoTarget", ({ content }) =>
    append(swapping, line(`No element matches ${describe(content)}, so htmx skipped that part.`)),
  );
  on<{ path: string }>("htmx:pushedIntoHistory", ({ path }) =>
    append(swapping, line(`Added ${path} to the browser history.`)),
  );
  on<{ path: string }>("htmx:replacedInHistory", ({ path }) =>
    append(swapping, line(`Replaced the current address with ${path}.`)),
  );

  const stopped =
    (status: string, text: string) =>
    ({ xhr }: RequestDetail) => {
      const entry = entries.get(xhr);
      if (!entry) return;
      entry.status.textContent = status;
      append(entry, line(text));
    };
  on<RequestDetail>("htmx:sendAbort", stopped("aborted", "htmx aborted this request."));
  on<RequestDetail>("htmx:timeout", stopped("timed out", "No response within the timeout."));
  on<RequestDetail>(
    "htmx:sendError",
    stopped("failed", "No response. Check that the server is running."),
  );

  on<{ target: string }>("htmx:targetError", ({ target }) =>
    add(log, line(`No request sent. Nothing in the page matches the target ${target}.`)),
  );
}
