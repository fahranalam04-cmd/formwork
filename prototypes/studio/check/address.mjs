// which page the checks open: this one, or another build of it. PAGE=web/dist node check/enter.mjs
const OWN = '/prototypes/studio/';
export const PAGE = process.env.PAGE ? `/${process.env.PAGE.replace(/^\/|\/$/g, '')}/` : OWN;
const THREE = '/prototypes/storyboard/render/node_modules/three/';
// a few checks load a module of this folder inside the page. This page's own import map says where three.js is; a built page has none, so it gets the same one
export const addModules = async p => {
  if (PAGE !== OWN)
    await p.evaluate(three => {
      const s = document.createElement('script');
      s.type = 'importmap';
      s.textContent = JSON.stringify({
        imports: { three: three + 'build/three.module.js', 'three/addons/': three + 'examples/jsm/' },
      });
      document.head.append(s);
    }, THREE);
};
