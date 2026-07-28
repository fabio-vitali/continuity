import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import App from './App';
import { readSnapshot } from './snapshot';
import { STUDIO_CSS } from './styles';

/**
 * The page's only script. It reads the snapshot the artifact carries and
 * renders it, and that is the whole of what runs in the browser: there is no
 * router, no store, no state, no event handler that changes anything, and
 * nothing that could reach the network — guard 9 refuses `fetch` and the node
 * network builtins anywhere under `apps/`, which makes "this page cannot become
 * a client of anything" a fact about the code rather than a promise.
 *
 * The stylesheet is injected from a string rather than imported as a `.css`
 * file, because the artifact inlines every byte of it and one source is better
 * than two pipelines.
 */
const style = document.createElement('style');
style.textContent = STUDIO_CSS;
document.head.append(style);

const root = document.querySelector<HTMLDivElement>('#root');
if (!root) throw new Error('Studio root element was not found.');

createRoot(root).render(
  <StrictMode>
    <App snapshot={readSnapshot(document)} />
  </StrictMode>,
);
