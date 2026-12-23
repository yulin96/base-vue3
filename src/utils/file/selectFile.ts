import Compressor from 'compressorjs'
import { nanoid } from 'nanoid'
import { toast } from 'vue-sonner'

import { blobToFile } from '@/utils/convert/file'

/**
 * 获取用户图片
 * @param option 压缩选项
 * @returns 返回一个 Promise，该 Promise 在用户选择图片后解析为 File 对象
 */
export async function getUserImage(option?: Compressor.Options) {
  const file = await getUserFile('image/*')
  if (!file) return
  try {
    const compressedFile = await compressPhoto(file, option)
    const sourceExtension = file.name.match(/\.([^.]+)$/)?.[1]
    const mimeExtension = compressedFile.type.match(/^image\/([^;+]+)/)?.[1]
    const extension =
      compressedFile.type === file.type ? sourceExtension || mimeExtension : mimeExtension || sourceExtension
    return blobToFile(compressedFile, `${nanoid()}${extension ? `.${extension}` : ''}`)
  } catch {
    toast.warning('请上传有效的图片文件')
  }
}

export function getUserVideo() {
  return getUserFile('video/*')
}

export function getUserFile(accept = '*') {
  return new Promise<File | void>((resolve) => {
    const input = document.createElement('input')
    let settled = false
    let focusTimer: number | undefined

    const finish = (file?: File) => {
      if (settled) return
      settled = true
      cleanup()
      resolve(file)
    }

    const cleanup = () => {
      if (focusTimer !== undefined) clearTimeout(focusTimer)
      window.removeEventListener('focus', handleWindowFocus)
      input.onchange = null
      input.oncancel = null
      input.remove()
    }

    const handleWindowFocus = () => {
      focusTimer = window.setTimeout(() => finish(input.files?.[0]), 300)
    }

    input.type = 'file'
    input.accept = accept
    input.multiple = false
    input.style.display = 'none'
    document.body.appendChild(input)

    input.onchange = () => finish(input.files?.[0])
    input.oncancel = () => finish()
    window.addEventListener('focus', handleWindowFocus)

    try {
      input.click()
    } catch (error) {
      settled = true
      cleanup()
      throw error
    }
  })
}

export function compressPhoto(file: File, options?: Compressor.Options) {
  return new Promise<Blob>((resolve) => {
    try {
      new Compressor(file, {
        quality: 0.6,
        maxWidth: 2048,
        maxHeight: 2048,
        ...options,
        success(result) {
          resolve(result as Blob)
        },
        error() {
          resolve(file)
        },
      })
    } catch {
      resolve(file)
    }
  })
}
