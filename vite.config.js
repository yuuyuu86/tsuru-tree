import { defineConfig } from 'vite';

// リンクカードを読む側は JS を動かさず、見る人の言語も分からない。英語のカードは en/ に別のページとして置く
const EN = { title: 'Tsuru Tree | Hang your own pictures on a Christmas tree', name: 'Tsuru Tree', short: 'Hang your own pictures on a Christmas tree', long: 'Turn your own pictures into ornaments and hang them on a 3D Christmas tree. Branches bend, ornaments swing, and some of them fall.' };
const enPage = {
  name: 'en-page', enforce: 'post',
  generateBundle(_, bundle) {
    let h = bundle['index.html'].source;
    const swap = (re, to) => { if (!re.test(h)) this.error(`en page: ${re} not found`); h = h.replace(re, to); };
    swap(/<html lang="ja">/, '<html lang="en">'); swap(/<title>.*?<\/title>/, `<title>${EN.title}</title>`);
    swap(/(name="description" content=")[^"]*/, `$1${EN.long}`); swap(/(og:title" content=")[^"]*/, `$1${EN.name}`); swap(/(og:description" content=")[^"]*/, `$1${EN.short}`);
    swap(/(og:image" content="[^"]*)og\.jpg/, '$1og-en.jpg'); swap(/(og:url" content="[^"]*)/, '$1en/'); swap(/(og:locale" content=")[^"]*/, '$1en_US'); swap(/<h1>.*?<\/h1>/, `<h1>${EN.name}</h1>`);
    h = h.replace(/(src|href)="\.\//g, '$1="../');
    this.emitFile({ type: 'asset', fileName: 'en/index.html', source: h });
  },
};
export default defineConfig({ base: './', build: { chunkSizeWarningLimit: 4000 }, plugins: [enPage] });
