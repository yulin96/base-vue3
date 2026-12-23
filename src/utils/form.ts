export function isEmail(email: string): boolean {
  return /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(email)
}

/**
 * 检查字符串是否是有效的中国大陆手机号
 * @param phone 手机号
 * @returns {boolean} - 如果是手机号则返回 true，否则返回 false
 */
export function isPhone(phone: string): boolean {
  return /^1[3-9]\d{9}$/.test(phone)
}

/**
 * 检查字符串是否是有效的中国大陆身份证号
 * @param idCard 身份证号
 * @returns {boolean} - 如果是有效身份证号则返回 true，否则返回 false
 */
export function isIdCard(idCard: string): boolean {
  const regIdCard = /^[1-9]\d{5}[1-9]\d{3}(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])\d{3}[\dXx]$/
  if (!regIdCard.test(idCard)) return false

  const year = Number(idCard.slice(6, 10))
  const month = Number(idCard.slice(10, 12))
  const day = Number(idCard.slice(12, 14))
  if (day > new Date(Date.UTC(year, month, 0)).getUTCDate()) return false

  const idCardWi = [7, 9, 10, 5, 8, 4, 2, 1, 6, 3, 7, 9, 10, 5, 8, 4, 2]
  const idCardY = [1, 0, 10, 9, 8, 7, 6, 5, 4, 3, 2]
  let idCardWiSum = 0

  for (let i = 0; i < 17; i++) {
    const weight = idCardWi[i]
    if (weight) {
      idCardWiSum += parseInt(idCard.substring(i, i + 1)) * weight
    }
  }

  const idCardMod = idCardWiSum % 11
  const idCardLast = idCard.substring(17)

  if (idCardMod === 2) {
    return idCardLast.toLowerCase() === 'x'
  }

  return idCardLast === String(idCardY[idCardMod])
}

export function maskPhone(phone: string): string {
  if (!isPhone(phone)) {
    console.warn('非标准手机号格式')
  }

  return phone.replace(/(\d{3})(\d+)(\d{4})/, '$1****$3')
}
