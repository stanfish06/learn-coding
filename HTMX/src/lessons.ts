export type Variant = {
  label: string;
  /** What to do and what to watch for in the HTTP log. */
  note: string;
  markup: string;
};

export type Lesson = {
  id: string;
  title: string;
  intro: string;
  /** The first variant loads by default. */
  variants: Variant[];
};

/** Derives a variant from existing markup. Throws at startup if the text to replace is gone. */
function change(markup: string, find: string, replacement: string): string {
  if (!markup.includes(find)) throw new Error(`Variant text not found: ${find}`);
  return markup.replace(find, () => replacement);
}

const request = `<button hx-get="/api/time" hx-target="#out">
  What time is it on the server?
</button>

<div id="out">The response will replace this text.</div>`;

const books = `<form hx-post="/api/books" hx-target="#books" hx-swap="beforeend">
  <input name="title" aria-label="Book title" placeholder="Book title" required>
  <button>Add</button>
</form>

<ul id="books" hx-get="/api/books" hx-trigger="load"></ul>`;

const search = `<input type="search" name="q" aria-label="Search status codes"
  placeholder="Try: not, or 50"
  hx-get="/api/search"
  hx-trigger="load, input changed delay:300ms"
  hx-target="#results">

<ul id="results"></ul>`;

const swap = `<button hx-get="/api/item" hx-target="#target" hx-swap="innerHTML">
  Fetch an item
</button>

<div id="target" class="box">
  <p>I was here first.</p>
</div>`;

const swapStyle = (style: string) => change(swap, 'hx-swap="innerHTML"', `hx-swap="${style}"`);

const signup = `<form hx-post="/api/signup" hx-target="#message">
  <label>Email <input name="email" value="not-an-email"></label>
  <button>Sign up</button>
  <div id="message"></div>
</form>`;

const race = `<div>
  <button hx-get="/api/echo?say=slow&delay=2000" hx-target="#out">Slow, 2 seconds</button>
  <button hx-get="/api/echo?say=fast" hx-target="#out">Fast</button>
</div>

<div id="out">Click Slow, then Fast right away.</div>`;

const clock = `<p hx-get="/api/time" hx-trigger="every 1s">Waiting for the first tick.</p>`;

const cart = `<p>Cart: <strong id="count">0</strong></p>

<button hx-post="/api/cart" hx-target="#last">Add something</button>

<p id="last">Nothing added yet.</p>`;

const save = `<button hx-post="/api/save" hx-target="#status">Save</button>

<p id="status">Not saved.</p>

<p hx-get="/api/saves" hx-trigger="saved from:body">This line listens for "saved".</p>

<div id="alerts" class="box">Alerts</div>`;

const feed = `<ul hx-get="/api/feed?page=1" hx-trigger="load"></ul>`;

const tabs = `<div hx-target="#page">
  <button hx-get="/api/page/1" hx-push-url="/frame?page=1">Page 1</button>
  <button hx-get="/api/page/2" hx-push-url="/frame?page=2">Page 2</button>
  <button hx-get="/api/page/3" hx-push-url="/frame?page=3">Page 3</button>
</div>

<div id="page">Open a few pages, then press Back in your browser.</div>`;

export const lessons: Lesson[] = [
  {
    id: "requests",
    title: "Send a request",
    intro:
      "Plain HTML sends requests from links and forms only. With htmx, any element can send one. The server answers with HTML, and htmx puts it in the page.",
    variants: [
      {
        label: "Basic GET",
        note: "Click the button. The HTTP log shows the request, and a response that is a piece of HTML rather than JSON.",
        markup: request,
      },
      {
        label: "No target",
        note: "Without hx-target, the response goes into the element that sent the request. The button overwrites its own label.",
        markup: change(request, ' hx-target="#out"', ""),
      },
      {
        label: "Request on hover",
        note: "Move the pointer over the button. hx-trigger accepts any DOM event.",
        markup: change(request, 'hx-target="#out"', 'hx-target="#out" hx-trigger="mouseenter"'),
      },
      {
        label: "Waiting state",
        note: "The server waits 1.5 seconds. htmx shows the indicator and disables the button until the response arrives.",
        markup: change(
          request,
          '"/api/time" hx-target="#out">\n  What time is it on the server?\n</button>',
          '"/api/time?delay=1500" hx-target="#out"\n  hx-indicator="#wait" hx-disabled-elt="this">\n  What time is it on the server?\n</button>\n<span id="wait" class="htmx-indicator">Asking the server</span>',
        ),
      },
    ],
  },
  {
    id: "verbs",
    title: "Use every HTTP verb",
    intro:
      "HTML forms can send GET and POST. htmx adds PUT, PATCH and DELETE, so each action can use the verb that describes it.",
    variants: [
      {
        label: "Book list",
        note: "Add, tick, edit and delete a book. Those send POST, PATCH, PUT and DELETE. Each response is one list row, and its HTML carries the attributes for the next action.",
        markup: books,
      },
      {
        label: "Add to the top",
        note: "Add a book. The server sends the same response as before. Only hx-swap changed, so the row lands at the top.",
        markup: change(books, "beforeend", "afterbegin"),
      },
      {
        label: "Slow server",
        note: "The POST takes a second. hx-disabled-elt disables the Add button meanwhile, which blocks double submits.",
        markup: change(
          books,
          'hx-post="/api/books" hx-target="#books" hx-swap="beforeend"',
          'hx-post="/api/books?delay=1000" hx-target="#books" hx-swap="beforeend"\n  hx-disabled-elt="find button"',
        ),
      },
    ],
  },
  {
    id: "triggers",
    title: "Control when it fires",
    intro:
      "hx-trigger picks the event that sends the request. Modifiers such as changed, delay and throttle cut down how many requests go out.",
    variants: [
      {
        label: "Wait for a pause",
        note: "Type a word at normal speed. htmx sends one request once you pause for 300 ms.",
        markup: search,
      },
      {
        label: "Every keystroke",
        note: "Type the same word. Now each key sends a request. Compare the count in the log.",
        markup: change(search, " changed delay:300ms", ""),
      },
      {
        label: "Throttle",
        note: "Keep typing. The first key sends a request, then htmx ignores input for one second. The last letters can be missed.",
        markup: change(search, "changed delay:300ms", "throttle:1s"),
      },
      {
        label: "Enter only",
        note: "Type, then press Enter. The condition in brackets is a JavaScript expression checked against the event.",
        markup: change(search, "input changed delay:300ms", "keyup[key=='Enter']"),
      },
    ],
  },
  {
    id: "swaps",
    title: "Choose where it lands",
    intro:
      "hx-target picks an element. hx-swap decides what happens to it. The server sends the same paragraph every time.",
    variants: [
      {
        label: "innerHTML",
        note: "The default. The response replaces what is inside the target.",
        markup: swap,
      },
      {
        label: "outerHTML",
        note: "The response replaces the target itself. Click twice. The second click fails because #target no longer exists.",
        markup: swapStyle("outerHTML"),
      },
      {
        label: "beforeend",
        note: "Adds the response after the last child. Useful for appending to a list.",
        markup: swapStyle("beforeend"),
      },
      {
        label: "afterbegin",
        note: "Adds the response before the first child.",
        markup: swapStyle("afterbegin"),
      },
      {
        label: "beforebegin",
        note: "Adds the response outside the target, just before it.",
        markup: swapStyle("beforebegin"),
      },
      {
        label: "afterend",
        note: "Adds the response outside the target, just after it.",
        markup: swapStyle("afterend"),
      },
      {
        label: "textContent",
        note: "Inserts the response as text. The tags show up as characters.",
        markup: swapStyle("textContent"),
      },
      {
        label: "delete",
        note: "Removes the target and ignores the response body.",
        markup: swapStyle("delete"),
      },
      {
        label: "none",
        note: "Sends the request and leaves the page alone.",
        markup: swapStyle("none"),
      },
    ],
  },
  {
    id: "errors",
    title: "Handle error responses",
    intro:
      "htmx swaps 2xx responses. It ignores the body of a 4xx or 5xx response unless you say otherwise. Most newcomers run into this with form validation.",
    variants: [
      {
        label: "Ignored error",
        note: "Submit the bad address. The server answers 422 with an error message in HTML, and the page does not change.",
        markup: signup,
      },
      {
        label: "Show the error",
        note: "Submit again. The htmx:beforeSwap handler accepts 422, so the message appears. To do this for a whole site, set htmx.config.responseHandling.",
        markup: change(
          signup,
          'hx-target="#message">',
          'hx-target="#message"\n  hx-on:htmx:before-swap="if (event.detail.xhr.status === 422) event.detail.shouldSwap = true">',
        ),
      },
      {
        label: "Valid address",
        note: "This one returns 200, so htmx swaps it without extra setup.",
        markup: change(signup, "not-an-email", "ada@example.com"),
      },
      {
        label: "Server failure",
        note: "The server answers 500. htmx fires htmx:responseError, and this markup listens for it.",
        markup: change(
          signup,
          '"/api/signup" hx-target="#message">',
          '"/api/signup?fail=500" hx-target="#message"\n  hx-on:htmx:response-error="document.querySelector(\'#message\').textContent = \'The server failed. Try again.\'">',
        ),
      },
    ],
  },
  {
    id: "races",
    title: "Overlapping requests",
    intro:
      "Two requests with the same target can finish in the wrong order. hx-sync makes a group of elements take turns or cancel each other.",
    variants: [
      {
        label: "The bug",
        note: "Click Slow, then Fast. Fast appears first. Then the older Slow response arrives and overwrites it.",
        markup: race,
      },
      {
        label: "Replace",
        note: "Click Slow, then Fast. htmx aborts the Slow request, so Fast stays.",
        markup: change(race, "<div>", '<div hx-sync="this:replace">'),
      },
      {
        label: "Drop",
        note: "Click Slow, then Fast. htmx never sends the Fast request because one is already running.",
        markup: change(race, "<div>", '<div hx-sync="this:drop">'),
      },
      {
        label: "Queue",
        note: "Click Slow, then Fast. htmx holds Fast until Slow has finished.",
        markup: change(race, "<div>", '<div hx-sync="this:queue all">'),
      },
    ],
  },
  {
    id: "polling",
    title: "Poll the server",
    intro:
      "hx-trigger also accepts a timer. The server decides when polling stops, so the page needs no timer code.",
    variants: [
      {
        label: "Clock",
        note: "One GET per second for as long as the element is in the page.",
        markup: clock,
      },
      {
        label: "Stop with 286",
        note: "The server counts down from 3 and then answers with status 286. htmx swaps that response and stops polling.",
        markup: change(clock, "/api/time", "/api/countdown"),
      },
      {
        label: "Progress bar",
        note: "Start the job. Each response includes the hx-trigger for the next poll. The final response leaves it out, so polling ends.",
        markup: `<div id="job">
  <button hx-post="/api/job" hx-target="#job">Start the job</button>
</div>`,
      },
    ],
  },
  {
    id: "oob",
    title: "Update several places",
    intro:
      "One response can change more than its target. Elements marked hx-swap-oob go to the element with the same id, wherever that is. The name is short for out of band.",
    variants: [
      {
        label: "Cart counter",
        note: "Click the button. The log shows one response with two parts. One goes to #last, the other to #count.",
        markup: cart,
      },
      {
        label: "Missing id",
        note: "The page has no #count now. htmx reports an error for that part and still swaps the rest.",
        markup: change(cart, ' id="count"', ""),
      },
    ],
  },
  {
    id: "headers",
    title: "Let the server decide",
    intro:
      "Response headers that start with HX- tell htmx what to do next. The server can fire events, pick another target or reload the page.",
    variants: [
      {
        label: "Fire an event",
        note: "Click Save. The response has HX-Trigger: saved. The last line listens for that event and sends its own GET.",
        markup: save,
      },
      {
        label: "Change the target",
        note: "The markup asks for #status. The server overrides that with HX-Retarget and HX-Reswap, so the response goes to Alerts.",
        markup: change(save, "/api/save", "/api/save?mode=retarget"),
      },
      {
        label: "Reload the page",
        note: "The server sends HX-Refresh: true and the result frame reloads.",
        markup: change(save, "/api/save", "/api/save?mode=refresh"),
      },
    ],
  },
  {
    id: "scroll",
    title: "Load on scroll",
    intro:
      "The revealed trigger fires when an element scrolls into view. The last row of each page asks for the next page.",
    variants: [
      {
        label: "Infinite list",
        note: 'Scroll inside the result. Each response ends with a row that has hx-trigger="revealed". Page 5 leaves it out.',
        markup: feed,
      },
      {
        label: "Load more button",
        note: "Same data, but the last row holds a button. Click it to fetch the next page.",
        markup: change(feed, "page=1", "page=1&more=button"),
      },
    ],
  },
  {
    id: "history",
    title: "Keep the Back button",
    intro:
      "Swapping content leaves the address alone, so Back and bookmarks stop working. hx-push-url adds an entry to the browser history. The menu on the left uses it too.",
    variants: [
      {
        label: "Push",
        note: "Open pages 1, 2 and 3, then press Back in your browser. htmx restores the previous page from its cache, so the log stays quiet.",
        markup: tabs,
      },
      {
        label: "Replace",
        note: "Open a few pages. hx-replace-url changes the address but adds no entry, so Back skips them all.",
        markup: tabs.replaceAll("hx-push-url", "hx-replace-url"),
      },
    ],
  },
];
