// makefun-diff/1 — drop-in diff yang lebih cepat.
// Ditulis dari nol dari spesifikasi prosa (spec.md). ES module tanpa dependensi.
// Mengekspor run({old, new}) -> string patch makefun-diff/1.
//
// Algoritma: potong teks jadi baris (pemisah '\n' saja), petakan tiap baris unik
// ke id integer, trim prefix/suffix umum, Myers greedy di bagian tengah dengan
// trace per-d selebar 2d+1, backtrack ke urutan operasi, lalu render hunk
// (konteks 3 baris, gabung bila jarak <= 6 baris kept).

const EQ = 0;
const DEL = 1;
const INS = 2;

// Potong teks menjadi baris. Tiap baris memuat '\n' penutupnya kecuali mungkin
// baris terakhir. Teks kosong -> 0 baris.
function splitLines(s) {
  const lines = [];
  let start = 0;
  for (;;) {
    const i = s.indexOf('\n', start);
    if (i === -1) break;
    lines.push(s.slice(start, i + 1));
    start = i + 1;
  }
  if (start < s.length) lines.push(s.slice(start));
  return lines;
}

// Petakan tiap baris unik ke id integer (Map bersama untuk kedua teks, jadi
// baris yang sama persis mendapat id yang sama). Kembalikan Int32Array id.
function toIds(lines, map, next) {
  const n = lines.length;
  const ids = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    const s = lines[i];
    let id = map.get(s);
    if (id === undefined) {
      id = next.value;
      next.value = id + 1;
      map.set(s, id);
    }
    ids[i] = id;
  }
  return ids;
}

// Myers maju di a[0..N), b[0..M). Kembalikan { D, trace } dengan trace[d]
// Int32Array sepanjang 2d+1, indeks k+d menyimpan x terjauh di diagonal k.
// Tie-break standar: k == -d, atau (k != d DAN V[k-1] < V[k+1]) -> insertion
// (x = V[k+1]); bila tidak -> deletion (x = V[k-1] + 1). Di maju, '<' sudah
// menghitung max yang benar (saat seri kedua cabang mencapai x yang sama,
// jadi trace tidak berubah apa pun pilihan cabangnya); seri baru diputus di
// backtrack (lihat sana): deletion yang menang.
function myersForward(a, b, N, M) {
  const trace = [];
  let Vprev = null;
  for (let d = 0; ; d++) {
    const V = new Int32Array(2 * d + 1);
    const off = d - 1; // indeks Vprev untuk diagonal k adalah k + off
    for (let k = -d; k <= d; k += 2) {
      let x;
      if (d === 0) {
        x = 0;
      } else if (k === -d || (k !== d && Vprev[k - 1 + off] < Vprev[k + 1 + off])) {
        x = Vprev[k + 1 + off];
      } else {
        x = Vprev[k - 1 + off] + 1;
      }
      let y = x - k;
      while (x < N && y < M && a[x] === b[y]) {
        x++;
        y++;
      }
      V[k + d] = x;
      if (x >= N && y >= M) {
        trace.push(V);
        return { D: d, trace };
      }
    }
    trace.push(V);
    Vprev = V;
  }
}

// Backtrack dari (N, M), d = D turun ke 0, dengan aturan tie-break yang SAMA
// seperti maju, plus snake mundur. Kembalikan Int8Array operasi tengah
// (EQ/DEL/INS) dalam urutan maju.
function myersBacktrack(a, b, N, M, D, trace) {
  const ops = new Int8Array(N + M);
  let p = N + M; // isi dari belakang
  let x = N;
  let y = M;
  for (let d = D; d >= 1; d--) {
    const Vprev = trace[d - 1];
    const off = d - 1;
    const k = x - y;
    let prevK;
    // Tie-break backtrack: bandingkan TITIK LANGKAH (x sesudah satu edit),
    // bukan nilai V mentah. Langkah insertion mencapai x = V[k+1], langkah
    // deletion mencapai x = V[k-1]+1. Pilih yang terjauh; bila SERI (titik
    // langkah sama persis) yang dipakai adalah DELETION — inilah yang
    // diverifikasi cocok dengan oracle (varian '<' mentah di sini memilih
    // insertion saat seri dan menghasilkan alignment berbeda).
    if (k === -d || (k !== d && Vprev[k - 1 + off] + 1 < Vprev[k + 1 + off])) {
      prevK = k + 1;
    } else {
      prevK = k - 1;
    }
    const prevX = Vprev[prevK + off];
    const prevY = prevX - prevK;
    if (prevK === k + 1) {
      // Insertion: langkah ke (prevX, prevY + 1), lalu snake ke (x, y).
      while (x > prevX && y > prevY + 1) {
        ops[--p] = EQ;
        x--;
        y--;
      }
      ops[--p] = INS;
      y--;
    } else {
      // Deletion: langkah ke (prevX + 1, prevY), lalu snake ke (x, y).
      while (x > prevX + 1 && y > prevY) {
        ops[--p] = EQ;
        x--;
        y--;
      }
      ops[--p] = DEL;
      x--;
    }
  }
  // d = 0: snake dari (0, 0) ke (x, y), semuanya eq.
  while (x > 0 && y > 0) {
    ops[--p] = EQ;
    x--;
    y--;
  }
  return ops.subarray(p);
}

export function run(input) {
  const oldText = input.old;
  const newText = input.new;
  const oldLines = splitLines(oldText);
  const newLines = splitLines(newText);
  const N = oldLines.length;
  const M = newLines.length;

  // Baris -> id integer (satu Map untuk kedua teks).
  const map = new Map();
  const next = { value: 0 };
  const a = toIds(oldLines, map, next);
  const b = toIds(newLines, map, next);

  // Prefix umum.
  let pre = 0;
  const preMax = N < M ? N : M;
  while (pre < preMax && a[pre] === b[pre]) pre++;

  // Suffix umum (dari sisa).
  let suf = 0;
  while (
    suf < N - pre &&
    suf < M - pre &&
    a[N - 1 - suf] === b[M - 1 - suf]
  ) {
    suf++;
  }

  const Nmid = N - pre - suf;
  const Mmid = M - pre - suf;

  // Operasi penuh: prefix eq + tengah + suffix eq.
  const ops = new Int8Array(N + M);
  let opLen = 0;
  for (let i = 0; i < pre; i++) ops[opLen++] = EQ;
  if (Nmid > 0 || Mmid > 0) {
    const midA = a.subarray(pre, N - suf);
    const midB = b.subarray(pre, M - suf);
    const { D, trace } = myersForward(midA, midB, Nmid, Mmid);
    const midOps = myersBacktrack(midA, midB, Nmid, Mmid, D, trace);
    ops.set(midOps, opLen);
    opLen += midOps.length;
  }
  for (let i = 0; i < suf; i++) ops[opLen++] = EQ;
  const fullOps = ops.subarray(0, opLen);

  // Hitung deleted / inserted total.
  let deleted = 0;
  let inserted = 0;
  for (let i = 0; i < opLen; i++) {
    const op = fullOps[i];
    if (op === DEL) deleted++;
    else if (op === INS) inserted++;
  }

  // Cari run perubahan (rangkaian del/ins berurutan) dalam koordinat ops.
  // Tiap run: [start, end) indeks ops. Gabung dua run bila jarak eq di
  // antaranya <= 6 (3 konteks sesudah + 3 sebelum).
  const hunks = []; // tiap hunk: [startOp, endOp) sudah termasuk konteks
  let i = 0;
  while (i < opLen) {
    if (fullOps[i] === EQ) {
      i++;
      continue;
    }
    const runStart = i;
    while (i < opLen && fullOps[i] !== EQ) i++;
    const runEnd = i;
    // Konteks sebelum: sampai 3 eq sebelum runStart.
    let hStart = runStart;
    let c = 0;
    while (hStart > 0 && c < 3 && fullOps[hStart - 1] === EQ) {
      hStart--;
      c++;
    }
    // Konteks sesudah: sampai 3 eq sesudah runEnd.
    let hEnd = runEnd;
    c = 0;
    while (hEnd < opLen && c < 3 && fullOps[hEnd] === EQ) {
      hEnd++;
      c++;
    }
    const last = hunks[hunks.length - 1];
    if (last !== undefined && hStart - last[1] <= 0) {
      // Konteks tumpang tindih / jarak eq <= 6: gabung (hunk sebelumnya
      // diperpanjang sampai hEnd; celah eq di antaranya ikut tercakup).
      last[1] = hEnd;
    } else {
      hunks.push([hStart, hEnd]);
    }
  }

  // Render.
  const out = [];
  out.push(
    `makefun-diff/1 old=${N} new=${M} hunks=${hunks.length} deleted=${deleted} inserted=${inserted}\n`,
  );
  const oldLastNoNL = N > 0 && !oldLines[N - 1].endsWith('\n');
  const newLastNoNL = M > 0 && !newLines[M - 1].endsWith('\n');
  let oldPos = 0; // baris lama sudah dilewati
  let newPos = 0; // baris baru sudah dilewati
  let scan = 0; // indeks ops sudah dilewati
  for (let h = 0; h < hunks.length; h++) {
    const [hs, he] = hunks[h];
    // Maju scan ke hs sambil menghitung posisi.
    while (scan < hs) {
      const op = fullOps[scan++];
      if (op === EQ) {
        oldPos++;
        newPos++;
      } else if (op === DEL) {
        oldPos++;
      } else {
        newPos++;
      }
    }
    const os = oldPos + 1;
    const ns = newPos + 1;
    let ol = 0;
    let nl = 0;
    // Kumpulkan isi hunk: deletion dulu, lalu insertion, per run.
    const parts = [];
    let j = hs;
    while (j < he) {
      const op = fullOps[j];
      if (op === EQ) {
        parts.push('=' + oldLines[oldPos]);
        if (oldPos === N - 1 && oldLastNoNL) parts.push('%\n');
        oldPos++;
        newPos++;
        ol++;
        nl++;
        j++;
      } else {
        // Satu run perubahan: semua del dulu, lalu semua ins.
        const runStartJ = j;
        while (j < he && fullOps[j] !== EQ) j++;
        for (let t = runStartJ; t < j; t++) {
          if (fullOps[t] === DEL) {
            parts.push('-' + oldLines[oldPos]);
            if (oldPos === N - 1 && oldLastNoNL) parts.push('%\n');
            oldPos++;
            ol++;
          }
        }
        for (let t = runStartJ; t < j; t++) {
          if (fullOps[t] === INS) {
            parts.push('+' + newLines[newPos]);
            if (newPos === M - 1 && newLastNoNL) parts.push('%\n');
            newPos++;
            nl++;
          }
        }
      }
    }
    out.push(`@ ${os} ${ol} ${ns} ${nl}\n`);
    for (let t = 0; t < parts.length; t++) {
      const s = parts[t];
      // Baris isi sudah membawa '\n'-nya sendiri kecuali baris terakhir
      // tanpa newline -> tambahkan '\n' (marker '%' sudah jadi bagiannya
      // sendiri di parts).
      if (s === '%\n') out.push(s);
      else if (s.endsWith('\n')) out.push(s);
      else out.push(s + '\n');
    }
    scan = he;
  }
  return out.join('');
}
