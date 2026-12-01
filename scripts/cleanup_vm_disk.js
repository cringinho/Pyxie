#!/usr/bin/env node
/**
 * Limpeza manual segura do disco da VM:
 * remove arquivos .tmp antigos, caps de .corrupt-*, backups excedentes (>7 dias),
 * cache antigo de marcas d'agua do Museu (>80MB ou >200 itens) e midias antigas de artigos Hyperfokus.
 * Preserva 100% dos bancos de usuarios, economia, tarot, casinha, casamento, natal e parcerias.
 */
const { runDiskHygiene } = require('../src/services/diskHygiene');

const res = runDiskHygiene();
const mb = (res.reclaimedBytes / (1024 * 1024)).toFixed(2);
console.log(JSON.stringify({ ok: true, removedFiles: res.removedFiles, reclaimedMB: Number(mb), details: res.details }, null, 2));
