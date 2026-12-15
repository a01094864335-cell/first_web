import { defineConfig } from '@apps-in-toss/web-framework/config';
export default defineConfig({
  appName: 'wish-room',
  permissions: [],
  navigationBar: { withBackButton: true, withHomeButton: true, withTitle: true, theme: 'light' },
  webView: { allowsInlineMediaPlayback: true, bounces: false, pullToRefreshEnabled: false, overScrollMode: 'never', allowsBackForwardNavigationGestures: false },
  webBundleDir: 'dist',
});
