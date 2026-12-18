// ios share sheet ("In Dateien sichern"), else a plain download
export const shareFile = async(file: File): Promise<void> => {
  if(navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
    } catch(err) {
      if((err as DOMException).name !== 'AbortError') console.error(err) // abort = user closed the sheet
    }
    return
  }
  const url: string = URL.createObjectURL(file)
  const link: HTMLAnchorElement = document.createElement('a')
  link.href = url
  link.download = file.name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
