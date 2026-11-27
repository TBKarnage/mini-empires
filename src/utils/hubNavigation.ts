const HUB_ORIGIN = 'https://games.burks.pro';

export function navigateToHub(): void {
  const runNav = () => {
    try {
      const host = window.location.hostname;
      const ref = document.referrer || '';
      if (host === 'games.burks.pro') {
        const cameFromHubRoot =
          ref === `${HUB_ORIGIN}/` ||
          ref === HUB_ORIGIN ||
          (ref.startsWith(HUB_ORIGIN) && new URL(ref).pathname === '/');
        if (cameFromHubRoot && window.history.length > 1) {
          window.history.back();
          return;
        }
        window.location.assign('/');
        return;
      }
      window.location.assign(`${HUB_ORIGIN}/`);
    } catch {
      window.location.href = `${HUB_ORIGIN}/`;
    }
  };

  const docWithVT = document as Document & {
    startViewTransition?: (cb: () => void) => void;
  };
  if (typeof docWithVT.startViewTransition === 'function') {
    docWithVT.startViewTransition(runNav);
  } else {
    runNav();
  }
}
