let pending: File[] = [];
export function queueToolFiles(files: File[]) {
  pending = files;
}
export function takeToolFiles() {
  const files = pending;
  pending = [];
  return files;
}
