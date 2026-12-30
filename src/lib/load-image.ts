/** A picture by its address, ready to draw. */
export function loadImage(url: string, notOpened = 'image'): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error(notOpened))
    img.src = url
  })
}
