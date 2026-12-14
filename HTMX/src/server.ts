import { apiRoutes, resetState } from "./api";
import { lessons } from "./lessons";
import { framePage, lessonFragment, lessonPage } from "./page";

const PORT = Number(Bun.env.PORT ?? 3000);
const HOST = "127.0.0.1";

const asset = (path: string) => () => new Response(Bun.file(new URL(path, import.meta.url)));

// The same URL returns a full page or a fragment, so caches must key on HX-Request.
const pageHeaders = { "Content-Type": "text/html; charset=utf-8", Vary: "HX-Request" };

const lessonRoutes = Object.fromEntries(
  lessons.map((lesson) => [
    `/${lesson.id}`,
    (req: Request) =>
      new Response(req.headers.has("HX-Request") ? lessonFragment(lesson) : lessonPage(lesson), {
        headers: pageHeaders,
      }),
  ]),
);

const server = Bun.serve({
  hostname: HOST,
  port: PORT,
  routes: {
    ...apiRoutes,
    ...lessonRoutes,
    "/": Response.redirect(`/${lessons[0]?.id}`, 302),
    "/frame": () => new Response(framePage, { headers: pageHeaders }),
    "/reset": {
      POST: () => {
        resetState();
        return new Response(null, { status: 204 });
      },
    },
    "/htmx.js": asset("../node_modules/htmx.org/dist/htmx.min.js"),
    "/style.css": asset("./style.css"),
    "/geist.woff2": asset(
      "../node_modules/@fontsource-variable/geist/files/geist-latin-wght-normal.woff2",
    ),
    // Built per request so a browser reload picks up edits.
    "/client.js": async () => {
      const build = await Bun.build({
        entrypoints: [Bun.fileURLToPath(new URL("./client.ts", import.meta.url))],
      });
      return new Response(build.outputs[0], { headers: { "Content-Type": "text/javascript" } });
    },
  },
  fetch: () => new Response("<p>No such route.</p>", { status: 404, headers: pageHeaders }),
});

console.log(`htmx playground: ${server.url}`);
