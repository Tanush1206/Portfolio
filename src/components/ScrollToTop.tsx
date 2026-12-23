import { useLayoutEffect } from 'react';
import type { Location } from 'react-router-dom';

/**
 * Scrolls to the top of the page whenever the route on screen changes. That
 * trails the address bar while the page wipe is closing, so it is passed in.
 */
const ScrollToTop = ({ location }: { location: Location }) => {
  const { pathname, hash } = location;

  useLayoutEffect(() => {
    // A hash means the visitor is deep-linking to a specific card, which
    // scrolls itself into view — jumping to the top would fight that.
    if (hash) return;
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname, hash]);

  return null;
};

export default ScrollToTop;
