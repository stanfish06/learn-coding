import type { Htmx } from "./htmx-types";
import { watchRequests } from "./wire";

declare const htmx: Htmx;

const EDIT_DELAY_MS = 500;

function find<T extends Element>(root: ParentNode, selector: string, type: new () => T): T {
  const element = root.querySelector(selector);
  if (!(element instanceof type)) throw new Error(`Missing ${selector}`);
  return element;
}

/** Selects the text that differs from the previous markup so the change is visible. */
function selectChange(editor: HTMLTextAreaElement, before: string, after: string) {
  let start = 0;
  while (start < after.length && before[start] === after[start]) start++;
  let end = 0;
  while (
    end < Math.min(before.length, after.length) - start &&
    before[before.length - 1 - end] === after[after.length - 1 - end]
  )
    end++;
  editor.focus({ preventScroll: true });
  editor.setSelectionRange(start, after.length - end);
}

function mount(lesson: HTMLElement) {
  const editor = find(lesson, "#markup", HTMLTextAreaElement);
  const frame = find(lesson, "#result", HTMLIFrameElement);
  const note = find(lesson, "#note", HTMLElement);
  const log = find(lesson, "#log", HTMLElement);
  const variants = [...lesson.querySelectorAll<HTMLButtonElement>(".variants button")];
  let timer: ReturnType<typeof setTimeout> | undefined;
  let latestRun = 0;

  // Reload the frame on every run: this drops old timers and listeners along with the old markup.
  async function run() {
    clearTimeout(timer);
    // A pending edit can fire after the reader opened another lesson.
    if (!lesson.isConnected) return;
    const run = ++latestRun;
    try {
      await fetch("/reset", { method: "POST" });
    } catch {
      log.textContent = "The server is not responding. Start it with: bun dev";
      return;
    }
    if (run !== latestRun) return;
    log.replaceChildren();
    frame.contentWindow?.location.replace("/frame");
  }

  // Also runs when the markup itself reloads the frame, for example through HX-Refresh.
  frame.addEventListener("load", () => {
    const doc = frame.contentDocument;
    const frameWindow = frame.contentWindow as (Window & { htmx?: Htmx }) | null;
    if (!doc || !frameWindow?.htmx) return;
    watchRequests(doc, log);
    doc.body.innerHTML = editor.value;
    frameWindow.htmx.process(doc.body);
  });

  for (const variant of variants) {
    variant.addEventListener("click", () => {
      const before = editor.value;
      for (const other of variants) other.setAttribute("aria-pressed", String(other === variant));
      note.textContent = variant.dataset.note ?? "";
      editor.value = variant.dataset.markup ?? "";
      selectChange(editor, before, editor.value);
      void run();
    });
  }

  editor.addEventListener("input", () => {
    clearTimeout(timer);
    timer = setTimeout(() => void run(), EDIT_DELAY_MS);
  });

  find(lesson, "#clear", HTMLButtonElement).addEventListener("click", () => log.replaceChildren());

  void run();
}

// htmx calls this for the first page and for every lesson it swaps in.
const mounted = new WeakSet<Element>();
htmx.onLoad((root) => {
  const lesson = root.matches("#lesson") ? root : root.querySelector("#lesson");
  if (!(lesson instanceof HTMLElement) || mounted.has(lesson)) return;
  mounted.add(lesson);
  mount(lesson);
});
