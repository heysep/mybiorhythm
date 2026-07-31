import { defineConfig } from '@apps-in-toss/web-framework/config';

export default defineConfig({
  // src/config.ts APP_NAME과 문자 단위 동일. 딥링크 intoss://mybiorhythm.
  appName: 'mybiorhythm',
  brand: {
    displayName: '바이오리듬',
    primaryColor: '#4338CA',
    // 콘솔에 아이콘 업로드 후 그 URL로 교체할 것 (로컬 경로 금지)
    icon: 'https://static.toss.im/appsintoss/61245/f6e1bfc5-7ed3-44f0-b8b1-36b0e22f9253.png',
  },
  web: { host: 'localhost', port: 5173, commands: { dev: 'vite', build: 'vite build' } },
  permissions: [],
  outdir: 'dist',
});
