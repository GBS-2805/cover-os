/**
 * Wallpaper images are normalised before they enter settings persistence:
 * 1080 × 1200 JPEG keeps the current phone image and a Smart Launcher backup
 * comfortably below the WebView localStorage quota.
 */
export const WALLPAPER_WIDTH = 1080
export const WALLPAPER_HEIGHT = 1200
export const WALLPAPER_MAX_BYTES = 12 * 1024 * 1024
export const WALLPAPER_MAX_PIXELS = 40_000_000

const ALLOWED_TYPES = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp'])
const ALLOWED_EXTENSION = /\.(png|jpe?g|webp)$/i

function loadImage(source: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('The image could not be decoded.'))
    image.src = source
  })
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => (typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('The file is not an image.')))
    reader.onerror = () => reject(new Error('The image could not be read.'))
    reader.readAsDataURL(file)
  })
}

export async function resizeWallpaper(dataUrl: string): Promise<string> {
  const image = await loadImage(dataUrl)
  if (!image.width || !image.height) throw new Error('The image has no dimensions.')
  if (image.width * image.height > WALLPAPER_MAX_PIXELS) {
    throw new Error('That image has too many pixels. Choose a smaller photo.')
  }
  const canvas = document.createElement('canvas')
  canvas.width = WALLPAPER_WIDTH
  canvas.height = WALLPAPER_HEIGHT
  const context = canvas.getContext('2d')
  if (!context) throw new Error('This WebView cannot resize images.')
  context.fillStyle = '#08080c'
  context.fillRect(0, 0, WALLPAPER_WIDTH, WALLPAPER_HEIGHT)
  const scale = Math.max(WALLPAPER_WIDTH / image.width, WALLPAPER_HEIGHT / image.height)
  const width = image.width * scale
  const height = image.height * scale
  context.drawImage(image, (WALLPAPER_WIDTH - width) / 2, (WALLPAPER_HEIGHT - height) / 2, width, height)
  return canvas.toDataURL('image/jpeg', 0.86)
}

export async function fileToWallpaper(file: File): Promise<string> {
  if (file.size > WALLPAPER_MAX_BYTES) {
    throw new Error('Choose an image under 12 MB.')
  }
  if (/\.svg$/i.test(file.name) || file.type === 'image/svg+xml') {
    throw new Error('SVG files are not accepted. Choose a PNG, JPEG or WebP photo.')
  }
  if (!ALLOWED_TYPES.has(file.type.toLowerCase()) && !ALLOWED_EXTENSION.test(file.name)) {
    throw new Error('Choose a PNG, JPEG or WebP image.')
  }
  return resizeWallpaper(await readAsDataUrl(file))
}
