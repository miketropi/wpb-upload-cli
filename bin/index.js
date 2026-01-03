#!/usr/bin/env node
import { Command } from 'commander';
import { uploadFile } from '../src/upload.js';

const program = new Command();

program
  .name('wpb-upload-cli')
  .command('upload')
  .requiredOption('--file <path>')
  .requiredOption('--site <url>')
  .requiredOption('--token <token>')
  .option('--chunk-size <mb>', 'Chunk size (MB)', 10)
  .option('--concurrency <n>', 'Parallel uploads', 3)
  .action(uploadFile);

program.parse();
