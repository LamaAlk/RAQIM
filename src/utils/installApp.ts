import { isInstalledApp } from './fullscreen';

/**
 * Whether RAQIM runs installed on the home screen (a PWA) or in the browser.
 *
 * The app's mode is also written on the page as `<html data-app-mode="installed|browser">`, so a home-screen
 * look (e.g. the buttons gathered into a circle) can be switched on from CSS or code with no other wiring:
 *   html[data-app-mode="installed"] .my-buttons { … }
 */

export type InstallPlatform = 'ipad' | 'iphone' | 'android' | 'mac-safari' | 'desktop' | 'other';

const markMode = () => document.documentElement.setAttribute('data-app-mode', isInstalledApp() ? 'installed' : 'browser');

/** Call once at start-up. */
export function installAppInstall(): void {
  if (typeof window === 'undefined') return;
  markMode();
  window.matchMedia?.('(display-mode: standalone)').addEventListener?.('change', markMode);
  window.matchMedia?.('(display-mode: fullscreen)').addEventListener?.('change', markMode);
  window.addEventListener('appinstalled', markMode);
}
