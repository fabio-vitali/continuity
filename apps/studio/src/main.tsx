import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import App from './App';
import { readSnapshot } from './snapshot';
import { readSurface } from './surface';

import './styles.css';

/**
 * The page's only script. It reads the two documents the artifact carries — the
 * snapshot, and how this page was reached — and renders them. That is the whole
 * of what runs in the browser: there is no router, no store, and **nothing that
 * could reach the network**. Guard 9 refuses `fetch` and the node network
 * builtins anywhere under `apps/`, with an allowlist of zero for this bundle,
 * which makes "this page cannot become a client of anything" a fact about the
 * code rather than a promise.
 *
 * Increment 25 gave the page one control, and it did not change that sentence:
 * the write path is a **native HTML form** that posts and lets the browser
 * navigate (ADR-0033 D-G). The only client state on the page is which reason a
 * person has selected, which exists so the control can be absent until they
 * have chosen one.
 *
 * The stylesheet is a **file the document carries**, not a string this script
 * injects. Vite emits one asset, the build inlines it into the page template as
 * a single `<style>` element, and the served page's Content-Security-Policy
 * admits it by its hash — which a stylesheet created here could not be, because
 * there would be nothing to hash at assembly time. The page is therefore styled
 * before this script runs, on both surfaces.
 */
const root = document.querySelector<HTMLDivElement>('#root');
if (!root) throw new Error('Studio root element was not found.');

createRoot(root).render(
  <StrictMode>
    <App snapshot={readSnapshot(document)} surface={readSurface(document)} />
  </StrictMode>,
);
