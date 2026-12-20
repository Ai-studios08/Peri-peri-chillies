import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import MenuPage from '@/app/menu/page';
import { closeDbForTests, getDb } from '@/lib/db';
import {
  createMenuItem,
  getCafeSettings,
  updateCafeSettings,
  validateCafeSettingsInput,
} from '@/lib/repositories/content';
import { bootstrapDatabase } from '../db/seed.mjs';

function renderMenu() {
  return renderToStaticMarkup(createElement(MenuPage));
}

function savePdf(menuPdfUrl: string) {
  const result = validateCafeSettingsInput({ ...getCafeSettings(), menuPdfUrl });
  if (!result.ok) throw new Error(result.error);
  updateCafeSettings(result.data);
}

describe('Menu PDF publishing', () => {
  let dir: string;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'perii-menu-'));
    vi.stubEnv('DATABASE_PATH', join(dir, 'menu.sqlite'));
    bootstrapDatabase(getDb());
  });

  afterEach(() => {
    closeDbForTests();
    vi.unstubAllEnvs();
    rmSync(dir, { recursive: true, force: true });
  });

  it('uses the current saved PDF with or without dishes and removes the link when cleared', () => {
    expect(renderMenu()).not.toContain('View Menu PDF');
    savePdf(' /menus/dine-in_1.pdf ');
    expect(renderMenu()).toContain('href="/menus/dine-in_1.pdf"');

    createMenuItem({
      name: 'Paneer wrap', category: 'Starters', description: 'Grilled paneer',
      priceINR: 150, diet: 'veg', image: '', alt: '', sortOrder: 0,
      approved: true, isAvailable: true, featuredOnHome: false,
    });
    savePdf('/new-menu.PDF');
    const html = renderMenu();
    expect(html).toContain('Paneer wrap');
    expect(html).toContain('href="/new-menu.PDF"');
    expect(html).not.toContain('dine-in_1.pdf');
    savePdf('');
    expect(renderMenu()).not.toContain('View Menu PDF');
  });

  it('requires local PDF paths and hides invalid values saved by earlier versions', () => {
    const settings = getCafeSettings();
    for (const menuPdfUrl of ['//host/menu.pdf', '/menus/../menu.pdf', '/menu.txt', '/.pdf']) {
      expect(validateCafeSettingsInput({ ...settings, menuPdfUrl }).ok).toBe(false);
    }
    getDb().prepare('UPDATE cafe_settings SET menu_pdf_url = ? WHERE id = 1').run('//host/menu.pdf');
    expect(getCafeSettings().menuPdfUrl).toBeNull();
    expect(renderMenu()).not.toContain('View Menu PDF');
  });
});
