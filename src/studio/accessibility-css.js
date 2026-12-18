/**
 * Respect the visitor's operating-system reduced-motion preference in generated sites.
 */
export const REDUCED_MOTION_CSS = `@media (prefers-reduced-motion: reduce) {
  html { scroll-behavior: auto !important; }
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}`;

/**
 * Make keyboard focus visible on links, controls and custom interactive elements.
 */
export const KEYBOARD_FOCUS_CSS = `:focus-visible {
  outline: 3px solid #0b63ce !important;
  outline-offset: 3px !important;
  scroll-margin: 8px;
}`;
