import { expect, test, type Page } from "@playwright/test";

const elementCell = (page: Page, name: string, symbol: string) =>
  page.getByRole("button", { name: new RegExp(`^${name}, ${symbol},`) });

const queryValue = (page: Page, key: string) => new URL(page.url()).searchParams.get(key);

test.beforeEach(async ({ page }) => {
  await page.route(/https:\/\/(stats\.dr\.eamer\.dev|fonts\.googleapis\.com|fonts\.gstatic\.com)\//, (route) => route.abort());
});

test("restores a fully specified shared atlas link", async ({ page }) => {
  await page.goto("/periodic/?element=Pt&mineral=sperrylite&compare=Pt-As&family=sulfide&crystal=cubic&filters=1");

  await expect(page.getByRole("region", { name: "Compare Platinum and Arsenic" })).toBeVisible();
  await expect(elementCell(page, "Platinum", "Pt")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "Filters" })).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByLabel("Crystal system")).toHaveValue("cubic");
  await expect(page.getByRole("button", { name: "Sulfides", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".mineral-card.active").filter({ hasText: "Sperrylite" })).toBeVisible();
});

test("browses fact-checked oxysalt records from a shareable filter", async ({ page }) => {
  await page.goto("/periodic/?element=W&family=oxysalt");

  await expect(page.getByRole("button", { name: "Oxysalts (Mo/W/Nb/Ta)", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".mineral-card")).toHaveCount(2);
  await expect(page.locator(".mineral-card").filter({ hasText: "Scheelite" })).toBeVisible();
  await expect(page.locator(".mineral-card").filter({ hasText: "Wolframite series" })).toBeVisible();
});

test("search, comparison, filters, and reset update the complete exploration state", async ({ page }) => {

  const search = page.getByLabel("Find an element by name, symbol, or atomic number");
  await page.goto("/periodic/");
  await search.fill("78");
  await search.press("Enter");
  await expect(elementCell(page, "Platinum", "Pt")).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => queryValue(page, "element")).toBe("Pt");

  await page.getByRole("button", { name: "Compare" }).click();
  await elementCell(page, "Arsenic", "As").click();
  await expect(page.getByRole("region", { name: "Compare Platinum and Arsenic" })).toBeVisible();
  await expect.poll(() => queryValue(page, "compare")).toBe("Pt-As");

  await page.getByRole("button", { name: "Filters" }).click();
  await page.getByLabel("Crystal system").selectOption("cubic");
  await expect(page.getByLabel("Crystal system")).toHaveValue("cubic");

  await page.getByRole("button", { name: "Reset exploration" }).click();
  await expect(page.locator('.element-cell[aria-pressed="true"]')).toHaveCount(0);
  await expect(page.getByRole("region", { name: /Compare/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Filters" })).toHaveAttribute("aria-expanded", "false");
  await expect(search).toHaveValue("");
  await expect.poll(() => new URL(page.url()).search).toBe("");
});

test("keyboard selection uses the native periodic-table button", async ({ page }) => {
  await page.goto("/periodic/");

  const oxygen = elementCell(page, "Oxygen", "O");
  await oxygen.focus();
  await page.keyboard.press("Enter");

  await expect(oxygen).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("heading", { name: "Oxygen" })).toBeVisible();
  await expect.poll(() => queryValue(page, "element")).toBe("O");
});

test("synchronizes map markers, locality rows, and mineral cards", async ({ page }) => {
  await page.goto("/periodic/");

  const jadeiteMarker = page.getByRole("button", { name: "Jadeite, Hpakan region" });
  await jadeiteMarker.click();
  await expect(jadeiteMarker).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "Select Jadeite at Hpakan region" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".mineral-card.active").filter({ hasText: "Jadeite" })).toBeVisible();

  await elementCell(page, "Oxygen", "O").click();
  await page.locator(".mineral-card").filter({ hasText: "Jadeite" }).click();
  await expect(page.getByRole("button", { name: "Jadeite, Hpakan region" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "Select Jadeite at Hpakan region" })).toHaveAttribute("aria-pressed", "true");
});

test("Back and Forward restore URL-backed atlas state", async ({ page }) => {
  await page.goto("/periodic/");

  await elementCell(page, "Platinum", "Pt").click();
  await expect.poll(() => queryValue(page, "element")).toBe("Pt");
  await page.getByRole("button", { name: "Sulfides", exact: true }).click();
  await expect.poll(() => queryValue(page, "family")).toBe("sulfide");

  await page.goBack();
  await expect(elementCell(page, "Platinum", "Pt")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "Sulfides", exact: true })).toHaveAttribute("aria-pressed", "false");
  await expect.poll(() => queryValue(page, "family")).toBeNull();

  await page.goBack();
  await expect(page.locator('.element-cell[aria-pressed="true"]')).toHaveCount(0);
  await expect.poll(() => new URL(page.url()).search).toBe("");

  await page.goForward();
  await expect(elementCell(page, "Platinum", "Pt")).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => queryValue(page, "element")).toBe("Pt");
});

test("normalizes an invalid shared link without adding a history entry", async ({ page }) => {
  await page.goto("/periodic/?element=Pt");
  await page.goto("/periodic/?element=Xx&family=unlisted");

  await expect(page.locator('.element-cell[aria-pressed="true"]')).toHaveCount(0);
  await expect.poll(() => new URL(page.url()).search).toBe("");
  await page.goBack();
  await expect(elementCell(page, "Platinum", "Pt")).toHaveAttribute("aria-pressed", "true");
});

test("keyboard mineral selection keeps source links separate and reachable", async ({ page }) => {
  await page.goto("/periodic/?element=W&family=oxysalt");
  const select = page.getByRole("button", { name: "Select Wolframite series", exact: true });
  await select.focus();
  await select.press("Space");
  await expect(select).toHaveAttribute("aria-pressed", "true");
  const source = page.locator(".mineral-card.active").getByRole("link", { name: "Source", exact: true });
  // The links for the opened details come first, then the record's own source.
  const detailLinks = await page.locator(".mineral-card.active .mineral-details a").count();
  for (let step = 0; step <= detailLinks; step += 1) await page.keyboard.press("Tab");
  await expect(source).toBeFocused();
  await expect(source).toHaveAttribute("href", "https://doi.org/10.1180/mgm.2022.105");
  await expect(page.locator("button a, [role=button] a")).toHaveCount(0);
  await expect.poll(() => queryValue(page, "mineral")).toBe("wolframite");
});

test("keyboard locality selection and source navigation are independent", async ({ page }) => {
  await page.goto("/periodic/");
  const select = page.getByRole("button", { name: "Select Jadeite at Hpakan region" });
  await select.focus();
  await select.press("Enter");
  await expect(select).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Open Jadeite locality source" })).toBeFocused();
  await expect(page.locator(".mineral-card.active").getByRole("button", { name: "Select Jadeite", exact: true })).toBeVisible();
});

test("history restores comparison, mineral selection, and advanced filters together", async ({ page }) => {
  const shared = "/periodic/?element=Pt&mineral=sperrylite&compare=Pt-As&family=sulfide&crystal=cubic&filters=1";
  await page.goto(shared);
  await page.getByRole("button", { name: "Reset exploration" }).click();
  await expect.poll(() => new URL(page.url()).search).toBe("");
  await page.goBack();
  await expect(page.getByRole("region", { name: "Compare Platinum and Arsenic" })).toBeVisible();
  await expect(page.getByLabel("Crystal system")).toHaveValue("cubic");
  await expect(page.getByRole("button", { name: "Select Sperrylite", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.goForward();
  await expect.poll(() => new URL(page.url()).search).toBe("");
  await expect(page.getByRole("region", { name: /Compare/ })).toHaveCount(0);
});

test("hover previews leave the shared URL and history intact", async ({ page }) => {
  await page.goto("/periodic/?element=W&family=oxysalt");
  const before = await page.evaluate(() => ({ url: location.href, history: history.length }));
  await elementCell(page, "Oxygen", "O").hover();
  await expect(page.getByRole("heading", { name: "Oxygen", exact: true })).toBeVisible();
  await page.mouse.move(0, 0);
  await expect(page.getByRole("heading", { name: "Tungsten", exact: true })).toBeVisible();
  expect(await page.evaluate(() => ({ url: location.href, history: history.length }))).toEqual(before);
});

test.describe("phone interaction", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test("a shared link reveals the active family and a right-edge element", async ({ page }) => {
    await page.goto("/periodic/?element=As&family=oxysalt");
    for (const control of [
      page.getByRole("button", { name: "Oxysalts (Mo/W/Nb/Ta)", exact: true }),
      elementCell(page, "Arsenic", "As"),
    ]) {
      await expect(control).toHaveAttribute("aria-pressed", "true");
      const box = await control.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(390);
    }
    // Late font loading or text resizing must not clip the selected chip again.
    await page.getByRole("button", { name: "Oxysalts (Mo/W/Nb/Ta)", exact: true }).evaluate((button) => { button.style.fontSize = "12px"; });
    await expect.poll(() => page.locator(".filter-scroll").evaluate((strip) => {
      const active = strip.querySelector('[aria-pressed="true"]')!.getBoundingClientRect();
      const bounds = strip.getBoundingClientRect();
      return active.left >= bounds.left - 1 && active.right <= bounds.right + 1;
    })).toBe(true);
  });

  test("search, scrolling family filters, and reset work without page overflow", async ({ page }) => {
    await page.goto("/periodic/");
    const search = page.getByLabel("Find an element by name, symbol, or atomic number");
    await search.fill("W");
    await search.press("Enter");
    await page.getByRole("button", { name: "Oxysalts (Mo/W/Nb/Ta)", exact: true }).tap();
    await expect(page.locator(".mineral-card")).toHaveCount(2);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.getByRole("button", { name: "Select Wolframite series", exact: true }).tap();
    await expect(page.locator(".mineral-card.active")).toContainText("Variable occupants: Fe, Mn");
    await page.getByRole("button", { name: "Reset exploration" }).tap();
    await expect.poll(() => new URL(page.url()).search).toBe("");
  });
});

test("hardness filter lists a mineral under each band its Mohs range reaches", async ({ page }) => {
  await page.goto("/periodic/?element=Pb&filters=1");
  const card = (name: string) => page.locator(".mineral-card .mineral-topline strong", { hasText: new RegExp(`^${name}$`) });

  await page.getByLabel("Mohs hardness").selectOption("moderate");
  await expect(card("Cerussite")).toHaveCount(1);
  await expect(card("Galena")).toHaveCount(0);
  await expect(card("Anglesite")).toHaveCount(1);

  await page.getByLabel("Mohs hardness").selectOption("soft");
  await expect(card("Galena")).toHaveCount(1);
  await expect(card("Anglesite")).toHaveCount(1);
  await expect(card("Cerussite")).toHaveCount(0);
});

test("element labels count variable listings as well as required ones", async ({ page }) => {
  await page.goto("/periodic/");
  await expect(elementCell(page, "Gadolinium", "Gd")).toHaveAttribute(
    "aria-label",
    /^Gadolinium, Gd, atomic number 64, a variable occupant in 1 mineral, in \d+ known minerals$/,
  );
  await expect(elementCell(page, "Iron", "Fe")).toHaveAttribute(
    "aria-label",
    /^Iron, Fe, atomic number 26, 15 matching minerals, a variable occupant in 5 more, in \d+ known minerals$/,
  );
  await elementCell(page, "Iron", "Fe").click();
  await expect(page.locator(".detail-heading b").last()).toHaveText("20");
});

test("focusing a mineral card previews it without marking it selected or losing focus", async ({ page }) => {
  await page.goto("/periodic/?element=W&family=oxysalt");
  const select = page.getByRole("button", { name: "Select Wolframite series", exact: true });
  await select.focus();
  await expect(select).toHaveAttribute("aria-pressed", "false");
  const source = page.locator(".mineral-card.active").getByRole("link", { name: "Source", exact: true });
  await expect(source).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(source).toBeFocused();
  await expect(select).toHaveAttribute("aria-pressed", "false");
  expect(queryValue(page, "mineral")).toBeNull();
  // The photo's license and original come next, then focus leaves the card.
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await expect(page.locator(".mineral-card.active").getByRole("link", { name: "Original photo" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(source).toHaveCount(0);
});

test("comparison names the active slot, the hidden shared records, and the filters in force", async ({ page }) => {
  await page.goto("/periodic/");
  await page.getByRole("button", { name: "Compare" }).click();
  const slots = page.locator(".compare-element");
  await expect(slots.nth(0)).toHaveAttribute("aria-pressed", "false");
  await expect(slots.nth(1)).toHaveAttribute("aria-pressed", "true");
  await slots.nth(0).click();
  await expect(slots.nth(0)).toHaveAttribute("aria-pressed", "true");
  await expect(slots.nth(1)).toHaveAttribute("aria-pressed", "false");

  const shared = page.locator(".shared-minerals");
  await expect(page.locator(".compare-junction span")).toHaveText("25");
  await expect(shared.locator("button")).toHaveCount(5);
  await expect(shared).toContainText("first 5 of 25");

  await page.getByRole("button", { name: "Filters" }).click();
  await page.getByLabel("Crystal system").selectOption("triclinic");
  await page.getByLabel("Typical color").selectOption("blue");
  await expect(shared.locator("em")).toHaveText("No shared mineral in the current filters");
});

test("a link to a mineral the element does not list opens without that mineral", async ({ page }) => {
  await page.goto("/periodic/?element=Fe&mineral=quartz");
  await expect(page.locator(".detail-heading b").last()).toHaveText("20");
  await expect.poll(() => queryValue(page, "mineral")).toBeNull();
  await expect(page.locator(".locality-row.active")).toHaveCount(0);

  await page.goto("/periodic/?element=Fe&mineral=pyrite&family=oxide");
  await expect.poll(() => queryValue(page, "mineral")).toBeNull();
  expect(queryValue(page, "family")).toBe("oxide");

  await page.goto("/periodic/?element=Fe&mineral=pyrite");
  await expect(page.locator(".mineral-card.active")).toContainText("Pyrite");
  expect(queryValue(page, "mineral")).toBe("pyrite");
});

test("comparison never holds the same element twice", async ({ page }) => {
  await page.goto("/periodic/?compare=Si-Si");
  await expect(page.locator(".compare-workspace")).toHaveCount(0);
  await expect.poll(() => queryValue(page, "compare")).toBeNull();

  await page.goto("/periodic/?compare=Fe-S");
  await elementCell(page, "Iron", "Fe").click();
  await expect.poll(() => queryValue(page, "compare")).toBe("S-Fe");
});

test("selecting a mineral leaves the page where it was", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 600 });
  await page.goto("/periodic/?element=F");
  await page.getByRole("button", { name: "Select Fluorite", exact: true }).scrollIntoViewIfNeeded();
  const before = await page.evaluate(() => window.scrollY);
  await page.getByRole("button", { name: "Select Fluorite", exact: true }).click();
  await expect(page.locator(".locality-row.active")).toContainText("Fluorite");
  await page.waitForTimeout(600);
  expect(await page.evaluate(() => window.scrollY)).toBe(before);
  const row = page.locator(".locality-row.active");
  const list = page.locator(".locality-index");
  const [rowBox, listBox] = [await row.boundingBox(), await list.boundingBox()];
  expect(rowBox!.y).toBeGreaterThanOrEqual(listBox!.y - 1);
  expect(rowBox!.y + rowBox!.height).toBeLessThanOrEqual(listBox!.y + listBox!.height + 1);
});

test("search results close when focus leaves and hand focus back after a choice", async ({ page }) => {
  await page.goto("/periodic/");
  const search = page.getByLabel("Find an element by name, symbol, or atomic number");
  const results = page.getByRole("group", { name: "Matching elements" });
  await search.fill("   ");
  await expect(results).toHaveCount(0);
  await search.fill("iro");
  await expect(results).toBeVisible();
  await page.getByRole("button", { name: "Compare" }).focus();
  await expect(results).toHaveCount(0);
  await search.focus();
  await expect(results).toBeVisible();
  await results.getByRole("button").first().click();
  await expect(search).toBeFocused();
  await expect(search).toHaveValue("");
  await expect.poll(() => queryValue(page, "element")).toBe("Fe");
});

test("closing the comparison returns focus to the Compare button", async ({ page }) => {
  await page.goto("/periodic/?compare=Fe-S");
  await page.getByRole("button", { name: "Close comparison" }).click();
  await expect(page.getByRole("button", { name: "Compare" })).toBeFocused();
  await expect(page.getByRole("group", { name: "Filter by mineral family" })).toBeVisible();
});

test("opens with no element selected and no connection lines", async ({ page }) => {
  await page.goto("/periodic/");
  await expect(page.locator('.element-cell[aria-pressed="true"]')).toHaveCount(0);
  await expect(page.locator(".connection-path")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Pick an element" })).toBeVisible();
  await expect(page.locator(".mineral-card")).toHaveCount(0);
  expect(new URL(page.url()).search).toBe("");
  expect(await page.locator(".table-scroll, [class*=table-scroll]").first().evaluate((node) => node.scrollLeft)).toBe(0);

  await elementCell(page, "Silicon", "Si").click();
  await expect.poll(() => queryValue(page, "element")).toBe("Si");
  await expect(page.locator(".detail-heading b").last()).toHaveText("25");
  await expect(elementCell(page, "Oxygen", "O")).toHaveClass(/is-shaded/);
  await expect(page.locator(".connection-path")).toHaveCount(6);

  await elementCell(page, "Silicon", "Si").click();
  await expect.poll(() => queryValue(page, "element")).toBeNull();
  await page.mouse.move(0, 0);
  await expect(page.locator(".connection-path")).toHaveCount(0);
});

test("a link with only a mineral opens on one of its elements", async ({ page }) => {
  await page.goto("/periodic/?mineral=quartz");
  await expect(page.locator(".mineral-card.active")).toContainText("Quartz");
  await expect.poll(() => queryValue(page, "element")).toBe("Si");

  await page.goto("/periodic/?mineral=galena");
  await expect(page.locator(".mineral-card.active")).toContainText("Galena");
  await expect.poll(() => queryValue(page, "element")).toBe("Pb");
});

test("elements without minerals are dimmed and say why", async ({ page }) => {
  await page.goto("/periodic/");
  await expect(elementCell(page, "Neon", "Ne")).toHaveClass(/is-dimmed/);
  await expect(elementCell(page, "Iron", "Fe")).not.toHaveClass(/is-dimmed/);

  await page.goto("/periodic/?element=Ne");
  await expect(page.locator(".empty-state")).toHaveText("Noble gas. Forms no minerals.");
  await expect(page.getByRole("button", { name: "Clear all filters" })).toHaveCount(0);

  // An element that has minerals, hidden by a filter, still offers to clear the filter.
  await page.goto("/periodic/?element=Fe&family=halide");
  await expect(page.locator(".empty-state")).toContainText("No mineral in the current filter combination contains Iron.");
  await expect(page.getByRole("button", { name: "Clear all filters" })).toBeVisible();
});

test("a mineral with no published hardness says so and leaves hardness filters", async ({ page }) => {
  await page.goto("/periodic/?element=Yb");
  await expect(page.locator(".mineral-card")).toContainText("Xenotime-(Yb)");
  await expect(page.locator(".mineral-card")).toContainText("H unknown");
  await page.goto("/periodic/?element=Yb&hardness=moderate");
  await expect(page.locator(".mineral-card")).toHaveCount(0);
});

test("no visible text is smaller than 11 pixels", async ({ page }) => {
  await page.goto("?element=Fe&mineral=pyrite&compare=Fe-S&filters=1");
  await expect(page.locator(".mineral-card.active")).toBeVisible();
  const small = await page.evaluate(() => Array.from(document.querySelectorAll("main *"))
    .filter((node) => Array.from(node.childNodes).some((child) => child.nodeType === 3 && child.textContent?.trim()))
    .filter((node) => parseFloat(getComputedStyle(node).fontSize) < 11)
    .map((node) => `${node.className || node.tagName}: ${node.textContent?.slice(0, 30)}`));
  expect(small).toEqual([]);
});

test("element cells keep their text inside at phone and desktop widths", async ({ page }) => {
  for (const width of [375, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("?element=O");
    const spilled = await page.locator(".element-cell").evaluateAll((cells) => cells
      .filter((cell) => cell.scrollWidth > cell.clientWidth + 1 || cell.scrollHeight > cell.clientHeight + 1)
      .map((cell) => cell.getAttribute("aria-label")));
    expect(spilled).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  }
});

test("the whole table and the families fit a laptop window, under one header row", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("?");
  await expect(page.getByRole("heading", { level: 1, name: "Mineral Periodic Atlas" })).toBeVisible();
  const box = async (selector: string) => (await page.locator(selector).first().boundingBox())!;
  const grid = await box(".periodic-grid");
  expect(grid.y).toBeLessThan(80);
  expect(grid.y + grid.height).toBeLessThan(900);
  expect(Math.abs((await box(".topbar h1")).x - grid.x)).toBeLessThan(5);
});

for (const width of [900, 1024, 1181, 1440, 1920]) {
  test(`family buttons sit in the table's gap and cover no element at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("?");
    await expect(page.locator(".filter-chip")).toHaveCount(11);
    const covered = await page.evaluate(() => {
      const cells = Array.from(document.querySelectorAll(".element-cell"));
      return Array.from(document.querySelectorAll(".filter-chip")).filter((chip) => {
        const a = chip.getBoundingClientRect();
        return cells.some((cell) => {
          const b = cell.getBoundingClientRect();
          return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
        });
      }).map((chip) => chip.textContent);
    });
    expect(covered).toEqual([]);
    await page.getByRole("button", { name: "Sulfides" }).click();
    await expect.poll(() => new URL(page.url()).searchParams.get("family")).toBe("sulfide");
  });
}

test("the phone header keeps its buttons on the title row", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("?");
  const tops = await page.locator(".topbar h1, .compare-toggle, .advanced-toggle, .icon-button").evaluateAll((nodes) => nodes.map((node) => {
    const box = node.getBoundingClientRect();
    return Math.round(box.top + box.height / 2);
  }));
  expect(Math.max(...tops) - Math.min(...tops)).toBeLessThan(4);
});

test("an element shows its facts and the elements found in the same minerals", async ({ page }) => {
  await page.goto("/periodic/?element=Fe");
  const facts = page.getByRole("region", { name: "Element facts" });
  await expect(facts.getByText("55.845")).toBeVisible();
  await expect(facts.getByText("1,538 °C")).toBeVisible();
  const partners = page.getByRole("region", { name: "Elements found in the same minerals" });
  await expect(partners.locator("li")).toHaveCount(6);
  await expect(partners.getByText("Hematite")).toBeVisible();
  await partners.getByRole("button", { name: /Choose S$/ }).click();
  await expect.poll(() => queryValue(page, "element")).toBe("S");
});

test("a chosen mineral opens its details with sources, and draws its own lines", async ({ page }) => {
  await page.goto("/periodic/?element=Fe&mineral=pyrite");
  const card = page.locator(".mineral-card", { has: page.getByRole("button", { name: "Select Pyrite" }) });
  await expect(card.getByText("Density", { exact: true })).toBeVisible();
  await expect(card.locator(".mineral-details .fact-sources a").first()).toHaveAttribute("href", /^https:/);
  await expect(card).toBeInViewport();
  await expect(page.locator(".connection-path").first()).toBeAttached();
  await expect(page.locator(".element-cell.is-shaded")).toHaveCount(0);
  await expect(page.locator(".mineral-details")).toHaveCount(1);
});

test("table numbers switch from known species to atlas minerals when filtered", async ({ page }) => {
  await page.goto("/periodic/");
  const oxygen = elementCell(page, "Oxygen", "O").locator(".mineral-count");
  await expect.poll(async () => Number(await oxygen.textContent())).toBeGreaterThan(1000);
  await page.getByRole("button", { name: "Sulfates" }).click();
  await expect.poll(async () => Number(await oxygen.textContent())).toBeLessThan(100);
});

test("the table still works when the reference data cannot load", async ({ page }) => {
  await page.route(/network|element-facts|mineral-details/, (route) => route.abort());
  await page.goto("/periodic/?element=Si");
  await expect(page.getByText("details did not load")).toBeVisible();
  await expect(page.locator(".mineral-card")).toHaveCount(25);
  await expect(page.locator(".connection-path").first()).toBeAttached();
});

for (const width of [375, 900, 1181, 1440]) {
  test(`atomic numbers and counts never overlap at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const query of ["", "?element=S"]) {
      await page.goto(`/periodic/${query}`);
      await expect(page.locator(".mineral-count, .link-count").first()).toBeVisible();
      const overlapping = await page.locator(".element-cell").evaluateAll((cells) => cells.filter((cell) => {
        const boxes = [...cell.querySelectorAll(".atomic-number, strong, .mineral-count, .link-count")].map((node) => {
          const range = document.createRange();
          range.selectNodeContents(node);
          // Trim the blank space a line box keeps above and below its characters.
          const box = range.getBoundingClientRect();
          const trim = box.height * 0.2;
          return { left: box.left, right: box.right, top: box.top + trim, bottom: box.bottom - trim };
        });
        return boxes.some((a, i) => boxes.slice(i + 1).some((b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom));
      }).map((cell) => cell.getAttribute("aria-label")));
      expect(overlapping).toEqual([]);
    }
  });
}

test("every column of the table is in view on small laptops", async ({ page }) => {
  for (const width of [1181, 1280, 1366]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/periodic/");
    await expect(elementCell(page, "Helium", "He")).toBeInViewport({ ratio: 1 });
  }
});

test("an element's panel says in plain words what its partner counts mean", async ({ page }) => {
  await page.goto("/periodic/?element=Fe");
  await expect(page.getByText("Found in the same minerals")).toBeVisible();
  await expect(page.locator(".partner-note")).toHaveText(/^Of 1,306 known minerals containing iron, how many also contain:$/);
  await expect(page.locator(".partner-list li")).toHaveCount(6);
  await expect(page.locator(".element-cell.is-linked")).toHaveCount(6);
});

test("an opened mineral shows its photo with one description", async ({ page }) => {
  await page.goto("/periodic/?element=Fe&mineral=hematite");
  const photo = page.locator(".mineral-photo-large");
  await expect(photo).toBeVisible();
  await expect(photo).toHaveAttribute("alt", /hematite/i);
  await expect(page.locator(".mineral-card.active .mineral-photo img")).toHaveAttribute("alt", "");
});
