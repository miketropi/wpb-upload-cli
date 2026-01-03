import fs from 'fs';

export function createChunks(filePath, chunkSize) {
  const size = fs.statSync(filePath).size;
  const total = Math.ceil(size / chunkSize);

  return { size, total };
}
