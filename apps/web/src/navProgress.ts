import type { Router } from 'vue-router';
import { ref } from 'vue';

/**
 * The navigation under way: the path it goes to, from the click until the new page is mounted. Loading the page's
 * code can take a moment (a busy server, a slow connection); the bar at the top and the clicked menu item show it
 * at once, so nobody clicks again because nothing seems to happen.
 */
export const pendingPath = ref<string | null>(null);

export function trackNavigation(router: Router) {
  router.beforeEach((to, from) => {
    // a change of the query only (tabs, filters) loads nothing
    if (to.path !== from.path) pendingPath.value = to.path;
  });
  // a navigation replaced by a newer one ends after that one began: it must not clear the newer one's mark
  router.afterEach((to) => {
    if (pendingPath.value === to.path) pendingPath.value = null;
  });
  router.onError(() => (pendingPath.value = null));
}
