const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const KEY_LEGACY='careerpath_v1',KEY_PREFIX='careerpath_v2_',REMEMBER_KEY='careerpath_remember';
const storageKeyFor=uid=>uid?`${KEY_PREFIX}${uid}`:`${KEY_PREFIX}guest`;

function defaultUserState(){
  return{
    name:'',email:'',phone:'',status:'',interest:'',experience:'pemula',
    ans:[],qi:0,fin:false,goal:null,done:{},subDone:{},
    saved:[],applied:{},jobNotes:{},custom:[],
    ownedSkills:[],compare:[],portfolio:[],starNotes:{},cvChecks:{},
    plan:'Freemium',userId:'',isAdmin:false,authenticated:false,
    latestPayment:null,updatedAt:0
  };
}

let S=defaultUserState();
let authReady=false;
let pendingProtectedRoute='';
let cloudSyncTimer=null;
let lastAnimatedAssessmentSig='';
const progressCache=new Map();

function normalizeState(raw){
  const base=defaultUserState();
  if(raw&&typeof raw==='object')Object.assign(base,raw);
  if(!Array.isArray(base.ans))base.ans=[];
  if(!Array.isArray(base.saved))base.saved=[];
  if(!Array.isArray(base.custom))base.custom=[];
  if(!Array.isArray(base.ownedSkills))base.ownedSkills=[];
  if(!Array.isArray(base.compare))base.compare=[];
  if(!Array.isArray(base.portfolio))base.portfolio=[];
  if(!base.done||typeof base.done!=='object')base.done={};
  if(!base.subDone||typeof base.subDone!=='object')base.subDone={};
  if(!base.applied||typeof base.applied!=='object')base.applied={};
  if(!base.jobNotes||typeof base.jobNotes!=='object')base.jobNotes={};
  if(!base.starNotes||typeof base.starNotes!=='object')base.starNotes={};
  if(!base.cvChecks||typeof base.cvChecks!=='object')base.cvChecks={};
  if(base.name==='Andi Pratama'){base.name='';base.email='';base.phone='';base.status='';base.interest=''}
  base.authenticated=false;base.isAdmin=false;base.userId='';base.plan='Freemium';base.latestPayment=null;
  return base;
}

function loadLocalState(uid=''){
  try{
    const key=storageKeyFor(uid);
    let raw=localStorage.getItem(key);
    if(!raw&&!uid){
      const legacy=localStorage.getItem(KEY_LEGACY);
      if(legacy)raw=legacy;
    }
    return normalizeState(raw?JSON.parse(raw):{});
  }catch(e){
    return defaultUserState();
  }
}

function extractSyncPayload(state){
  return{
    status:state.status||'',
    interest:state.interest||'',
    experience:state.experience||'pemula',
    ans:state.ans||[],
    qi:state.qi||0,
    fin:Boolean(state.fin),
    goal:state.goal||null,
    done:state.done||{},
    subDone:state.subDone||{},
    saved:state.saved||[],
    applied:state.applied||{},
    jobNotes:state.jobNotes||{},
    custom:state.custom||[],
    ownedSkills:state.ownedSkills||[],
    compare:state.compare||[],
    portfolio:state.portfolio||[],
    starNotes:state.starNotes||{},
    cvChecks:state.cvChecks||{},
    updatedAt:state.updatedAt||Date.now()
  };
}

function save({syncCloud=true}={}){
  S.updatedAt=Date.now();
  try{
    localStorage.setItem(storageKeyFor(S.userId),JSON.stringify(extractSyncPayload(S)));
  }catch(e){}
  if(syncCloud&&S.authenticated&&S.userId&&authClient){
    clearTimeout(cloudSyncTimer);
    cloudSyncTimer=setTimeout(()=>syncProgressToCloud(),450);
  }
  updateNotifyIndicator();
}

async function syncProgressToCloud(){
  if(!authClient||!S.authenticated||!S.userId)return;
  try{
    await authClient.from('user_progress').upsert({
      user_id:S.userId,
      state:extractSyncPayload(S),
      updated_at:new Date().toISOString()
    },{onConflict:'user_id'});
  }catch(e){}
}

S=loadLocalState('');

const esc=t=>String(t??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

const ICONS={
  compass:'<circle cx="12" cy="12" r="10"/><path d="m16.2 7.8-2.7 5.7-5.7 2.7 2.7-5.7 5.7-2.7Z"/>',
  house:'<path d="m3 10 9-7 9 7"/><path d="M9 21v-8h6v8"/>',
  'clipboard-check':'<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4.5h6V2H9zM9 13l2 2 4-4"/>',
  map:'<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3z"/><path d="M9 3v15m6-12v15"/>',
  briefcase:'<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V4h8v3M3 12h18m-11 0v2h4v-2"/>',
  'book-open':'<path d="M12 7v14m0-14C9 4 5 4 3 5v13c2-1 6-1 9 2m0-13c3-3 7-3 9-2v13c-2-1-6-1-9 2"/>',
  award:'<circle cx="12" cy="8" r="6"/><path d="m8.2 13-1.1 9 4.9-3 4.9 3-1.1-9"/>',
  'wallet-cards':'<rect x="3" y="5" width="18" height="15" rx="2"/><path d="M3 9h18m-5 5h2"/><path d="M7 5V3h10v2"/>',
  'user-round':'<circle cx="12" cy="8" r="4"/><path d="M5 21a7 7 0 0 1 14 0"/>',
  'settings-2':'<path d="M20 7h-9m3 10H4"/><circle cx="7" cy="7" r="3"/><circle cx="17" cy="17" r="3"/>',
  'log-out':'<path d="M10 17l5-5-5-5m5 5H3"/><path d="M12 3h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7"/>',
  'log-in':'<path d="M10 17l5-5-5-5m5 5H3"/><path d="M12 3h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7"/>',
  search:'<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  bell:'<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-8 12h4"/>',
  shield:'<path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z"/><path d="m9 12 2 2 4-4"/>',
  'layout-grid':'<rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="5" rx="2"/><rect x="13" y="10" width="8" height="11" rx="2"/><rect x="3" y="13" width="8" height="8" rx="2"/>',
  heart:'<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z"/>',
  'chart-column':'<path d="M3 3v18h18"/><path d="M18 17V9m-5 8V5M8 17v-3"/>',
  palette:'<path d="M12 3a9 9 0 1 0 0 18h1.2a2 2 0 0 0 1.4-3.4 1.8 1.8 0 0 1 1.3-3.1H18a3 3 0 0 0 3-3c0-4.7-4-8.5-9-8.5Z"/><path d="M7.5 10h.01M11 7h.01M15 8h.01"/>',
  layers:'<path d="m12 2 9 4.5-9 4.5-9-4.5L12 2Z"/><path d="m3 12 9 4.5 9-4.5"/><path d="m3 17.5 9 4.5 9-4.5"/>',
  'code-xml':'<path d="m16 18 6-6-6-6M8 6l-6 6 6 6m6-16-4 20"/>',
  megaphone:'<path d="m3 11 18-5v12L3 13v-2Zm0 2 3 7h4l-2-6"/><path d="M11 9v4"/>',
  target:'<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
  users:'<path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m6-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm10 10v-2a4 4 0 0 0-3-3.9m-1-12a4 4 0 0 1 0 7.8"/>',
  'clock-3':'<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  'circle-check':'<circle cx="12" cy="12" r="10"/><path d="m8 12 2.5 2.5L16 9"/>',
  circle:'<circle cx="12" cy="12" r="9"/>',
  menu:'<path d="M4 7h16M4 12h16M4 17h16"/>',
  x:'<path d="M18 6 6 18M6 6l12 12"/>',
  'external-link':'<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  'file-text':'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h8M8 9h2"/>',
  'message-square':'<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
  lock:'<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>'
};

function icon(name,size=18){
  return `<svg aria-hidden="true" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${ICONS[name]||ICONS.compass}</svg>`;
}

function mountIcons(root=document){
  root.querySelectorAll('[data-icon]').forEach(el=>{
    const size=el.classList.contains('brand-mark')?20:el.classList.contains('check-box')?16:18;
    el.innerHTML=icon(el.dataset.icon,size);
  });
}

function getRememberPref(){
  try{return localStorage.getItem(REMEMBER_KEY)!=='0'}catch{return true}
}

function setRememberPref(val){
  try{localStorage.setItem(REMEMBER_KEY,val?'1':'0')}catch{}
}

const dynamicAuthStorage={
  getItem:key=>{
    try{return sessionStorage.getItem(key)??localStorage.getItem(key)}catch{return null}
  },
  setItem:(key,value)=>{
    try{
      if(getRememberPref()){sessionStorage.removeItem(key);localStorage.setItem(key,value)}
      else{localStorage.removeItem(key);sessionStorage.setItem(key,value)}
    }catch{}
  },
  removeItem:key=>{
    try{localStorage.removeItem(key);sessionStorage.removeItem(key)}catch{}
  }
};

const SUPABASE_URL='https://numavhpymucrhvqpjeiu.supabase.co';
const SUPABASE_PUBLISHABLE_KEY='sb_publishable_qVQZV56ZJ-6GDuI62F3e5w_N4NcseBp';
const AUTH_EMAIL_REDIRECT='https://carrerpath-rosy.vercel.app';
const authClient=window.supabase?.createClient(SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY,{auth:{storage:dynamicAuthStorage}});

const T=['Analitis','Kreatif','Strategis','Sosial'];
const TI=['chart-column','palette','target','users'];

const Q=[
  ['Aktivitas mana yang paling membuatmu tertarik?','Menganalisis data dan mencari pola','Menciptakan desain dan visual','Menyusun strategi dan rencana','Membantu dan berkomunikasi dengan orang'],
  ['Saat menghadapi masalah, apa yang biasanya kamu lakukan?','Mengumpulkan data dan fakta dulu','Mencoba ide baru yang tidak biasa','Memetakan opsi dan menentukan prioritas','Berdiskusi dengan orang lain'],
  ['Lingkungan kerja seperti apa yang membuatmu berkembang?','Tenang, fokus, penuh logika','Bebas dan penuh eksplorasi ide','Dinamis dengan target yang jelas','Kolaboratif dan hangat'],
  ['Hasil kerja seperti apa yang paling membuatmu bangga?','Temuan yang mengubah keputusan','Karya indah yang dipakai banyak orang','Rencana besar yang berhasil dijalankan','Orang lain terbantu dan berkembang'],
  ['Kemampuan apa yang sudah pernah kamu praktikkan dan ingin kamu kembangkan?','Mengolah angka, data, atau kode','Membuat desain atau karya visual','Menyusun rencana dan prioritas','Menjelaskan ide dan membantu orang'],
  ['Dalam proyek atau organisasi, bagian apa yang paling sering kamu pegang?','Mengolah data dan memeriksa detail','Membuat konsep dan tampilan','Mengatur jadwal dan membagi tugas','Berkomunikasi dan menjaga kerja sama'],
  ['Kekuatan apa yang paling sering diapresiasi orang lain?','Teliti dan logis','Kreatif dan punya banyak ide','Terstruktur dan bisa diandalkan','Mendengarkan dan suportif'],
  ['Jenis tugas apa yang paling membuatmu yakin dengan hasil kerjamu?','Analisis dengan angka atau logika','Karya visual atau tulisan','Rencana dengan target yang jelas','Presentasi atau kerja bersama']
];

const EXPERIENCE_LEVELS={
  pemula:{label:'Baru mulai / pelajar',note:'Fokus membangun fondasi konsep dan latihan terarah dari tahap 01.'},
  menengah:{label:'Pernah proyek / organisasi',note:'Perkuat penggunaan tools industri dan rapikan studi kasus dari tahap 02.'},
  berpengalaman:{label:'Pernah magang / kerja',note:'Fokus merangkum portofolio terukur, CV, dan latihan wawancara di tahap 03–04.'}
};

const LEARN={
  data:[['SQLBolt','https://sqlbolt.com/'],['Kaggle Learn','https://www.kaggle.com/learn'],['Microsoft Learn','https://learn.microsoft.com/training/'],['LinkedIn Learning','https://www.linkedin.com/learning/']],
  uiux:[['Figma Learn','https://help.figma.com/hc/en-us/categories/360002051613-Get-started'],['Interaction Design Foundation','https://www.interaction-design.org/'],['Behance','https://www.behance.net/'],['Glints','https://glints.com/id']],
  ba:[['Microsoft Learn','https://support.microsoft.com/training'],['Atlassian University','https://university.atlassian.com/'],['Coursera','https://www.coursera.org/'],['LinkedIn Learning','https://www.linkedin.com/learning/']],
  pm:[['Atlassian University','https://university.atlassian.com/'],['Product School','https://productschool.com/resources'],['Miro templates','https://miro.com/templates/'],['LinkedIn Learning','https://www.linkedin.com/learning/']],
  dev:[['freeCodeCamp','https://www.freecodecamp.org/learn/'],['MDN Web Docs','https://developer.mozilla.org/en-US/docs/Learn'],['GitHub Skills','https://skills.github.com/'],['Dicoding','https://www.dicoding.com/']],
  mkt:[['HubSpot Academy','https://academy.hubspot.com/'],['Google Skillshop','https://skillshop.withgoogle.com/'],['Meta Blueprint','https://www.facebook.com/business/learn'],['LinkedIn Learning','https://www.linkedin.com/learning/']]
};
const learnFor=(id,i)=>LEARN[id]?.[i]||['Coursera','https://www.coursera.org/'];

const CAREER_DETAILS={
  data:[
    {hours:'16 jam',desc:'Kuasai logika relasi tabel, kueri SQL dasar, dan fungsi ringkasan statistik di spreadsheet.',tasks:['Tulis kueri SELECT, WHERE, JOIN, dan GROUP BY','Bersihkan data duplikat dan nilai kosong di Excel/Sheets','Hitung rata-rata, median, persentil, dan rasio konversi'],project:'Analisis data penjualan ritel sederhana dan temukan 3 produk paling menguntungkan.'},
    {hours:'24 jam',desc:'Otomatiskan pembersihan data dengan Python pandas dan bangun dashboard interaktif.',tasks:['Manipulasi dataframe dengan pandas','Buat visualisasi perbandingan tren yang mudah dibaca','Susun dashboard 1 halaman di Power BI atau Tableau Public'],project:'Dashboard performa penjualan bulanan dengan filter kategori dan wilayah.'},
    {hours:'20 jam',desc:'Ubah hasil analisis menjadi studi kasus lengkap yang menjawab pertanyaan bisnis nyata.',tasks:['Rumuskan 1 pertanyaan bisnis utama dari dataset publik','Dokumentasikan temuan, grafik, dan batasan data','Publikasikan laporan ke GitHub atau Notion'],project:'Studi kasus analisis retensi pelanggan atau keterlambatan pengiriman.'},
    {hours:'10 jam',desc:'Susun CV berorientasi dampak angka dan latih penjelasan studi kasus untuk rekruter.',tasks:['Tambahkan metrik terukur pada pengalaman dan proyek','Siapkan presentasi 3 menit untuk proyek unggulan','Latih 4 skenario wawancara teknis dan perilaku'],project:'Portofolio 2 studi kasus data siap dilampirkan di lamaran.'}
  ],
  uiux:[
    {hours:'16 jam',desc:'Pahami hierarki visual, kontras warna, tipografi, dan pola tata letak antarmuka.',tasks:['Pelajari prinsip kontras WCAG dan skala spasi 4px/8px','Analisis 3 alur aplikasi sehari-hari dan catat hambatannya','Buat komponen tombol, form, dan kartu di Figma'],project:'Audit UI halaman pendaftaran aplikasi lokal dan perbaikannya.'},
    {hours:'24 jam',desc:'Lakukan wawancara pengguna sederhana, susun user flow, wireframe, dan prototipe interaktif.',tasks:['Susun 5 pertanyaan wawancara pengguna non-mengarahkan','Gambar wireframe alur inti dari awal hingga selesai','Hubungkan layar menjadi prototipe klik di Figma'],project:'Prototipe alur pemesanan atau pelacakan tugas yang diuji ke 3 pengguna.'},
    {hours:'22 jam',desc:'Dokumentasikan proses riset, keputusan desain, dan revisi setelah uji kegunaan.',tasks:['Catat temuan usability test dan perubahan desainnya','Susun studi kasus: masalah, proses, iterasi, hasil','Publikasikan proyek di Behance atau portofolio pribadi'],project:'Studi kasus lengkap desain ulang fitur aplikasi dengan bukti iterasi.'},
    {hours:'10 jam',desc:'Rapikan portofolio visual, CV, dan latihan memaparkan alasan keputusan desain.',tasks:['Siapkan dek presentasi studi kasus 5–7 slide','Pastikan semua tautan Figma bisa dibuka publik','Latih pertanyaan wawancara seputar trade-off desain'],project:'Portofolio 2 studi kasus UI/UX siap ditinjau tim desain.'}
  ],
  ba:[
    {hours:'14 jam',desc:'Pahami cara membaca proses bisnis, metrik operasional, dan kueri data dasar.',tasks:['Petakan alur proses as-is dan to-be suatu layanan','Gunakan pivot table dan lookup di spreadsheet','Tulis kueri SQL dasar untuk memeriksa data transaksi'],project:'Diagram alur pemrosesan pesanan UMKM beserta titik hambatan utamanya.'},
    {hours:'22 jam',desc:'Ubah masalah bisnis menjadi dokumen kebutuhan (BRD), user story, dan kriteria penerimaan.',tasks:['Tulis 5 user story dengan format peran, tujuan, manfaat','Buat acceptance criteria yang bisa diuji tim QA','Susun dokumen BRD ringkas 2 halaman'],project:'BRD mini untuk fitur pengajuan cuti atau verifikasi pembayaran manual.'},
    {hours:'18 jam',desc:'Praktikkan penyajian rekomendasi bisnis ke pemangku kepentingan secara ringkas dan berbasis data.',tasks:['Hitung estimasi dampak efisiensi dari solusi yang diusulkan','Buat ringkasan eksekutif 1 halaman untuk manajemen','Simulasikan negosiasi prioritas kebutuhan dengan tim teknis'],project:'Dokumen studi kasus analisis masalah operasional dan usulan solusi.'},
    {hours:'10 jam',desc:'Siapkan CV terstruktur dan latihan studi kasus wawancara Business Analyst.',tasks:['Soroti pengalaman dokumentasi proses dan analisis data','Siapkan 3 contoh koordinasi lintas tim dengan metode STAR','Latih studi kasus estimasi dan pemecahan masalah'],project:'Bundel portofolio 2 dokumen analisis kebutuhan siap kirim.'}
  ],
  pm:[
    {hours:'16 jam',desc:'Pahami cara menemukan masalah pengguna, menentukan metrik keberhasilan, dan menyusun proposisi nilai.',tasks:['Bedakan output fitur vs outcome pengguna','Tentukan North Star Metric dan metrik pendukung suatu produk','Lakukan wawancara eksplorasi masalah ke 3 calon pengguna'],project:'Ringkasan problem statement dan peluang fitur untuk produk yang sering dipakai.'},
    {hours:'22 jam',desc:'Latih kerangka prioritisasi (RICE/MoSCoW), penyusunan roadmap, dan ritme kerja agile.',tasks:['Prioritaskan 6 ide fitur memakai matriks dampak vs usaha','Susun roadmap kuartalan dengan target terukur','Pecah fitur menjadi backlog sprint yang jelas'],project:'Roadmap 1 kuartal beserta matriks prioritas fitur.'},
    {hours:'22 jam',desc:'Tulis Product Requirements Document (PRD) dan rancang eksperimen validasi produk.',tasks:['Tulis PRD lengkap: latar belakang, ruang lingkup, metrik, risiko','Rancang skenario A/B test atau validasi prototipe','Evaluasi hasil peluncuran fiktif atau proyek mini'],project:'PRD lengkap 1 fitur baru beserta rencana pengukuran pasca-rilis.'},
    {hours:'10 jam',desc:'Rapikan portofolio produk, CV berbasis hasil, dan latihan product sense interview.',tasks:['Dokumentasikan proyek/inisiatif dengan metrik hasil','Latih 4 soal product design & prioritization','Siapkan cerita kepemimpinan tanpa otoritas langsung'],project:'Portofolio produk berisi 2 PRD/studi kasus siap wawancara.'}
  ],
  dev:[
    {hours:'20 jam',desc:'Perkuat dasar pemrograman, struktur HTML semantik, CSS responsif, dan alur kerja Git.',tasks:['Bangun halaman responsif tanpa horizontal overflow di 390px','Pahami manipulasi DOM, event, dan fetch API di JavaScript','Gunakan branch, commit, dan pull request di GitHub'],project:'Aplikasi web kecil interaktif dengan penyimpanan lokal yang rapi.'},
    {hours:'26 jam',desc:'Hubungkan aplikasi ke REST API, database relasional, autentikasi, dan validasi input.',tasks:['Rancang skema tabel database dengan relasi dan validasi','Implementasikan CRUD lengkap dengan penanganan error','Terapkan autentikasi dan proteksi akses data (RLS/API guard)'],project:'Aplikasi web CRUD terhubung database dengan login pengguna.'},
    {hours:'24 jam',desc:'Bangun proyek nyata dari nol sampai deployment publik dengan README teknis yang jelas.',tasks:['Tulis README berisi arsitektur, cara pasang, dan demo','Tambahkan pengecekan error, empty state, dan aksesibilitas keyboard','Deploy aplikasi agar bisa diuji langsung lewat tautan'],project:'Repositori GitHub terpublikasi dengan tautan demo aktif.'},
    {hours:'10 jam',desc:'Siapkan profil GitHub, CV teknis, dan latihan wawancara coding serta arsitektur.',tasks:['Sematkan 3 repositori terbaik dengan deskripsi singkat','Latih soal struktur data dasar dan debugging kode','Siapkan penjelasan keputusan teknis dari proyek utama'],project:'Profil GitHub dan CV developer siap kirim ke tim engineering.'}
  ],
  mkt:[
    {hours:'16 jam',desc:'Pahami dasar riset audiens, copywriting yang jelas, SEO dasar, dan pemetaan funnel.',tasks:['Tentukan persona audiens dan masalah utamanya','Tulis 3 variasi hook dan CTA yang spesifik tanpa klise','Lakukan riset kata kunci sederhana untuk 1 topik produk'],project:'Rencana konten 2 minggu untuk 1 produk nyata atau UMKM sekitar.'},
    {hours:'22 jam',desc:'Pelajari pengukuran traffic, konversi kampanye, dan eksperimen materi kreatif (A/B test).',tasks:['Baca metrik CTR, bounce rate, dan conversion rate','Rancang 2 variasi iklan atau halaman arahan untuk diuji','Susun laporan mingguan metrik yang mudah dipahami'],project:'Simulasi rencana kampanye berbayar lengkap dengan target KPI.'},
    {hours:'18 jam',desc:'Jalankan kampanye konten nyata atau proyek UMKM, lalu ukur hasilnya dengan jujur.',tasks:['Publikasikan rangkaian konten atau audit kanal digital','Catat perubahan jangkauan, klik, atau prospek yang masuk','Evaluasi apa yang berhasil dan perbaikan iterasi berikutnya'],project:'Laporan studi kasus kampanye dengan metrik sebelum dan sesudah.'},
    {hours:'10 jam',desc:'Kemas studi kasus pertumbuhan dalam portofolio dan siapkan wawancara tim marketing.',tasks:['Tampilkan hasil kampanye dalam format masalah-aksi-angka','Siapkan jawaban wawancara seputar efisiensi anggaran dan audiens','Periksa ulang contoh tulisan dan portofolio tautan aktif'],project:'Dek portofolio 2 studi kasus pemasaran digital siap presentasi.'}
  ]
};

const C=[
  {id:'data',n:'Data Analyst',i:'chart-column',d:'Mengubah data menjadi insight untuk membantu pengambilan keputusan.',v:[.6,.05,.25,.1],sk:['SQL','Visualisasi Data','Python','Berpikir Analitis'],s:[['Dasar Data','SQL,Excel,Statistika dasar'],['Kuasai Tools Analisis','Python,Power BI,Tableau'],['Portofolio Data','Studi kasus,Visualisasi,Storytelling'],['Siap Melamar','CV,LinkedIn,Wawancara']]},
  {id:'uiux',n:'UI/UX Designer',i:'palette',d:'Merancang produk digital yang mudah digunakan dan menyenangkan.',v:[.15,.55,.15,.15],sk:['Figma','Riset Pengguna','Wireframing','Prototyping'],s:[['Dasar Desain','Prinsip UI,Tipografi,Warna'],['Riset dan Wireframe','User research,Wireframe,Figma'],['Portofolio UX','Case study,Prototype,Usability test'],['Siap Melamar','CV,Behance,Wawancara']]},
  {id:'ba',n:'Business Analyst',i:'layers',d:'Menjembatani kebutuhan bisnis dengan proses dan solusi teknologi.',v:[.35,.05,.45,.15],sk:['Analisis Kebutuhan','Excel','SQL','Komunikasi'],s:[['Dasar Bisnis dan Data','Excel,SQL dasar,Proses bisnis'],['Analisis Kebutuhan','BRD,User story,Diagram alur'],['Studi Kasus','Presentasi,Stakeholder,Dokumentasi'],['Siap Melamar','CV,LinkedIn,Wawancara']]},
  {id:'pm',n:'Product Manager',i:'compass',d:'Menghubungkan kebutuhan pengguna, tujuan bisnis, dan tim produk.',v:[.2,.2,.4,.2],sk:['Product Thinking','Prioritisasi','Metrik Produk','Kepemimpinan'],s:[['Dasar Produk','Product thinking,User research,Metrik'],['Prioritas dan Roadmap','Roadmap,Prioritisasi,Agile'],['Proyek Produk','PRD,Studi kasus,Eksperimen'],['Siap Melamar','CV,Portofolio,Wawancara']]},
  {id:'dev',n:'Software Developer',i:'code-xml',d:'Membangun aplikasi dan sistem yang menyelesaikan masalah nyata.',v:[.5,.25,.2,.05],sk:['Pemrograman','Git','API','Database'],s:[['Dasar Pemrograman','Logika,Git,HTML/CSS/JS'],['Framework dan Database','JavaScript,API,Database'],['Proyek Nyata','Aplikasi web,GitHub,Deployment'],['Siap Melamar','CV,GitHub,Coding test']]},
  {id:'mkt',n:'Digital Marketer',i:'megaphone',d:'Menjangkau dan melibatkan audiens lewat konten dan kampanye digital.',v:[.1,.35,.25,.3],sk:['SEO','Copywriting','Analitik','Media Sosial'],s:[['Dasar Pemasaran Digital','SEO,Media sosial,Copywriting'],['Analitik dan Iklan','Google Analytics,Meta Ads,A/B test'],['Kampanye Nyata','Konten,Kampanye,Laporan hasil'],['Siap Melamar','CV,Portofolio,Wawancara']]}
];

const CV_ITEMS=[
  {id:'cv-summary',title:'Ringkasan profil singkat (2–3 kalimat)',desc:'Menyebut peran yang dituju, bekal utama, dan proyek atau pengalaman relevan.'},
  {id:'cv-metrics',title:'Pengalaman ditulis dengan aksi dan hasil terukur',desc:'Menjelaskan apa yang dikerjakan, alat yang dipakai, dan dampak konkret (angka/waktu).'},
  {id:'cv-skills',title:'Daftar skill selaras dengan posisi yang dilamar',desc:'Memilih keterampilan inti yang benar-benar dikuasai, bukan daftar terlalu panjang.'},
  {id:'cv-portfolio',title:'Tautan portofolio atau GitHub/Behance dapat dibuka publik',desc:'Semua tautan proyek sudah diuji dan tidak terkunci akses privat.'},
  {id:'cv-projects',title:'Minimal 2 proyek tuntas tercantum dengan peran yang jelas',desc:'Menjelaskan masalah yang diselesaikan dan kontribusi pribadimu.'},
  {id:'cv-layout',title:'Format rapi 1–2 halaman, PDF, dan bebas salah ketik',desc:'Tata letak konsisten, mudah dibaca rekruter dalam 15 detik, dan diberi nama file jelas.'},
  {id:'cv-contact',title:'Kontak aktif dan profil LinkedIn diperbarui',desc:'Email profesional, kota domisili, dan profil LinkedIn konsisten dengan isi CV.'},
  {id:'cv-tailor',title:'CV disesuaikan dengan syarat lowongan target',desc:'Menyoroti pengalaman dan kata kunci yang paling relevan dengan deskripsi kerja.'}
];

const INTERVIEW_BANK={
  data:[
    {id:'int-data-1',q:'Ceritakan saat kamu menemukan anomali atau data yang kotor, lalu bagaimana kamu membersihkannya hingga siap dianalisis.',hint:'Jelaskan konteks dataset, teknik pemeriksaan (duplikat/null/outlier), keputusan pembersihan, dan dampak ke hasil analisis.',rubric:'Pewawancara mencari ketelitian, alasan di balik penghapusan/imputasi data, serta kesadaran atas bias yang mungkin timbul.'},
    {id:'int-data-2',q:'Bagaimana cara kamu menjelaskan temuan analisis yang kompleks kepada pemangku kepentingan non-teknis?',hint:'Gunakan satu contoh laporan atau presentasi; fokus pada bagaimana kamu memilih metrik inti dan visual yang paling mudah dipahami.',rubric:'Dinilai dari kemampuan menyaring noise menjadi rekomendasi aksi bisnis, bukan sekadar membacakan angka.'},
    {id:'int-data-3',q:'Pernahkah hasil analisismu bertentangan dengan asumsi awal tim? Apa yang kamu lakukan?',hint:'Tunjukkan bagaimana kamu memverifikasi ulang kueri/data dan menyampaikan temuan secara objektif.',rubric:'Menilai integritas data, ketenangan saat berbeda pendapat, dan kejelasan bukti pendukung.'},
    {id:'int-data-4',q:'Jika diminta menurunkan angka pembatalan pengguna dalam 2 minggu, data apa yang pertama kali kamu periksa?',hint:'Uraikan langkah mulai dari definisi metrik, segmentasi corong (funnel), hingga hipotesis yang bisa diuji cepat.',rubric:'Mengukur struktur berpikir analitis dan prioritisasi metrik yang berdampak.'}
  ],
  uiux:[
    {id:'int-uiux-1',q:'Ceritakan satu keputusan desain yang harus kamu ubah setelah melihat reaksi pengguna saat pengujian.',hint:'Jelaskan tujuan layar awal, temuan kebingungan pengguna, perubahan antarmuka, dan hasil uji ulang.',rubric:'Menilai empati, keterbukaan terhadap umpan balik, dan kemampuan membedakan asumsi dari bukti.'},
    {id:'int-uiux-2',q:'Bagaimana kamu menyeimbangkan kebutuhan pengguna yang ideal dengan keterbatasan waktu pengembangan tim engineering?',hint:'Berikan contoh negosiasi ruang lingkup MVP tanpa mengorbankan alur inti pengguna.',rubric:'Pewawancara ingin melihat kolaborasi pragmatis lintas fungsi dan pemahaman prioritas produk.'},
    {id:'int-uiux-3',q:'Bagaimana prosesmu memastikan desain tetap aksesibel bagi pengguna mobile maupun pengguna keyboard?',hint:'Bahas kontras warna, ukuran area sentuh minimal 44px, urutan tab, dan konsistensi label.',rubric:'Menunjukkan kepedulian terhadap inklusivitas dan kesiapan desain untuk implementasi nyata.'},
    {id:'int-uiux-4',q:'Pilih satu produk digital yang sering kamu pakai dan jelaskan 1 masalah alur yang ingin kamu perbaiki beserta alasannya.',hint:'Sebutkan konteks pengguna, langkah yang menghambat, usulan perbaikan, dan cara mengukur keberhasilannya.',rubric:'Mengukur ketajaman observasi produk dan kejelasan berpikir sistematis.'}
  ],
  ba:[
    {id:'int-ba-1',q:'Ceritakan pengalamanmu menerjemahkan keluhan bisnis yang masih samar menjadi kebutuhan sistem yang jelas dan terukur.',hint:'Uraikan pertanyaan klarifikasi yang kamu ajukan, dokumentasi (BRD/user story), dan hasil implementasinya.',rubric:'Menilai kemampuan menggali akar masalah (root cause) sebelum melompat ke solusi.'},
    {id:'int-ba-2',q:'Bagaimana kamu menangani dua divisi yang memiliki permintaan fitur saling bertentangan?',hint:'Jelaskan cara memetakan dampak bisnis tiap pihak, menyusun kriteria objektif, dan mencapai kesepakatan.',rubric:'Menguji keterampilan fasilitasi pemangku kepentingan dan komunikasi netral berbasis data.'},
    {id:'int-ba-3',q:'Bagaimana kamu memastikan dokumen kebutuhan yang kamu buat tidak disalahpahami tim developer maupun QA?',hint:'Bahas penggunaan diagram alur, contoh skenario edge case, dan acceptance criteria yang spesifik.',rubric:'Menunjukkan ketelitian spesifikasi dan kemampuan menjembatani bahasa bisnis ke teknis.'},
    {id:'int-ba-4',q:'Bagaimana kamu mengevaluasi apakah sebuah perubahan proses atau fitur baru benar-benar berhasil setelah dirilis?',hint:'Sebutkan metrik sebelum-sesudah, cara mengumpulkan umpan balik operasional, dan tindak lanjutnya.',rubric:'Mengukur orientasi pada hasil bisnis nyata, bukan sekadar selesainya dokumen.'}
  ],
  pm:[
    {id:'int-pm-1',q:'Ceritakan bagaimana kamu memprioritaskan beberapa fitur penting ketika sumber daya tim sangat terbatas.',hint:'Jelaskan konteks masalah, kerangka penilaian (misalnya RICE/dampak vs usaha), fitur yang ditunda, dan alasannya.',rubric:'Pewawancara menilai ketegasan membuat trade-off dan keberanian berkata tidak dengan data.'},
    {id:'int-pm-2',q:'Ceritakan peluncuran fitur atau proyek yang hasilnya di bawah target. Apa pelajaran yang kamu terapkan setelahnya?',hint:'Fokus pada metrik yang meleset, investigasi penyebabnya, keputusan iterasi atau penghentian, dan perbaikan proses.',rubric:'Mengukur akuntabilitas, kejujuran terhadap kegagalan, dan kecepatan belajar.'},
    {id:'int-pm-3',q:'Bagaimana kamu menyelaraskan tim desain, engineering, dan bisnis agar bergerak menuju target produk yang sama?',hint:'Berikan contoh cara kamu merumuskan konteks masalah dan metrik keberhasilan sebelum diskusi solusi teknis.',rubric:'Menilai kepemimpinan kolaboratif tanpa mengandalkan otoritas struktural.'},
    {id:'int-pm-4',q:'Jika metrik penggunaan harian sebuah fitur tiba-tiba turun 20%, langkah investigasi apa yang kamu lakukan?',hint:'Periksa potensi bug/rilis terbaru, perubahan trafik per segmen, dan umpan balik pengguna sebelum menarik kesimpulan.',rubric:'Menguji struktur pemecahan masalah produk di bawah tekanan.'}
  ],
  dev:[
    {id:'int-dev-1',q:'Ceritakan bug paling menantang yang pernah kamu temukan dan bagaimana prosesmu melacak akar penyebabnya.',hint:'Jelaskan gejala error, cara mereproduksi masalah, alat debugging yang dipakai, perbaikan, dan pencegahan ke depan.',rubric:'Menilai ketenangan debugging sistematis, bukan sekadar menebak-nebak kode.'},
    {id:'int-dev-2',q:'Ceritakan kompromi teknis (trade-off) yang pernah kamu ambil demi menjaga kode tetap rapi atau tepat waktu.',hint:'Bahas opsi yang dipertimbangkan, alasan memilih pendekatan tersebut, dan dampak jangka panjangnya.',rubric:'Menunjukkan kematangan arsitektur dan kesadaran akan technical debt.'},
    {id:'int-dev-3',q:'Bagaimana cara kamu memastikan perubahan kode baru tidak merusak fitur yang sudah berjalan?',hint:'Sebutkan kebiasaan pengujian manual/otomatis, validasi edge case, code review, dan pengecekan log/konsol.',rubric:'Mengukur disiplin kualitas perangkat lunak sebelum rilis.'},
    {id:'int-dev-4',q:'Bagaimana kamu menjelaskan keputusan teknis kepada rekan non-teknis atau anggota tim yang lebih baru?',hint:'Gunakan satu contoh nyata di mana analogi sederhana atau dokumentasi membantu tim mengambil keputusan cepat.',rubric:'Menilai kejelasan komunikasi teknis dan sikap kolaboratif di tim.'}
  ],
  mkt:[
    {id:'int-mkt-1',q:'Ceritakan kampanye atau konten yang hasilnya melampaui ekspektasi, atau justru gagal, dan apa yang kamu ubah dari datanya.',hint:'Sebutkan target audiens, kanal, metrik utama (CTR/konversi), eksperimen perbaikan, dan hasilnya.',rubric:'Menilai pola pikir eksperimental berbasis data, bukan sekadar mengejar angka vanity.'},
    {id:'int-mkt-2',q:'Bagaimana cara kamu meriset apa yang sebenarnya dipedulikan audiens sebelum menulis materi kampanye?',hint:'Jelaskan sumber riset (wawancara, komentar pelanggan, data pencarian) dan bagaimana temuan itu membentuk pesan utama.',rubric:'Menunjukkan pemahaman mendalam terhadap pelanggan di balik copywriting.'},
    {id:'int-mkt-3',q:'Dengan anggaran promosi terbatas, bagaimana kamu memilih kanal dan format konten yang paling efisien?',hint:'Uraikan cara membandingkan biaya akuisisi, intensi audiens tiap kanal, dan rencana uji coba kecil lebih dulu.',rubric:'Menguji ketajaman alokasi anggaran dan prioritisasi kanal.'},
    {id:'int-mkt-4',q:'Bagaimana kamu membuktikan bahwa aktivitas konten atau media sosial berkontribusi pada tujuan bisnis nyata?',hint:'Hubungkan metrik kesadaran ke langkah berikutnya seperti klik halaman tujuan, pendaftaran, atau prospek masuk.',rubric:'Menilai pemahaman funnel penuh dari impresi hingga konversi.'}
  ]
};

const A=[
  {id:'a1',tag:'Persiapan Karier',t:'Cara Mengenali Kekuatan Diri',s:'Refleksikan aktivitas yang membuatmu bersemangat dan pengalaman yang membentukmu.',b:['Mulailah dengan mencatat tiga aktivitas dalam sebulan terakhir yang membuatmu lupa waktu. Pola di antara ketiganya sering menunjukkan minat yang sesungguhnya.','Tanyakan pada dua atau tiga orang terdekat: hal apa yang biasanya mereka minta bantuannya darimu? Pandangan luar sering menangkap kekuatan yang kamu anggap biasa.','Terakhir, uji dugaanmu lewat proyek kecil. Kekuatan baru terasa nyata setelah dipraktikkan, bukan hanya dipikirkan.']},
  {id:'a2',tag:'Skill Masa Depan',t:'Belajar Skill Secara Bertahap',s:'Pilih satu keterampilan inti, praktikkan lewat proyek kecil, lalu dokumentasikan.',b:['Memilih terlalu banyak skill sekaligus membuat progres terasa lambat. Pilih satu skill inti yang paling dekat dengan targetmu.','Pecah menjadi target mingguan yang kecil, misalnya menyelesaikan satu latihan atau satu bab. Konsistensi lebih penting daripada durasi panjang yang jarang.','Dokumentasikan hasilnya di GitHub, Notion, atau blog. Dokumentasi menjadi bahan portofolio sekaligus pengingat seberapa jauh kamu sudah melangkah.']},
  {id:'a3',tag:'CV dan Wawancara',t:'Tampilkan Pengalaman dengan Jelas',s:'Gunakan contoh konkret untuk menjelaskan kontribusi dan cara menyelesaikan masalah.',b:['Tulis pengalaman dengan pola: tindakan yang kamu lakukan, alat yang dipakai, dan hasil yang bisa diukur. Contoh: "Merapikan data 5.000 baris sehingga laporan selesai 2 hari lebih cepat".','Untuk wawancara, siapkan tiga cerita singkat: saat memecahkan masalah, bekerja dalam tim, dan belajar dari kegagalan. Gunakan urutan situasi, tindakan, hasil.','Sesuaikan CV dengan lowongan. Soroti skill yang diminta dan buang hal yang tidak relevan agar CV tetap satu halaman.']},
  {id:'a4',tag:'Portofolio',t:'Membangun Portofolio dari Nol',s:'Tidak perlu pengalaman kerja untuk punya portofolio yang meyakinkan.',b:['Mulailah dari masalah nyata di sekitarmu, misalnya data kampus, aplikasi yang kamu pakai sehari-hari, atau UMKM teman.','Ceritakan prosesnya: apa pertanyaannya, bagaimana kamu menjawabnya, apa temuannya, dan apa keterbatasannya. Rekruter menilai cara berpikirmu.','Dua sampai tiga proyek yang dikerjakan tuntas lebih berharga daripada sepuluh proyek yang setengah jalan.']},
  {id:'a5',tag:'Belajar dari Tokoh',t:'Steve Jobs: Temukan Pekerjaan yang Kamu Pedulikan',s:'Dari pidato wisuda Stanford 2005: pengalaman yang tampak tidak berhubungan bisa memberi bekal baru, dan pekerjaan lebih mudah dijalani saat terasa bermakna.',b:['Dalam ceritanya, kelas kaligrafi yang diikuti setelah keluar dari kuliah kemudian memengaruhi tipografi komputer Macintosh. Pelajarannya: rasa ingin tahu dapat memberi manfaat yang baru terlihat belakangan.','Ia juga menceritakan masa sulit setelah meninggalkan Apple dan bagaimana berkarya di NeXT dan Pixar membawanya ke babak baru. Perubahan arah bukan selalu akhir dari perjalanan profesional.','Latihan: pilih satu hal yang kamu pelajari di luar jurusan atau pekerjaan. Buat eksperimen kecil untuk menghubungkannya dengan bidang karier yang kamu minati.'],source:'https://news.stanford.edu/stories/2005/06/youve-got-find-love-jobs-says',sourceLabel:'Pidato Steve Jobs di Stanford (2005)'},
  {id:'a6',tag:'Belajar dari Tokoh',t:'Oprah Winfrey: Belajar dari Kegagalan dan Bergerak Lagi',s:'Dalam pidato wisuda Harvard 2013, Oprah berbagi cara memaknai masa sulit dan menemukan langkah berikutnya.',b:['Oprah mengisahkan tantangan awal jaringan televisinya dan mengingatkan bahwa kemunduran dapat menjadi kesempatan untuk mengubah arah. Ia tidak menyarankan mengabaikan rasa kecewa, tetapi memberi ruang untuk memprosesnya sebelum melangkah.','Ia mengajak lulusan mencari pelajaran dari kesalahan lalu menentukan tindakan berikutnya yang bisa dilakukan. Pendekatan ini berguna saat rencana karier tidak berjalan sesuai harapan.','Latihan: tulis satu hal yang tidak berhasil, apa yang bisa dipelajari, dan satu langkah kecil yang masih berada dalam kendalimu.'],source:'https://news.harvard.edu/gazette/story/2013/05/winfreys-commencement-address/',sourceLabel:'Pidato Oprah Winfrey di Harvard (2013)'},
  {id:'a7',tag:'Belajar dari Tokoh',t:'J.K. Rowling: Kegagalan Bukan Seluruh Identitasmu',s:'Penulis Harry Potter membahas kegagalan, daya tahan, dan empati dalam pidato wisuda Harvard 2008.',b:['Rowling bercerita bahwa pengalaman hidup yang sulit membantunya mengenali kemampuan untuk bertahan dan hubungan yang penting baginya. Refleksi atas kegagalan dapat memberi informasi, meski pengalaman itu tetap berat.','Ia juga menekankan pentingnya imajinasi untuk memahami pengalaman orang lain. Di dunia kerja, empati dapat membantu kita bekerja lebih baik dengan rekan dan pengguna yang latar belakangnya berbeda.','Latihan: setelah proyek yang mengecewakan, catat apa yang berada dalam kendalimu, skill apa yang berkembang, dan siapa yang terdampak oleh keputusanmu.'],source:'https://news.harvard.edu/gazette/story/2008/06/text-of-j-k-rowling-speech/',sourceLabel:'Pidato J.K. Rowling di Harvard (2008)'},
  {id:'a8',tag:'Belajar dari Tokoh',t:'William McRaven: Bangun Kebiasaan Kecil dan Konsisten',s:'Dalam pidato wisuda University of Texas 2014, laksamana William McRaven memakai pelajaran dari pelatihan untuk berbicara tentang disiplin dan ketangguhan.',b:['McRaven menyampaikan bahwa tindakan kecil yang dilakukan dengan baik dapat menjadi fondasi untuk menghadapi tugas yang lebih besar. Dalam konteks karier, kebiasaan sederhana seperti menyelesaikan latihan, meminta umpan balik, dan menepati komitmen membangun kepercayaan.','Ia juga mendorong lulusan untuk tidak menyerah ketika menghadapi kegagalan. Ketangguhan bukan berarti semua hal mudah, melainkan kembali mencoba dengan belajar dari pengalaman.','Latihan: tentukan satu kebiasaan 15 menit per hari yang mendukung skill atau tujuan kariermu, lalu catat konsistensinya selama seminggu.'],source:'https://news.utexas.edu/2014/05/16/mcraven-urges-graduates-to-find-courage-to-change-the-world/',sourceLabel:'Pidato William McRaven di UT Austin (2014)'},
  {id:'a9',tag:'Belajar dari Tokoh',t:'Melinda French Gates: Sisakan Ruang untuk Mengubah Arah',s:'Dalam pidato wisuda Stanford 2024, Melinda French Gates mendorong lulusan agar terbuka pada kemungkinan dan mau mendengarkan.',b:['Ia bercerita bahwa percakapan dengan perempuan yang ditemuinya saat perjalanan kerja mengubah fokusnya dalam filantropi. Rencana awal tetap penting, tetapi pengalaman baru dapat menunjukkan kebutuhan yang sebelumnya luput.','Mendengarkan orang yang terdampak oleh pekerjaan membantu kita menguji asumsi. Ini berguna untuk memilih proyek, memahami pengguna, maupun menentukan bidang yang ingin ditekuni.','Latihan: sebelum menetapkan solusi, wawancarai dua orang yang menghadapi masalah tersebut. Catat hal yang mengejutkanmu dan apakah itu mengubah rencanamu.'],source:'https://news.stanford.edu/stories/2024/06/mfg-commencement-address',sourceLabel:'Pidato Melinda French Gates di Stanford (2024)'},
  {id:'a10',tag:'Karier & Keseimbangan',t:'John McEnroe: Ukur Kemajuan untuk Jangka Panjang',s:'Dalam pidato wisuda Stanford 2023, petenis John McEnroe membahas kerja tim, perkembangan diri, dan keseimbangan hidup.',b:['McEnroe menceritakan bahwa kesempatan menjadi bagian dari tim memberinya pengalaman yang tidak ia dapatkan saat hanya mengejar keberhasilan pribadi. Kolaborasi juga merupakan bagian penting dari perkembangan karier.','Ia mengajak lulusan menilai apakah mereka terus berkembang sebagai pribadi dan apakah pekerjaan membawa kebahagiaan bagi diri sendiri serta orang sekitar. Karier penting, tetapi jangan sampai seluruh hidup hanya menjadi perjalanan menuju pekerjaan.','Latihan: definisikan tiga ukuran sukses selain jabatan dan gaji, misalnya skill baru, hubungan kerja yang sehat, atau waktu untuk keluarga dan kesehatan.'],source:'https://news.stanford.edu/stories/2023/06/john-mcenroe-tells-graduates-play-long-game-take-best-shot',sourceLabel:'Pidato John McEnroe di Stanford (2023)'}
];

const MORE_ARTICLES=[
  {id:'a11',tag:'Belajar Efektif',t:'Buat Rencana Belajar 30 Hari yang Realistis',s:'Pecah target besar menjadi rutinitas kecil yang bisa kamu jalankan di sela kuliah atau kerja.',author:'Tim CareerPath',b:['Tentukan satu hasil akhir yang terlihat, misalnya dashboard sederhana atau satu studi kasus desain. Hasil nyata membuatmu tahu kapan target selesai.','Atur empat sesi belajar singkat tiap minggu. Sisakan satu hari untuk mengulang materi dan satu hari untuk istirahat.','Setiap akhir pekan, tulis apa yang sudah jadi dan apa yang menghambat. Sesuaikan rencana minggu berikutnya tanpa menganggap perubahan jadwal sebagai kegagalan.']},
  {id:'a12',tag:'CV dan Wawancara',t:'CV Fresh Graduate Tanpa Pengalaman Kerja',s:'Tampilkan proyek, organisasi, dan kontribusi yang menunjukkan kemampuanmu.',author:'Tim CareerPath',b:['Letakkan ringkasan singkat dan skill relevan di bagian atas. Hindari klaim umum; dukung dengan contoh yang pernah kamu kerjakan.','Proyek kuliah, organisasi, magang, dan kegiatan sukarela bisa masuk jika kamu menjelaskan peran dan hasilnya.','Sesuaikan urutan pengalaman dan kata kunci dengan posisi yang dilamar. Periksa ejaan dan simpan sebagai PDF sebelum mengirim.']},
  {id:'a13',tag:'Portofolio',t:'Cara Menulis Studi Kasus Portofolio',s:'Ceritakan masalah, proses, keputusan, dan hasil agar orang lain bisa memahami cara berpikirmu.',author:'Tim CareerPath',b:['Jelaskan konteks singkat dan siapa yang mengalami masalah. Jangan mulai dengan daftar tools.','Tunjukkan keputusan penting dan alasan di baliknya. Sertakan sketsa, query, metrik, atau versi sebelum-sesudah yang memang kamu buat.','Akhiri dengan hasil dan keterbatasan proyek. Kejujuran tentang hal yang belum sempat diuji justru membuat studi kasus lebih kuat.']},
  {id:'a14',tag:'Wawancara',t:'Latihan Wawancara dengan Metode STAR',s:'Susun jawaban dari situasi, tugas, tindakan, hingga hasil yang bisa dipahami.',author:'Tim CareerPath',b:['Pilih pengalaman nyata yang relevan dengan kompetensi lowongan. Pengalaman kampus dan proyek pribadi juga dapat dipakai.','Jelaskan situasi dan tanggung jawabmu secara ringkas, lalu beri porsi terbesar pada tindakan yang kamu ambil.','Sebutkan hasilnya secara spesifik, termasuk hal yang kamu pelajari. Latih beberapa cerita, tetapi jangan menghafal jawaban kata demi kata.']},
  {id:'a15',tag:'Karier Data',t:'Proyek Data Pertama: Mulai dari Pertanyaan',s:'Belajar analisis data dengan mengubah rasa ingin tahu menjadi pertanyaan yang dapat dijawab.',author:'Tim CareerPath',b:['Pilih data publik dengan konteks yang kamu pahami. Mulailah dengan satu pertanyaan yang bisa dijawab menggunakan kolom yang tersedia.','Periksa kualitas data, jelaskan pembersihan yang dilakukan, lalu gunakan visualisasi yang membantu menjawab pertanyaan.','Tulis temuan, batasan, dan langkah lanjutan. Hindari menyimpulkan sebab-akibat jika datanya hanya menunjukkan hubungan.']},
  {id:'a16',tag:'Karier Desain',t:'Riset Pengguna Sederhana untuk Pemula',s:'Dapatkan masukan awal sebelum membuat solusi digital.',author:'Tim CareerPath',b:['Mulailah dengan tujuan riset yang sempit, seperti mengetahui bagian mana dari alur pendaftaran yang membingungkan.','Ajak beberapa orang yang sesuai dengan konteks produk untuk mencoba tugas sederhana. Minta mereka bercerita sambil mengerjakan, tanpa mengarahkan jawabannya.','Catat pola yang muncul, bedakan pengamatan dari asumsi, lalu buat prototipe kecil untuk diuji kembali.']},
  {id:'a17',tag:'Produktivitas',t:'Kelola Waktu Saat Belajar Sambil Bekerja',s:'Pilih prioritas mingguan dan lindungi waktu fokus tanpa memenuhi setiap jam.',author:'Tim CareerPath',b:['Tuliskan komitmen yang tidak bisa dipindah dan pilih maksimal tiga hasil penting untuk minggu ini.','Gunakan sesi fokus singkat sesuai energi dan jadwalmu. Matikan gangguan yang tidak diperlukan selama sesi itu.','Sisakan jeda dan waktu cadangan. Jadwal yang memberi ruang perubahan lebih mudah dipertahankan daripada rencana penuh tanpa istirahat.']},
  {id:'a18',tag:'Karier Digital',t:'Bangun Jejak Profesional di LinkedIn',s:'Rapikan profil agar orang mudah memahami bidang dan pekerjaan yang kamu minati.',author:'Tim CareerPath',b:['Gunakan judul yang menjelaskan bidang serta minatmu. Bagian ringkasan sebaiknya menyebut kemampuan yang sedang dibangun dan jenis peluang yang dicari.','Tambahkan proyek dengan deskripsi kontribusi, tools, dan hasil. Tautkan portofolio yang bisa dibuka.','Jaga informasi tetap akurat dan bagikan pembelajaran yang memang kamu pahami. Koneksi yang relevan lebih berarti daripada sekadar mengejar jumlah.']}
];

const CERTS=[
  {id:'c-data-google',title:'Google Data Analytics Professional Certificate',car:'data',cost:'paid',provider:'Google / Coursera',desc:'Kurikulum analisis data, spreadsheet, SQL, visualisasi, dan studi kasus.',url:'https://www.coursera.org/professional-certificates/google-data-analytics'},
  {id:'c-data-pl300',title:'Power BI Data Analyst Associate (PL-300)',car:'data',cost:'paid',provider:'Microsoft',desc:'Sertifikasi analisis dan visualisasi data dengan Power BI; ujian berbayar.',url:'https://learn.microsoft.com/credentials/certifications/data-analyst-associate/'},
  {id:'c-ui-google',title:'Google UX Design Professional Certificate',car:'uiux',cost:'paid',provider:'Google / Coursera',desc:'Dasar riset UX, wireframe, prototipe, pengujian, dan portofolio.',url:'https://www.coursera.org/professional-certificates/google-ux-design'},
  {id:'c-ui-adobe',title:'Adobe Certified Professional',car:'uiux',cost:'paid',provider:'Adobe',desc:'Sertifikasi keterampilan aplikasi kreatif Adobe; biaya ujian dapat berbeda per lokasi.',url:'https://certifiedprofessional.adobe.com/'},
  {id:'c-ba-pl300',title:'Power BI Data Analyst Associate (PL-300)',car:'ba',cost:'paid',provider:'Microsoft',desc:'Berguna untuk analisis kebutuhan bisnis dan penyajian insight berbasis data.',url:'https://learn.microsoft.com/credentials/certifications/data-analyst-associate/'},
  {id:'c-ba-hubspot',title:'HubSpot Inbound Certification',car:'ba',cost:'free',provider:'HubSpot Academy',desc:'Sertifikasi gratis tentang pendekatan inbound, pelanggan, dan proses bisnis.',url:'https://academy.hubspot.com/courses/inbound-marketing'},
  {id:'c-pm-google',title:'Google Project Management Professional Certificate',car:'pm',cost:'paid',provider:'Google / Coursera',desc:'Dasar manajemen proyek, perencanaan, komunikasi, dan praktik Agile.',url:'https://www.coursera.org/professional-certificates/google-project-management'},
  {id:'c-pm-scrum',title:'Professional Scrum Master I (PSM I)',car:'pm',cost:'paid',provider:'Scrum.org',desc:'Sertifikasi Scrum Master dengan asesmen online berbayar.',url:'https://www.scrum.org/assessments/professional-scrum-master-i-certification'},
  {id:'c-dev-fcc',title:'freeCodeCamp Developer Certifications',car:'dev',cost:'free',provider:'freeCodeCamp',desc:'Sertifikasi gratis berbasis kurikulum dan proyek pemrograman.',url:'https://www.freecodecamp.org/learn/'},
  {id:'c-dev-aws',title:'AWS Certified Developer – Associate',car:'dev',cost:'paid',provider:'Amazon Web Services',desc:'Sertifikasi pengembangan aplikasi di AWS; ujian Associate berbayar.',url:'https://aws.amazon.com/certification/certified-developer-associate/'},
  {id:'c-mkt-hubspot',title:'HubSpot Digital Marketing Certification',car:'mkt',cost:'free',provider:'HubSpot Academy',desc:'Sertifikasi gratis tentang strategi pemasaran digital, konten, dan kanal.',url:'https://academy.hubspot.com/courses/digital-marketing'},
  {id:'c-mkt-google',title:'Google Ads Certifications',car:'mkt',cost:'free',provider:'Google Skillshop',desc:'Sertifikasi Google Ads dapat dipelajari dan diambil melalui Skillshop.',url:'https://skillshop.withgoogle.com/'}
];

const DEFAULT_SITE_CONFIG={
  danaNumber:'081228515708',
  premiumPrice:19000,
  premiumDurationDays:30,
  institutionPriceLabel:'Rp5.000–Rp10.000',
  maintenanceBanner:'',
  featureFlags:{
    assessment:true,
    roadmap:true,
    portfolio:true,
    interview:true,
    jobs:true,
    articles:true,
    certificates:true,
    premiumPaywall:true
  }
};

const SITE_CONFIG_KEY='careerpath_site_config_v1',CMS_LOCAL_KEY='careerpath_admin_cms_v1';
let siteConfig=loadLocalSiteConfig();

function loadLocalSiteConfig(){
  try{
    const raw=localStorage.getItem(SITE_CONFIG_KEY);
    if(!raw)return structuredCloneSafe(DEFAULT_SITE_CONFIG);
    const parsed=JSON.parse(raw);
    return{
      ...DEFAULT_SITE_CONFIG,
      ...parsed,
      featureFlags:{...DEFAULT_SITE_CONFIG.featureFlags,...(parsed.featureFlags||{})}
    };
  }catch{
    return structuredCloneSafe(DEFAULT_SITE_CONFIG);
  }
}

function structuredCloneSafe(obj){
  return JSON.parse(JSON.stringify(obj));
}

function saveLocalSiteConfig(){
  try{localStorage.setItem(SITE_CONFIG_KEY,JSON.stringify(siteConfig))}catch{}
}

function applySiteConfigToUI(){
  const banner=$('#siteBanner');
  if(banner){
    const text=String(siteConfig.maintenanceBanner||'').trim();
    banner.textContent=text;
    banner.hidden=!text;
  }
  const flags=siteConfig.featureFlags||DEFAULT_SITE_CONFIG.featureFlags;
  ['assessment','roadmap','portfolio','interview','jobs','articles','certificates'].forEach(key=>{
    const enabled=flags[key]!==false;
    $$(`.side-nav [data-page="${key}"], .topnav [data-page="${key}"]`).forEach(el=>{
      el.hidden=!enabled&&!S.isAdmin;
    });
    const featCard=$(`#page-features [data-page="${key}"]`)?.closest('.feature-item,.feature-highlight');
    if(featCard)featCard.hidden=!enabled&&!S.isAdmin;
  });
}

let publishedContent={career:[],job:[],certificate:[],article:[],interview:[]};
const staticInterviewFlat=Object.entries(INTERVIEW_BANK).flatMap(([car,list])=>list.map(item=>({...item,car})));
const staticContent={
  career:C,
  job:[],
  certificate:CERTS,
  article:[...A,...MORE_ARTICLES],
  interview:staticInterviewFlat
};

function loadLocalCmsRows(){
  try{
    const raw=localStorage.getItem(CMS_LOCAL_KEY);
    const arr=raw?JSON.parse(raw):[];
    return Array.isArray(arr)?arr:[];
  }catch{return[]}
}

function saveLocalCmsRows(rows){
  try{localStorage.setItem(CMS_LOCAL_KEY,JSON.stringify(rows))}catch{}
}

function setPublishedFromRows(rows){
  publishedContent={career:[],job:[],certificate:[],article:[],interview:[]};
  (rows||[]).forEach(row=>{
    if(publishedContent[row.kind])publishedContent[row.kind].push(row);
  });
}

function contentItems(kind,{includeInactive=false}={}){
  const base=staticContent[kind]||[];
  const remote=publishedContent[kind]||[];
  const byId=new Map(remote.map(row=>[row.id,row]));
  const items=[];
  base.forEach(item=>{
    const override=byId.get(item.id);
    if(override){
      byId.delete(item.id);
      if(includeInactive||override.is_active!==false){
        items.push({...item,...override.payload,id:item.id,is_active:override.is_active!==false,_cmsRow:override,_isSeed:true});
      }
    }else{
      items.push({...item,is_active:true,_isSeed:true});
    }
  });
  for(const row of byId.values()){
    if(includeInactive||row.is_active!==false){
      items.push({...row.payload,id:row.id,is_active:row.is_active!==false,_cmsRow:row,_isSeed:false});
    }
  }
  return items;
}

const getCareers=()=>contentItems('career');
const getCerts=()=>contentItems('certificate');
const getArticles=()=>contentItems('article');
const getInterviewQuestions=careerId=>contentItems('interview').filter(x=>x.car===careerId);

async function refreshPublishedContent(){
  const localRows=loadLocalCmsRows();
  setPublishedFromRows(localRows);
  if(!authClient){applySiteConfigToUI();return{cmsRemote:false,settingsRemote:false}}
  let cmsRemote=false,settingsRemote=false;
  try{
    const{data,error}=await authClient.from('cms_content').select('id,kind,payload,is_active,updated_at').order('updated_at',{ascending:false});
    if(!error&&Array.isArray(data)){
      cmsRemote=true;
      setPublishedFromRows(data);
      saveLocalCmsRows(data);
    }
  }catch{}
  try{
    const{data:cfgRow,error:cfgErr}=await authClient.from('app_settings').select('value').eq('key','platform_config').maybeSingle();
    if(!cfgErr&&cfgRow?.value){
      settingsRemote=true;
      siteConfig={
        ...DEFAULT_SITE_CONFIG,
        ...cfgRow.value,
        featureFlags:{...DEFAULT_SITE_CONFIG.featureFlags,...(cfgRow.value.featureFlags||{})}
      };
      saveLocalSiteConfig();
    }
  }catch{}
  applySiteConfigToUI();
  return{cmsRemote,settingsRemote};
}

const STAT=['Belum','Dilamar','Wawancara','Diterima','Ditolak'];
const toastEl=$('#toast');let tt;
const toast=m=>{toastEl.textContent=m;toastEl.classList.add('show');clearTimeout(tt);tt=setTimeout(()=>toastEl.classList.remove('show'),2800)};
const isPremium=()=>siteConfig.featureFlags.premiumPaywall===false||S.plan==='Premium Mahasiswa';
const done=()=>S.ans.length===Q.length&&S.fin;
const counts=()=>{const c=[0,0,0,0];S.ans.forEach(a=>c[a]++);return c};
const countsRange=(from,to)=>{const c=[0,0,0,0];S.ans.slice(from,to).forEach(a=>c[a]++);return c};
const match=c=>{const n=S.ans.length||1,u=counts().map(x=>x/n);return Math.round(100*(1-.5*(c.v||[.25,.25,.25,.25]).reduce((s,x,i)=>s+Math.abs(x-u[i]),0)))};
const ranked=()=>getCareers().map(c=>({...c,m:done()?match(c):null})).sort((a,b)=>done()?b.m-a.m:0);
const assessmentScores=()=>counts().map(x=>Math.round(100*x/Math.max(Q.length,1)));

function fitReason(c,scores=assessmentScores()){
  const dims=c.v.map((weight,i)=>({name:T[i],weight:Math.round(weight*100),score:scores[i],contribution:weight*scores[i]})).sort((a,b)=>b.contribution-a.contribution).slice(0,2);
  return `Profil ${c.n} paling menekankan ${dims.map(d=>`${d.name} (${d.weight}%)`).join(' dan ')}. Jawabanmu menunjukkan kecenderungan ${dims.map(d=>`${d.name} ${d.score}%`).join(' dan ')}; inilah alasan skor kecocokan ini muncul.`;
}

function radarChart(scores){
  const cx=160,cy=132,r=86,angles=[-90,0,90,180];
  const point=(scale,i)=>{const a=angles[i]*Math.PI/180;return `${(cx+Math.cos(a)*r*scale).toFixed(1)},${(cy+Math.sin(a)*r*scale).toFixed(1)}`};
  const rings=[.25,.5,.75,1].map(s=>`<polygon points="${angles.map((_,i)=>point(s,i)).join(' ')}" fill="none" stroke="#e4e2ea" stroke-width="1"/>`).join('');
  const axes=angles.map((_,i)=>`<line x1="${cx}" y1="${cy}" x2="${point(1,i).split(',')[0]}" y2="${point(1,i).split(',')[1]}" stroke="#e4e2ea"/>`).join('');
  const values=scores.map((v,i)=>point(v/100,i)).join(' ');
  const labels=[
    `<text x="160" y="25" text-anchor="middle">${esc(T[0])} ${scores[0]}%</text>`,
    `<text x="257" y="136" text-anchor="start">${esc(T[1])} ${scores[1]}%</text>`,
    `<text x="160" y="254" text-anchor="middle">${esc(T[2])} ${scores[2]}%</text>`,
    `<text x="63" y="136" text-anchor="end">${esc(T[3])} ${scores[3]}%</text>`
  ].join('');
  return `<svg class="radar-chart" viewBox="0 0 320 270" role="img" aria-label="Grafik radar minat dan kekuatan">${rings}${axes}<polygon class="radar-value" points="${values}" fill="rgba(109,40,217,0.16)" stroke="#6d28d9" stroke-width="2.5" stroke-linejoin="round"/>${scores.map((v,i)=>`<circle cx="${point(v/100,i).split(',')[0]}" cy="${point(v/100,i).split(',')[1]}" r="4" fill="#6d28d9"/>`).join('')}<circle cx="${cx}" cy="${cy}" r="2" fill="#6d28d9"/>${labels}</svg>`;
}

function assessmentInsights(r){
  const scores=assessmentScores();
  return `<section class="section assessment-insights"><div class="card-top"><div><div class="section-kicker">Hasil yang terhubung</div><h2>Profilmu dan arah karier</h2></div><button type="button" class="btn btn-secondary" data-download-report>Unduh laporan PDF</button></div><div class="insight-grid"><article class="card radar-card"><h3>Minat & kekuatan</h3><p class="sub">Gabungan jawaban tentang minat dan pengalaman yang pernah kamu praktikkan.</p>${radarChart(scores)}</article><article class="card"><h3>3 karier teratas</h3>${r.slice(0,3).map((c,i)=>`<div class="top-career"><div class="top-career-title"><span class="step-num">0${i+1}</span><div><b>${esc(c.n)}</b><span class="tag pos" data-count-to="${c.m}">${c.m}% cocok</span></div></div><p>${esc(fitReason(c,scores))}</p><button type="button" class="text-link" data-target-career="${esc(c.id)}">Buat Peta Belajar</button></div>`).join('')}</article></div><p class="item-sub">Kecocokan dihitung dari sebaran jawaban dan bobot profil karier di CareerPath; ini panduan eksplorasi, bukan prediksi keberhasilan kerja.</p></section>`;
}

const goal=()=>{const list=getCareers();return list.find(c=>c.id===S.goal)||(done()?ranked()[0]:list[0])||C[0]};
const JOB_PLATFORMS=[
  ['LinkedIn Jobs','https://www.linkedin.com/jobs/search/?keywords='],
  ['Glints','https://glints.com/id/opportunities/jobs/explore?keyword='],
  ['JobStreet','https://id.jobstreet.com/id/job-search/?keywords=']
];
const allJobs=()=>[
  ...contentItems('job'),
  ...getCareers().flatMap(c=>JOB_PLATFORMS.map((p,i)=>({
    id:`platform_${c.id}_${i}`,
    t:`Pencarian ${c.n}`,
    c:p[0],
    l:'Indonesia',
    ty:'Pencarian langsung',
    car:c.id,
    d:`Pencarian dinamis untuk ${c.n} di ${p[0]}. Daftar, syarat, dan tanggal publikasi ditampilkan oleh platform sumber.`,
    r:[],
    u:`${p[1]}${encodeURIComponent(c.n)}`
  }))),
  ...S.custom
];

const mOf=id=>{const c=getCareers().find(x=>x.id===id);return done()&&c?match(c):null};
const progOf=c=>{const d=S.done[c.id]||[];return d.filter(Boolean).length};
const chips=a=>a.map(x=>`<span>${esc(x)}</span>`).join('');
const bar=(p,key='')=>{
  const pct=Math.max(0,Math.min(100,Number(p)||0));
  const prev=key&&progressCache.has(key)?progressCache.get(key):pct;
  return `<div class="progress"><span ${key?`data-progress-key="${esc(key)}"`:''} data-progress="${pct}" style="width:${prev}%"></span></div>`;
};
const prefersReducedMotion=()=>Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

function animateProgress(root=document){
  root.querySelectorAll('.progress span[data-progress]').forEach(el=>{
    const pct=Math.max(0,Math.min(100,Number(el.dataset.progress)||0));
    const width=`${pct}%`;
    const key=el.dataset.progressKey;
    if(prefersReducedMotion()){
      el.style.width=width;
      if(key)progressCache.set(key,pct);
      return;
    }
    const prev=key&&progressCache.has(key)?progressCache.get(key):0;
    el.style.width=`${prev}%`;
    requestAnimationFrame(()=>{
      el.style.width=width;
      if(key)progressCache.set(key,pct);
    });
  });
}

function animatePercentages(root=document){
  const sig=done()?S.ans.join(','):'';
  const shouldAnimate=Boolean(sig&&sig!==lastAnimatedAssessmentSig&&!prefersReducedMotion());
  root.querySelectorAll('[data-count-to]').forEach(el=>{
    const target=Math.max(0,Math.min(100,Number(el.dataset.countTo)||0));
    if(!shouldAnimate){el.textContent=`${target}% cocok`;return}
    const start=performance.now(),duration=420;
    const step=now=>{
      const t=Math.min(1,(now-start)/duration),ease=1-Math.pow(1-t,3);
      el.textContent=`${Math.round(target*ease)}% cocok`;
      if(t<1)requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
  if(shouldAnimate)lastAnimatedAssessmentSig=sig;
}

const head=(e,h,s,r='')=>`<div class="page-head"><div><div class="section-kicker">${e}</div><h1>${h}</h1><p class="sub">${s}</p></div>${r}</div>`;

let lastModalTrigger=null;
function modal(h){
  lastModalTrigger=document.activeElement instanceof HTMLElement?document.activeElement:null;
  closeModal(false);
  const m=document.createElement('div');
  m.className='mo';
  m.innerHTML=`<div class="mb" role="dialog" aria-modal="true" tabindex="-1">${h}</div>`;
  m.addEventListener('click',e=>{if(e.target===m)closeModal()});
  m.addEventListener('keydown',e=>{
    if(e.key!=='Tab')return;
    const focusables=[...m.querySelectorAll('a[href],button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),[tabindex]:not([tabindex="-1"])')];
    if(!focusables.length)return;
    const first=focusables[0],last=focusables[focusables.length-1];
    if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}
    else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}
  });
  document.body.appendChild(m);
  const dialog=m.querySelector('.mb');
  const firstInput=dialog.querySelector('input,select,textarea,button,a[href]');
  (firstInput||dialog).focus();
}

function closeModal(restoreFocus=true){
  $$('.mo').forEach(m=>m.remove());
  if(restoreFocus&&lastModalTrigger&&document.contains(lastModalTrigger)){
    lastModalTrigger.focus();
    lastModalTrigger=null;
  }
}

document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){
    if($('.mo')){closeModal();return}
    closeMobileDrawers();
  }
});

function updateNotifyIndicator(){
  const dot=$('#notifyDot');
  if(!dot)return;
  const hasAction=Boolean(S.latestPayment||S.saved.length||Object.values(S.applied).some(x=>x&&x!=='Belum'));
  dot.hidden=!hasAction;
}

function updUser(){
  const signed=Boolean(S.authenticated&&S.name);
  $$('.user-meta').forEach(u=>u.innerHTML=signed?`${esc(S.name)}<small>${esc(S.status||'Pengguna CareerPath')}</small>`:'Pengunjung<small>Klik untuk masuk atau daftar</small>');
  $$('.appbar .avatar').forEach(a=>a.innerHTML=signed?esc(S.name.trim()[0].toUpperCase()):icon('user-round',18));
  const userAccount=$('#userAccountBtn');
  if(userAccount){userAccount.dataset.page=signed?'profile':'login';userAccount.setAttribute('aria-label',signed?'Buka profil '+S.name:'Masuk atau daftar untuk membuka profil')}
  const access=$('.top-actions [data-page="login"],.top-actions [data-page="dashboard"]');
  const signup=$('.top-actions [data-page="signup"]');
  const adminNav=$('#adminNav');
  const sideLogin=$('#sideLoginBtn'),sideSettings=$('#sideSettingsBtn'),signOutBtn=$('#signOutBtn');
  if(access){
    access.dataset.page=signed?'dashboard':'login';
    access.textContent=signed?'Beranda Saya':'Masuk';
  }
  if(signup)signup.hidden=signed;
  if(adminNav)adminNav.hidden=!S.isAdmin;
  if(adminNav)adminNav.innerHTML=`<span class="nav-ico" data-icon="shield"></span>Dashboard Admin`;
  if(sideLogin)sideLogin.hidden=signed;
  if(sideSettings)sideSettings.hidden=!signed;
  if(signOutBtn)signOutBtn.hidden=!signed;
  updateNotifyIndicator();
}

async function loadCloudProfileAndProgress(user){
  if(!authClient||!user)return;
  let dirty=false;
  try{
    const{data:profRow,error:profErr}=await authClient.from('profiles').select('full_name,status,interest').eq('id',user.id).maybeSingle();
    if(!profErr&&profRow){
      if(profRow.full_name)S.name=profRow.full_name;
      if(profRow.status)S.status=profRow.status;
      if(profRow.interest)S.interest=profRow.interest;
      dirty=true;
    }else if(!profErr&&!profRow){
      await authClient.from('profiles').upsert({
        id:user.id,
        full_name:S.name,
        email:user.email||'',
        status:S.status||'Pengguna CareerPath',
        interest:S.interest||'',
        updated_at:new Date().toISOString()
      },{onConflict:'id'});
    }
  }catch(e){}

  try{
    const{data:progRow,error:progErr}=await authClient.from('user_progress').select('state,updated_at').eq('user_id',user.id).maybeSingle();
    if(!progErr&&progRow?.state){
      const cloudTime=progRow.state.updatedAt||new Date(progRow.updated_at).getTime()||0;
      if(cloudTime>(S.updatedAt||0)){
        Object.assign(S,progRow.state);
        S.authenticated=true;S.userId=user.id;S.isAdmin=user?.app_metadata?.role==='admin';
        S.email=user.email||'';
        dirty=true;
      }else if((S.updatedAt||0)>cloudTime){
        syncProgressToCloud();
      }
    }
  }catch(e){}

  if(dirty){
    save({syncCloud:false});
    updUser();
    const activeId=$('.page.active')?.id?.replace('page-','');
    if(activeId&&R[activeId])R[activeId]();
  }
}

async function applySession(user){
  clearTimeout(cloudSyncTimer);
  if(user){
    const local=loadLocalState(user.id);
    S=local;
    S.authenticated=true;
    S.isAdmin=user?.app_metadata?.role==='admin';
    S.userId=user.id;
    S.name=user.user_metadata?.full_name||local.name||user.email?.split('@')[0]||'Pengguna';
    S.email=user.email||'';
    S.status=local.status||'Pengguna CareerPath';
    save({syncCloud:false});
    updUser();
    await Promise.all([syncPremiumStatus(user.id),loadCloudProfileAndProgress(user)]);
  }else{
    S=loadLocalState('');
    save({syncCloud:false});
    updUser();
  }
}

async function syncPremiumStatus(userId){
  if(!authClient||!userId)return;
  try{
    const{data:rows,error}=await authClient.from('premium_payment_requests')
      .select('id,status,created_at,reviewed_at,transfer_reference,admin_note')
      .eq('user_id',userId)
      .order('created_at',{ascending:false})
      .limit(5);
    if(error)return;
    const latest=rows?.[0]||null;
    S.latestPayment=latest;
    const cutoff=Date.now()-(Number(siteConfig.premiumDurationDays)||30)*24*60*60*1000;
    const activeApproved=(rows||[]).find(r=>{
      if(r.status!=='approved')return false;
      const effectiveAt=new Date(r.reviewed_at||r.created_at).getTime();
      return effectiveAt>=cutoff;
    });
    S.plan=activeApproved?'Premium Mahasiswa':'Freemium';
    save({syncCloud:false});
    updateNotifyIndicator();
    const activeId=$('.page.active')?.id?.replace('page-','');
    if(['pricing','interview','portfolio','dashboard'].includes(activeId)&&R[activeId])R[activeId]();
  }catch(e){}
}

function authErrorMessage(error){
  const m=(error?.message||'').toLowerCase();
  if(m.includes('invalid login credentials'))return'Email atau kata sandi tidak cocok.';
  if(m.includes('email not confirmed'))return'Konfirmasi email dari pesan yang kami kirim sebelum masuk.';
  if(m.includes('already registered'))return'Email ini sudah memiliki akun. Silakan masuk.';
  if(m.includes('password should be at least'))return'Kata sandi minimal 8 karakter.';
  if(m.includes('rate limit'))return'Terlalu banyak percobaan. Coba lagi beberapa saat.';
  return error?.message||'Permintaan belum berhasil. Coba lagi.';
}

function openPasswordRecoveryModal(){
  modal(`
    <div class="section-kicker">Pemulihan akun</div>
    <h2 style="margin:4px 0 8px">Atur kata sandi baru</h2>
    <p class="sub" style="margin-bottom:16px">Masukkan kata sandi baru minimal 8 karakter untuk akunmu.</p>
    <form id="recoveryForm">
      <div class="field"><label for="newPwd">Kata sandi baru</label><input id="newPwd" type="password" autocomplete="new-password" minlength="8" required></div>
      <div class="field" style="margin-top:12px"><label for="confirmPwd">Ulangi kata sandi baru</label><input id="confirmPwd" type="password" autocomplete="new-password" minlength="8" required></div>
      <div class="payment-actions"><button class="btn btn-primary" type="submit">Simpan kata sandi</button><button class="btn btn-soft" type="button" id="cancelRecovery">Tutup</button></div>
      <p class="item-sub" id="recoveryStatus" role="status"></p>
    </form>`);
  $('#cancelRecovery').onclick=()=>closeModal();
  $('#recoveryForm').onsubmit=async e=>{
    e.preventDefault();
    const p1=$('#newPwd').value,p2=$('#confirmPwd').value,status=$('#recoveryStatus');
    if(p1!==p2){status.textContent='Konfirmasi kata sandi tidak cocok.';return}
    if(!authClient){status.textContent='Layanan autentikasi belum siap.';return}
    const submit=e.currentTarget.querySelector('[type="submit"]');
    submit.disabled=true;status.textContent='Menyimpan kata sandi…';
    const{error}=await authClient.auth.updateUser({password:p1});
    submit.disabled=false;
    if(error){status.textContent=authErrorMessage(error);return}
    toast('Kata sandi berhasil diperbarui.');
    closeModal();
    showPage('dashboard');
  };
}

async function initializeAuth(){
  if(!authClient){authReady=true;return}
  await refreshPublishedContent();
  try{
    const{data,error}=await authClient.auth.getSession();
    if(error)throw error;
    await applySession(data?.session?.user||null);
  }catch(e){
    await applySession(null);
  }
  authReady=true;
  if(pendingProtectedRoute&&S.authenticated){
    const next=pendingProtectedRoute;
    pendingProtectedRoute='';
    try{sessionStorage.removeItem('careerpath_pending_route')}catch{}
    showPage(next,{updateHash:false});
  }else if(S.isAdmin){
    showPage('admin',{updateHash:false});
  }
  if(location.hash.includes('type=recovery'))openPasswordRecoveryModal();
  authClient.auth.onAuthStateChange((event,session)=>{
    if(event==='INITIAL_SESSION')return;
    if(event==='PASSWORD_RECOVERY'){
      applySession(session?.user||null);
      openPasswordRecoveryModal();
      return;
    }
    applySession(session?.user||null);
    if(!session&&PROTECTED_PAGES.has($('.page.active')?.id?.replace('page-',''))){
      pendingProtectedRoute=$('.page.active')?.id?.replace('page-','')||'';
      setTimeout(()=>showPage('login'),0);
    }
  });
}

function dash(){
  const r=ranked(),g=goal(),p=progOf(g),sv=S.saved.length,ap=Object.values(S.applied).filter(x=>x!=='Belum').length,n=S.ans.length;
  const firstName=S.name?S.name.trim().split(' ')[0]:'';
  const cvDone=Object.values(S.cvChecks||{}).filter(Boolean).length;
  $('#page-dashboard').innerHTML=`
    <div class="dash-welcome">
      <div class="dash-welcome-copy">
        <div class="section-kicker">Ringkasan akun · ${esc(S.plan||'Freemium')}</div>
        <h1>${firstName?`Progres ${esc(firstName)}`:'Beranda Saya'}</h1>
        <p>${done()?`Hasil Tes Potensi menunjukkan kecocokan tertinggi dengan <b>${esc(r[0].n)}</b> (${r[0].m}%). Lanjutkan Peta Belajar, lengkapi portofolio (${S.portfolio.length} proyek), dan pantau lamaranmu.`:'Selesaikan Tes Potensi untuk mendapatkan rekomendasi karier yang dihitung dari jawabanmu sendiri.'}</p>
      </div>
      <div class="dash-welcome-actions">
        <button type="button" class="btn btn-primary" data-page="${done()?'roadmap':'assessment'}">${done()?'Lanjutkan Peta Belajar':(n?'Lanjutkan Tes Potensi':'Mulai Tes Potensi')}</button>
      </div>
    </div>
    <div class="grid grid-4">
      <div class="card stat"><div class="stat-icon is-accent">${icon('target',18)}</div><div><div class="stat-label">Tes Potensi</div><div class="stat-value">${Math.round(n/Q.length*100)}%</div><div class="stat-note">${done()?'Selesai':`${Q.length-n} pertanyaan tersisa`}</div></div></div>
      <div class="card stat"><div class="stat-icon">${icon('compass',18)}</div><div><div class="stat-label">Karier Teratas</div><div class="stat-value is-text">${done()?esc(r[0].n):'Belum ada'}</div><div class="stat-note">${done()?`Kecocokan ${r[0].m}%`:'Belum ada hasil'}</div></div></div>
      <div class="card stat"><div class="stat-icon">${icon('map',18)}</div><div><div class="stat-label">Peta Belajar</div><div class="stat-value">${p} / 4</div><div class="stat-note">${esc(g.n)}</div></div></div>
      <div class="card stat"><div class="stat-icon">${icon('file-text',18)}</div><div><div class="stat-label">Portofolio & CV</div><div class="stat-value">${S.portfolio.length} / ${cvDone}</div><div class="stat-note">${sv} lowongan disimpan · ${ap} dilamar</div></div></div>
    </div>
    <div class="section split">
      <div class="card">
        <div class="card-top"><h2>Rekomendasi Karier untukmu</h2><button type="button" class="text-link" data-page="recommendations">Lihat semua</button></div>
        ${done()?`<div class="grid grid-3">${r.slice(0,3).map(c=>`<div class="card"><div class="stat-icon">${icon(c.i,18)}</div><h3 style="margin-top:12px">${esc(c.n)}</h3><p class="item-sub">${esc(c.d.slice(0,52))}…</p><div class="progress-row"><span>Kecocokan</span><span class="mono-num">${c.m}%</span></div>${bar(c.m,`dash-${c.id}`)}</div>`).join('')}</div>`:'<p class="sub">Rekomendasi muncul setelah kamu menyelesaikan Tes Potensi.</p>'}
      </div>
      <div class="card">
        <div class="card-top"><h2>Langkah Berikutnya</h2><span class="tag">Daftar tugas</span></div>
        ${nextSteps().map((s,i)=>`<div class="task-item"><div class="waypoint-num">0${i+1}</div><div><div class="item-title">${esc(s[0])}</div><div class="item-sub">${esc(s[1])}</div></div><button type="button" class="text-link" data-page="${s[2]}">Buka</button></div>`).join('')}
      </div>
    </div>`;
}

function nextSteps(){
  const g=goal(),i=(S.done[g.id]||[]).findIndex(x=>!x),o=[];
  o.push(done()?['Tinjau Tes Potensi','Hasil terakhir tersimpan','assessment']:['Selesaikan Tes Potensi','Agar rekomendasi sesuai dirimu','assessment']);
  o.push(progOf(g)<4?['Kerjakan: '+g.s[Math.max(i,0)][0],'Tahap berikutnya di Peta Belajar '+g.n,'roadmap']:['Peta Belajar selesai','Tambahkan proyek ke Portofolio','portfolio']);
  o.push(S.portfolio.length?['Latihan wawancara STAR','Siapkan jawaban terstruktur untuk '+g.n,'interview']:['Catat proyek portofolio','Tambahkan bukti karya atau periksa CV','portfolio']);
  return o;
}

function skillAnalysisMarkup(g){
  const skills=[...new Set(g.sk||[])],owned=new Set(S.ownedSkills||[]),known=skills.filter(x=>owned.has(x)),missing=skills.filter(x=>!owned.has(x)),pct=skills.length?Math.round(known.length/skills.length*100):0;
  return `<section class="section skill-analysis"><div class="card"><div class="card-top"><div><div class="section-kicker">Analisis skill</div><h2>Bekal untuk ${esc(g.n)}</h2></div><span class="tag">${known.length}/${skills.length} skill ditandai</span></div><p class="sub">Tandai skill yang memang sudah kamu kuasai. Hasil Tes Potensi menunjukkan kecenderungan, bukan bukti kompetensi teknis.</p><div class="skill-analysis-progress">${bar(pct,`skill-${g.id}`)}<small class="mono-num">${pct}% skill inti ditandai</small></div><div class="skill-checklist">${skills.map(x=>`<label><input type="checkbox" data-owned-skill="${esc(x)}"${owned.has(x)?' checked':''}><span>${esc(x)}</span></label>`).join('')}</div><div class="grid grid-2 skill-analysis-columns"><article><h3>Sudah dimiliki</h3>${known.length?`<div class="skill-chips">${chips(known)}</div>`:'<p class="item-sub">Belum ada skill yang ditandai.</p>'}</article><article><h3>Perlu dipelajari</h3>${missing.length?`<div class="skill-chips">${chips(missing)}</div>`:'<p class="item-sub">Semua skill inti sudah ditandai.</p>'}</article></div><p class="item-sub" style="margin-top:16px">Sertifikat relevan untuk jalur ini tersedia pada bagian Penguat Profil di atas.</p>${done()?'<button type="button" class="btn btn-secondary" style="margin-top:16px" data-download-report>Unduh laporan PDF</button>':''}</div></section>`;
}

function formatDate(value){
  if(!value)return'Tidak dicantumkan';
  const date=new Date(value);
  return Number.isNaN(date.getTime())?'Tidak dicantumkan':new Intl.DateTimeFormat('id-ID',{dateStyle:'medium'}).format(date);
}

function compareCareers(){
  const list=getCareers();
  const selected=(S.compare||[]).slice(0,2).map(id=>list.find(c=>c.id===id)).filter(Boolean);
  if(selected.length!==2){toast('Pilih tepat dua karier untuk dibandingkan.');return}
  const certsAll=getCerts();
  const cols=selected.map(c=>{
    const certs=certsAll.filter(x=>x.car===c.id);
    return `<article class="compare-column"><div class="section-kicker">${esc(c.n)}</div><h2>${done()?`${match(c)}% cocok`:'Belum ada skor'}</h2><p class="sub">${esc(c.d)}</p><h3>Skill inti</h3><div class="skill-chips">${chips(c.sk)}</div><h3>Langkah Peta Belajar</h3><ol>${c.s.map(s=>`<li>${esc(s[0])}</li>`).join('')}</ol><h3>Sertifikat terkait</h3><ul>${certs.map(x=>`<li>${esc(x.title)} · ${x.cost==='free'?'Gratis':'Berbayar'}</li>`).join('')}</ul></article>`;
  }).join('');
  modal(`<div class="section-kicker">Bandingkan karier</div><h2 style="margin:4px 0 16px">Pilih arah yang ingin kamu dalami</h2><div class="compare-grid">${cols}</div><button type="button" class="btn btn-soft" id="closeCompare" style="margin-top:16px">Tutup</button>`);
  $('#closeCompare').onclick=()=>closeModal();
}

function pdfPlain(value){return String(value).normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[–—]/g,'-').replace(/[•·]/g,'-').replace(/→/g,'->').replace(/[^\x20-\x7E]/g,' ')}
function pdfEscape(value){return pdfPlain(value).replace(/\\/g,'\\\\').replace(/\(/g,'\\(').replace(/\)/g,'\\)')}

function buildPdfBlob(linesInput,filename){
  const lines=[];
  for(const line of linesInput){
    if(!line.text){lines.push(line);continue}
    const words=pdfPlain(line.text).split(/\s+/),limit=line.size>=16?54:88;
    let row='';
    for(const word of words){
      if((row+' '+word).trim().length>limit){lines.push({...line,text:row});row=word}
      else row=(row+' '+word).trim();
    }
    if(row)lines.push({...line,text:row});
  }
  const pages=[];let current=[],height=790;
  for(const line of lines){
    const gap=line.size>=16?28:line.size>=13?22:16;
    if(height-gap<35){pages.push(current);current=[];height=790}
    current.push({...line,y:height-gap});height-=gap;
  }
  if(current.length)pages.push(current);
  const objects=['<< /Type /Catalog /Pages 2 0 R >>','',`<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>`],pageIds=[];
  pages.forEach((page,i)=>{
    const pageId=4+i*2,streamId=pageId+1;
    pageIds.push(`${pageId} 0 R`);
    const content=page.map(l=>`BT /F1 ${l.size} Tf 48 ${l.y} Td (${pdfEscape(l.text)}) Tj ET`).join('\n');
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${streamId} 0 R >>`,`<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
  });
  objects[1]=`<< /Type /Pages /Kids [${pageIds.join(' ')}] /Count ${pages.length} >>`;
  let pdf='%PDF-1.4\n',offsets=[0];
  objects.forEach((object,i)=>{offsets.push(pdf.length);pdf+=`${i+1} 0 obj\n${object}\nendobj\n`});
  const xref=pdf.length;
  pdf+=`xref\n0 ${objects.length+1}\n0000000000 65535 f \n${offsets.slice(1).map(n=>`${String(n).padStart(10,'0')} 00000 n \n`).join('')}trailer\n<< /Size ${objects.length+1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  const url=URL.createObjectURL(new Blob([pdf],{type:'application/pdf'})),link=document.createElement('a');
  link.href=url;
  link.download=filename;
  link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1500);
}

function reportContent(){
  const g=goal(),r=ranked().slice(0,3),scores=assessmentScores(),skills=[...new Set(g.sk||[])],owned=new Set(S.ownedSkills||[]),certs=getCerts().filter(x=>x.car===g.id),steps=g.s||[],doneSteps=S.done[g.id]||[],lines=[];
  const add=(text,size=10)=>lines.push({text,size});
  add('CareerPath - Laporan Hasil Tes Potensi',18);
  add(`Tanggal dibuat: ${formatDate(new Date())}`,10);
  add(`Konteks pengalaman: ${EXPERIENCE_LEVELS[S.experience||'pemula']?.label||'Pemula'}`,10);
  add('');
  add('Profil kecenderungan (gabungan minat dan praktik)',13);
  T.forEach((t,i)=>add(`${t}: ${scores[i]}%`));
  add('');
  add('3 karier teratas',13);
  r.forEach((c,i)=>{add(`${i+1}. ${c.n} - ${c.m}% cocok`,11);add(fitReason(c,scores));});
  add('');
  add(`Peta Belajar: ${g.n} (${Math.round(progOf(g)/Math.max(steps.length,1)*100)}% progres)`,13);
  steps.forEach((s,i)=>add(`${doneSteps[i]?'[x]':'[ ]'} ${s[0]} - ${s[1]}`));
  add('');
  add('Analisis skill inti',13);
  add(`Sudah ditandai: ${skills.filter(x=>owned.has(x)).join(', ')||'Belum ada'}`);
  add(`Perlu dipelajari: ${skills.filter(x=>!owned.has(x)).join(', ')||'Tidak ada'}`);
  if(S.portfolio.length){
    add('');
    add('Proyek portofolio tercatat',13);
    S.portfolio.forEach(p=>add(`- ${p.title} (${p.status}) - ${p.url||'Tanpa tautan'}`));
  }
  if(certs.length){
    add('');
    add('Sertifikat terkait',13);
    certs.forEach(c=>add(`${c.title} - ${c.cost==='free'?'Gratis':'Berbayar'} (${c.provider})`));
  }
  add('');
  add('Catatan: kecocokan berdasarkan pola jawaban, bukan jaminan pekerjaan. Skill ditandai sendiri dan belum diverifikasi.');
  return lines;
}

function downloadReport(){
  if(!done()){toast('Selesaikan Tes Potensi untuk membuat laporan.');return}
  buildPdfBlob(reportContent(),`careerpath-laporan-${new Date().toISOString().slice(0,10)}.pdf`);
  toast('Laporan PDF berhasil dibuat.');
}

function downloadPortfolioPdf(){
  if(!isPremium()){toast('Fitur ekspor ringkasan CV & Portofolio PDF tersedia untuk Premium Mahasiswa.');return}
  const g=goal(),lines=[];
  const add=(text,size=10)=>lines.push({text,size});
  const checkedCv=CV_ITEMS.filter(item=>S.cvChecks[item.id]);
  add(`Ringkasan Profil & Portofolio - ${S.name||'Pengguna CareerPath'}`,18);
  add(`Target karier: ${g.n} | Status: ${S.status||'Kandidat'} | Email: ${S.email||'-'}`,10);
  add('');
  add(`Kesiapan CV (${checkedCv.length}/${CV_ITEMS.length} poin terpenuhi)`,13);
  CV_ITEMS.forEach(item=>add(`${S.cvChecks[item.id]?'[x]':'[ ]'} ${item.title}`));
  add('');
  add(`Daftar Proyek Portofolio (${S.portfolio.length})`,13);
  if(!S.portfolio.length){add('Belum ada proyek portofolio yang ditambahkan.')}
  else{
    S.portfolio.forEach((p,idx)=>{
      const car=getCareers().find(c=>c.id===p.careerId);
      add(`${idx+1}. ${p.title} [${p.status}]${car?` - ${car.n}`:''}`,11);
      if(p.summary)add(p.summary);
      if(p.url)add(`Tautan: ${p.url}`);
      add('');
    });
  }
  buildPdfBlob(lines,`careerpath-portofolio-${new Date().toISOString().slice(0,10)}.pdf`);
  toast('Ringkasan CV & Portofolio PDF berhasil dibuat.');
}

function assess(){
  const p=$('#page-assessment');
  const exp=EXPERIENCE_LEVELS[S.experience||'pemula']||EXPERIENCE_LEVELS.pemula;
  const expBar=`<div class="card experience-bar"><div><b>Konteks pengalamanmu saat ini</b><p class="item-sub">${esc(exp.note)}</p></div><div class="experience-pills" role="group" aria-label="Pilih konteks pengalaman">${Object.entries(EXPERIENCE_LEVELS).map(([k,v])=>`<button type="button" class="experience-pill${(S.experience||'pemula')===k?' active':''}" data-exp="${k}">${esc(v.label)}</button>`).join('')}</div></div>`;
  const bindExp=()=>{
    p.querySelectorAll('[data-exp]').forEach(btn=>btn.onclick=()=>{
      S.experience=btn.dataset.exp;
      save();assess();
    });
  };

  if(done()){
    const interest=countsRange(0,4),skills=countsRange(4,8),r=ranked();
    const recStart=S.experience==='berpengalaman'?'Tahap 03–04 (Portofolio & Lamaran)':S.experience==='menengah'?'Tahap 02 (Tools & Proyek)':'Tahap 01 (Fondasi)';
    p.innerHTML=head('Hasil Tes Potensi','Profil Minat & Kekuatanmu','Ringkasan ini berasal dari jawaban reflektifmu, bukan tes psikologi baku.','<button type="button" class="btn btn-secondary" id="retake">Ulangi Tes Potensi</button>')+
      expBar+
      `<div class="split"><div class="card"><h2>Minat</h2><p class="sub">Aktivitas yang paling menarik bagimu.</p>${T.map((t,i)=>{const pc=Math.round(interest[i]/4*100);return `<div class="progress-row"><span>${icon(TI[i],16)} ${t}</span><span class="mono-num">${pc}%</span></div>${bar(pc,`assess-int-${i}`)}`}).join('')}<h2 style="margin-top:24px">Skill & kekuatan pilihanmu</h2><p class="sub">Berdasarkan kemampuan yang pernah kamu praktikkan dan apresiasi yang kamu terima.</p>${T.map((t,i)=>{const pc=Math.round(skills[i]/4*100);return `<div class="progress-row"><span>${icon(TI[i],16)} ${t}</span><span class="mono-num">${pc}%</span></div>${bar(pc,`assess-sk-${i}`)}`}).join('')}</div><div class="card"><div class="stat-icon is-accent">${icon('compass',18)}</div><h2 style="margin-top:16px">Karier paling cocok</h2><p class="sub"><b>${esc(r[0].n)}</b> (${r[0].m}%), disusul ${esc(r[1].n)} (${r[1].m}%) dan ${esc(r[2].n)} (${r[2].m}%).</p><p class="sub" style="margin-top:12px">Rekomendasi titik mulai di Peta Belajar: <b>${esc(recStart)}</b>.</p><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:16px"><button type="button" class="btn btn-primary" data-page="recommendations">Lihat Rekomendasi</button><button type="button" class="btn btn-secondary" data-page="interview">Latihan Wawancara</button></div></div></div>`;
    p.insertAdjacentHTML('beforeend',assessmentInsights(r));
    mountIcons(p);
    animateProgress(p);
    animatePercentages(p);
    bindExp();
    p.querySelectorAll('[data-target-career]').forEach(button=>button.onclick=()=>{S.goal=button.dataset.targetCareer;save();showPage('roadmap')});
    $('#retake').onclick=()=>{S.ans=[];S.qi=0;S.fin=false;S.goal=null;lastAnimatedAssessmentSig='';save();assess()};
    return;
  }
  const q=Q[S.qi],rot=S.qi%4,ord=[0,1,2,3].map(k=>(k+rot)%4),pc=Math.round((S.qi+1)/Q.length*100);
  p.innerHTML=head('Kenali dirimu','Tes Potensi Minat & Kekuatan','Tidak ada jawaban benar atau salah. Pilih yang paling menggambarkan dirimu.',`<span class="tag mono-num">Pertanyaan ${S.qi+1} / ${Q.length}</span>`)+
    expBar+
    `<div class="split"><div class="card"><div class="progress-row" style="margin-top:0"><span>Pertanyaan ${S.qi+1} dari ${Q.length}</span><span class="mono-num">${pc}%</span></div>${bar(pc,'assess-quiz')}<h2 style="margin-top:24px">${q[0]}</h2><p class="sub">Pilih satu jawaban yang paling dekat denganmu.</p><div class="choice-grid">${ord.map(k=>`<button type="button" class="choice${S.ans[S.qi]===k?' selected':''}" data-k="${k}"><span class="stat-icon">${icon(TI[k],18)}</span><span><strong>${q[k+1]}</strong></span></button>`).join('')}</div><div class="question-actions"><button type="button" class="btn btn-secondary" id="pq" ${S.qi?'':'disabled'}>Sebelumnya</button><button type="button" class="btn btn-primary" id="nq">${S.qi===Q.length-1?'Lihat Hasil':'Lanjutkan'}</button></div></div><div class="card"><div class="stat-icon is-accent">${icon('compass',18)}</div><h2 style="margin-top:16px">Cara kerja hasilnya</h2><p class="sub">Setiap jawaban menambah skor pada empat kecenderungan: analitis, kreatif, strategis, sosial. Skor itu dibandingkan dengan profil tiap karier. Ini alat bantu eksplorasi, bukan tes psikologi baku.</p></div></div>`;
  mountIcons(p);
  animateProgress(p);
  bindExp();
  $$('.choice').forEach(b=>b.onclick=()=>{S.ans[S.qi]=+b.dataset.k;save();$$('.choice').forEach(choice=>choice.classList.toggle('selected',choice===b))});
  $('#pq').onclick=()=>{if(S.qi){S.qi--;save();assess()}};
  $('#nq').onclick=()=>{
    if(S.ans[S.qi]===undefined)return toast('Pilih salah satu jawaban terlebih dahulu.');
    if(S.qi<Q.length-1){S.qi++;save();assess()}
    else{S.fin=true;S.goal=null;save();toast('Tes Potensi selesai.');showPage('recommendations')}
  };
}

function recs(){
  const careers=getCareers(),r=ranked(),p=$('#page-recommendations');
  S.compare=(Array.isArray(S.compare)?S.compare:[]).filter(id=>careers.some(c=>c.id===id)).slice(0,2);
  p.innerHTML=head('Jelajahi pilihan','Rekomendasi Karier',done()?'Diurutkan berdasarkan kecocokan dengan jawaban Tes Potensimu.':'Selesaikan Tes Potensi untuk melihat persentase kecocokan.','<button type="button" class="btn btn-secondary" data-page="assessment">'+(done()?'Ulangi':'Mulai')+' Tes Potensi</button>')+
    (done()?'':'<div class="notice" style="margin-bottom:16px">Persentase kecocokan baru muncul setelah Tes Potensi selesai.</div>')+
    `<div class="grid grid-2">${r.map(c=>`<article class="card career-card"><div style="display:flex;gap:16px;align-items:flex-start"><div class="stat-icon">${icon(c.i,18)}</div><div style="flex:1;min-width:0"><div class="card-top"><h2>${esc(c.n)}</h2>${c.m!=null?`<span class="tag pos mono-num">${c.m}% cocok</span>`:''}</div><p class="sub">${esc(c.d)}</p>${done()?`<p class="match-reason">${esc(fitReason(c))}</p>`:''}<div class="skill-chips">${chips(c.sk)}</div><label class="compare-pick"><input type="checkbox" data-compare-career="${esc(c.id)}"${S.compare.includes(c.id)?' checked':''}><span>Bandingkan karier ini</span></label><div class="career-actions"><button type="button" class="btn btn-primary" data-goal="${esc(c.id)}">Jadikan Target</button><button type="button" class="btn btn-soft" data-jobs="${esc(c.id)}">Lihat Lowongan</button></div></div></div></article>`).join('')}</div>`;
  mountIcons(p);
  p.insertAdjacentHTML('afterbegin',`<div class="compare-toolbar"><span>Pilih dua karier untuk membandingkan skill, tahapan belajar, dan sertifikat.</span><button type="button" class="btn btn-secondary" id="compareBtn" ${S.compare.length===2?'':'disabled'}>Bandingkan (${S.compare.length}/2)</button></div>`);
  $$('[data-compare-career]').forEach(box=>box.onchange=()=>{
    const id=box.dataset.compareCareer,index=S.compare.indexOf(id);
    if(box.checked&&index<0){
      if(S.compare.length===2){box.checked=false;toast('Pilih maksimal dua karier.');return}
      S.compare.push(id);
    }else if(!box.checked&&index>=0)S.compare.splice(index,1);
    save();recs();
  });
  $('#compareBtn').onclick=compareCareers;
  $$('[data-goal]').forEach(b=>b.onclick=()=>{S.goal=b.dataset.goal;save();toast('Target karier: '+goal().n);showPage('roadmap')});
  $$('[data-jobs]').forEach(b=>b.onclick=()=>{jobCar=b.dataset.jobs;showPage('jobs')});
}

function road(){
  const careers=getCareers(),g=goal(),d=S.done[g.id]||[],p=progOf(g),pg=$('#page-roadmap'),relevant=getCerts().filter(x=>x.car===g.id);
  const details=CAREER_DETAILS[g.id]||[];
  const totalHours=details.reduce((sum,item)=>sum+(parseInt(item.hours,10)||0),0);
  pg.innerHTML=head('Langkah kecil, progres nyata','Peta Belajar','Tandai sub-topik maupun tahap yang sudah selesai. Progres tersimpan otomatis.',`<select id="goalSel" aria-label="Target karier" style="height:44px;padding:0 12px;border-radius:8px;border:1px solid var(--border-strong);background:var(--app-surface)">${careers.map(c=>`<option value="${c.id}"${c.id===g.id?' selected':''}>${esc(c.n)}</option>`).join('')}</select>`)+
    `<div class="grid grid-3" style="margin-bottom:16px"><div class="card stat"><div class="stat-icon">${icon('clock-3',18)}</div><div><div class="stat-label">Estimasi belajar</div><div class="stat-value">${totalHours||70} jam</div><div class="stat-note">Setara 6–12 bulan santai</div></div></div><div class="card stat"><div class="stat-icon is-accent">${icon('circle-check',18)}</div><div><div class="stat-label">Tahap selesai</div><div class="stat-value">${p} / 4</div><div class="stat-note">${p*25}% progres</div></div></div><div class="card stat"><div class="stat-icon">${icon('compass',18)}</div><div><div class="stat-label">Fokus utama</div><div class="stat-value is-text">${esc(g.n)}</div><div class="stat-note">${esc(g.sk.slice(0,3).join(' · '))}</div></div></div></div>`+
    `<div class="card"><div class="card-top"><h2>Peta Belajar menuju ${esc(g.n)}</h2><span class="tag accent mono-num">${p*25}%</span></div>${bar(p*25,`road-${g.id}`)}<div class="roadmap-steps">${g.s.map((s,i)=>{
      const det=details[i]||{hours:'16 jam',desc:'Pelajari materi inti dan praktikkan lewat proyek mini.',tasks:[],project:''};
      const subKey=`${g.id}_${i}`;
      const subChecked=S.subDone[subKey]||[];
      return `<div class="roadmap-step${d[i]?' is-done':''}"><div class="step-num">${d[i]?icon('circle-check',18):`0${i+1}`}</div><div><h3>${esc(s[0])}</h3><p>${esc(det.desc)}</p><div class="roadmap-meta-row"><span class="tag mono-num">${esc(det.hours)}</span>${det.project?`<span class="item-sub">Target praktik: ${esc(det.project)}</span>`:''}</div><div class="skill-chips">${chips(s[1].split(','))}</div>${det.tasks.length?`<ul class="roadmap-sublist">${det.tasks.map((t,ti)=>`<li><label class="${subChecked[ti]?'is-checked':''}"><input type="checkbox" data-sub-step="${i}" data-sub-idx="${ti}"${subChecked[ti]?' checked':''}><span>${esc(t)}</span></label></li>`).join('')}</ul>`:''}<a class="learn-link" href="${learnFor(g.id,i)[1]}" target="_blank" rel="noopener noreferrer">Belajar di ${esc(learnFor(g.id,i)[0])} ${icon('external-link',14)}</a></div><button type="button" class="btn ${d[i]?'btn-primary':'btn-soft'}" data-st="${i}">${d[i]?'Selesai':'Tandai selesai'}</button></div>`;
    }).join('')}</div></div>`+
    `<div class="section"><div class="card-top"><div><div class="section-kicker">Penguat profil</div><h2>Sertifikat yang relevan untuk ${esc(g.n)}</h2></div><button type="button" class="text-link" data-page="certificates">Lihat semua</button></div><div class="grid grid-2">${relevant.map(c=>certCard(c)).join('')}</div><p class="sub" style="margin-top:12px">Sertifikat bersifat opsional. Periksa biaya dan syarat terbaru di penyedia sebelum mendaftar.</p></div>`;
  pg.insertAdjacentHTML('beforeend',skillAnalysisMarkup(g));
  mountIcons(pg);
  animateProgress(pg);
  const rerenderKeepScroll=()=>{const y=window.scrollY;road();window.scrollTo({top:y,behavior:'auto'})};
  pg.querySelectorAll('[data-owned-skill]').forEach(box=>box.onchange=()=>{
    const skill=box.dataset.ownedSkill;
    S.ownedSkills=Array.isArray(S.ownedSkills)?S.ownedSkills:[];
    const at=S.ownedSkills.indexOf(skill);
    if(box.checked&&at<0)S.ownedSkills.push(skill);
    if(!box.checked&&at>=0)S.ownedSkills.splice(at,1);
    save();rerenderKeepScroll();
  });
  pg.querySelectorAll('[data-sub-step]').forEach(box=>box.onchange=()=>{
    const si=+box.dataset.subStep,ti=+box.dataset.subIdx,key=`${g.id}_${si}`;
    const arr=Array.isArray(S.subDone[key])?[...S.subDone[key]]:[];
    arr[ti]=box.checked;
    S.subDone[key]=arr;
    const totalTasks=(details[si]?.tasks||[]).length;
    if(totalTasks&&arr.filter(Boolean).length===totalTasks){
      const doneArr=S.done[g.id]||[false,false,false,false];
      doneArr[si]=true;
      S.done[g.id]=doneArr;
    }
    save();rerenderKeepScroll();
  });
  $('#goalSel').onchange=e=>{S.goal=e.target.value;save();road()};
  $$('[data-st]').forEach(b=>b.onclick=()=>{
    const a=S.done[g.id]||[false,false,false,false];
    a[+b.dataset.st]=!a[+b.dataset.st];
    S.done[g.id]=a;save();rerenderKeepScroll();
  });
}

function portfolio(editId=null){
  const pg=$('#page-portfolio');
  const cvCount=Object.values(S.cvChecks||{}).filter(Boolean).length;
  const cvPct=Math.round(cvCount/CV_ITEMS.length*100);
  const editing=editId?S.portfolio.find(x=>x.id===editId):null;
  pg.innerHTML=head('Bukti karya & lamaran','Portofolio & Kesiapan CV','Catat proyek nyatamu dan periksa kesiapan CV sebelum mulai melamar.',`<button type="button" class="btn btn-primary" id="addPortfolioBtn">${editing?'Edit Proyek':'Tambah Proyek'}</button>`)+
    `<div class="split">
      <div class="card">
        <div class="card-top"><h2>Daftar proyek portofolio (${S.portfolio.length})</h2><span class="tag">${S.portfolio.filter(x=>x.status==='Selesai').length} selesai</span></div>
        ${S.portfolio.length?`<div class="grid grid-2">${S.portfolio.map(p=>{
          const car=getCareers().find(c=>c.id===p.careerId);
          return `<article class="card portfolio-card"><div class="card-top"><span class="tag">${esc(car?.n||'Umum')}</span><span class="tag ${p.status==='Selesai'?'pos':'warn'}">${esc(p.status)}</span></div><h3>${esc(p.title)}</h3><p class="sub">${esc(p.summary||'Belum ada ringkasan.')}</p>${p.url?`<a class="learn-link" href="${esc(p.url)}" target="_blank" rel="noopener noreferrer">Lihat tautan karya ${icon('external-link',14)}</a>`:''}<div class="portfolio-actions"><button type="button" class="btn btn-soft" data-edit-port="${esc(p.id)}">Edit</button><button type="button" class="btn btn-secondary" data-del-port="${esc(p.id)}">Hapus</button></div></article>`;
        }).join('')}</div>`:'<div class="notice">Belum ada proyek portofolio. Klik <b>Tambah Proyek</b> untuk mencatat studi kasus, repositori GitHub, atau prototipe Figma milikmu.</div>'}
      </div>
      <div class="card">
        <div class="card-top"><h2>Checklist Kesiapan CV</h2><span class="tag accent mono-num">${cvPct}%</span></div>
        ${bar(cvPct,'portfolio-cv')}
        <div class="cv-checklist">${CV_ITEMS.map(item=>{
          const checked=Boolean(S.cvChecks[item.id]);
          return `<label class="cv-item${checked?' is-checked':''}"><input type="checkbox" data-cv-check="${esc(item.id)}"${checked?' checked':''}><span><b>${esc(item.title)}</b><small>${esc(item.desc)}</small></span></label>`;
        }).join('')}</div>
        <div style="margin-top:16px;display:flex;gap:8px;flex-wrap:wrap">
          <button type="button" class="btn btn-primary" id="exportPortfolioBtn">${isPremium()?'Unduh Ringkasan PDF':'Ekspor PDF (Premium)'}</button>
          ${isPremium()?'':'<button type="button" class="btn btn-secondary" data-page="pricing">Lihat Paket Premium</button>'}
        </div>
      </div>
    </div>`;
  mountIcons(pg);
  animateProgress(pg);

  const openPortForm=(item=null)=>{
    modal(`
      <h2>${item?'Edit Proyek Portofolio':'Tambah Proyek Portofolio'}</h2>
      <form id="portfolioForm">
        <div class="field"><label for="pfTitle">Judul proyek</label><input id="pfTitle" name="title" value="${esc(item?.title||'')}" required placeholder="Contoh: Analisis Retensi Pelanggan SQL"></div>
        <div class="form-row" style="margin-top:12px">
          <div class="field"><label for="pfCareer">Karier terkait</label><select id="pfCareer" name="careerId">${getCareers().map(c=>`<option value="${c.id}"${(item?.careerId||goal().id)===c.id?' selected':''}>${esc(c.n)}</option>`).join('')}</select></div>
          <div class="field"><label for="pfStatus">Status</label><select id="pfStatus" name="status">${['Draf','Selesai'].map(st=>`<option${item?.status===st?' selected':''}>${st}</option>`).join('')}</select></div>
        </div>
        <div class="field" style="margin-top:12px"><label for="pfUrl">Tautan karya (GitHub, Figma, Behance, atau PDF)</label><input id="pfUrl" name="url" type="url" value="${esc(item?.url||'')}" placeholder="https://"></div>
        <div class="field" style="margin-top:12px"><label for="pfSummary">Ringkasan masalah, peran, dan hasil</label><textarea id="pfSummary" name="summary" placeholder="Jelaskan masalah yang diselesaikan dan hasil utamanya">${esc(item?.summary||'')}</textarea></div>
        <div style="display:flex;gap:8px;margin-top:16px"><button class="btn btn-primary" type="submit">${item?'Simpan perubahan':'Simpan proyek'}</button><button class="btn btn-soft" type="button" id="pfCancel">Batal</button></div>
      </form>`);
    $('#pfCancel').onclick=()=>closeModal();
    $('#portfolioForm').onsubmit=e=>{
      e.preventDefault();
      const f=Object.fromEntries(new FormData(e.target));
      if(item){
        const idx=S.portfolio.findIndex(x=>x.id===item.id);
        if(idx>=0)S.portfolio[idx]={...item,...f};
        toast('Proyek diperbarui.');
      }else{
        S.portfolio.unshift({id:'p'+Date.now(),createdAt:new Date().toISOString(),...f});
        toast('Proyek portofolio ditambahkan.');
      }
      save();closeModal();portfolio();
    };
  };

  $('#addPortfolioBtn').onclick=()=>openPortForm(editing);
  pg.querySelectorAll('[data-edit-port]').forEach(btn=>btn.onclick=()=>{
    const item=S.portfolio.find(x=>x.id===btn.dataset.editPort);
    if(item)openPortForm(item);
  });
  pg.querySelectorAll('[data-del-port]').forEach(btn=>btn.onclick=()=>{
    S.portfolio=S.portfolio.filter(x=>x.id!==btn.dataset.delPort);
    save();toast('Proyek dihapus.');portfolio();
  });
  pg.querySelectorAll('[data-cv-check]').forEach(box=>box.onchange=()=>{
    S.cvChecks[box.dataset.cvCheck]=box.checked;
    const y=window.scrollY;
    save();portfolio();window.scrollTo({top:y,behavior:'auto'});
  });
  $('#exportPortfolioBtn').onclick=()=>{
    if(!isPremium()){showPage('pricing');toast('Aktifkan Premium Mahasiswa untuk mengekspor ringkasan PDF.');return}
    downloadPortfolioPdf();
  };
}

let interviewCareerId='';
function interview(){
  const pg=$('#page-interview'),careers=getCareers();
  const activeCareerId=interviewCareerId||goal().id;
  const car=careers.find(c=>c.id===activeCareerId)||careers[0]||C[0];
  const questions=getInterviewQuestions(car.id);
  const prem=isPremium();
  const answeredCount=questions.filter(q=>String(S.starNotes[q.id]||'').trim().length>0).length;

  pg.innerHTML=head('Persiapan wawancara','Latihan Wawancara STAR','Latih jawaban terstruktur (Situasi, Tugas, Aksi, Hasil) dan simpan catatanmu untuk setiap peran.',`<select id="intCareerSel" aria-label="Pilih peran wawancara" style="height:44px;padding:0 12px;border-radius:8px;border:1px solid var(--border-strong);background:var(--app-surface)">${careers.map(c=>`<option value="${c.id}"${c.id===car.id?' selected':''}>${esc(c.n)}</option>`).join('')}</select>`)+
    `<div class="card notice" style="margin-bottom:16px"><b>${answeredCount}/${questions.length} pertanyaan untuk ${esc(car.n)}</b> sudah memiliki draf jawabanmu. ${prem?'Akses penuh Premium Mahasiswa aktif: semua soal dan poin evaluasi pewawancara terbuka.':'Mode Freemium membuka soal pertama setiap karier; Premium Mahasiswa membuka seluruh bank soal dan panduan poin yang dicari pewawancara.'}</div>`+
    `<div class="interview-list">${questions.map((item,idx)=>{
      const unlocked=prem||idx===0;
      const val=S.starNotes[item.id]||'';
      if(!unlocked){
        return `<article class="card interview-card premium-gate-card"><div><span class="tag accent">Premium Mahasiswa</span><h3 style="margin-top:8px">Pertanyaan ${idx+1} untuk ${esc(car.n)}</h3><p class="sub">Berisi skenario lanjutan beserta panduan poin jawaban yang dicari pewawancara.</p></div><button type="button" class="btn btn-primary" data-page="pricing">Buka dengan Premium</button></article>`;
      }
      return `<article class="card interview-card"><div class="card-top"><span class="tag mono-num">Soal 0${idx+1}</span><span class="tag ${val.trim()?'pos':''}">${val.trim()?'Sudah diisi':'Belum diisi'}</span></div><h3>${esc(item.q)}</h3><div class="interview-guide"><b>Panduan STAR:</b> ${esc(item.hint)}${prem?`<br><b>Yang dicari pewawancara:</b> ${esc(item.rubric)}`:''}</div><label class="field" for="star-${esc(item.id)}"><span>Draf jawabanmu</span><textarea class="star-textarea" id="star-${esc(item.id)}" data-star-id="${esc(item.id)}" placeholder="Situasi: ...&#10;Tugas: ...&#10;Aksi: ...&#10;Hasil: ...">${esc(val)}</textarea></label><div style="display:flex;justify-content:flex-end"><button type="button" class="btn btn-secondary" data-save-star="${esc(item.id)}">Simpan catatan</button></div></article>`;
    }).join('')}</div>`;
  mountIcons(pg);
  $('#intCareerSel').onchange=e=>{interviewCareerId=e.target.value;interview()};
  pg.querySelectorAll('[data-save-star]').forEach(btn=>btn.onclick=()=>{
    const qid=btn.dataset.saveStar;
    const area=$(`#star-${qid}`);
    if(!area)return;
    S.starNotes[qid]=area.value;
    save();toast('Catatan latihan wawancara disimpan.');interview();
  });
}

let jobCar='';
function jobSourceMeta(j){
  const url=/^https?:\/\//i.test(j.u||'')?esc(j.u):'',date=j.publishedAt?formatDate(j.publishedAt):'';
  if(j.own){
    if(url&&date)return `<p class="job-meta">Sumber: <a href="${url}" target="_blank" rel="noopener noreferrer">Tautan lowongan</a> · Tanggal tayang: ${esc(date)}</p>`;
    return `<p class="job-meta"><span class="tag warn">Contoh</span> Data belum memiliki sumber dan tanggal publikasi lengkap.${url?` Sumber: <a href="${url}" target="_blank" rel="noopener noreferrer">tautan lowongan</a>.`:''}${date?` Tanggal yang dicatat: ${esc(date)}.`:''}</p>`;
  }
  return `<p class="job-meta">Sumber: <a href="${url}" target="_blank" rel="noopener noreferrer">${esc(j.c)}</a> · cek tanggal tayang dan syarat pada platform.</p>`;
}

function jobs(){
  const savedCount=S.saved.length;
  const appliedCount=Object.values(S.applied).filter(x=>x==='Dilamar').length;
  const interviewCount=Object.values(S.applied).filter(x=>x==='Wawancara').length;
  const acceptedCount=Object.values(S.applied).filter(x=>x==='Diterima').length;
  $('#page-jobs').innerHTML=head('Temukan peluang','Lowongan Kerja','Cari peluang berdasarkan karier, tambah lowongan pribadimu, dan catat progres lamaran.','<button type="button" class="btn btn-primary" id="addJob">Tambah Lowongan</button>')+
    `<div class="pipeline-bar"><div class="pipeline-stat"><span>Disimpan</span><strong>${savedCount}</strong></div><div class="pipeline-stat"><span>Dilamar</span><strong>${appliedCount}</strong></div><div class="pipeline-stat"><span>Wawancara</span><strong>${interviewCount}</strong></div><div class="pipeline-stat"><span>Diterima</span><strong>${acceptedCount}</strong></div></div>`+
    `<div class="notice job-source-note">CareerPath menautkan pencarian LinkedIn Jobs, Glints, dan JobStreet; daftar lowongan dan tanggal publikasinya berasal dari platform tersebut. Entri pribadi tanpa sumber dan tanggal publikasi diberi label <b>Contoh</b>.</div>`+
    `<div class="card"><div class="job-filters"><input id="jq" aria-label="Cari posisi atau perusahaan" placeholder="Cari posisi atau perusahaan"><select id="jc" aria-label="Filter bidang karier"><option value="">Semua bidang</option>${getCareers().map(c=>`<option value="${c.id}"${c.id===jobCar?' selected':''}>${esc(c.n)}</option>`).join('')}</select><select id="js" aria-label="Filter status lowongan"><option value="">Semua status</option><option value="saved">Tersimpan</option><option value="applied">Sudah dilamar</option></select></div><div id="jobList"></div></div>`;
  ['jq','jc','js'].forEach(i=>{$('#'+i).oninput=jlist});
  $('#addJob').onclick=()=>jobForm(null);
  jlist();
}

function jlist(){
  const q=$('#jq').value.toLowerCase(),ca=$('#jc').value,s=$('#js').value;
  jobCar=ca;
  let l=allJobs().filter(j=>(j.t+' '+j.c+' '+j.l).toLowerCase().includes(q)&&(!ca||j.car===ca)&&(s!=='saved'||S.saved.includes(j.id))&&(s!=='applied'||(S.applied[j.id]&&S.applied[j.id]!=='Belum')));
  l.sort((a,b)=>(mOf(b.car)||0)-(mOf(a.car)||0));
  $('#jobList').innerHTML=l.length?l.map(j=>{
    const m=mOf(j.car),st=S.applied[j.id],note=S.jobNotes[j.id];
    return `<article class="job-card"><div class="company-logo">${esc(j.c[0]||'?').toUpperCase()}</div><div><h3>${esc(j.t)}</h3><p>${esc(j.c)} · ${esc(j.l)}</p><div class="skill-chips"><span>${esc(j.ty)}</span>${st&&st!=='Belum'?`<span>${esc(st)}</span>`:''}${j.own?'<span>Catatan pribadi</span>':''}${note?.interviewDate?`<span>Wawancara: ${esc(formatDate(note.interviewDate))}</span>`:''}</div>${jobSourceMeta(j)}</div><div class="job-actions">${m!=null?`<span class="tag pos mono-num">Cocok ${m}%</span>`:''}<button type="button" class="save-btn${S.saved.includes(j.id)?' saved':''}" data-sv="${esc(j.id)}" aria-label="${S.saved.includes(j.id)?'Hapus dari simpanan':'Simpan lowongan'}" aria-pressed="${S.saved.includes(j.id)}">${icon('heart',18)}</button><button type="button" class="btn btn-primary" data-dt="${esc(j.id)}">Detail</button></div></article>`;
  }).join(''):'<p class="sub" style="text-align:center;padding:24px">Tidak ada lowongan yang cocok dengan filter ini.</p>';
  $$('[data-sv]').forEach(b=>b.onclick=()=>{
    const i=b.dataset.sv,k=S.saved.indexOf(i);
    k<0?S.saved.push(i):S.saved.splice(k,1);
    save();toast(k<0?'Lowongan disimpan.':'Dihapus dari simpanan.');jobs();
  });
  $$('[data-dt]').forEach(b=>b.onclick=()=>jobDetail(b.dataset.dt));
}

function jobDetail(id){
  const j=allJobs().find(x=>x.id===id);
  if(!j)return;
  const c=getCareers().find(x=>x.id===j.car),st=S.applied[id]||'Belum',note=S.jobNotes[id]||{};
  modal(`<div class="section-kicker">${esc(j.ty)} · ${esc(j.l)}</div><h2>${esc(j.t)}</h2><p class="sub"><b>${esc(j.c)}</b>${c?` · Bidang ${esc(c.n)}`:''}</p>${jobSourceMeta(j)}<p style="margin:16px 0">${esc(j.d)}</p>${j.r&&j.r.length?`<h3>Persyaratan</h3><ul>${j.r.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:''}<div class="form-row" style="margin:16px 0"><div class="field"><label for="st">Status lamaranmu</label><select id="st">${STAT.map(x=>`<option${x===st?' selected':''}>${x}</option>`).join('')}</select></div><div class="field"><label for="jobInterviewDate">Tanggal wawancara / follow-up</label><input id="jobInterviewDate" type="date" value="${esc(note.interviewDate||'')}"></div></div><div class="field" style="margin-bottom:16px"><label for="jobTrackNote">Catatan lamaran (kontak HR, hasil tes, tindak lanjut)</label><textarea id="jobTrackNote" placeholder="Catat perkembangan lamaranmu">${esc(note.text||'')}</textarea></div><div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn btn-primary" id="saveJobTrack">Simpan catatan</button>${j.u?`<a class="btn btn-secondary" href="${esc(j.u)}" target="_blank" rel="noopener noreferrer">Buka Tautan ${icon('external-link',15)}</a>`:''}${j.own?'<button type="button" class="btn btn-secondary" id="editJobBtn">Edit</button><button type="button" class="btn btn-secondary" id="del">Hapus</button>':''}<button type="button" class="btn btn-soft" id="mc">Tutup</button></div>`);
  $('#saveJobTrack').onclick=()=>{
    S.applied[id]=$('#st').value;
    S.jobNotes[id]={interviewDate:$('#jobInterviewDate').value,text:$('#jobTrackNote').value.trim()};
    save();toast('Status dan catatan lamaran disimpan.');closeModal();jobs();
  };
  $('#mc').onclick=()=>closeModal();
  if(j.own){
    $('#editJobBtn').onclick=()=>jobForm(j);
    $('#del').onclick=()=>{
      S.custom=S.custom.filter(x=>x.id!==id);
      S.saved=S.saved.filter(x=>x!==id);
      delete S.applied[id];
      delete S.jobNotes[id];
      save();closeModal();jobs();toast('Lowongan dihapus.');
    };
  }
}

function jobForm(existing=null){
  modal(`<h2>${existing?'Edit Lowongan':'Tambah Lowongan'}</h2><form id="jf"><div class="field"><label for="jfPos">Posisi</label><input id="jfPos" name="t" value="${esc(existing?.t||'')}" required></div><div class="field" style="margin-top:12px"><label for="jfComp">Perusahaan</label><input id="jfComp" name="c" value="${esc(existing?.c||'')}" required></div><div class="form-row" style="margin-top:12px"><div class="field"><label for="jfLoc">Lokasi</label><input id="jfLoc" name="l" value="${esc(existing?.l||'Remote')}"></div><div class="field"><label for="jfType">Tipe</label><select id="jfType" name="ty">${['Magang','Penuh waktu','Kontrak','Remote'].map(t=>`<option${existing?.ty===t?' selected':''}>${t}</option>`).join('')}</select></div></div><div class="field" style="margin-top:12px"><label for="jfCar">Bidang karier</label><select id="jfCar" name="car">${getCareers().map(c=>`<option value="${c.id}"${existing?.car===c.id?' selected':''}>${esc(c.n)}</option>`).join('')}</select></div><div class="field" style="margin-top:12px"><label for="jfUrl">Sumber atau tautan lowongan</label><input id="jfUrl" name="u" type="url" value="${esc(existing?.u||'')}" placeholder="https://"></div><div class="field" style="margin-top:12px"><label for="jfPub">Tanggal publikasi</label><input id="jfPub" name="publishedAt" type="date" value="${esc(existing?.publishedAt||'')}"></div><div class="field" style="margin-top:12px"><label for="jfDesc">Deskripsi</label><input id="jfDesc" name="d" value="${esc(existing?.d||'')}"></div><div style="display:flex;gap:8px;margin-top:16px"><button class="btn btn-primary" type="submit">${existing?'Simpan perubahan':'Simpan'}</button><button class="btn btn-soft" type="button" id="jfCancel">Batal</button></div></form>`);
  $('#jfCancel').onclick=()=>closeModal();
  $('#jf').onsubmit=e=>{
    e.preventDefault();
    const f=Object.fromEntries(new FormData(e.target));
    if(existing){
      const idx=S.custom.findIndex(x=>x.id===existing.id);
      if(idx>=0)S.custom[idx]={...existing,...f};
      toast('Lowongan diperbarui.');
    }else{
      S.custom.unshift({id:'c'+Date.now(),own:1,createdAt:new Date().toISOString(),r:[],...f});
      toast('Lowongan ditambahkan.');
    }
    save();closeModal();jobs();
  };
}

function certCard(c){
  const job=getCareers().find(x=>x.id===c.car);
  return `<article class="card cert-card"><div class="card-top"><span class="tag">${esc(job?.n||'Karier')}</span><span class="tag ${c.cost==='free'?'pos':'accent'}">${c.cost==='free'?'Gratis':'Berbayar'}</span></div><h3>${esc(c.title)}</h3><p class="item-sub">${esc(c.provider)}</p><p class="sub">${esc(c.desc)}</p><a class="btn btn-secondary cert-link" href="${esc(c.url)}" target="_blank" rel="noopener noreferrer">Lihat sertifikat ${icon('external-link',15)}</a></article>`;
}

let certQuery='';
function certificates(){
  const page=$('#page-certificates');
  page.innerHTML=head('Belajar sesuai tujuan','Sertifikat Karier','Pilih jalur karier, biaya, atau cari nama sertifikat.')+
    `<div class="card cert-filters"><label class="field" for="certSearch"><span>Cari sertifikat</span><input id="certSearch" value="${esc(certQuery)}" placeholder="Contoh: Power BI, Google, AWS"></label><label class="field" for="certJob"><span>Bidang kerja</span><select id="certJob"><option value="">Semua pekerjaan</option>${getCareers().map(c=>`<option value="${c.id}">${esc(c.n)}</option>`).join('')}</select></label><label class="field" for="certCost"><span>Biaya</span><select id="certCost"><option value="">Gratis dan berbayar</option><option value="free">Gratis</option><option value="paid">Berbayar</option></select></label></div><p class="sub cert-count" id="certCount"></p><div class="grid grid-3" id="certList"></div><div class="notice" style="margin-top:20px">Biaya, ketersediaan, dan syarat dapat berubah menurut negara atau penyedia. Label gratis/berbayar mengikuti informasi penyedia yang ditampilkan; cek tautan resmi sebelum mendaftar.</div>`;
  const render=()=>{
    const q=$('#certSearch').value.trim().toLowerCase(),job=$('#certJob').value,cost=$('#certCost').value;
    certQuery=q;
    const list=getCerts().filter(c=>(!q||(c.title+' '+c.provider+' '+c.desc).toLowerCase().includes(q))&&(!job||c.car===job)&&(!cost||c.cost===cost));
    $('#certCount').textContent=`${list.length} sertifikat ditemukan`;
    $('#certList').innerHTML=list.length?list.map(certCard).join(''):'<div class="notice">Belum ada sertifikat untuk pilihan filter ini.</div>';
  };
  $('#certSearch').oninput=render;$('#certJob').onchange=render;$('#certCost').onchange=render;render();
}

let articleQuery='',articleTag='';
function arts(){
  const items=getArticles();
  const tags=[...new Set(items.map(a=>a.tag))];
  $('#page-articles').innerHTML=head('Belajar & bertumbuh','Artikel & Panduan Karier','Panduan praktis, cerita tokoh, dan langkah yang bisa langsung kamu coba.')+
    `<div class="card article-filters"><input id="artSearch" aria-label="Cari artikel" value="${esc(articleQuery)}" placeholder="Cari topik artikel atau nama tokoh"><select id="artTag" aria-label="Filter kategori artikel"><option value="">Semua kategori</option>${tags.map(t=>`<option${articleTag===t?' selected':''}>${esc(t)}</option>`).join('')}</select></div>`+
    `<div id="artListWrap"></div><div class="notice" style="margin-top:20px"><b>Ingat:</b> kisah para tokoh adalah pengalaman pribadi, bukan rumus yang berlaku untuk semua orang. Sesuaikan pelajaran dengan keadaan dan tujuanmu.</div>`;

  const renderArts=()=>{
    const q=$('#artSearch').value.trim().toLowerCase(),tag=$('#artTag').value;
    articleQuery=q;articleTag=tag;
    const filtered=items.map((a,k)=>({a,k})).filter(({a})=>(!tag||a.tag===tag)&&(!q||(a.t+' '+a.s+' '+a.tag+' '+a.b.join(' ')).toLowerCase().includes(q)));
    $('#artListWrap').innerHTML=filtered.length?`<div class="grid grid-3">${filtered.map(({a,k})=>`<article class="card article-card"><div class="article-card-head"><span class="tag">${esc(a.tag)}</span><span class="article-index">${String(k+1).padStart(2,'0')}</span></div><h2>${esc(a.t)}</h2><p class="sub">${esc(a.s)}</p><div class="article-author">${esc(a.author||'Ringkasan editorial CareerPath')}</div><button type="button" class="text-link" data-ar="${k}">Baca artikel</button></article>`).join('')}</div>`:'<div class="notice">Tidak ada artikel yang cocok dengan kata kunci tersebut.</div>';
    $$('[data-ar]').forEach(b=>b.onclick=()=>{
      const a=items[+b.dataset.ar];
      modal(`<span class="tag">${esc(a.tag)}</span><h2 style="margin-top:12px">${esc(a.t)}</h2><div class="article-author">${esc(a.author||'Ringkasan editorial CareerPath')}</div>${a.b.map(p=>`<p class="sub article-body">${esc(p)}</p>`).join('')}${a.source?`<div class="source-note">Sumber: <a href="${esc(a.source)}" target="_blank" rel="noopener noreferrer">${esc(a.sourceLabel)} ${icon('external-link',14)}</a></div>`:''}<button type="button" class="btn btn-soft" id="mc" style="margin-top:16px">Tutup</button>`);
      $('#mc').onclick=()=>closeModal();
    });
  };
  $('#artSearch').oninput=renderArts;$('#artTag').onchange=renderArts;renderArts();
}

function prof(){
  const g=goal();
  $('#page-profile').innerHTML=head('Akunmu','Profil Saya','Perubahan profil disinkronkan ke akunmu dan disimpan lokal di perangkat ini.')+
    `<div class="split"><div class="card"><div style="display:flex;gap:16px;align-items:center;margin-bottom:24px"><div class="avatar" style="width:56px;height:56px;font-size:20px">${esc((S.name.trim()[0]||'?').toUpperCase())}</div><div><h2 style="margin:0 0 4px">${esc(S.name)}</h2><p class="sub">${esc(S.status)} · ${esc(S.interest||'Belum dipilih')}</p></div></div><form id="pf"><div class="form-row"><div class="field"><label for="pn">Nama</label><input id="pn" value="${esc(S.name)}" required></div><div class="field"><label for="ps">Status saat ini</label><select id="ps">${['Mahasiswa','Fresh Graduate','Profesional','Pelajar','Pengguna CareerPath'].map(x=>`<option${x===S.status?' selected':''}>${x}</option>`).join('')}</select></div></div><div class="field" style="margin-top:16px"><label for="pi">Bidang yang diminati</label><select id="pi"><option value="">Pilih bidang</option>${['Data & Teknologi','Desain & Kreativitas','Bisnis & Strategi','Pendidikan & Sosial'].map(x=>`<option${x===S.interest?' selected':''}>${x}</option>`).join('')}</select></div><button class="btn btn-primary" style="margin-top:20px" type="submit">Simpan Perubahan</button></form></div><div class="card"><div class="stat-icon is-accent">${icon('compass',18)}</div><h2 style="margin-top:16px">Tujuan & Cadangan Data</h2><p class="sub">Target saat ini: <b>${esc(g.n)}</b>. Paket aktif: <b>${esc(S.plan||'Freemium')}</b>.</p><div style="display:flex;flex-direction:column;gap:8px;align-items:flex-start;margin-top:16px"><button type="button" class="btn btn-secondary" data-page="pricing">Kelola paket langganan</button><button type="button" class="btn btn-secondary" id="exportJsonBtn">Ekspor cadangan data (JSON)</button><button type="button" class="btn btn-secondary" id="reset">Hapus Data Lokal</button></div></div></div>`;
  $('#pf').onsubmit=async e=>{
    e.preventDefault();
    const submit=e.currentTarget.querySelector('[type="submit"]');
    submit.disabled=true;
    S.name=$('#pn').value.trim()||S.name;
    S.status=$('#ps').value;
    S.interest=$('#pi').value;
    save();updUser();
    if(authClient&&S.authenticated&&S.userId){
      try{
        await authClient.auth.updateUser({data:{full_name:S.name}});
        await authClient.from('profiles').upsert({
          id:S.userId,full_name:S.name,email:S.email||'',status:S.status,interest:S.interest,updated_at:new Date().toISOString()
        },{onConflict:'id'});
      }catch(err){}
    }
    submit.disabled=false;
    prof();toast('Profil disimpan dan disinkronkan.');
  };
  $('#exportJsonBtn').onclick=()=>{
    const blob=new Blob([JSON.stringify(extractSyncPayload(S),null,2)],{type:'application/json'});
    const url=URL.createObjectURL(blob),a=document.createElement('a');
    a.href=url;a.download=`careerpath-backup-${new Date().toISOString().slice(0,10)}.json`;a.click();
    setTimeout(()=>URL.revokeObjectURL(url),1500);
    toast('Cadangan JSON berhasil diunduh.');
  };
  $('#reset').onclick=()=>{
    modal(`<h2>Hapus semua data lokal?</h2><p class="sub" style="margin-bottom:16px">Jawaban Tes Potensi, progres Peta Belajar, portofolio, dan lowongan tersimpan di browser ini akan dihapus.</p><div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn btn-primary" id="confirmReset">Ya, hapus semua</button><button type="button" class="btn btn-soft" id="cancelReset">Batal</button></div>`);
    $('#cancelReset').onclick=()=>closeModal();
    $('#confirmReset').onclick=async()=>{
      const keepUserId=S.userId,keepAuth=S.authenticated,keepAdmin=S.isAdmin,keepName=S.name,keepEmail=S.email,keepPlan=S.plan;
      try{localStorage.removeItem(storageKeyFor(keepUserId))}catch(e){}
      if(authClient&&keepAuth&&keepUserId){
        try{await authClient.from('user_progress').delete().eq('user_id',keepUserId)}catch(e){}
      }
      S=defaultUserState();
      if(keepAuth){S.authenticated=true;S.userId=keepUserId;S.isAdmin=keepAdmin;S.name=keepName;S.email=keepEmail;S.plan=keepPlan}
      save({syncCloud:false});closeModal();updUser();showPage('dashboard');toast('Data progres telah direset.');
    };
  };
}

function accessPage(mode='login'){
  const signup=mode==='signup',page=$('#page-'+mode),title=signup?'Buat akun baru':'Selamat datang kembali';
  const remember=getRememberPref();
  page.innerHTML=`<div class="access-layout"><section class="access-story"><div class="section-kicker">Akun CareerPath</div><h1>Langkah pertamamu, raih masa depanmu</h1><p>Kenali kekuatanmu, temukan arah yang cocok, dan susun langkah nyata untuk membangun karier.</p><div class="access-points"><div><span class="access-point-icon">${icon('clipboard-check',18)}</span><span><b>Tes Potensi</b><small>Kenali minat dan kekuatanmu</small></span></div><div><span class="access-point-icon">${icon('map',18)}</span><span><b>Peta Belajar</b><small>Rencanakan skill yang dibutuhkan</small></span></div><div><span class="access-point-icon">${icon('briefcase',18)}</span><span><b>Peluang Kerja</b><small>Jelajahi peran dan lowongan</small></span></div></div><small class="access-footnote">Eksplorasi karier yang berangkat dari dirimu.</small></section><section class="access-form-wrap"><form class="card access-form" id="accessForm"><div class="section-kicker">${signup?'Pendaftaran':'Masuk akun'}</div><h2>${title}</h2><p class="sub">${signup?'Daftar untuk menyiapkan perjalanan kariermu.':'Masuk untuk melanjutkan perjalanan kariermu.'}</p>${signup?`<div class="field"><label for="authName">Nama lengkap</label><input id="authName" autocomplete="name" placeholder="Masukkan nama lengkap" required minlength="2"></div>`:''}<div class="field"><label for="authEmail">Email</label><input id="authEmail" type="email" autocomplete="email" placeholder="nama@email.com" required></div><div class="field"><label for="authPassword">Kata sandi</label><input id="authPassword" type="password" autocomplete="${signup?'new-password':'current-password'}" placeholder="${signup?'Minimal 8 karakter':'Masukkan kata sandi'}" ${signup?'minlength="8"':''} required></div>${signup?'<label class="signup-consent"><input type="checkbox" required><span>Saya menyetujui Kebijakan Privasi.</span></label>':`<div class="access-options"><label for="rememberMe"><input id="rememberMe" type="checkbox"${remember?' checked':''}> Ingat saya</label><a href="#" id="forgotLink">Lupa kata sandi?</a></div>`}<button class="btn btn-primary access-submit" type="submit">${signup?'Daftar Gratis':'Masuk'} ${icon('log-in',16)}</button><div class="auth-status" role="status">Memeriksa status layanan akun.</div><p class="access-switch">${signup?'Sudah punya akun?':'Belum punya akun?'} <button type="button" class="text-link" data-page="${signup?'login':'signup'}">${signup?'Masuk':'Daftar Gratis'}</button></p></form></section></div>`;
  if(signup){
    const privacyLink=document.createElement('a');
    privacyLink.className='text-link signup-policy';
    privacyLink.href='#privasi';
    privacyLink.textContent='Baca Kebijakan Privasi';
    page.querySelector('.signup-consent')?.after(privacyLink);
  }else{
    $('#rememberMe')?.addEventListener('change',e=>setRememberPref(e.target.checked));
  }
  const status=page.querySelector('.auth-status');
  status.textContent=authClient?(signup?'Setelah mendaftar, buka tautan konfirmasi yang dikirim ke emailmu.':'Masuk untuk melanjutkan progres yang tersimpan di akunmu.'):'Layanan login belum dapat dimuat. Periksa koneksi internet lalu muat ulang halaman.';
  $('#accessForm').onsubmit=async e=>{
    e.preventDefault();
    if(!authReady){status.textContent='Sedang memeriksa sesi akun. Coba lagi sebentar.';return}
    const form=e.currentTarget,submit=form.querySelector('[type="submit"]');
    if(!authClient){status.textContent='Layanan login belum dapat dimuat. Periksa koneksi internet lalu muat ulang halaman.';return}
    submit.disabled=true;
    status.textContent=signup?'Membuat akun…':'Memeriksa akun…';
    try{
      const email=$('#authEmail').value.trim(),password=$('#authPassword').value;
      if(signup){
        const {data,error}=await authClient.auth.signUp({email,password,options:{data:{full_name:$('#authName').value.trim()},emailRedirectTo:AUTH_EMAIL_REDIRECT}});
        if(error)throw error;
        if(data.session){await applySession(data.user);const next=pendingProtectedRoute||'dashboard';pendingProtectedRoute='';try{sessionStorage.removeItem('careerpath_pending_route')}catch{}showPage(next);toast('Akun berhasil dibuat.')}
        else{status.textContent='Pendaftaran diterima. Buka tautan konfirmasi di email untuk mengaktifkan akun dan kembali ke CareerPath. Setelah konfirmasi, kamu akan masuk otomatis.'}
      }else{
        setRememberPref($('#rememberMe')?.checked??true);
        const {data,error}=await authClient.auth.signInWithPassword({email,password});
        if(error)throw error;
        await applySession(data.user);const next=pendingProtectedRoute||(S.isAdmin?'admin':'dashboard');pendingProtectedRoute='';try{sessionStorage.removeItem('careerpath_pending_route')}catch{}showPage(next);toast('Berhasil masuk.');
      }
    }catch(error){
      status.textContent=authErrorMessage(error);
    }finally{
      submit.disabled=false;
    }
  };
  if(!signup)$('#forgotLink').onclick=async e=>{
    e.preventDefault();
    const email=$('#authEmail').value.trim();
    if(!email){$('#authEmail').reportValidity();status.textContent='Masukkan email akunmu untuk menerima tautan pemulihan.';return}
    if(!authClient){status.textContent='Layanan login belum dapat dimuat.';return}
    status.textContent='Mengirim tautan pemulihan…';
    const {error}=await authClient.auth.resetPasswordForEmail(email,{redirectTo:location.origin});
    status.textContent=error?authErrorMessage(error):'Jika email terdaftar, tautan pemulihan akan dikirim ke emailmu.';
  };
}

async function requestPremiumPayment(){
  if(!authClient){toast('Layanan pembayaran belum tersambung.');return}
  if(!S.authenticated||!S.userId){toast('Masuk dahulu untuk mengajukan Premium.');showPage('login');return}
  const{data:latest,error:lookupError}=await authClient.from('premium_payment_requests').select('status,created_at,reviewed_at,transfer_reference,admin_note').eq('user_id',S.userId).order('created_at',{ascending:false}).limit(1).maybeSingle();
  if(lookupError){toast('Belum dapat memeriksa status pembayaran. Coba muat ulang.');return}
  const danaNo=esc(siteConfig.danaNumber||'081228515708');
  const priceText='Rp'+Number(siteConfig.premiumPrice||19000).toLocaleString('id-ID');
  const durDays=Number(siteConfig.premiumDurationDays)||30;
  const note=latest?.status==='pending'
    ?`<div class="notice payment-pending">Pengajuan terakhir masih menunggu verifikasi (${esc(latest.transfer_reference)}).</div>`
    :latest?.status==='approved'
      ?`<div class="notice payment-pending">Pembayaran disetujui (${esc(formatDate(latest.reviewed_at||latest.created_at))}). Premium aktif selama ${durDays} hari.${latest.admin_note?` Catatan admin: ${esc(latest.admin_note)}`:''}</div>`
      :latest?.status==='rejected'
        ?`<div class="notice payment-pending">Pengajuan terakhir ditolak.${latest.admin_note?` Alasan: <b>${esc(latest.admin_note)}</b>.`:''} Kamu dapat mengirim pengajuan baru setelah transfer.</div>`
        :'';
  modal(`<div class="section-kicker">Pembayaran manual</div><h2 style="margin:4px 0 8px">Premium Mahasiswa</h2><p class="sub">Transfer <b>${priceText}</b> untuk satu bulan melalui DANA ke nomor berikut.</p><div class="dana-destination"><div><small>Nomor tujuan DANA</small><strong>${danaNo}</strong></div><button class="btn btn-secondary" type="button" id="copyDana">Salin nomor</button></div><p class="item-sub">Pastikan nama penerima di aplikasi DANA benar sebelum mengirim. Pembayaran diverifikasi admin secara manual; masa aktif ${durDays} hari dihitung sejak disetujui.</p>${note}<form id="paymentRequestForm"><div class="field"><label for="payerName">Nama pengirim DANA</label><input id="payerName" required maxlength="120" autocomplete="name"></div><div class="field" style="margin-top:12px"><label for="transferReference">ID transaksi / berita transfer</label><input id="transferReference" required minlength="3" maxlength="120" placeholder="Contoh: ID transaksi DANA"></div><div class="payment-actions"><button class="btn btn-primary" type="submit" ${latest?.status==='pending'||S.plan==='Premium Mahasiswa'?'disabled':''}>Kirim untuk diverifikasi</button><button class="btn btn-soft" type="button" id="paymentCancel">Tutup</button></div><p class="item-sub" id="paymentStatus" role="status"></p></form>`);
  $('#copyDana').onclick=async()=>{try{await navigator.clipboard.writeText(siteConfig.danaNumber||'081228515708');toast('Nomor DANA disalin.')}catch{toast(`Salin nomor ${siteConfig.danaNumber||'081228515708'} secara manual.`)}};
  $('#paymentCancel').onclick=()=>closeModal();
  $('#paymentRequestForm').onsubmit=async e=>{
    e.preventDefault();
    const submit=e.currentTarget.querySelector('[type="submit"]'),status=$('#paymentStatus');
    submit.disabled=true;status.textContent='Mengirim pengajuan…';
    const{error}=await authClient.from('premium_payment_requests').insert({user_id:S.userId,payer_name:$('#payerName').value.trim(),transfer_reference:$('#transferReference').value.trim()});
    submit.disabled=false;
    if(error){
      const msg=(error.message||'').toLowerCase();
      status.textContent=msg.includes('unique')||msg.includes('duplicate')?'Referensi transfer sudah terdaftar atau masih ada pengajuan menunggu verifikasi.':'Pengajuan belum terkirim. Pastikan kamu sudah transfer dan coba lagi.';
      return;
    }
    status.textContent='Pengajuan terkirim. Admin akan memeriksa pembayaranmu.';toast('Pengajuan pembayaran tersimpan.');
    await syncPremiumStatus(S.userId);
    setTimeout(()=>{if($('.mo'))closeModal()},1100);
  };
}

let adminTab='overview',adminSearch='',adminStatusFilter='',adminContentType='article',adminContentSearch='',adminUserSearch='',adminUserPlan='';

function buildPaymentTrendChart(rows){
  const days=[];
  for(let i=6;i>=0;i--){
    const d=new Date();
    d.setHours(0,0,0,0);
    d.setDate(d.getDate()-i);
    const key=d.toISOString().slice(0,10);
    const label=new Intl.DateTimeFormat('id-ID',{day:'2-digit',month:'short'}).format(d);
    days.push({key,label,approved:0,other:0});
  }
  const byKey=new Map(days.map(d=>[d.key,d]));
  (rows||[]).forEach(r=>{
    const key=String(r.created_at||'').slice(0,10);
    const bucket=byKey.get(key);
    if(!bucket)return;
    if(r.status==='approved')bucket.approved++;
    else bucket.other++;
  });
  const maxVal=Math.max(4,...days.map(d=>d.approved+d.other));
  const W=560,H=220,padL=34,padR=16,padT=16,padB=34;
  const chartW=W-padL-padR,chartH=H-padT-padB;
  const gridTicks=[0,0.25,0.5,0.75,1];
  const gridSvg=gridTicks.map(t=>{
    const y=(padT+chartH*(1-t)).toFixed(1);
    const val=Math.round(maxVal*t);
    return `<line class="chart-grid" x1="${padL}" y1="${y}" x2="${W-padR}" y2="${y}"/><text x="${padL-8}" y="${Number(y)+4}" text-anchor="end">${val}</text>`;
  }).join('');
  const slotW=chartW/days.length,barW=Math.min(28,slotW*0.46);
  const barsSvg=days.map((d,idx)=>{
    const cx=padL+slotW*idx+slotW/2;
    const x=(cx-barW/2).toFixed(1);
    const totalH=chartH*((d.approved+d.other)/maxVal);
    const appH=chartH*(d.approved/maxVal);
    const otherH=Math.max(0,totalH-appH);
    const yOther=(padT+chartH-totalH).toFixed(1);
    const yApp=(padT+chartH-appH).toFixed(1);
    const total=d.approved+d.other;
    return `
      <g>
        ${otherH>0?`<rect class="bar-pending" x="${x}" y="${yOther}" width="${barW}" height="${otherH.toFixed(1)}" rx="4"><title>${esc(d.label)}: ${d.other} menunggu/ditolak</title></rect>`:''}
        ${appH>0?`<rect class="bar-approved" x="${x}" y="${yApp}" width="${barW}" height="${appH.toFixed(1)}" rx="4"><title>${esc(d.label)}: ${d.approved} disetujui</title></rect>`:''}
        ${total>0?`<text x="${cx.toFixed(1)}" y="${(padT+chartH-totalH-6).toFixed(1)}" text-anchor="middle">${total}</text>`:''}
        <text x="${cx.toFixed(1)}" y="${H-10}" text-anchor="middle">${esc(d.label)}</text>
      </g>`;
  }).join('');
  return `<svg class="admin-svg-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Grafik tren pengajuan pembayaran 7 hari terakhir">${gridSvg}${barsSvg}</svg>`;
}

function downloadPaymentsCsv(rows,profileMap){
  const escCsv=v=>`"${String(v??'').replace(/"/g,'""')}"`;
  const headers=['ID','Pengirim','Email Akun','Referensi','Nominal','Metode','Status','Tanggal Pengajuan','Tanggal Review','Catatan Admin'];
  const lines=[headers.map(escCsv).join(',')];
  rows.forEach(r=>{
    const prof=profileMap.get(r.user_id);
    lines.push([
      r.id,r.payer_name,prof?.email||r.user_id,r.transfer_reference,
      r.amount_idr,r.payment_method,r.status,r.created_at,r.reviewed_at||'',r.admin_note||''
    ].map(escCsv).join(','));
  });
  const blob=new Blob([lines.join('\n')],{type:'text/csv;charset=utf-8'});
  const url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download=`careerpath-pembayaran-${new Date().toISOString().slice(0,10)}.csv`;a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1500);
  toast('CSV pembayaran berhasil diunduh.');
}

async function adminPage(){
  const page=$('#page-admin');
  if(!S.isAdmin){page.innerHTML=head('Akses terbatas','Dashboard Admin','Akun ini belum memiliki izin admin.');return}
  page.innerHTML=head('Pusat kontrol CareerPath','Dashboard Admin','Kelola analitik, verifikasi pembayaran, seluruh konten, pengguna, dan pengaturan fitur.')+'<div class="notice admin-loading" role="status">Memuat data analitik & kontrol admin…</div>';

  const[payRes,profRes,inqRes,cmsRes,progRes]=await Promise.all([
    authClient.from('premium_payment_requests').select('id,user_id,plan,amount_idr,payment_method,payer_name,transfer_reference,status,created_at,reviewed_at,admin_note').order('created_at',{ascending:false}),
    authClient.from('profiles').select('id,full_name,email,status,interest,updated_at').order('updated_at',{ascending:false}).then(r=>r).catch(()=>({data:null,error:true})),
    authClient.from('institution_inquiries').select('id,institution_name,contact_email,estimated_students,notes,status,created_at').order('created_at',{ascending:false}).then(r=>r).catch(()=>({data:null,error:true})),
    authClient.from('cms_content').select('id,kind,payload,is_active,updated_at').order('updated_at',{ascending:false}).then(r=>r).catch(()=>({data:null,error:true})),
    authClient.from('user_progress').select('user_id,state,updated_at').then(r=>r).catch(()=>({data:null,error:true}))
  ]);

  if(payRes.error){
    page.innerHTML=head('Pusat kontrol CareerPath','Dashboard Admin','Verifikasi pembayaran DANA Premium.')+'<div class="notice" role="alert">Data belum dapat dimuat. Pastikan akun admin sudah memiliki klaim role admin di Supabase dan keluar-masuk kembali.</div>';
    return;
  }

  const rows=payRes.data||[];
  const profiles=profRes.data||[];
  const profileMap=new Map(profiles.map(p=>[p.id,p]));
  const progressRows=progRes.data||[];
  const progressMap=new Map(progressRows.map(p=>[p.user_id,p]));
  const cmsErr=Boolean(cmsRes.error);
  const cmsRows=cmsErr?loadLocalCmsRows():(cmsRes.data||[]);
  if(!cmsErr){setPublishedFromRows(cmsRows);saveLocalCmsRows(cmsRows)}

  const inqErr=Boolean(inqRes.error);
  let localInquiries=[];
  try{const raw=localStorage.getItem('careerpath_institution_interest');if(raw)localInquiries=[JSON.parse(raw)]}catch{}
  const inquiryRows=inqErr?localInquiries:(inqRes.data||[]);

  const pending=rows.filter(x=>x.status==='pending').length;
  const approved=rows.filter(x=>x.status==='approved').length;
  const rejected=rows.filter(x=>x.status==='rejected').length;
  const revenue=rows.filter(x=>x.status==='approved').reduce((sum,x)=>sum+Number(x.amount_idr||0),0);
  const totalUsers=profiles.length||1;

  page.innerHTML=head('Pusat kontrol CareerPath','Dashboard Admin',`Masuk sebagai ${esc(S.email||'Admin')} · Kontrol seluruh modul dan data platform.`,'<button type="button" class="btn btn-secondary" id="refreshAdmin">Muat ulang</button>')+
    `<div class="admin-stats"><article><small>Total pengguna</small><strong>${totalUsers}</strong></article><article><small>Menunggu verifikasi</small><strong>${pending}</strong></article><article><small>Pendapatan disetujui</small><strong>Rp${revenue.toLocaleString('id-ID')}</strong></article><article><small>Prospek kampus</small><strong>${inquiryRows.length}</strong></article></div>`+
    `<div class="admin-tabs" role="tablist" aria-label="Menu Dashboard Admin">
      <button type="button" class="admin-tab${adminTab==='overview'?' active':''}" data-admin-tab="overview">Ringkasan & Grafik</button>
      <button type="button" class="admin-tab${adminTab==='payments'?' active':''}" data-admin-tab="payments">Pembayaran & Institusi (${pending})</button>
      <button type="button" class="admin-tab${adminTab==='content'?' active':''}" data-admin-tab="content">Kelola Konten</button>
      <button type="button" class="admin-tab${adminTab==='users'?' active':''}" data-admin-tab="users">Pengguna (${totalUsers})</button>
      <button type="button" class="admin-tab${adminTab==='settings'?' active':''}" data-admin-tab="settings">Pengaturan Fitur</button>
    </div>`+
    `<div id="adminBody"></div>`;

  $('#refreshAdmin').onclick=adminPage;
  page.querySelectorAll('[data-admin-tab]').forEach(btn=>btn.onclick=()=>{adminTab=btn.dataset.adminTab;renderAdminTab()});

  const openReviewModal=(row,nextStatus)=>{
    const verb=nextStatus==='approved'?'Setujui':'Tolak';
    modal(`
      <div class="section-kicker">Review pembayaran</div>
      <h2>${verb} pengajuan ${esc(row.payer_name)}?</h2>
      <p class="sub">Ref: <b>${esc(row.transfer_reference)}</b> · Rp${Number(row.amount_idr).toLocaleString('id-ID')}</p>
      <form id="adminReviewForm" style="margin-top:16px">
        <div class="field"><label for="adminNoteInput">Catatan admin ${nextStatus==='rejected'?'(disarankan tulis alasan penolakan)':'(opsional)'}</label><textarea id="adminNoteInput" placeholder="Contoh: Mutasi DANA terverifikasi / Referensi tidak ditemukan">${esc(row.admin_note||'')}</textarea></div>
        <div class="payment-actions"><button class="btn btn-primary" type="submit">Konfirmasi ${verb}</button><button class="btn btn-soft" type="button" id="cancelReview">Batal</button></div>
      </form>`);
    $('#cancelReview').onclick=()=>closeModal();
    $('#adminReviewForm').onsubmit=async e=>{
      e.preventDefault();
      const submit=e.currentTarget.querySelector('[type="submit"]');
      submit.disabled=true;
      const noteText=$('#adminNoteInput').value.trim()||null;
      const{error:updateError}=await authClient.from('premium_payment_requests').update({
        status:nextStatus,
        reviewed_at:new Date().toISOString(),
        reviewed_by:S.userId,
        admin_note:noteText
      }).eq('id',row.id);
      submit.disabled=false;
      if(updateError){toast('Status belum dapat diperbarui.');return}
      closeModal();
      toast(nextStatus==='approved'?'Pembayaran disetujui.':'Pengajuan ditolak.');
      adminPage();
    };
  };

  const openContentModal=(kind,initial={},existingId='')=>{
    const labels={article:'Artikel',certificate:'Sertifikat',job:'Lowongan Kurasi',interview:'Soal Wawancara STAR',career:'Karier & Roadmap'};
    const careers=getCareers();
    const field=(id,label,value='',extra='')=>`<div class="field"><label for="${id}">${label}</label><input id="${id}" value="${esc(value||'')}" ${extra}></div>`;
    const careerSelect=`<div class="field"><label for="contentCareer">Karier terkait</label><select id="contentCareer">${careers.map(c=>`<option value="${esc(c.id)}"${(initial.car||careers[0]?.id)===c.id?' selected':''}>${esc(c.n)}</option>`).join('')}</select></div>`;
    let fields='';
    if(kind==='article'){
      fields=`${field('contentTitle','Judul artikel',initial.t,'required maxlength="160"')}${field('contentTag','Kategori',initial.tag,'required maxlength="80"')}${field('contentSummary','Ringkasan',initial.s,'required maxlength="280"')}${field('contentAuthor','Penulis',initial.author||'Tim CareerPath','maxlength="100"')}<div class="field"><label for="contentBody">Isi artikel (satu paragraf per baris)</label><textarea id="contentBody" required>${esc((initial.b||[]).join('\n'))}</textarea></div>${field('contentSource','Tautan sumber (opsional)',initial.source,'type="url"')}${field('contentSourceLabel','Nama sumber (opsional)',initial.sourceLabel,'maxlength="120"')}`;
    }else if(kind==='certificate'){
      fields=`${field('contentTitle','Nama sertifikat',initial.title,'required maxlength="160"')}${field('contentProvider','Penyedia',initial.provider,'required maxlength="120"')}${careerSelect}<div class="field"><label for="contentCost">Biaya</label><select id="contentCost"><option value="free"${initial.cost==='free'?' selected':''}>Gratis</option><option value="paid"${initial.cost==='paid'?' selected':''}>Berbayar</option></select></div>${field('contentSummary','Keterangan',initial.desc,'required maxlength="300"')}${field('contentUrl','Tautan penyedia',initial.url,'type="url" required')}`;
    }else if(kind==='job'){
      fields=`${field('contentTitle','Posisi',initial.t,'required maxlength="160"')}${field('contentCompany','Perusahaan',initial.c,'required maxlength="140"')}${careerSelect}${field('contentLocation','Lokasi',initial.l||'Indonesia','required maxlength="100"')}<div class="field"><label for="contentType">Tipe kerja</label><select id="contentType">${['Penuh waktu','Magang','Kontrak','Remote'].map(x=>`<option${(initial.ty||'Penuh waktu')===x?' selected':''}>${x}</option>`).join('')}</select></div>${field('contentSummary','Deskripsi',initial.d,'required maxlength="500"')}${field('contentUrl','Tautan lowongan',initial.u,'type="url" required')}${field('contentPublishedAt','Tanggal publikasi',initial.publishedAt,'type="date"')}<div class="field"><label for="contentRequirements">Persyaratan (satu per baris)</label><textarea id="contentRequirements">${esc((initial.r||[]).join('\n'))}</textarea></div>`;
    }else if(kind==='interview'){
      fields=`${careerSelect}<div class="field"><label for="contentTitle">Pertanyaan wawancara</label><textarea id="contentTitle" required>${esc(initial.q||'')}</textarea></div><div class="field"><label for="contentSummary">Panduan STAR (Situasi, Tugas, Aksi, Hasil)</label><textarea id="contentSummary" required>${esc(initial.hint||'')}</textarea></div><div class="field"><label for="contentRubric">Poin yang dicari pewawancara (khusus Premium)</label><textarea id="contentRubric" required>${esc(initial.rubric||'')}</textarea></div>`;
    }else{
      const stagesText=(initial.s||[['Tahap 1','Skill 1'],['Tahap 2','Skill 2'],['Tahap 3','Skill 3'],['Tahap 4','Skill 4']]).map(s=>`${s[0]}|${s[1]}`).join('\n');
      fields=`${field('contentTitle','Nama karier',initial.n,'required maxlength="120"')}${field('contentSummary','Deskripsi karier',initial.d,'required maxlength="280"')}${field('contentSkills','Skill inti (pisahkan dengan koma)',(initial.sk||[]).join(', '),'required')}<div class="field"><label for="contentBody">4 Tahap Peta Belajar (format: Judul|skill1,skill2 per baris)</label><textarea id="contentBody" required>${esc(stagesText)}</textarea></div>`;
    }
    modal(`<div class="section-kicker">CMS CareerPath</div><h2>${existingId?'Edit':'Tambah'} ${labels[kind]}</h2><form id="contentForm" class="admin-content-form">${fields}<div class="payment-actions"><button class="btn btn-primary" type="submit">Simpan & terapkan</button><button class="btn btn-soft" type="button" id="cancelContent">Batal</button></div><p class="item-sub" id="contentStatus" role="status"></p></form>`);
    $('#cancelContent').onclick=()=>closeModal();
    $('#contentForm').onsubmit=async e=>{
      e.preventDefault();
      const submit=e.currentTarget.querySelector('[type="submit"]'),status=$('#contentStatus');
      submit.disabled=true;status.textContent='Menyimpan konten…';
      let payload;
      if(kind==='article'){
        payload={t:$('#contentTitle').value.trim(),tag:$('#contentTag').value.trim(),s:$('#contentSummary').value.trim(),author:$('#contentAuthor').value.trim()||'Tim CareerPath',b:$('#contentBody').value.split('\n').map(x=>x.trim()).filter(Boolean),source:$('#contentSource').value.trim(),sourceLabel:$('#contentSourceLabel').value.trim()};
      }else if(kind==='certificate'){
        payload={title:$('#contentTitle').value.trim(),provider:$('#contentProvider').value.trim(),car:$('#contentCareer').value,cost:$('#contentCost').value,desc:$('#contentSummary').value.trim(),url:$('#contentUrl').value.trim()};
      }else if(kind==='job'){
        payload={t:$('#contentTitle').value.trim(),c:$('#contentCompany').value.trim(),car:$('#contentCareer').value,l:$('#contentLocation').value.trim(),ty:$('#contentType').value,d:$('#contentSummary').value.trim(),u:$('#contentUrl').value.trim(),publishedAt:$('#contentPublishedAt').value,r:$('#contentRequirements').value.split('\n').map(x=>x.trim()).filter(Boolean),own:1};
      }else if(kind==='interview'){
        payload={car:$('#contentCareer').value,q:$('#contentTitle').value.trim(),hint:$('#contentSummary').value.trim(),rubric:$('#contentRubric').value.trim()};
      }else{
        const sLines=$('#contentBody').value.split('\n').map(x=>x.trim()).filter(Boolean).slice(0,4).map(line=>{
          const [name,skills='']=line.split('|');
          return[name.trim(),skills.trim()];
        });
        payload={
          n:$('#contentTitle').value.trim(),
          d:$('#contentSummary').value.trim(),
          i:initial.i||'compass',
          v:initial.v||[.25,.25,.25,.25],
          sk:$('#contentSkills').value.split(',').map(x=>x.trim()).filter(Boolean),
          s:sLines.length?sLines:[['Dasar','Konsep inti']]
        };
      }
      const id=existingId||`${kind}-${Date.now()}`;
      const rowObj={id,kind,payload,is_active:initial.is_active!==false,updated_at:new Date().toISOString()};
      let remoteOk=false;
      if(authClient&&!cmsErr){
        const{error:saveError}=await authClient.from('cms_content').upsert({...rowObj,updated_by:S.userId},{onConflict:'id'});
        if(!saveError)remoteOk=true;
      }
      const nextLocal=loadLocalCmsRows().filter(x=>x.id!==id);
      nextLocal.unshift(rowObj);
      saveLocalCmsRows(nextLocal);
      setPublishedFromRows(nextLocal);
      submit.disabled=false;
      closeModal();
      toast(remoteOk?'Konten disimpan ke Supabase & diterapkan.':'Konten disimpan lokal & diterapkan.');
      adminPage();
    };
  };

  function renderOverviewTab(body){
    const careers=getCareers();
    const goalCounts=new Map(careers.map(c=>[c.id,0]));
    progressRows.forEach(pr=>{
      const gId=pr.state?.goal;
      if(gId&&goalCounts.has(gId))goalCounts.set(gId,goalCounts.get(gId)+1);
    });
    const hasGoalData=[...goalCounts.values()].some(v=>v>0);
    const rankEntries=hasGoalData
      ?careers.map(c=>({label:c.n,count:goalCounts.get(c.id)||0})).sort((a,b)=>b.count-a.count)
      :[
        {label:'Karier aktif',count:getCareers().length},
        {label:'Sertifikat aktif',count:getCerts().length},
        {label:'Artikel & Panduan',count:getArticles().length},
        {label:'Soal Wawancara STAR',count:contentItems('interview').length},
        {label:'Lowongan Kurasi Admin',count:contentItems('job').length}
      ];
    const rankMax=Math.max(1,...rankEntries.map(r=>r.count));
    const pendingList=rows.filter(x=>x.status==='pending').slice(0,5);

    body.innerHTML=`
      <div class="admin-overview-grid">
        <article class="card chart-card">
          <div class="chart-head">
            <div>
              <h2>Tren Transaksi DANA (7 Hari Terakhir)</h2>
              <p class="sub">${rows.length?`${approved} disetujui, ${pending} menunggu, ${rejected} ditolak dari total ${rows.length} pengajuan.`:'Belum ada pengajuan pembayaran masuk.'}</p>
            </div>
            <div class="chart-legend">
              <span class="legend-item"><span class="legend-swatch" style="background:var(--accent)"></span>Disetujui</span>
              <span class="legend-item"><span class="legend-swatch" style="background:#d4d4d8"></span>Menunggu / Ditolak</span>
            </div>
          </div>
          ${buildPaymentTrendChart(rows)}
        </article>
        <article class="card">
          <div class="card-top">
            <h2>${hasGoalData?'Minat Target Karier':'Inventaris Konten'}</h2>
            <span class="tag mono-num">${hasGoalData?`${progressRows.length} profil`:'Aktif'}</span>
          </div>
          <div class="rank-list">
            ${rankEntries.map(item=>`
              <div class="rank-row">
                <div class="rank-head"><span>${esc(item.label)}</span><strong>${item.count}</strong></div>
                <div class="rank-track"><div class="rank-fill" style="width:${Math.round(item.count/rankMax*100)}%"></div></div>
              </div>`).join('')}
          </div>
        </article>
      </div>
      <div class="card">
        <div class="card-top">
          <h2>Antrean Verifikasi Pembayaran</h2>
          <button type="button" class="text-link" id="goPaymentsTab">Kelola semua (${rows.length})</button>
        </div>
        ${pendingList.length?`<div class="admin-list">${pendingList.map(x=>{
          const profUser=profileMap.get(x.user_id);
          return `<article class="admin-payment"><div><h3>${esc(x.payer_name)}</h3><p class="sub">Ref: <b>${esc(x.transfer_reference)}</b> · Rp${Number(x.amount_idr).toLocaleString('id-ID')} · ${esc(profUser?.email||x.user_id)}</p></div><div class="admin-actions"><button type="button" class="btn btn-primary" data-quick-review="approved" data-id="${esc(x.id)}">Setujui</button><button type="button" class="btn btn-soft" data-quick-review="rejected" data-id="${esc(x.id)}">Tolak</button></div></article>`;
        }).join('')}</div>`:'<p class="sub">Tidak ada pengajuan pembayaran yang menunggu verifikasi saat ini.</p>'}
      </div>`;
    $('#goPaymentsTab').onclick=()=>{adminTab='payments';renderAdminTab()};
    body.querySelectorAll('[data-quick-review]').forEach(btn=>btn.onclick=()=>{
      const row=rows.find(r=>r.id===btn.dataset.id);
      if(row)openReviewModal(row,btn.dataset.quickReview);
    });
  }

  function renderPaymentsTab(body){
    body.innerHTML=`
      <div class="card admin-table-wrap" style="margin-bottom:16px">
        <div class="card-top">
          <h2>Verifikasi Pembayaran DANA</h2>
          <button type="button" class="btn btn-secondary" id="exportPayCsv">Ekspor CSV</button>
        </div>
        <div class="admin-filters">
          <input id="admSearch" value="${esc(adminSearch)}" aria-label="Cari pengaju atau referensi" placeholder="Cari nama pengirim, email, atau referensi">
          <select id="admStatus" aria-label="Filter status pembayaran">
            <option value="">Semua status</option>
            <option value="pending"${adminStatusFilter==='pending'?' selected':''}>Menunggu</option>
            <option value="approved"${adminStatusFilter==='approved'?' selected':''}>Disetujui</option>
            <option value="rejected"${adminStatusFilter==='rejected'?' selected':''}>Ditolak</option>
          </select>
        </div>
        <div id="admPayList"></div>
      </div>
      <div class="card admin-table-wrap">
        <div class="card-top"><h2>Prospek Paket Institusi (${inquiryRows.length})</h2></div>
        ${inqErr?'<div class="notice" style="margin-bottom:16px">Tabel <code>institution_inquiries</code> belum tersedia di Supabase; menampilkan catatan lokal jika ada.</div>':''}
        ${inquiryRows.length?`<div class="admin-list">${inquiryRows.map(x=>`<article class="admin-payment"><div><div class="card-top"><h3>${esc(x.institution_name||x.name||'Institusi')}</h3><span class="tag ${x.status==='contacted'?'accent':x.status==='closed'?'pos':''}">${esc(x.status||'new')}</span></div><p class="sub">${esc(x.contact_email||x.email||'-')} · Perkiraan ${esc(x.estimated_students||x.students||'-')} mahasiswa</p>${x.notes?`<p class="item-sub">${esc(x.notes)}</p>`:''}<small>${x.created_at?esc(formatDate(x.created_at)):''}</small></div>${x.id&&!inqErr?`<div class="admin-actions"><select aria-label="Status prospek" data-inq-status="${esc(x.id)}" style="height:40px;padding:0 10px;border-radius:8px;border:1px solid var(--border-strong)">${['new','contacted','closed'].map(st=>`<option value="${st}"${x.status===st?' selected':''}>${st}</option>`).join('')}</select></div>`:''}</article>`).join('')}</div>`:'<p class="sub">Belum ada pengajuan prospek institusi.</p>'}
      </div>`;

    $('#exportPayCsv').onclick=()=>downloadPaymentsCsv(rows,profileMap);
    const renderRows=()=>{
      const q=$('#admSearch').value.trim().toLowerCase(),st=$('#admStatus').value;
      adminSearch=q;adminStatusFilter=st;
      const filtered=rows.filter(x=>{
        const p=profileMap.get(x.user_id);
        const hay=`${x.payer_name} ${x.transfer_reference} ${x.user_id} ${p?.email||''} ${p?.full_name||''}`.toLowerCase();
        return(!q||hay.includes(q))&&(!st||x.status===st);
      });
      $('#admPayList').innerHTML=filtered.length?`<div class="admin-list">${filtered.map(x=>{
        const profUser=profileMap.get(x.user_id);
        const accountLabel=profUser?.email?`${esc(profUser.full_name||profUser.email)} (${esc(profUser.email)})`:esc(x.user_id);
        return `<article class="admin-payment"><div><div class="card-top"><h3>${esc(x.payer_name)}</h3><span class="tag ${x.status==='approved'?'pos':x.status==='rejected'?'warn':''}">${x.status==='approved'?'Disetujui':x.status==='rejected'?'Ditolak':'Menunggu'}</span></div><p class="sub">${esc(x.plan)} · Rp${Number(x.amount_idr).toLocaleString('id-ID')} · ${esc(x.payment_method)}</p><p class="item-sub">Ref: <b>${esc(x.transfer_reference)}</b> · Akun: ${accountLabel}</p><small>Diajukan: ${esc(new Intl.DateTimeFormat('id-ID',{dateStyle:'medium',timeStyle:'short'}).format(new Date(x.created_at)))}${x.reviewed_at?` · Direview: ${esc(formatDate(x.reviewed_at))}`:''}</small>${x.admin_note?`<div class="admin-note-box">Catatan admin: ${esc(x.admin_note)}</div>`:''}</div><div class="admin-actions">${x.status!=='approved'?`<button type="button" class="btn btn-primary" data-review="approved" data-id="${esc(x.id)}">Setujui</button>`:''}${x.status!=='rejected'?`<button type="button" class="btn btn-soft" data-review="rejected" data-id="${esc(x.id)}">Tolak</button>`:''}</div></article>`;
      }).join('')}</div>`:'<p class="sub">Tidak ada pengajuan pembayaran yang sesuai filter.</p>';
      body.querySelectorAll('[data-review]').forEach(btn=>btn.onclick=()=>{
        const row=rows.find(r=>r.id===btn.dataset.id);
        if(row)openReviewModal(row,btn.dataset.review);
      });
    };
    $('#admSearch').oninput=renderRows;$('#admStatus').onchange=renderRows;renderRows();

    body.querySelectorAll('[data-inq-status]').forEach(sel=>sel.onchange=async()=>{
      const{error:uErr}=await authClient.from('institution_inquiries').update({status:sel.value}).eq('id',sel.dataset.inqStatus);
      if(uErr){toast('Gagal memperbarui status prospek.');return}
      toast('Status prospek diperbarui.');
      adminPage();
    });
  }

  function renderContentTab(body){
    const kind=adminContentType;
    const labels={article:'Artikel',certificate:'Sertifikat',job:'Lowongan Kurasi',interview:'Soal STAR',career:'Karier'};
    const items=contentItems(kind,{includeInactive:true});
    const titleOf=item=>kind==='certificate'?item.title:kind==='interview'?item.q:kind==='career'?item.n:item.t;
    const subOf=item=>kind==='article'?`${item.tag||'Artikel'} · ${item.author||'Tim CareerPath'}`:kind==='certificate'?`${item.provider||''} · ${item.cost==='free'?'Gratis':'Berbayar'}`:kind==='job'?`${item.c||''} · ${item.l||''}`:kind==='interview'?`Peran: ${getCareers().find(c=>c.id===item.car)?.n||item.car}`:`${(item.sk||[]).slice(0,4).join(', ')}`;

    body.innerHTML=`
      ${cmsErr?'<div class="notice" style="margin-bottom:16px">Tabel <code>cms_content</code> belum dijalankan di Supabase. Perubahan sementara disimpan lokal di browser ini; jalankan migrasi <code>20261202023000_admin_cms_and_settings.sql</code> untuk sinkronisasi publik.</div>':''}
      <div class="admin-content-toolbar">
        <div class="admin-tabs" aria-label="Jenis konten">${Object.entries(labels).map(([k,lbl])=>`<button type="button" class="admin-tab${kind===k?' active':''}" data-content-type="${k}">${lbl}</button>`).join('')}</div>
        <button class="btn btn-primary" type="button" id="addContent">Tambah ${labels[kind]}</button>
      </div>
      <div class="admin-filters"><input id="cmsSearch" value="${esc(adminContentSearch)}" aria-label="Cari item konten" placeholder="Cari ${labels[kind].toLowerCase()}"></div>
      <div id="cmsListWrap"></div>`;

    const drawCmsList=()=>{
      const q=$('#cmsSearch').value.trim().toLowerCase();
      adminContentSearch=q;
      const filtered=items.filter(item=>!q||(String(titleOf(item))+' '+subOf(item)).toLowerCase().includes(q));
      $('#cmsListWrap').innerHTML=filtered.length?`<div class="admin-content-list">${filtered.map(item=>`
        <article class="admin-content-row">
          <div>
            <div class="card-top"><h3>${esc(titleOf(item)||'Tanpa judul')}</h3><span class="tag ${item.is_active===false?'warn':item._isSeed?'':'accent'}">${item.is_active===false?'Nonaktif':item._cmsRow?(item._isSeed?'Bawaan · diubah':'Konten admin'):'Bawaan'}</span></div>
            <p class="sub">${esc(subOf(item))}</p>
          </div>
          <div class="admin-actions">
            <button type="button" class="btn btn-secondary" data-edit-content="${esc(item.id)}">Edit</button>
            <button type="button" class="btn btn-soft" data-toggle-content="${esc(item.id)}">${item.is_active===false?'Aktifkan':'Nonaktifkan'}</button>
            ${item._cmsRow?`<button type="button" class="btn btn-soft" data-delete-content="${esc(item.id)}">${item._isSeed?'Pulihkan':'Hapus'}</button>`:''}
          </div>
        </article>`).join('')}</div>`:'<div class="card"><p class="sub">Belum ada konten yang cocok.</p></div>';

      body.querySelectorAll('[data-edit-content]').forEach(btn=>btn.onclick=()=>{
        const entry=items.find(x=>x.id===btn.dataset.editContent);
        if(entry)openContentModal(kind,entry,entry.id);
      });
      body.querySelectorAll('[data-toggle-content]').forEach(btn=>btn.onclick=async()=>{
        const entry=items.find(x=>x.id===btn.dataset.toggleContent);
        if(!entry)return;
        const nextActive=entry.is_active===false;
        const cleanPayload={...entry};
        delete cleanPayload._cmsRow;delete cleanPayload._isSeed;delete cleanPayload.is_active;delete cleanPayload.id;
        const rowObj={id:entry.id,kind,payload:cleanPayload,is_active:nextActive,updated_at:new Date().toISOString()};
        if(authClient&&!cmsErr){
          await authClient.from('cms_content').upsert({...rowObj,updated_by:S.userId},{onConflict:'id'});
        }
        const nextLocal=loadLocalCmsRows().filter(x=>x.id!==entry.id);
        nextLocal.unshift(rowObj);
        saveLocalCmsRows(nextLocal);setPublishedFromRows(nextLocal);
        toast(nextActive?'Konten diaktifkan.':'Konten dinonaktifkan.');
        adminPage();
      });
      body.querySelectorAll('[data-delete-content]').forEach(btn=>btn.onclick=async()=>{
        const entry=items.find(x=>x.id===btn.dataset.deleteContent);
        if(!entry)return;
        if(authClient&&!cmsErr){
          await authClient.from('cms_content').delete().eq('id',entry.id);
        }
        const nextLocal=loadLocalCmsRows().filter(x=>x.id!==entry.id);
        saveLocalCmsRows(nextLocal);setPublishedFromRows(nextLocal);
        toast(entry._isSeed?'Konten bawaan dipulihkan.':'Konten dihapus.');
        adminPage();
      });
    };

    body.querySelectorAll('[data-content-type]').forEach(btn=>btn.onclick=()=>{adminContentType=btn.dataset.contentType;adminContentSearch='';renderContentTab(body)});
    $('#addContent').onclick=()=>openContentModal(kind,{},'');
    $('#cmsSearch').oninput=drawCmsList;
    drawCmsList();
  }

  function renderUsersTab(body){
    const careers=getCareers();
    const cutoff=Date.now()-(Number(siteConfig.premiumDurationDays)||30)*24*60*60*1000;
    const userList=(profiles.length?profiles:[{id:S.userId||'self',full_name:S.name||'Admin',email:S.email||'-',status:S.status||'Admin',interest:S.interest||''}]).map(u=>{
      const pr=progressMap.get(u.id)?.state||(u.id===S.userId?extractSyncPayload(S):{});
      const activePay=rows.find(r=>r.user_id===u.id&&r.status==='approved'&&new Date(r.reviewed_at||r.created_at).getTime()>=cutoff);
      const plan=activePay?'Premium Mahasiswa':'Freemium';
      const goalCareer=careers.find(c=>c.id===pr.goal)?.n||'Belum dipilih';
      const quizDone=Array.isArray(pr.ans)&&pr.ans.length===Q.length&&pr.fin;
      const portCount=Array.isArray(pr.portfolio)?pr.portfolio.length:0;
      return{u,pr,plan,goalCareer,quizDone,portCount};
    });

    body.innerHTML=`
      <div class="card admin-table-wrap">
        <div class="admin-filters">
          <input id="admUserSearch" value="${esc(adminUserSearch)}" aria-label="Cari pengguna" placeholder="Cari nama, email, atau status pengguna">
          <select id="admUserPlan" aria-label="Filter paket pengguna">
            <option value="">Semua paket</option>
            <option value="Premium Mahasiswa"${adminUserPlan==='Premium Mahasiswa'?' selected':''}>Premium Mahasiswa</option>
            <option value="Freemium"${adminUserPlan==='Freemium'?' selected':''}>Freemium</option>
          </select>
        </div>
        <div id="admUserTableWrap"></div>
      </div>`;

    const drawUsers=()=>{
      const q=$('#admUserSearch').value.trim().toLowerCase(),pl=$('#admUserPlan').value;
      adminUserSearch=q;adminUserPlan=pl;
      const filtered=userList.filter(x=>{
        const hay=`${x.u.full_name} ${x.u.email} ${x.u.status} ${x.goalCareer}`.toLowerCase();
        return(!q||hay.includes(q))&&(!pl||x.plan===pl);
      });
      $('#admUserTableWrap').innerHTML=filtered.length?`<div class="admin-table-scroll"><table class="admin-data-table"><thead><tr><th>Nama & Email</th><th>Status</th><th>Paket</th><th>Target Karier</th><th>Tes</th><th>Portofolio</th><th>Aksi</th></tr></thead><tbody>${filtered.map(x=>`<tr><td><b>${esc(x.u.full_name||'Pengguna')}</b><br><small style="color:var(--muted)">${esc(x.u.email||x.u.id)}</small></td><td>${esc(x.u.status||'-')}</td><td><span class="tag ${x.plan==='Premium Mahasiswa'?'accent':''}">${esc(x.plan)}</span></td><td>${esc(x.goalCareer)}</td><td class="mono-num">${x.quizDone?'Selesai':'Belum'}</td><td class="mono-num">${x.portCount}</td><td><button type="button" class="btn btn-soft" data-user-detail="${esc(x.u.id)}">Detail</button></td></tr>`).join('')}</tbody></table></div>`:'<p class="sub">Tidak ada pengguna yang cocok dengan filter.</p>';

      body.querySelectorAll('[data-user-detail]').forEach(btn=>btn.onclick=()=>{
        const entry=userList.find(x=>x.u.id===btn.dataset.userDetail);
        if(!entry)return;
        const cvDone=Object.values(entry.pr.cvChecks||{}).filter(Boolean).length;
        modal(`
          <div class="section-kicker">Profil & progres pengguna</div>
          <h2>${esc(entry.u.full_name||entry.u.email||'Pengguna')}</h2>
          <p class="sub">${esc(entry.u.email||entry.u.id)} · ${esc(entry.u.status||'-')}</p>
          <div class="admin-note-box" style="margin-top:16px">
            <b>Paket:</b> ${esc(entry.plan)}<br>
            <b>Target karier:</b> ${esc(entry.goalCareer)}<br>
            <b>Tes Potensi:</b> ${entry.quizDone?'Selesai':'Belum selesai'}<br>
            <b>Portofolio tercatat:</b> ${entry.portCount} proyek<br>
            <b>Checklist CV:</b> ${cvDone} / ${CV_ITEMS.length} terpenuhi
          </div>
          <button type="button" class="btn btn-soft" id="closeUserDetail" style="margin-top:16px">Tutup</button>`);
        $('#closeUserDetail').onclick=()=>closeModal();
      });
    };
    $('#admUserSearch').oninput=drawUsers;$('#admUserPlan').onchange=drawUsers;drawUsers();
  }

  function renderSettingsTab(body){
    const flags=siteConfig.featureFlags||DEFAULT_SITE_CONFIG.featureFlags;
    const toggleMeta=[
      ['assessment','Tes Potensi','Kuis 8 pertanyaan reflektif dan grafik radar.'],
      ['roadmap','Peta Belajar','Tahapan belajar dan analisis skill inti.'],
      ['portfolio','Portofolio & CV','Pelacak proyek dan checklist kesiapan CV.'],
      ['interview','Latihan Wawancara STAR','Bank soal wawancara dan catatan draf STAR.'],
      ['jobs','Lowongan Kerja','Pencarian lowongan, lowongan kurasi, dan pelacak lamaran.'],
      ['articles','Artikel & Panduan','Kumpulan panduan karier dan cerita tokoh.'],
      ['certificates','Sertifikat','Katalog sertifikasi gratis dan berbayar.'],
      ['premiumPaywall','Gerbang Premium Mahasiswa','Batasi bank soal STAR & ekspor PDF CV khusus akun Premium.']
    ];
    body.innerHTML=`
      <form id="adminSettingsForm" class="grid" style="gap:16px">
        <div class="card">
          <div class="card-top"><h2>Kontrol Fitur & Modul CareerPath</h2><span class="tag">Real-time</span></div>
          <p class="sub" style="margin-bottom:16px">Aktifkan atau nonaktifkan fitur di navigasi pengguna kapan saja.</p>
          <div class="admin-toggle-grid">
            ${toggleMeta.map(([key,title,desc])=>`
              <div class="admin-toggle-row">
                <div><b>${esc(title)}</b><small>${esc(desc)}</small></div>
                <label class="toggle-control" aria-label="${esc(title)}"><input type="checkbox" data-flag="${key}"${flags[key]!==false?' checked':''}></label>
              </div>`).join('')}
          </div>
        </div>
        <div class="card">
          <div class="card-top"><h2>Pengaturan Pembayaran, Paket & Pengumuman</h2></div>
          <div class="form-row">
            <div class="field"><label for="cfgDana">Nomor DANA tujuan</label><input id="cfgDana" value="${esc(siteConfig.danaNumber)}" required></div>
            <div class="field"><label for="cfgPrice">Harga Premium (Rp)</label><input id="cfgPrice" type="number" min="1000" value="${Number(siteConfig.premiumPrice||19000)}" required></div>
            <div class="field"><label for="cfgDays">Masa aktif (hari)</label><input id="cfgDays" type="number" min="1" value="${Number(siteConfig.premiumDurationDays||30)}" required></div>
          </div>
          <div class="field" style="margin-top:12px"><label for="cfgInst">Label harga Paket Institusi</label><input id="cfgInst" value="${esc(siteConfig.institutionPriceLabel)}" required></div>
          <div class="field" style="margin-top:12px"><label for="cfgBanner">Banner pengumuman global (kosongkan untuk menyembunyikan)</label><input id="cfgBanner" value="${esc(siteConfig.maintenanceBanner||'')}" placeholder="Contoh: Pembaruan katalog sertifikat Desember 2026 sudah tersedia."></div>
          <div class="payment-actions">
            <button type="submit" class="btn btn-primary">Simpan pengaturan</button>
            <button type="button" class="btn btn-soft" id="resetCfgBtn">Pulihkan default</button>
          </div>
        </div>
      </form>`;

    const persistSettings=async nextCfg=>{
      siteConfig=nextCfg;
      saveLocalSiteConfig();
      applySiteConfigToUI();
      let remoteOk=false;
      if(authClient){
        try{
          const{error:cfgErr}=await authClient.from('app_settings').upsert({key:'platform_config',value:siteConfig,updated_at:new Date().toISOString(),updated_by:S.userId},{onConflict:'key'});
          if(!cfgErr)remoteOk=true;
        }catch{}
      }
      toast(remoteOk?'Pengaturan disimpan ke Supabase & diterapkan.':'Pengaturan disimpan lokal & diterapkan.');
    };

    $('#adminSettingsForm').onsubmit=async e=>{
      e.preventDefault();
      const nextFlags={};
      body.querySelectorAll('[data-flag]').forEach(cb=>{nextFlags[cb.dataset.flag]=cb.checked});
      await persistSettings({
        danaNumber:$('#cfgDana').value.trim()||'081228515708',
        premiumPrice:Number($('#cfgPrice').value)||19000,
        premiumDurationDays:Number($('#cfgDays').value)||30,
        institutionPriceLabel:$('#cfgInst').value.trim()||'Rp5.000–Rp10.000',
        maintenanceBanner:$('#cfgBanner').value.trim(),
        featureFlags:nextFlags
      });
    };
    $('#resetCfgBtn').onclick=async()=>{
      await persistSettings(structuredCloneSafe(DEFAULT_SITE_CONFIG));
      renderSettingsTab(body);
    };
  }

  function renderAdminTab(){
    page.querySelectorAll('[data-admin-tab]').forEach(b=>b.classList.toggle('active',b.dataset.adminTab===adminTab));
    const body=$('#adminBody');
    if(adminTab==='overview')renderOverviewTab(body);
    else if(adminTab==='payments')renderPaymentsTab(body);
    else if(adminTab==='content')renderContentTab(body);
    else if(adminTab==='users')renderUsersTab(body);
    else renderSettingsTab(body);
  }
  renderAdminTab();
}

function pricing(){
  const priceText='Rp'+Number(siteConfig.premiumPrice||19000).toLocaleString('id-ID');
  const durDays=Number(siteConfig.premiumDurationDays)||30;
  const instPrice=esc(siteConfig.institutionPriceLabel||'Rp5.000–Rp10.000');
  const danaNo=esc(siteConfig.danaNumber||'081228515708');
  $('#page-pricing').innerHTML=head('Paket CareerPath','Pilih dukungan yang cocok','Mulai gratis dengan fitur dasar, lalu tingkatkan sesuai kebutuhanmu.')+
    `<div class="pricing-current notice" style="margin-bottom:16px">Paket saat ini: <b>${esc(S.plan||'Freemium')}</b>.${S.latestPayment?.status==='pending'?' Pengajuan transfer DANA terakhirmu sedang menunggu verifikasi admin.':''}</div>`+
    `<div class="grid grid-3 pricing-grid">
      <article class="card pricing-card"><span class="tag pos">Mulai sekarang</span><h2>Freemium</h2><p class="price">Gratis<span>fitur dasar</span></p><p class="sub">Fitur dasar CareerPath untuk memulai perjalanan karier.</p><ul class="pricing-list"><li>Tes Potensi minat dan kekuatan</li><li>Peta Belajar 4 tahap dan analisis skill</li><li>Portofolio tracker dan 1 soal latihan STAR per karier</li></ul><button type="button" class="btn btn-secondary pricing-action" data-plan="Freemium">${S.plan==='Freemium'?'Paket aktif':'Gunakan gratis'}</button></article>
      <article class="card pricing-card pricing-featured"><span class="tag accent">Pilihan mahasiswa</span><h2>Premium Mahasiswa</h2><p class="price">${priceText}<span>per bulan</span></p><p class="sub">Pendampingan wawancara dan ekspor kesiapan karier penuh.</p><ul class="pricing-list"><li>Semua fitur Freemium</li><li>Bank lengkap 24 soal wawancara STAR dan poin penilaian</li><li>Ekspor ringkasan Portofolio & Checklist CV (PDF)</li></ul><button type="button" class="btn btn-primary pricing-action" data-plan="Premium Mahasiswa">${S.plan==='Premium Mahasiswa'?'Premium aktif':'Bayar via DANA'}</button></article>
      <article class="card pricing-card"><span class="tag warn">Untuk kampus</span><h2>Paket Institusi</h2><p class="price">${instPrice}<span>per mahasiswa / tahun</span></p><p class="sub">Harga per mahasiswa per tahun, disesuaikan dengan kebutuhan institusi.</p><ul class="pricing-list"><li>Akses CareerPath untuk mahasiswa</li><li>Dukungan implementasi institusi</li><li>Diskusikan skala dan kebutuhan kampus</li></ul><button type="button" class="btn btn-secondary pricing-action" id="institutionBtn">Hubungi tim institusi</button></article>
    </div>`+
    `<div class="notice pricing-note" style="margin-top:20px">Pembayaran Premium menggunakan transfer DANA manual ke <b>${danaNo}</b>. Akses aktif ${durDays} hari setelah admin memverifikasi transaksi.</div>`;
  $$('[data-plan]').forEach(b=>b.onclick=()=>{
    const plan=b.dataset.plan;
    if(plan==='Premium Mahasiswa'){requestPremiumPayment();return}
    if(isPremium()){toast('Paket Premium aktif hingga akhir periode.');return}
    S.plan='Freemium';save({syncCloud:false});pricing();toast('Paket Freemium dipilih.');
  });
  $('#institutionBtn').onclick=()=>{
    modal(`<span class="tag warn">Paket Institusi</span><h2 style="margin-top:12px">Diskusikan kebutuhan kampus</h2><p class="sub" style="margin-bottom:16px">Tinggalkan kontak institusi agar tim dapat menindaklanjuti kebutuhan dan jumlah mahasiswa.</p><form id="institutionForm"><div class="field"><label for="instName">Nama institusi</label><input id="instName" required minlength="2"></div><div class="field" style="margin-top:12px"><label for="instEmail">Email kontak</label><input id="instEmail" type="email" required></div><div class="field" style="margin-top:12px"><label for="instCount">Perkiraan jumlah mahasiswa</label><input id="instCount" type="number" min="1" required></div><div class="field" style="margin-top:12px"><label for="instNotes">Catatan kebutuhan (opsional)</label><textarea id="instNotes" placeholder="Contoh: butuh akses untuk program persiapan karier semester depan"></textarea></div><div style="display:flex;gap:8px;margin-top:16px"><button class="btn btn-primary" type="submit">Kirim pengajuan</button><button class="btn btn-soft" type="button" id="institutionCancel">Batal</button></div></form>`);
    $('#institutionCancel').onclick=()=>closeModal();
    $('#institutionForm').onsubmit=async e=>{
      e.preventDefault();
      const submit=e.currentTarget.querySelector('[type="submit"]');
      submit.disabled=true;
      const payload={
        institution_name:$('#instName').value.trim(),
        contact_email:$('#instEmail').value.trim(),
        estimated_students:Number($('#instCount').value),
        notes:$('#instNotes').value.trim()||null,
        user_id:S.authenticated&&S.userId?S.userId:null
      };
      let savedRemote=false;
      if(authClient){
        try{
          const{error}=await authClient.from('institution_inquiries').insert(payload);
          if(!error)savedRemote=true;
        }catch(err){}
      }
      if(!savedRemote){
        try{localStorage.setItem('careerpath_institution_interest',JSON.stringify({...payload,createdAt:new Date().toISOString()}))}catch(err){}
      }
      submit.disabled=false;
      closeModal();
      toast(savedRemote?'Pengajuan institusi terkirim ke tim CareerPath.':'Minat institusi tersimpan di perangkat ini.');
    };
  };
}

function openNotificationsModal(){
  const items=[];
  if(S.latestPayment){
    const st=S.latestPayment.status;
    const label=st==='approved'?'Disetujui':st==='rejected'?'Ditolak':'Menunggu verifikasi';
    items.push({title:`Pembayaran Premium: ${label}`,sub:`Ref ${S.latestPayment.transfer_reference}${S.latestPayment.admin_note?` · ${S.latestPayment.admin_note}`:''}`,page:'pricing'});
  }
  const next=nextSteps();
  items.push({title:next[0][0],sub:next[0][1],page:next[0][2]});
  items.push({title:next[1][0],sub:next[1][1],page:next[1][2]});
  if(S.saved.length||Object.values(S.applied).some(x=>x&&x!=='Belum')){
    items.push({title:'Pantau lowongan & lamaran',sub:`${S.saved.length} tersimpan · ${Object.values(S.applied).filter(x=>x&&x!=='Belum').length} aktif dilamar`,page:'jobs'});
  }
  modal(`<div class="section-kicker">Pusat notifikasi</div><h2 style="margin:4px 0 12px">Ringkasan pengingat</h2><div>${items.map(it=>`<div class="notify-item"><div><div class="item-title">${esc(it.title)}</div><div class="item-sub">${esc(it.sub)}</div></div><button type="button" class="text-link" data-notify-go="${esc(it.page)}">Buka</button></div>`).join('')}</div><button type="button" class="btn btn-soft" id="closeNotify" style="margin-top:16px">Tutup</button>`);
  $('#closeNotify').onclick=()=>closeModal();
  $$('[data-notify-go]').forEach(btn=>btn.onclick=()=>{closeModal();showPage(btn.dataset.notifyGo)});
}

const R={
  dashboard:dash,assessment:assess,recommendations:recs,roadmap:road,
  portfolio,interview,jobs:jobs,articles:arts,certificates,
  profile:prof,pricing,admin:adminPage,
  login:()=>accessPage('login'),signup:()=>accessPage('signup')
};
const VALID_PAGES=new Set([...Object.keys(R),'landing','features']);
const PROTECTED_PAGES=new Set([...Object.keys(R)].filter(page=>!['login','signup'].includes(page)));
try{
  const savedRoute=sessionStorage.getItem('careerpath_pending_route');
  if(savedRoute&&PROTECTED_PAGES.has(savedRoute))pendingProtectedRoute=savedRoute;
}catch{}
const pages=$$('.page'),shell=$('#app-shell'),publicMain=$('#publicMain'),marketingTopbar=$('#marketingTopbar');
const marketingMenuBtn=$('#marketingMenuBtn'),marketingNavPanel=$('#marketingNavPanel');
const mobileNavBtn=$('#mobileNavBtn'),appSidebar=$('#appSidebar'),sidebarBackdrop=$('#sidebarBackdrop'),closeSidebarBtn=$('#closeSidebarBtn');

function closeMobileDrawers(){
  if(marketingNavPanel?.classList.contains('is-open')){
    marketingNavPanel.classList.remove('is-open');
    marketingMenuBtn?.setAttribute('aria-expanded','false');
  }
  if(appSidebar?.classList.contains('is-open')){
    appSidebar.classList.remove('is-open');
    if(sidebarBackdrop)sidebarBackdrop.hidden=true;
    mobileNavBtn?.setAttribute('aria-expanded','false');
    if(mobileNavBtn&&!shell.hidden)mobileNavBtn.focus();
  }
}

marketingMenuBtn?.addEventListener('click',()=>{
  const open=marketingNavPanel.classList.toggle('is-open');
  marketingMenuBtn.setAttribute('aria-expanded',String(open));
});

mobileNavBtn?.addEventListener('click',()=>{
  appSidebar.classList.add('is-open');
  if(sidebarBackdrop)sidebarBackdrop.hidden=false;
  mobileNavBtn.setAttribute('aria-expanded','true');
  closeSidebarBtn?.focus();
});

closeSidebarBtn?.addEventListener('click',closeMobileDrawers);
sidebarBackdrop?.addEventListener('click',closeMobileDrawers);

function showPage(n,{updateHash=true}={}){
  if(!VALID_PAGES.has(n))n='landing';
  if(!S.isAdmin&&siteConfig.featureFlags&&siteConfig.featureFlags[n]===false){
    toast('Fitur ini sedang dinonaktifkan sementara oleh admin.');
    n='features';
  }
  if(PROTECTED_PAGES.has(n)&&!S.authenticated){
    pendingProtectedRoute=n;
    try{sessionStorage.setItem('careerpath_pending_route',n)}catch{}
    n='login';
    toast('Silakan masuk untuk membuka area akun.');
  }
  if(n==='admin'&&!S.isAdmin){n=S.authenticated?'dashboard':'login';toast('Akun ini belum memiliki izin admin.')}
  document.body.classList.toggle('admin-mode',Boolean(S.isAdmin));
  applySiteConfigToUI();
  closeMobileDrawers();
  if(R[n])R[n]();
  const isPublic=['landing','login','signup'].includes(n);
  document.body.classList.toggle('in-app',!isPublic);
  publicMain.hidden=!isPublic;
  marketingTopbar.hidden=!isPublic;
  shell.hidden=isPublic;
  pages.forEach(p=>p.classList.toggle('active',p.id==='page-'+n));
  mountIcons(document);
  const activePage=$('#page-'+n)||document;
  animateProgress(activePage);
  animatePercentages(activePage);
  $$('[data-page]').forEach(b=>{
    if(b.closest('.side-nav')||b.closest('.topnav')){
      const active=b.dataset.page===n;
      b.classList.toggle('active',active);
      if(active)b.setAttribute('aria-current','page');
      else b.removeAttribute('aria-current');
    }
  });
  if(updateHash&&location.hash!==`#${n}`&&!location.hash.includes('access_token=')){
    try{history.pushState(null,'',`#${n}`)}catch{location.hash=`#${n}`}
  }
  window.scrollTo({top:0,behavior:prefersReducedMotion()?'auto':'smooth'});
}

document.addEventListener('click',e=>{
  const demoSkill=e.target.closest('[data-demo-skill]');
  if(demoSkill){
    const checked=demoSkill.getAttribute('aria-pressed')!=='true';
    demoSkill.setAttribute('aria-pressed',String(checked));
    demoSkill.classList.toggle('is-checked',checked);
    demoSkill.querySelector('.check-box').innerHTML=icon(checked?'circle-check':'circle',16);
    demoSkill.querySelector('small').textContent=checked?'Dimiliki':'Target belajar';
    const count=$$('[data-demo-skill][aria-pressed="true"]').length;
    $('#showcaseSkillCount').textContent=`${count}/4 dimiliki`;
    $('#showcaseSkillProgress').style.width=`${count*25}%`;
    return;
  }
  const report=e.target.closest('[data-download-report]');
  if(report){e.preventDefault();downloadReport();return}
  const nav=e.target.closest('[data-page]');
  if(nav){e.preventDefault();showPage(nav.dataset.page);return}
  const anchor=e.target.closest('a[href^="#"]');
  if(anchor){
    const id=anchor.getAttribute('href');
    if(id&&id.length>1){
      const target=$(id);
      if(target){
        e.preventDefault();
        if(!$('#page-landing').classList.contains('active'))showPage('landing',{updateHash:false});
        requestAnimationFrame(()=>target.scrollIntoView({behavior:prefersReducedMotion()?'auto':'smooth',block:'start'}));
      }
    }
  }
});

window.addEventListener('hashchange',()=>{
  const h=location.hash.replace(/^#/,'');
  if(!h||h.includes('access_token=')||h.includes('type=recovery'))return;
  if(['tentang-kami','faq','kontak','privasi'].includes(h)){
    showPage('landing',{updateHash:false});
    requestAnimationFrame(()=>$(`#${h}`)?.scrollIntoView({behavior:prefersReducedMotion()?'auto':'smooth',block:'start'}));
    return;
  }
  if(VALID_PAGES.has(h))showPage(h,{updateHash:false});
});

$('#notifyBtn').onclick=openNotificationsModal;

$('#globalSearch').addEventListener('keydown',e=>{
  if(e.key!=='Enter')return;
  const v=e.target.value.trim().toLowerCase();
  if(!v)return;
  const c=getCareers().find(x=>(x.n+' '+x.sk.join(' ')).toLowerCase().includes(v));
  const artMatch=getArticles().some(a=>(a.t+' '+a.s+' '+a.tag).toLowerCase().includes(v));
  const certMatch=getCerts().some(x=>(x.title+' '+x.provider+' '+x.desc).toLowerCase().includes(v));

  if(/portofolio|cv|resume/.test(v))showPage('portfolio');
  else if(/wawancara|interview/.test(v))showPage('interview');
  else if(/lowongan|kerja|magang|remote/.test(v))showPage('jobs');
  else if(/roadmap|peta belajar|skill/.test(v))showPage('roadmap');
  else if(/paket|harga|premium|dana/.test(v))showPage('pricing');
  else if(c){S.goal=c.id;save();toast('Menampilkan '+c.n);showPage('recommendations')}
  else if(certMatch){certQuery=v;showPage('certificates')}
  else if(artMatch){articleQuery=v;showPage('articles')}
  else if(allJobs().some(j=>(j.t+j.c).toLowerCase().includes(v))){showPage('jobs');$('#jq').value=v;jlist()}
  else toast('Tidak ditemukan untuk "'+v+'".');
  e.target.value='';
});

$('#signOutBtn').onclick=async()=>{
  if(authClient){
    const {error}=await authClient.auth.signOut();
    if(error){toast(authErrorMessage(error));return}
  }
  await applySession(null);
  showPage('landing');
  toast('Kamu sudah keluar.');
};

function bootInitialRoute(){
  const rawHash=location.hash.replace(/^#/,'');
  if(['tentang-kami','faq','kontak','privasi'].includes(rawHash)){
    showPage('landing',{updateHash:false});
    requestAnimationFrame(()=>$(`#${rawHash}`)?.scrollIntoView({behavior:'auto',block:'start'}));
    return;
  }
  if(VALID_PAGES.has(rawHash)&&rawHash!=='landing'){
    if(PROTECTED_PAGES.has(rawHash))pendingProtectedRoute=rawHash;
    showPage(rawHash,{updateHash:false});
    return;
  }
  showPage('landing',{updateHash:false});
}

mountIcons();
updUser();
bootInitialRoute();
initializeAuth();
