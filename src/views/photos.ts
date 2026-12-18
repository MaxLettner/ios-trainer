import '../styles/photos.css'

// thumbnail strip; tap opens a full-screen overlay (native pinch-zoom); returns a cleanup
export const renderPhotos = (container: HTMLElement, blobs: Blob[]): () => void => {
  const urls: string[] = blobs.map((blob: Blob) => URL.createObjectURL(blob))
  container.classList.add('photos')
  container.innerHTML = urls.map((url: string, i: number) => `<img src="${url}" data-index="${i}" alt="Foto ${i + 1}" />`).join('')

  container.addEventListener('click', (e: MouseEvent) => {
    const img: HTMLImageElement|null = (e.target as HTMLElement).closest('img')
    if(!img) return
    const overlay: HTMLDivElement = document.createElement('div')
    overlay.className = 'photo-overlay'
    overlay.innerHTML = `<button class="photo-close" aria-label="Schließen">✕</button><img src="${img.src}" alt="" />`
    overlay.querySelector('.photo-close')!.addEventListener('click', () => overlay.remove())
    document.body.append(overlay)
  })

  return () => {
    document.querySelector('.photo-overlay')?.remove()
    urls.forEach((url: string) => URL.revokeObjectURL(url))
  }
}
