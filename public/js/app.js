import { initShell } from './nav.js';

document.documentElement.classList.add('js');

initShell();

const pageLoaders = {
  login: () => import('./pages/login.js'),
  register: () => import('./pages/register.js'),
  generator: () => import('./pages/generator.js'),
  trips: () => import('./pages/trips.js'),
  'find-stays': () => import('./pages/find-stays.js'),
  'plan-route': () => import('./pages/plan-route.js'),
  shared: () => import('./pages/shared.js')
};

const page = document.body.dataset.page;
const loader = pageLoaders[page];

if (loader) {
  loader()
    .then((module) => module.init?.())
    .catch((error) => {
      console.error(`Could not initialise the ${page} page:`, error);
      import('./ui.js')
        .then(({ showToast }) => {
          showToast('This page could not finish loading. Please refresh and try again.', 'error');
        })
        .catch(() => {});
    });
}
