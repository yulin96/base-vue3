import type { ConfigProviderThemeVars } from 'vant'

export function toVw(text: string, screenSize = 750): string {
  if (!Number.isFinite(screenSize) || screenSize <= 0) return text
  return text.replace(/(^|[\s,(])([+-]?(?:\d*\.)?\d+)px(?=$|[\s,)])/gi, (_, prefix, value) => {
    return `${prefix}${Number(((Number(value) / screenSize) * 100).toFixed(5))}vw`
  })
}

export function convertConfigToVw(config?: ConfigProviderThemeVars, screenSize = 750): ConfigProviderThemeVars {
  if (!config) return {}

  const result: ConfigProviderThemeVars = {}

  for (const [key, value] of Object.entries(config)) {
    result[key] = typeof value === 'number' ? value : toVw(String(value), screenSize)
  }

  return result
}
