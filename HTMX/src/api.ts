import { Option, Schema } from "effect";

const MAX_DELAY_MS = 5000;
const FEED_PAGES = 5;
const FEED_PAGE_SIZE = 10;
const JOB_DURATION_MS = 4000;

const BookForm = Schema.Struct({ title: Schema.String.check(Schema.isPattern(/\S/)) });
const SignupForm = Schema.Struct({
  email: Schema.String.check(Schema.isPattern(/^[^\s@]+@[^\s@]+\.[^\s@]+$/)),
});

type Book = { id: number; title: string; read: boolean };

const initialState = () => ({
  books: [
    { id: 1, title: "Hypermedia Systems", read: false },
    { id: 2, title: "The Design of Everyday Things", read: true },
  ] as Book[],
  nextBookId: 3,
  items: 0,
  cart: 0,
  saves: 0,
  countdown: 3,
  jobStartedAt: 0,
});

// Demo data lives in memory. The page resets it each time the markup runs.
let state = initialState();
export function resetState() {
  state = initialState();
}

const STATUS_CODES = [
  "200 OK",
  "201 Created",
  "204 No Content",
  "301 Moved Permanently",
  "302 Found",
  "304 Not Modified",
  "400 Bad Request",
  "401 Unauthorized",
  "403 Forbidden",
  "404 Not Found",
  "409 Conflict",
  "418 I'm a teapot",
  "422 Unprocessable Content",
  "429 Too Many Requests",
  "500 Internal Server Error",
  "502 Bad Gateway",
  "503 Service Unavailable",
];

const PRODUCTS = ["a lamp", "a kettle", "a notebook", "a bicycle bell"];

const esc = (text: string) => Bun.escapeHTML(text);

function html(body: string, init: { status?: number; headers?: Record<string, string> } = {}) {
  return new Response(body, {
    status: init.status ?? 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      ...init.headers,
    },
  });
}

const formData = async (req: Request) => Object.fromEntries((await req.formData()).entries());

const time = () => {
  const now = new Date();
  return `${now.toLocaleTimeString("en-GB")}.${String(now.getMilliseconds()).padStart(3, "0")}`;
};

const bookRow = (book: Book) => `<li hx-target="this" hx-swap="outerHTML">
  <label>
    <input type="checkbox" hx-patch="/api/books/${book.id}"${book.read ? " checked" : ""}>
    ${esc(book.title)}
  </label>
  <button hx-get="/api/books/${book.id}/edit">Edit</button>
  <button hx-delete="/api/books/${book.id}">Delete</button>
</li>`;

const bookEditor = (book: Book) => `<li hx-target="this" hx-swap="outerHTML">
  <form hx-put="/api/books/${book.id}">
    <input name="title" aria-label="Title" value="${esc(book.title)}" required>
    <button>Save</button>
    <button type="button" hx-get="/api/books/${book.id}">Cancel</button>
  </form>
</li>`;

type Handler<P extends string> = (req: Bun.BunRequest<P>, url: URL) => Response | Promise<Response>;

/** Adds ?delay=ms and ?fail=status to every demo endpoint. */
function demo<P extends string>(handler: Handler<P>) {
  return async (req: Bun.BunRequest<P>) => {
    const url = new URL(req.url);
    const delay = Number(url.searchParams.get("delay"));
    const run = state;
    if (delay > 0) await Bun.sleep(Math.min(delay, MAX_DELAY_MS));
    // A reset during the delay means this request belongs to an earlier run.
    if (state !== run) return html("<p>The demo was reset.</p>", { status: 409 });
    const fail = Number(url.searchParams.get("fail"));
    if (fail >= 400 && fail <= 599)
      return html("<p>The server failed on request.</p>", { status: fail });
    return handler(req, url);
  };
}

/** Looks up the book from the URL and answers 404 when it does not exist. */
const withBook = (handler: (book: Book, req: Request) => Response | Promise<Response>) =>
  demo<"/api/books/:id">((req) => {
    const book = state.books.find(({ id }) => id === Number(req.params.id));
    return book ? handler(book, req) : html("<p>No such book.</p>", { status: 404 });
  });

const readTitle = async (req: Request) =>
  Option.map(Schema.decodeUnknownOption(BookForm)(await formData(req)), ({ title }) =>
    title.trim(),
  );

const noTitle = () => html("<p>A title is required.</p>", { status: 422 });

function jobStatus() {
  const percent = Math.min(
    100,
    Math.round(((Date.now() - state.jobStartedAt) / JOB_DURATION_MS) * 100),
  );
  if (percent === 100) return html("<p>Job finished.</p>");
  return html(`<div hx-get="/api/job" hx-trigger="every 500ms" hx-swap="outerHTML">
  <progress aria-label="Job progress" value="${percent}" max="100"></progress> ${percent}%
</div>`);
}

export const apiRoutes = {
  "/api/time": demo(() => html(`<span>${time()}</span>`)),

  "/api/item": demo(() => html(`<p>Item ${++state.items} from the server.</p>`)),

  "/api/echo": demo((_req, url) =>
    html(`<p>Response: ${esc(url.searchParams.get("say") ?? "")}</p>`),
  ),

  "/api/books": {
    GET: demo(() => html(state.books.map(bookRow).join("\n"))),
    POST: demo(async (req) =>
      Option.match(await readTitle(req), {
        onNone: noTitle,
        onSome: (title) => {
          const book = { id: state.nextBookId++, title, read: false };
          state.books.push(book);
          return html(bookRow(book), { status: 201 });
        },
      }),
    ),
  },
  "/api/books/:id": {
    GET: withBook((book) => html(bookRow(book))),
    PUT: withBook(async (book, req) =>
      Option.match(await readTitle(req), {
        onNone: noTitle,
        onSome: (title) => {
          book.title = title;
          return html(bookRow(book));
        },
      }),
    ),
    PATCH: withBook((book) => {
      book.read = !book.read;
      return html(bookRow(book));
    }),
    // Answer 200 with an empty body: htmx skips the swap on 204, which would leave the row in place.
    DELETE: withBook((book) => {
      state.books = state.books.filter((other) => other !== book);
      return html("");
    }),
  },
  "/api/books/:id/edit": withBook((book) => html(bookEditor(book))),

  "/api/search": demo((_req, url) => {
    const query = (url.searchParams.get("q") ?? "").trim().toLowerCase();
    const matches = STATUS_CODES.filter((code) => code.toLowerCase().includes(query));
    return html(matches.map((code) => `<li>${esc(code)}</li>`).join("\n") || "<li>No match.</li>");
  }),

  "/api/signup": {
    POST: demo(async (req) =>
      Option.match(Schema.decodeUnknownOption(SignupForm)(await formData(req)), {
        onNone: () =>
          html('<p class="error">Enter an address like ada@example.com.</p>', { status: 422 }),
        onSome: ({ email }) => html(`<p>Signed up ${esc(email)}.</p>`),
      }),
    ),
  },

  "/api/countdown": demo(() =>
    state.countdown > 0
      ? html(String(state.countdown--))
      : html("Done. Polling stopped.", { status: 286 }),
  ),

  "/api/job": {
    GET: demo(jobStatus),
    POST: demo(() => {
      state.jobStartedAt = Date.now();
      return jobStatus();
    }),
  },

  "/api/cart": {
    POST: demo(() => {
      const product = PRODUCTS[state.cart % PRODUCTS.length];
      state.cart++;
      return html(`Added ${product}.
<strong id="count" hx-swap-oob="true">${state.cart}</strong>`);
    }),
  },

  "/api/save": {
    POST: demo((_req, url) => {
      const mode = url.searchParams.get("mode");
      if (mode === "refresh") return html("", { headers: { "HX-Refresh": "true" } });
      if (mode === "retarget")
        return html("<p>Disk almost full.</p>", {
          headers: { "HX-Retarget": "#alerts", "HX-Reswap": "beforeend" },
        });
      state.saves++;
      return html(`Saved at ${time()}.`, { headers: { "HX-Trigger": "saved" } });
    }),
  },
  "/api/saves": demo(() =>
    html(`The server has ${state.saves} saved ${state.saves === 1 ? "version" : "versions"}.`),
  ),

  "/api/feed": demo((_req, url) => {
    const page = Math.min(
      FEED_PAGES,
      Math.max(1, Math.trunc(Number(url.searchParams.get("page"))) || 1),
    );
    const button = url.searchParams.get("more") === "button";
    const next = `/api/feed?page=${page + 1}`;
    const rows = Array.from({ length: FEED_PAGE_SIZE }, (_, index) => {
      const label = `Row ${(page - 1) * FEED_PAGE_SIZE + index + 1}`;
      const last = index === FEED_PAGE_SIZE - 1 && page < FEED_PAGES;
      return last && !button
        ? `<li hx-get="${next}" hx-trigger="revealed" hx-swap="afterend">${label}</li>`
        : `<li>${label}</li>`;
    });
    if (button && page < FEED_PAGES)
      rows.push(
        `<li><button hx-get="${next}&amp;more=button" hx-target="closest li" hx-swap="outerHTML">Load more</button></li>`,
      );
    return html(rows.join("\n"));
  }),

  "/api/page/:number": demo<"/api/page/:number">((req) =>
    html(`<h2>Page ${esc(req.params.number)}</h2>\n<p>Fetched at ${time()}.</p>`),
  ),
};
