import { rm } from 'node:fs/promises';

// One directory of content-addressed assets. Never expose build-time .env values to the browser.
const build = await Bun.build({
  entrypoints: ['./app.js', './app.css'],
  target: 'browser',
  env: 'disable',
  naming: '[name]-[hash].[ext]',
  splitting: true,
  minify: true,
});
if (!build.success) throw new AggregateError(build.logs, '前端构建失败');
await rm('dist', {recursive:true, force:true});
let html = await Bun.file('index.html').text();
for (const asset of ['trophy.webp', 'platinum.webp', 'earth.jpg', 'starfleet.webp', 'starfleet-day.webp', 'cockpit.mp3', 'console.mp3']) {
  const bytes = await Bun.file(asset).bytes();
  const name = asset.replace('.', '-' + Bun.hash(bytes).toString(36) + '.');
  await Bun.write('dist/' + name, bytes);
  html = html.replace('./' + asset, '/assets/' + name);
}
for (const file of build.outputs) {
  const name = file.path.split('/').pop();
  if (name.startsWith('app-')) {
    html = html.replace(`"./app.${name.split('.').pop()}"`, `"/assets/${name}"`);
  }
  await Bun.write(`dist/${name}`, file);
  console.log(name, file.size);
}
if (html.includes('"./app.')) throw new Error('缺少 JS 或 CSS 入口');
const page = await new HTMLRewriter().on('html', {
  comments(c) { c.remove(); }
}).transform(new Response(html)).text();
// Include the notices for browser dependencies alongside the bundled entry points.
const licenses = await Promise.all(['three', 'wordcloud'].map(async name =>
  name + '\n' + await Bun.file(`node_modules/${name}/LICENSE`).text()
));
await Bun.write('dist/index.html', page + '\n<!--\n' + licenses.join('\n') + '\n-->');
