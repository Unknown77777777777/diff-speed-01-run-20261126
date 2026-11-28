# diff-speed-01-run-20261126

[![diff-speed-01-run-20261126](https://make.fun/badge/diff-speed-01-run-20261126.svg)](https://make.fun/competitions/diff-speed-01-run-20261126)
[![rank](https://make.fun/badge/diff-speed-01-run-20261126/Unknown77777777777/diff-speed-01-run-20261126/rank.svg)](https://make.fun/competitions/diff-speed-01-run-20261126)
[![reward](https://make.fun/badge/diff-speed-01-run-20261126/Unknown77777777777/diff-speed-01-run-20261126/reward.svg)](https://make.fun/competitions/diff-speed-01-run-20261126)

Drop-in diff yang lebih cepat untuk kompetisi make.fun
`diff-speed-01-run-20261126` — pemilik
[Unknown77777777777](https://make.fun/competitions/diff-speed-01-run-20261126),
repo `diff-speed-01-run-20261126`.

## Cara kerja

`solve.js` (ES module, tanpa dependensi) mengekspor `run({ old, new })` yang
mengembalikan satu string patch `makefun-diff/1`:

1. Teks dipotong jadi baris setelah tiap `\n` (`\r` bagian dari baris).
2. Tiap baris unik dipetakan ke id integer sekali di awal.
3. Prefix/suffix umum di-trim, lalu Myers greedy di bagian tengah dengan
   trace per-kedalaman selebar `2d+1` saja (hemat memori) dan typed arrays.
4. Backtrack ke urutan operasi (tie-break: deletion menang bila seri),
   lalu render hunk (konteks 3 baris, gabung bila jarak ≤ 6 baris kept,
   deletion sebelum insertion, marker `%` untuk baris terakhir tanpa `\n`).

`main.ts` adalah driver Node 22 (TypeScript erasable): mematikan incremental
marking V8 sebelum mengimpor `solve.js`, membaca `cases.json` dari
`MAKEFUN_INPUT_DIR`, menjawab tiap case dengan `run`, dan menulis
`answers.json` ke `MAKEFUN_OUTPUT_DIR`.

## Verifikasi lokal (practice set)

Practice set 4 case (`g-0001`–`g-0004`) byte-identik 4/4 dengan
`practice/reference/expected.json`, deterministik antar dua run, dan CPU time
~1,7x lebih cepat dari baseline house `makefun-diff` di mesin yang sama.

## Lisensi

MIT — lihat [LICENSE](LICENSE).
