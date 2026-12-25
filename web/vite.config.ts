import fs from 'node:fs';
import { defineConfig, type Plugin } from 'vite';

// the licences of the figure, the movements and the type ask for these names on the page
const CREDITS = [
  'martinjario',
  'licenses/by/4.0',
  'Tennis-MoCap',
  'licenses/by-sa/3.0',
  'ACCAD',
  'mocap.cs.cmu.edu',
  'Special Gothic',
];

/** The build stops if a credit is missing, and fills in the site's address when it is known. */
function finishPage(): Plugin {
  return {
    name: 'finish-page',
    apply: 'build',
    transformIndexHtml(html) {
      for (const name of CREDITS) {
        if (!html.includes(name)) {
          throw new Error(`the credits must name ${name}`);
        }
      }
      if (!fs.existsSync('public/data/man.bin')) {
        throw new Error('the figure is missing: run "npm run data" first');
      }
      const address = process.env.SITE_URL;
      // chats and LinkedIn only show the picture of a link when its address is complete
      return address
        ? html.replace('content="share.jpg"', `content="${new URL('share.jpg', address)}"`)
        : html;
    },
  };
}

export default defineConfig({
  base: './', // so the built site works from any folder
  build: { target: 'es2023', chunkSizeWarningLimit: 1200, assetsInlineLimit: 0 },
  worker: { format: 'es' },
  plugins: [finishPage()],
});
