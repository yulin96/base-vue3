/**
 * 检查设备是否有摄像头
 * @returns {Promise<boolean>} - 如果设备有摄像头则返回 true，否则返回 false
 */
export async function hasCamera(): Promise<boolean> {
  if (!navigator.mediaDevices?.enumerateDevices) return false

  try {
    const devices = await navigator.mediaDevices.enumerateDevices()
    return devices.some((device) => device.kind === 'videoinput')
  } catch {
    return false
  }
}

export function getPosition() {
  return new Promise<GeolocationCoordinates>((resolve, reject) => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          resolve(position.coords)
        },
        (error) => reject(error),
      )
    } else {
      reject(new Error('你的浏览器不支持当前地理位置信息获取'))
    }
  })
}
