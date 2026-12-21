// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import { pendingPath, trackNavigation } from '../src/navProgress';

const tick = () => new Promise((r) => setTimeout(r, 0));

describe('navigation progress', () => {
  it('marks the target from the click until its page is there, not for a query change', async () => {
    let release!: () => void;
    const slow = new Promise<void>((r) => (release = r));
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/a', component: { template: '<p/>' } },
        { path: '/b', component: () => slow.then(() => ({ template: '<p/>' })) },
        { path: '/c', component: { template: '<p/>' } },
      ],
    });
    trackNavigation(router);
    await router.push('/a');
    expect(pendingPath.value).toBeNull();
    await router.push('/a?tab=x');
    expect(pendingPath.value).toBeNull();

    const toB = router.push('/b');
    await tick();
    expect(pendingPath.value).toBe('/b');
    // a click elsewhere replaces it; the replaced one ending must not clear the newer mark
    let releaseC!: () => void;
    router.beforeEach((to) => (to.path === '/c' ? new Promise<void>((r) => (releaseC = r)) : undefined));
    const toC = router.push('/c');
    await tick();
    expect(pendingPath.value).toBe('/c');
    release();
    await toB;
    expect(pendingPath.value).toBe('/c');
    releaseC();
    await toC;
    expect(pendingPath.value).toBeNull();
  });
});
