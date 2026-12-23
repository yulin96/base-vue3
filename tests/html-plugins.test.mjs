import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

import { vitePluginMetaShare } from '../build/metaShare.ts'
import { vitePluginOrganizeResource } from '../build/organizeResource.ts'

test('keeps the page encoding before long share metadata and resource scripts', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'base-vue-html-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const source = readFileSync(new URL('../index.html', import.meta.url), 'utf8')
  const share = vitePluginMetaShare({ enable: true, title: '活动'.repeat(600) + '"&' })
  const path = join(dir, 'index.html')
  writeFileSync(path, share.transformIndexHtml(source))
  writeFileSync(join(dir, '示例 图.png'), '')

  const plugin = vitePluginOrganizeResource()
  plugin.configResolved({ root: dir, build: { outDir: '.' }, base: './' })
  plugin.closeBundle.handler()
  plugin.closeBundle.handler()

  const html = readFileSync(path, 'utf8')
  assert.match(html, /<head>\s*<meta charset="UTF-8" \/>\s*<script id="vite-plugin-organize-resource">/)
  assert.equal(html.match(/window\['IMG_RESOURCES'\]/g)?.length, 1)
  assert.ok(html.includes(encodeURIComponent('示例 图.png')))
  assert.ok(html.includes('&quot;&amp;'))
})
