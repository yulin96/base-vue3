import type { Plugin } from 'vite'

type ShareResponse = {
  code: number
  message?: string
  data?: { projectId: string; title: string; shareTitle?: string; subtitle: string; link: string; icon: string }
}

export async function loadH5ShareEnv(env: Record<string, string>) {
  const projectId = env.VITE_APP_H5_PROJECT_ID?.trim()
  if (!projectId) return
  if (!/^[23456789abcdefghjkmnpqrstuvwxyz]{8}$/.test(projectId)) {
    throw new Error('请检查 VITE_APP_H5_PROJECT_ID，应为 H5 管理中的 8 位项目编号')
  }

  try {
    const base = env.VITE_APP_MM_API_URL?.trim().replace(/\/+$/, '')
    const url = new URL(`${base}/h5/share`)
    url.searchParams.set('projectId', projectId)
    const response = await fetch(url, { signal: AbortSignal.timeout(8000), redirect: 'error' })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    const { code, message, data } = (await response.json()) as ShareResponse
    if (code !== 200) throw new Error(message || `业务码 ${code}`)
    if (data?.projectId !== projectId) throw new Error('返回的 H5 项目编号不匹配')
    const { title, shareTitle, subtitle, link, icon } = data
    if (
      typeof title !== 'string' ||
      !title.trim() ||
      (shareTitle !== undefined && typeof shareTitle !== 'string') ||
      typeof subtitle !== 'string' ||
      typeof link !== 'string' ||
      new URL(link).protocol !== 'https:' ||
      typeof icon !== 'string' ||
      (icon && new URL(icon).protocol !== 'https:')
    ) {
      throw new Error('分享资料不完整或网址无效')
    }
    return {
      VITE_APP_TITLE: title,
      VITE_APP_SHARE_TITLE: shareTitle?.trim() || title,
      VITE_APP_SHARE_DESC: subtitle,
      VITE_APP_SHARE_LINK: link,
      VITE_APP_SHARE_IMGURL: icon,
    }
  } catch (error) {
    throw new Error(`获取 H5 项目 ${projectId} 的分享资料失败：${error instanceof Error ? error.message : error}`, {
      cause: error,
    })
  }
}

export interface VitePluginMetaShareOption {
  projectId?: string
  pageTitle?: string
  title?: string
  description?: string
  link?: string
  image?: string
}

// 在 Vite 替换 %ENV% 前写入，避免分享文案中的占位符被再次解析。
const escapeHtmlAttribute = (value: string): string =>
  value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/%/g, '&#37;')

const createMetaTag = (type: 'name' | 'property', key: string, content?: string): string | null => {
  if (!content) return null
  return `<meta ${type}="${key}" content="${escapeHtmlAttribute(content)}">`
}

const createLinkTag = (rel: string, href?: string): string | null =>
  href ? `<link rel="${rel}" href="${escapeHtmlAttribute(href)}" />` : null

const createMetaShareTags = (option: VitePluginMetaShareOption): string[] =>
  [
    createMetaTag('property', 'og:title', option.title),
    createMetaTag('property', 'og:description', option.description),
    createMetaTag('property', 'og:url', option.link),
    createMetaTag('property', 'og:image', option.image),
    option.title ? '<meta name="twitter:card" content="summary">' : null,
    createMetaTag('name', 'twitter:title', option.title),
    createMetaTag('name', 'twitter:description', option.description),
    createMetaTag('name', 'twitter:url', option.link),
    createMetaTag('name', 'twitter:image', option.image),
    createMetaTag('name', 'description', option.description),
    createLinkTag('apple-touch-icon', option.image),
  ].filter((tag): tag is string => Boolean(tag))

export function vitePluginMetaShare(option: VitePluginMetaShareOption): Plugin {
  return {
    name: 'vite-plugin-meta-share',
    apply: 'build',
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        const page = html.replace(/%VITE_APP_(TITLE|SHARE_IMGURL)%/g, (_, key) =>
          escapeHtmlAttribute((key === 'TITLE' ? option.pageTitle : option.image) ?? ''),
        )
        const sections = [...page.matchAll(/<!-- share:start -->\s*([\s\S]*?)\s*<!-- share:end -->/g)]
        if (sections.length !== 1) throw new Error('index.html 必须包含一个完整的分享区域')
        const { projectId } = option
        const tags = [sections[0][1], ...createMetaShareTags(option)]
        if (projectId) {
          tags.unshift(`<!-- mm-share:start project=${projectId} -->`)
          tags.push('<!-- mm-share:end -->')
        }
        return page.replace(sections[0][0], () => tags.join(page.includes('\r\n') ? '\r\n    ' : '\n    '))
      },
    },
  }
}
