import exifr from 'exifr'

// workout date: exif of the first photo, else its file date, else now
export const workoutDate = async(files: File[]): Promise<string> => {
  const file: File|undefined = files[0]
  if(!file) return new Date().toISOString()
  try {
    const exif: { DateTimeOriginal?: Date }|undefined = await exifr.parse(file, ['DateTimeOriginal'])
    if(exif?.DateTimeOriginal instanceof Date && !Number.isNaN(exif.DateTimeOriginal.getTime())) return exif.DateTimeOriginal.toISOString()
  } catch(err) {
    console.error(err)
  }
  return new Date(file.lastModified || Date.now()).toISOString()
}
