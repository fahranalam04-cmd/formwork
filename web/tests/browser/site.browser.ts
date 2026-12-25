// What a visitor does, and every way the page has let one down before.
import { expect, type Page, test } from '@playwright/test';

const FRONT = '/?intro=off';
const ready = (page: Page): Promise<unknown> =>
  page.waitForFunction(() => (window as { ready?: boolean }).ready, null, { timeout: 60_000 });

async function open(page: Page, address = FRONT): Promise<void> {
  await page.goto(address);
  await ready(page);
}

/** The words of the front page fade in and out, so only the state of the page says that it is there. */
const isAtFront = (page: Page): Promise<void> =>
  expect(page.locator('#live.ready:not(.open, .lifting, .building)')).toBeVisible();

test('he comes together, a muscle opens, he does a lift, and Back leads out again', async ({ page }) => {
  const mistakes: string[] = [];
  page.on('pageerror', error => mistakes.push(error.message));
  await open(page, '/');
  await page.getByRole('button', { name: 'Enter without sound' }).click();
  await isAtFront(page);

  await page.getByRole('navigation', { name: 'Muscles' }).getByRole('button', { name: 'Lats' }).click();
  await expect(page.getByRole('heading', { name: 'Lats' })).toBeVisible();
  await page.getByRole('button', { name: /^Pull-up/ }).click();
  await expect(page.getByRole('heading', { name: 'Pull-up' })).toBeVisible();
  // The mark on the strip moves only while he does. Without a graphics card that is two pictures a second, and he
  // never goes further than a twentieth of a second in one, so it takes a while.
  const place = (): Promise<number> =>
    page.locator('.pace').evaluate(strip => Number(getComputedStyle(strip).getPropertyValue('--at')));
  const before = await place();
  await expect.poll(place, { timeout: 150_000 }).not.toBe(before);

  await page.getByRole('button', { name: 'Back to lats' }).click();
  await expect(page.getByRole('heading', { name: 'Lats' })).toBeVisible();
  // right after that, a second press counts as half of a double click
  await expect(page.locator('.step')).toHaveCSS('opacity', '1');
  await page.getByRole('button', { name: 'Back to the body' }).click();
  await isAtFront(page);
  expect(mistakes).toEqual([]);
});

test('whoever enters without sound downloads none', async ({ page }) => {
  const sounds: string[] = [];
  page.on('request', request => /sound/.test(request.url()) && sounds.push(request.url()));
  await open(page, '/');
  await page.getByRole('button', { name: 'Enter without sound' }).click();
  await isAtFront(page);
  expect(sounds).toEqual([]);

  await page.getByRole('button', { name: 'Sound off' }).click();
  await expect.poll(() => sounds.length).toBe(1);
});

test('sounds that do not arrive are not promised, and can be asked for again', async ({ page }) => {
  const mistakes: string[] = [];
  page.on('pageerror', error => mistakes.push(error.message));
  await page.route('**/sound.bin', route => route.abort());
  await open(page, '/');
  await page.getByRole('button', { name: 'Enter with sound' }).click();
  await isAtFront(page);
  const button = page.locator('button.sound');
  await expect(button).toHaveText('Sound off');

  await page.unroute('**/sound.bin');
  await button.click();
  await expect(button).toHaveText('Sound on');
  await expect
    .poll(() => page.evaluate(() => Object.keys(window.studio!.sound.bank).length))
    .toBeGreaterThan(80);
  await expect(button).toHaveText('Sound on');
  expect(mistakes).toEqual([]);
});

test('switched off before the sounds are there, it stays silent', async ({ page }) => {
  let letGo = (): void => undefined;
  const held = new Promise<void>(resolve => (letGo = resolve));
  await page.route('**/sound.bin', async route => {
    await held;
    await route.continue();
  });
  await open(page);
  const button = page.locator('button.sound');
  await button.click();
  await button.click();
  letGo();
  await expect
    .poll(() => page.evaluate(() => Object.keys(window.studio!.sound.bank).length))
    .toBeGreaterThan(80);
  await page.waitForTimeout(500);
  await expect(button).toHaveText('Sound off');
  expect(await page.evaluate(() => window.studio!.sound.log.some(entry => 'bed' in entry))).toBe(false);
});

test('the pulldown machine is whole, however early somebody opens it', async ({ page }) => {
  await open(page);
  /** How many parts of the machine are hidden: while the front page rests, they are drawn one by one. */
  const hidden = (): Promise<number> =>
    page.evaluate(() => {
      let count = 0;
      window.studio?.app.pulldown.machine?.machine.traverse(part => {
        count += 'isMesh' in part && !part.visible ? 1 : 0;
      });
      return count;
    });
  await expect.poll(hidden, { intervals: [10] }).toBeGreaterThan(0);
  await page.evaluate(() => window.studio?.enter({ kind: 'lats' }));
  await expect.poll(hidden).toBe(0);
});

for (const file of ['content.json', 'man.bin']) {
  test(`a lost connection is called that, and trying again helps (${file})`, async ({ page }) => {
    await page.route(`**/data/${file}`, route => route.abort());
    await open(page);
    await expect(page.getByText('The 3D figure did not load.')).toBeVisible();
    await expect(page.getByText('Loading the figure')).toBeHidden();
    await expect(page.getByText('hardware acceleration')).toBeHidden();

    await page.unroute(`**/data/${file}`);
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(page.getByRole('heading', { name: 'Loading the figure' })).toBeHidden();
    await expect(page.locator('#live.ready')).toBeVisible();
  });
}

test('without 3D the page is words, and says why', async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await open(page);
  await expect(page.getByText('hardware acceleration')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Hamstrings' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Try again' })).toBeHidden();
});

test('About says who made it and where the code is', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'About' }).click();
  const about = page.getByRole('dialog', { name: 'About him' });
  await expect(about).toContainText('Fahran Alam');
  await expect(about.getByRole('link', { name: /See the code/ })).toHaveAttribute('href', /github\.com/);
});

/** The buttons somebody can see but not press, because part of them is outside the window. (Lists may scroll.) */
const buttonsOutside = (page: Page): Promise<string[]> =>
  page.evaluate(() =>
    [...document.querySelectorAll('#live button')]
      .filter(button => !button.closest('.more, .index, .plays, .lift ol'))
      .filter(button => button.checkVisibility({ opacityProperty: true, visibilityProperty: true }))
      .filter(button => {
        const { left, right, top, bottom } = button.getBoundingClientRect();
        return left < 0 || top < -2 || right > innerWidth || bottom > innerHeight;
      })
      .map(button => button.textContent),
  );

const SCREENS = [
  { name: 'a phone', width: 390, height: 844 },
  { name: 'a small phone', width: 375, height: 553 },
  { name: 'the smallest phone', width: 320, height: 568 },
  { name: 'a phone on its side', width: 844, height: 390 },
  { name: 'a small phone on its side', width: 667, height: 375 },
  { name: 'the smallest phone on its side', width: 568, height: 320 },
  { name: 'a tablet', width: 768, height: 1024 },
];
for (const { name, width, height } of SCREENS) {
  test(`every button can be reached on ${name}`, async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true });
    const page = await context.newPage();
    await open(page);
    expect(await buttonsOutside(page)).toEqual([]);

    // the longest name there is, so the button that leads back to it is the widest
    await open(page, `${FRONT}#/muscle/front-delt`);
    await expect(page.locator('.step')).toHaveCSS('opacity', '1');
    expect(await buttonsOutside(page)).toEqual([]);
    const sportsTab = page.getByRole('button', { name: 'Sports that use it' });
    if (await sportsTab.isVisible()) {
      await expect(page.locator('.moves')).toBeVisible(); // the lifts come first
      await expect(page.locator('.sports')).toBeHidden();
      await sportsTab.tap();
    }
    await page.locator('.sports button').first().tap();
    await expect(page.locator('.unlift')).toBeVisible();
    await expect(page.locator('.lift .row')).toHaveCSS('opacity', '1');
    expect(await buttonsOutside(page)).toEqual([]);
    await context.close();
  });
}
