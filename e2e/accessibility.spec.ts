import AxeBuilder from '@axe-core/playwright';
import { type Page } from '@playwright/test';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { expect, test } from './setup/warning-gate';

type Theme = 'light' | 'dark';
type AxeResultKind = 'violations' | 'incomplete';
type AuditTarget = { name: string; path: string; state?: string; smoke?: boolean };
type AxeCheck = {
  data?: { bgColor?: unknown; fgColor?: unknown; messageKey?: unknown } | null;
  relatedNodes?: { target?: string[]; html?: string }[];
};
type AxeNode = {
  target: unknown;
  any?: AxeCheck[];
  all?: AxeCheck[];
};
type AxeResult = { id: string; help: string; nodes: AxeNode[] };

const VIEWPORTS = [
  { name: 'mobile', width: 375, height: 812 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'desktop', width: 1440, height: 900 },
] as const;

const THEMES: readonly Theme[] = ['light', 'dark'];
const WCAG_TAGS = [
  'wcag2a',
  'wcag2aa',
  'wcag21a',
  'wcag21aa',
  'wcag22aa',
  'wcag2aaa',
  'best-practice',
];
const AAA_RULES = {
  // AAA 7:1 contrast is opt-in: the project targets WCAG 2.2 AA by default.
  'color-contrast-enhanced': {
    enabled: process.env.PLAYWRIGHT_A11Y_AAA_CONTRAST === '1',
  },
  'identical-links-same-purpose': { enabled: true },
  'meta-refresh-no-exceptions': { enabled: true },
};

const WEEKDAY_MINUTES_BUTTON =
  /^button\[aria-label="(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday): \d+ minutes"\]$/;

const auditTargets: readonly AuditTarget[] = [
  { name: 'landing', path: '/', smoke: true },
  { name: 'login', path: '/login', smoke: true },
  { name: 'register', path: '/register', smoke: true },
  { name: 'privacy', path: '/privacy' },
  { name: 'terms', path: '/terms' },
];

/**
 * Filter documented exceptions recorded in docs/accessibility-matrix.md
 */
async function applyDocumentedExceptions(
  results: AxeResult[],
  target: AuditTarget,
  page: Page,
  theme: Theme,
  kind: AxeResultKind,
): Promise<AxeResult[]> {
  const filteredResults: AxeResult[] = [];
  for (const result of results) {
    if (result.id === 'label-content-name-mismatch') {
      // Axe cannot judge the one-letter weekday initials against their full-name labels.
      const nodes = result.nodes.filter(
        (node) =>
          !(target.name === 'landing' && kind === 'incomplete' &&
            WEEKDAY_MINUTES_BUTTON.test(String(node.target))),
      );
      if (nodes.length > 0) filteredResults.push({ ...result, nodes });
      continue;
    }
    if (result.id !== 'color-contrast' && result.id !== 'color-contrast-enhanced') {
      filteredResults.push(result);
      continue;
    }
    const nodes: AxeNode[] = [];
    for (const node of result.nodes) {
      const targetSelector = String(node.target);
      // Axe cannot measure the intentional neon gradient on the dark landing headline.
      const unresolvedHeadlineGradient = node.any?.some(
        ({ data }) => data?.messageKey === 'bgGradient',
      );
      if (
        target.name === 'landing' &&
        theme === 'dark' &&
        kind === 'incomplete' &&
        result.id === 'color-contrast' &&
        targetSelector.includes('.ss-charge-word') &&
        unresolvedHeadlineGradient
      ) {
        continue;
      }
      // Exception: Three.js / WebGL charge sculpture on landing page
      if (
        target.name === 'landing' &&
        (targetSelector.includes('canvas') || targetSelector.includes('.charge-sculpture'))
      ) {
        continue;
      }
      // Axe cannot determine contrast for the DOM charge readout layered over its canvas.
      const unresolvedCanvasContrast = node.any?.some(({ data, relatedNodes }) =>
        (data?.messageKey === 'imgNode' || data?.messageKey === 'shortTextContent') &&
        relatedNodes?.some((related) =>
          related.target?.includes('canvas') || related.html?.includes('<canvas')
        )
      );
      if (
        target.name === 'landing' && kind === 'incomplete' && unresolvedCanvasContrast
      ) {
        continue;
      }
      // Exception: Ambient noise audio player pill
      if (targetSelector.includes('.ambient-pill') || targetSelector.includes('.audio-player')) {
        continue;
      }
      nodes.push(node);
    }
    if (nodes.length > 0) {
      filteredResults.push({ ...result, nodes });
    }
  }
  return filteredResults;
}

function formatResults(results: AxeResult[]): string {
  return results
    .map(
      (r) =>
        `- [${r.id}] ${r.help}\n  Nodes:\n${
          r.nodes.map((n) => `    * ${JSON.stringify(n.target)}`).join('\n')
        }`,
    )
    .join('\n');
}

test.describe.configure({ mode: 'parallel' });

for (const theme of THEMES) {
  for (const viewport of VIEWPORTS) {
    test.describe(`WCAG 2.2 AAA audit: ${theme} ${viewport.name}`, () => {
      test.use({
        colorScheme: theme,
        viewport: { width: viewport.width, height: viewport.height },
      });

      for (const target of auditTargets) {
        test(`${target.name}`, async ({ page }, testInfo) => {
          // Representative smoke for non-desktop viewports
          if (viewport.name !== 'desktop' && !target.smoke) {
            test.skip(true, 'Desktop and representative smoke viewports only');
          }

          await page.addInitScript((selectedTheme) => {
            window.localStorage.setItem('theme', selectedTheme);
          }, theme);

          await page.goto(target.path, { waitUntil: 'domcontentloaded' });
          await expect(page.getByRole('main')).toBeVisible();
          await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
          // Axe reports "incomplete" while text is still fading, counting in, or
          // sitting over a lazy-loaded image or chunk. Let the network go quiet,
          // then let finite entrance animations and web fonts settle before scanning.
          await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => undefined);
          await page.evaluate(async () => {
            await document.fonts.ready;
            const finite = document
              .getAnimations()
              .filter((animation) =>
                animation.playState === 'running' &&
                animation.effect?.getComputedTiming().iterations !== Infinity,
              );
            const settled = Promise.all(
              finite.map((animation) => animation.finished.catch(() => undefined)),
            );
            await Promise.race([settled, new Promise((resolve) => setTimeout(resolve, 3000))]);
          });

          const results = await new AxeBuilder({ page })
            .options({
              runOnly: { type: 'tag', values: WCAG_TAGS },
              rules: AAA_RULES,
            })
            .analyze();

          const violations = await applyDocumentedExceptions(
            results.violations as AxeResult[],
            target,
            page,
            theme,
            'violations',
          );
          const incomplete = await applyDocumentedExceptions(
            results.incomplete as AxeResult[],
            target,
            page,
            theme,
            'incomplete',
          );

          const outputDir = path.resolve(process.cwd(), 'audit-output/accessibility');
          fs.mkdirSync(outputDir, { recursive: true });
          const outputPath = path.join(
            outputDir,
            `${target.name}-${theme}-${viewport.name}.json`,
          );
          fs.writeFileSync(outputPath, JSON.stringify(results, null, 2));

          expect(
            violations,
            `${target.name} has accessibility violations:\n${formatResults(violations)}`,
          ).toEqual([]);

          expect(
            incomplete,
            `${target.name} has unresolved accessibility reviews:\n${formatResults(incomplete)}`,
          ).toEqual([]);
        });
      }
    });
  }
}
