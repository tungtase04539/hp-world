// Session-local, bounded original images. No upload, persistent identifiers or URLs.
const photos = [];
export function tourPhotos() { return photos.filter(p => p.tags.includes('tour')).slice(); }
export function historyPhotos() { return photos.filter(p => p.tags.includes('history')).slice(); }
export function rememberPhoto(blob, {tags = [], landmarkId} = {}) {
  if (!(blob instanceof Blob) || !blob.size) throw new TypeError('Empty photo');
  const photo = {photoId: crypto.randomUUID(), blob, tags: [...new Set(tags.filter(t => typeof t === 'string'))], ...(landmarkId ? {landmarkId} : {})};
  photos.push(photo);
  while (photos.length > 8) photos.shift();
  window.dispatchEvent(new CustomEvent('hp3d:photo-taken', {detail: {photoId: photo.photoId, tags: photo.tags.slice(), ...(landmarkId ? {landmarkId} : {})}}));
  return photo;
}
