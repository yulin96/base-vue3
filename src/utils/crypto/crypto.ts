import CryptoJS from 'crypto-js'

function validateAesKey(key: CryptoJS.lib.WordArray, field: 'key' | 'secretKey' = 'key') {
  if (![16, 24, 32].includes(key.sigBytes)) {
    throw new RangeError(`AES ${field} 必须是 16、24 或 32 字节`)
  }
}

function parseAesConfig(keyStr: string, ivStr: string) {
  const key = CryptoJS.enc.Utf8.parse(keyStr)
  const iv = CryptoJS.enc.Utf8.parse(ivStr)

  validateAesKey(key)
  if (iv.sigBytes !== 16) {
    throw new RangeError('AES iv 必须是 16 字节')
  }

  return { key, iv }
}

export function dateMd5(date?: string) {
  return CryptoJS.MD5(date ?? Date()).toString()
}

type AesInput = string | Record<string, unknown>

function encryptText(text: AesInput, key: CryptoJS.lib.WordArray, iv: CryptoJS.lib.WordArray) {
  return CryptoJS.AES.encrypt(typeof text === 'string' ? text : JSON.stringify(text), key, { iv }).toString()
}

function decryptText(text: string, key: CryptoJS.lib.WordArray, iv: CryptoJS.lib.WordArray) {
  return CryptoJS.AES.decrypt(text, key, { iv }).toString(CryptoJS.enc.Utf8)
}

/** 固定 IV 协议，密文为 Base64，解密返回原始字符串。 */
export function createAesCrypto(keyStr: string, ivStr: string) {
  const { key, iv } = parseAesConfig(keyStr, ivStr)
  return {
    encrypt: (text: AesInput) => encryptText(text, key, iv),
    decrypt: (text: string) => decryptText(text, key, iv),
  }
}

export function encrypt(text: string, keyStr: string, ivStr: string) {
  return createAesCrypto(keyStr, ivStr).encrypt(text)
}

/** 兼容旧接口，优先解析 JSON，无有效明文时返回 null。 */
export function decrypt<T = unknown>(text: string, keyStr: string, ivStr: string): T | string | null {
  const aes = createAesCrypto(keyStr, ivStr)
  try {
    const decrypted = aes.decrypt(text)
    if (!decrypted) return null
    try {
      return JSON.parse(decrypted) as T
    } catch {
      return decrypted
    }
  } catch {
    return null
  }
}

/** 随机 IV 协议，密文包含 32 位十六进制 IV 前缀，解密返回原始字符串。 */
export function createIvEncryption(secretKey?: string) {
  const resolvedSecretKey = secretKey ?? CryptoJS.lib.WordArray.random(16).toString()
  const key = CryptoJS.enc.Utf8.parse(resolvedSecretKey)
  validateAesKey(key, 'secretKey')

  const encrypt = (text: AesInput) => {
    const iv = CryptoJS.lib.WordArray.random(16)
    return iv.toString() + encryptText(text, key, iv)
  }

  const decrypt = (text: string) => {
    if (!/^[\da-f]{32}/i.test(text)) {
      throw new Error('密文缺少有效的 IV')
    }

    const iv = CryptoJS.enc.Hex.parse(text.substring(0, 32))
    const ciphertext = text.substring(32)

    return decryptText(ciphertext, key, iv)
  }

  return { encrypt, decrypt, secretKey: resolvedSecretKey }
}
