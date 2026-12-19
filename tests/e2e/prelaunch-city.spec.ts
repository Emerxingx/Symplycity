// SC-Q1-2027-B: Langley, BC and Coquitlam, BC are selectable once each on the advertiser forms, with Other and the local
// preselection kept. Nothing is submitted.
import { expect, test } from '@playwright/test';
import { visit } from './support';

for (const path of ['/advertise/', '/maple-meadows/advertise/']) {
  test(`${path}: the City list offers Langley and Coquitlam once each, plus Other`, async ({
    page,
  }) => {
    await visit(page, path);
    const select = page.locator('#city');
    const labels = await select.locator('option').allInnerTexts();
    expect(labels.filter((l) => l.trim() === 'Langley, BC')).toHaveLength(1);
    expect(labels.filter((l) => l.trim() === 'Coquitlam, BC')).toHaveLength(1);
    expect(labels.filter((l) => /Maple Meadows, BC/.test(l))).toHaveLength(1);
    expect(labels.some((l) => /^Other/.test(l.trim()))).toBe(true);
    const values = await select
      .locator('option')
      .evaluateAll((o) => o.map((x) => (x as HTMLOptionElement).value));
    expect(values).toEqual(
      expect.arrayContaining(['langley', 'coquitlam', 'maple-meadows', 'other']),
    );
    if (path.startsWith('/maple-meadows/')) await expect(select).toHaveValue('maple-meadows');
    // keyboard: type to select, the value follows
    await select.focus();
    await page.keyboard.type('Lang');
    await expect(select).toHaveValue('langley');
    await page.keyboard.press('ArrowUp'); // list order: Coquitlam, Langley, Maple Meadows
    await expect(select).toHaveValue('coquitlam');
  });
}

test('the Langley and Coquitlam thanks pages exist, are noindex and do not claim a publisher', async ({
  request,
}) => {
  for (const id of ['langley', 'coquitlam']) {
    const r = await request.get(`/${id}/advertise/thanks/`);
    expect(r.status()).toBe(200);
    const html = await r.text();
    expect(html).toMatch(/noindex/);
    expect(html).not.toMatch(/the publisher of/);
    expect(html).toMatch(/enquiry about advertising in/); // the page says the enquiry is in and we will reply by email (no publisher named)
  }
});
