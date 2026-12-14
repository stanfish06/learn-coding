import { expect, test, type Page } from "@playwright/test";

const result = (page: Page) => page.frameLocator("#result");
const entries = (page: Page) => page.locator("#log details");
const variant = (page: Page, name: string) =>
  page
    .getByRole("group", { name: "Variations" })
    .getByRole("button", { name, exact: true })
    .click();

let problems: string[];
test.beforeEach(({ page }) => {
  problems = [];
  page.on("pageerror", (error) => problems.push(error.message));
});
test.afterEach(() => expect(problems).toEqual([]));

test("a click logs the request, the HTML response and the swap", async ({ page }) => {
  await page.goto("/");
  await result(page).getByRole("button").click();
  await expect(result(page).locator("#out")).toHaveText(/^\d\d:\d\d:\d\d\.\d{3}$/);
  const entry = entries(page).first();
  await expect(entry).toContainText("GET /api/time");
  await expect(entry).toContainText("HX-Request: true");
  await expect(entry).toContainText("Swapped into div#out using innerHTML.");
});

test("edited markup runs", async ({ page }) => {
  await page.goto("/requests");
  await page.getByLabel("Markup").fill('<button hx-get="/api/echo?say=mine">Mine</button>');
  await result(page).getByRole("button", { name: "Mine" }).click();
  await expect(result(page).getByText("Response: mine")).toBeVisible();
});

test("the waiting state disables the button and shows the indicator", async ({ page }) => {
  await page.goto("/requests");
  await variant(page, "Waiting state");
  await result(page).locator("#wait").waitFor({ state: "attached" });
  await result(page).getByRole("button").click();
  await expect(result(page).getByRole("button")).toBeDisabled();
  await expect(result(page).locator("#wait")).toHaveCSS("opacity", "1");
  await expect(result(page).getByRole("button")).toBeEnabled();
});

test("books use POST, PATCH, PUT and DELETE", async ({ page }) => {
  await page.goto("/verbs");
  const rows = result(page).locator("#books > li");
  await expect(rows).toHaveCount(2);
  await result(page).getByLabel("Book title").fill("<b>New</b>");
  await result(page).getByRole("button", { name: "Add" }).click();
  await expect(rows.nth(2)).toContainText("<b>New</b>");
  await rows.nth(2).getByRole("checkbox").click();
  await expect(entries(page).filter({ hasText: "PATCH /api/books/3" })).toHaveCount(1);
  await expect(rows.nth(2).getByRole("checkbox")).toBeChecked();
  await rows.nth(2).getByRole("button", { name: "Edit" }).click();
  await result(page).getByLabel("Title", { exact: true }).fill("Renamed");
  await result(page).getByRole("button", { name: "Save" }).click();
  await expect(rows.nth(2)).toContainText("Renamed");
  await rows.nth(2).getByRole("button", { name: "Delete" }).click();
  await expect(rows).toHaveCount(2);
  await expect(entries(page).filter({ hasText: "PUT /api/books/3" })).toHaveCount(1);
  await expect(entries(page).filter({ hasText: "DELETE /api/books/3" })).toHaveCount(1);
});

test("delay sends one search, every keystroke sends one each", async ({ page }) => {
  await page.goto("/triggers");
  const search = result(page).getByRole("searchbox");
  await expect(entries(page)).toHaveCount(1);
  await search.pressSequentially("not", { delay: 40 });
  await expect(result(page).locator("#results li")).toHaveText([
    "304 Not Modified",
    "404 Not Found",
  ]);
  await expect(entries(page)).toHaveCount(2);
  await variant(page, "Every keystroke");
  await expect(search).toHaveValue("");
  await expect(entries(page)).toHaveCount(1);
  await search.pressSequentially("not", { delay: 40 });
  await expect(entries(page)).toHaveCount(4);
});

test("outerHTML removes the target, so the second click reports it", async ({ page }) => {
  await page.goto("/swaps");
  await variant(page, "outerHTML");
  await expect(page.getByLabel("Markup")).toHaveValue(/outerHTML/);
  await result(page).locator('[hx-swap="outerHTML"]').click();
  await expect(result(page).locator("#target")).toHaveCount(0);
  await result(page).getByRole("button").click();
  await expect(page.locator("#log")).toContainText(
    "Nothing in the page matches the target #target",
  );
});

test("the log describes swaps that leave or remove the target", async ({ page }) => {
  await page.goto("/swaps");
  await variant(page, "none");
  await result(page).locator('[hx-swap="none"]').click();
  await expect(page.locator("#log")).toContainText("The swap style is none.");
  await variant(page, "delete");
  await result(page).locator('[hx-swap="delete"]').click();
  await expect(page.locator("#log")).toContainText("Removed div#target.");
});

test("a late request and a pending edit cannot touch the next run", async ({ page }) => {
  await page.goto("/verbs");
  await variant(page, "Slow server");
  await result(page).locator("form[hx-disabled-elt]").getByLabel("Book title").fill("Late");
  await result(page).getByRole("button", { name: "Add" }).click();
  await variant(page, "Book list");
  await page.waitForTimeout(1300);
  const books = await page.request.get("/api/books");
  expect(await books.text()).not.toContain("Late");

  await page.getByLabel("Markup").fill("<p>edited</p>");
  await page.getByRole("link", { name: "Send a request" }).click();
  await result(page).getByRole("button").click();
  await page.waitForTimeout(700);
  await expect(entries(page)).toHaveCount(1);
});

test("a request timeout ends the log entry", async ({ page }) => {
  await page.goto("/requests");
  await page
    .getByLabel("Markup")
    .fill(`<button hx-get="/api/time?delay=2000" hx-request='{"timeout":200}'>Go</button>`);
  await result(page).getByRole("button", { name: "Go" }).click();
  await expect(entries(page).first()).toContainText("timed out");
});

test("422 is ignored until the markup accepts it", async ({ page }) => {
  await page.goto("/errors");
  await result(page).getByRole("button").click();
  await expect(page.locator("#log")).toContainText("Not swapped.");
  await expect(result(page).locator("#message")).toBeEmpty();
  await variant(page, "Show the error");
  await result(page).locator("[hx-on\\:htmx\\:before-swap] button").click();
  await expect(result(page).locator("#message")).toContainText("Enter an address");
  await expect(page.locator("#log")).toContainText("Swapped into div#message");
  await expect(page.locator("#log")).not.toContainText("Not swapped.");
  await variant(page, "Server failure");
  await result(page).locator("[hx-on\\:htmx\\:response-error] button").click();
  await expect(result(page).locator("#message")).toHaveText("The server failed. Try again.");
});

test("hx-sync changes how overlapping requests end", async ({ page }) => {
  const slowThenFast = async () => {
    await result(page).getByRole("button", { name: "Slow" }).click();
    await result(page).getByRole("button", { name: "Fast" }).click();
  };
  const out = result(page).locator("#out");

  await page.goto("/races");
  await slowThenFast();
  await expect(out).toHaveText("Response: fast");
  await expect(out).toHaveText("Response: slow");

  await variant(page, "Replace");
  await result(page).locator('[hx-sync="this:replace"]').waitFor();
  await slowThenFast();
  await expect(out).toHaveText("Response: fast");
  await expect(entries(page).first()).toContainText("aborted");

  await variant(page, "Drop");
  await result(page).locator('[hx-sync="this:drop"]').waitFor();
  await slowThenFast();
  await expect(out).toHaveText("Response: slow");
  await expect(entries(page)).toHaveCount(1);

  await variant(page, "Queue");
  await result(page).locator('[hx-sync="this:queue all"]').waitFor();
  await slowThenFast();
  await expect(out).toHaveText("Response: fast");
  await expect(entries(page)).toHaveCount(2);
});

test("polling stops on 286 and when the trigger is gone", async ({ page }) => {
  await page.goto("/polling");
  await variant(page, "Stop with 286");
  await expect(result(page).getByText("Polling stopped")).toBeVisible();
  await page.waitForTimeout(1500);
  await expect(entries(page)).toHaveCount(4);
  await variant(page, "Progress bar");
  await result(page).getByRole("button", { name: "Start the job" }).click();
  await expect(result(page).getByRole("progressbar")).toBeVisible();
  await expect(result(page).getByText("Job finished.")).toBeVisible();
});

test("one response updates two places", async ({ page }) => {
  await page.goto("/oob");
  await result(page).getByRole("button").click();
  await expect(result(page).locator("#count")).toHaveText("1");
  await expect(result(page).locator("#last")).toContainText("Added a lamp.");
  await expect(page.getByText("Also swapped strong#count out of band.")).toHaveCount(1);
  await variant(page, "Missing id");
  await result(page).locator("strong:not([id])").waitFor();
  await result(page).getByRole("button").click();
  await expect(page.locator("#log")).toContainText("No element matches strong#count");
});

test("response headers fire events, retarget and reload", async ({ page }) => {
  await page.goto("/headers");
  await result(page).getByRole("button").click();
  await expect(result(page).getByText("The server has 1 saved version.")).toBeVisible();
  await variant(page, "Change the target");
  await result(page).locator('[hx-post$="retarget"]').click();
  await expect(result(page).locator("#alerts")).toContainText("Disk almost full.");
  await expect(page.locator("#log")).toContainText("Swapped into div#alerts using beforeend.");
  await variant(page, "Reload the page");
  await result(page).locator('[hx-post$="refresh"]').click();
  await expect(page.locator("#log")).toContainText("htmx reloaded the page.");
  await expect(result(page).getByRole("button", { name: "Save" })).toBeVisible();
});

test("scrolling loads all five pages", async ({ page }) => {
  await page.goto("/scroll");
  const rows = result(page).locator("li");
  for (const count of [10, 20, 30, 40, 50]) {
    await expect(rows).toHaveCount(count);
    await rows.last().scrollIntoViewIfNeeded();
  }
  await variant(page, "Load more button");
  await expect(rows).toHaveCount(11);
  await result(page).getByRole("button", { name: "Load more" }).click();
  await expect(rows).toHaveCount(21);
});

test("Back restores pages in the result", async ({ page }) => {
  await page.goto("/history");
  await result(page).getByRole("button", { name: "Page 1" }).click();
  await expect(result(page).getByRole("heading")).toHaveText("Page 1");
  await result(page).getByRole("button", { name: "Page 2" }).click();
  await expect(result(page).getByRole("heading")).toHaveText("Page 2");
  await expect(page.locator("#log")).toContainText("Added /frame?page=2 to the browser history.");
  await page.evaluate(() => history.back());
  await expect(result(page).getByRole("heading")).toHaveText("Page 1");
  await expect(entries(page)).toHaveCount(2);
});

test("the menu swaps lessons, and Back returns to a working one", async ({ page }) => {
  await page.goto("/requests");
  await page.getByRole("link", { name: "Poll the server" }).click();
  await expect(page).toHaveURL(/polling$/);
  await expect(page).toHaveTitle(/Poll the server/);
  await expect(page.locator("nav [aria-current]")).toHaveText("Poll the server");
  await expect(result(page).getByText(/\d\d:\d\d/)).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Send a request");
  await expect(page.locator("nav [aria-current]")).toHaveText("Send a request");
  await result(page).getByRole("button").click();
  await expect(entries(page)).toHaveCount(1);
});
