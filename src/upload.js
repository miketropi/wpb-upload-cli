import fs from 'fs';
import axios from 'axios';
import FormData from 'form-data';
import PQueue from 'p-queue';
import path from 'path';
import cliProgress from 'cli-progress';

import { createChunks } from './chunker.js';
import { restoreStart, restoreRun } from './restore.js';

export async function uploadFile(opts) {
  const {
    file,
    site,
    token,
    chunkSize,
    concurrency
  } = normalizeOptions(opts);

  const fileId = path.basename(file);
  const { total } = createChunks(file, chunkSize);
  const resultStepUpload = [];
  const auth = Buffer
    .from(`${ token }`)
    .toString('base64');

  console.log(`📦 File: ${file}`);
  console.log(`🔹 Total chunks: ${total}`);
  console.log(`⚡ Concurrency: ${concurrency}`);
  console.log('');

  // 👉 Progress bar
  const bar = new cliProgress.SingleBar(
    {
      format: '⬆️  Uploading [{bar}] {value}/{total}',
      hideCursor: true
    },
    cliProgress.Presets.shades_classic
  );

  bar.start(total, 0);

  const queue = new PQueue({ concurrency });

  for (let i = 0; i < total; i++) {
    queue.add(() =>
      uploadChunk({
        file,
        site,
        auth,
        fileId,
        index: i,
        total,
        chunkSize
      })
      .then((res) => {
        bar.increment();
        resultStepUpload.push(res);
      })
      .catch((err) => {
        bar.stop();
        console.error('\n❌ Upload failed:', err.response.data.message);
        process.exit(1);
      })
    );
  }

  try {
    await queue.onIdle();
    const endStepUpload = resultStepUpload.at(-1);

    if(endStepUpload?.zip_path) {
      // console.log('zip_path:', endStepUpload.zip_path);
      bar.stop();
      console.log('✅ All chunks uploaded');
      await restoreZipFile({ site, auth, zipPath: endStepUpload.zip_path });
    } else {
      console.error('\n❌ Upload failed:', 'No zip_path found');
      process.exit(1);
    }

  } catch (err) {
    bar.stop();
    console.error('\n❌ Upload failed:', err.message);
    process.exit(1);
  }
}

async function uploadChunk({
  file,
  site,
  auth,
  fileId,
  index,
  total,
  chunkSize
}) {
  const start = index * chunkSize;
  const end = Math.min(start + chunkSize, fs.statSync(file).size);

  const stream = fs.createReadStream(file, { start, end: end - 1 });

  const form = new FormData();
  form.append('file_id', fileId);
  form.append('chunk_index', index);
  form.append('total_chunks', total);
  form.append('chunk', stream);

  try {
    const uploadRes = await axios.post(
      `${site}/wp-json/worry-proof-backup/v1/upload-chunk`,
      form,
      {
        headers: {
          ...form.getHeaders(),
          Authorization: `Basic ${auth}`
        },
        maxBodyLength: Infinity,
        maxContentLength: Infinity
      }
    );

    return uploadRes.data;
  } catch (err) {
    if (err.response?.status === 413) {
      throw new Error(
        '413 Payload Too Large – chunk size too big or server limit'
      );
    }
    throw err;
  }
  
}

function normalizeOptions(opts) {
  return {
    ...opts,
    chunkSize: Number(opts.chunkSize) * 1024 * 1024,
    concurrency: Number(opts.concurrency)
  };
}

async function restoreZipFile({ site, auth, zipPath }) {
  let initStep = false;
  let done = false;

  while (!done) {
    if(!initStep) {
      console.log('🔧 Initializing unzip process...');
      const res = await restoreStart({ site, auth, zipPath });
      initStep = true;
    } else {
      console.log('🔧 Running unzip process...');
      const res = await restoreRun({ site, auth, zipPath });
      if(res.done == true) {
        done = true;
        console.log('✅ Unzip process completed');
      }
    }
  }
}