"use client"

import type React from "react"
import { useState, useEffect } from "react"
import { initializeApp } from "firebase/app"
import { getAuth, signInWithPopup, GoogleAuthProvider, signOut, onAuthStateChanged, type User } from "firebase/auth"
import {
  getFirestore,
  collection,
  addDoc,
  serverTimestamp,
  query,
  where,
  onSnapshot,
  doc,
  updateDoc,
  deleteDoc,
} from "firebase/firestore"
import { getStorage, ref, uploadBytes, getDownloadURL } from "firebase/storage"
import { ChevronDown, Menu, X, Upload, Trash2, Zap } from "lucide-react"

// ============= FIREBASE CONFIGURATION =============
const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || "YOUR_API_KEY",
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || "YOUR_AUTH_DOMAIN",
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "YOUR_PROJECT_ID",
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || "YOUR_STORAGE_BUCKET",
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || "YOUR_MESSAGING_SENDER_ID",
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || "YOUR_APP_ID",
}

// Initialize Firebase
const app = initializeApp(firebaseConfig)
const auth = getAuth(app)
const db = getFirestore(app)
const storage = getStorage(app)

// Admin emails - tambahkan email admin yang diizinkan di sini
const ADMIN_EMAILS = ["admin@desagedunga.com", "your-admin-email@gmail.com"]

// ============= TYPES & INTERFACES =============
interface SuratData {
  id?: string
  userId: string
  userEmail: string
  userName: string
  jenisSurat: string
  namaLengkap: string
  nik: string
  nomorKK: string
  alamat: string
  nomorWhatsApp: string
  lampiranUrls: string[]
  status: "Diajukan" | "Diproses" | "Selesai" | "Ditolak"
  catatanAdmin?: string
  timestamp: any
  // Untuk Domisili
  jenisKelamin?: string
  tempatTanggalLahir?: string
  statusPerkawinan?: string
  agama?: string
  pekerjaan?: string
  // Untuk Tidak Mampu (fields sama dengan Domisili minimal)
  // Untuk Kematian
  alamatTempatTinggal?: string
  waktuMeninggal?: string
  tempatMeninggal?: string
  penyebabKematian?: string
  lokasiPemakaman?: string
  // Untuk Usaha
  deskripsiUsaha?: string
}

interface LaporanData {
  id?: string
  userId: string
  userEmail: string
  userName: string
  judulLaporan: string
  deskripsiPengaduan: string
  lampiranUrls: string[]
  status: "Diajukan" | "Diproses" | "Selesai" | "Ditolak"
  catatanAdmin?: string
  timestamp: any
}

// ============= MAIN APPLICATION COMPONENT =============
export default function BalaiDigitalApp() {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [currentPage, setCurrentPage] = useState<string>("dashboard")
  const [selectedSuratType, setSelectedSuratType] = useState<string>("")
  const [isAdmin, setIsAdmin] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  // Monitor auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser)
      if (currentUser) {
        setIsAdmin(ADMIN_EMAILS.includes(currentUser.email || ""))
        setCurrentPage("dashboard")
      } else {
        setCurrentPage("login")
      }
      setLoading(false)
    })
    return () => unsubscribe()
  }, [])

  const handleGoogleLogin = async () => {
    try {
      const provider = new GoogleAuthProvider()
      await signInWithPopup(auth, provider)
    } catch (error) {
      console.error("Login error:", error)
      alert("Gagal login. Silakan coba lagi.")
    }
  }

  const handleLogout = async () => {
    try {
      await signOut(auth)
      setCurrentPage("login")
    } catch (error) {
      console.error("Logout error:", error)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-gray-100 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto"></div>
          <p className="mt-4 text-gray-600">Memuat aplikasi...</p>
        </div>
      </div>
    )
  }

  // ============= RENDER PAGES =============
  if (currentPage === "login") {
    return <LoginPage onLogin={handleGoogleLogin} />
  }

  if (currentPage === "dashboard" && user) {
    return (
      <DashboardPage
        user={user}
        isAdmin={isAdmin}
        onLogout={handleLogout}
        onNavigate={setCurrentPage}
        onSelectSurat={setSelectedSuratType}
        mobileMenuOpen={mobileMenuOpen}
        setMobileMenuOpen={setMobileMenuOpen}
      />
    )
  }

  if (currentPage === "pilihSurat" && user) {
    return <PilihSuratPage user={user} onNavigate={setCurrentPage} onSelectSurat={setSelectedSuratType} />
  }

  if (currentPage === "formSurat" && user) {
    return (
      <FormSuratPage user={user} suratType={selectedSuratType} onNavigate={setCurrentPage} storage={storage} db={db} />
    )
  }

  if (currentPage === "formLaporan" && user) {
    return <FormLaporanPage user={user} onNavigate={setCurrentPage} storage={storage} db={db} />
  }

  if (currentPage === "adminPanel" && user && isAdmin) {
    return <AdminPanelPage user={user} db={db} onNavigate={setCurrentPage} />
  }

  return null
}

// ============= LOGIN PAGE COMPONENT =============
function LoginPage({ onLogin }: { onLogin: () => void }) {
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-gray-100 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl p-8 max-w-md w-full text-center">
        <div className="mb-6">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-blue-100 rounded-full mb-4">
            <Zap className="w-8 h-8 text-blue-600" />
          </div>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Balai Digital</h1>
          <p className="text-lg font-semibold text-blue-600">Desa Gedung Harapan</p>
        </div>
        <div className="mb-8">
          <p className="text-gray-600">Sistem Informasi Surat Desa</p>
          <p className="text-sm text-gray-500 mt-2">
            Ajukan surat dan laporan dengan mudah melalui platform digital kami
          </p>
        </div>
        <button
          onClick={onLogin}
          className="w-full bg-blue-500 hover:bg-blue-600 text-white font-bold py-3 rounded-lg transition"
        >
          Login dengan Google
        </button>
      </div>
    </div>
  )
}

// ============= DASHBOARD PAGE COMPONENT =============
function DashboardPage({
  user,
  isAdmin,
  onLogout,
  onNavigate,
  onSelectSurat,
  mobileMenuOpen,
  setMobileMenuOpen,
}: {
  user: User
  isAdmin: boolean
  onLogout: () => void
  onNavigate: (page: string) => void
  onSelectSurat: (type: string) => void
  mobileMenuOpen: boolean
  setMobileMenuOpen: (open: boolean) => void
}) {
  const [suratList, setSuratList] = useState<SuratData[]>([])
  const [laporanList, setLaporanList] = useState<LaporanData[]>([])
  const [faqOpen, setFaqOpen] = useState<number | null>(null)

  useEffect(() => {
    // Real-time listener untuk surat
    const q = query(collection(db, "surat_pengajuan"), where("userId", "==", user.uid))
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      })) as SuratData[]
      setSuratList(data)
    })

    return () => unsubscribe()
  }, [user.uid])

  useEffect(() => {
    // Real-time listener untuk laporan
    const q = query(collection(db, "laporan_pengaduan"), where("userId", "==", user.uid))
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      })) as LaporanData[]
      setLaporanList(data)
    })

    return () => unsubscribe()
  }, [user.uid])

  const faqItems = [
    {
      q: "Apa itu Surat Keterangan Domisili?",
      a: "Surat Keterangan Domisili adalah surat yang menyatakan bahwa seseorang berdomisili di suatu alamat tertentu di Desa Gedung Harapan.",
    },
    {
      q: "Berapa lama proses pembuatan surat?",
      a: "Proses pembuatan surat biasanya memakan waktu 2-3 hari kerja setelah pengajuan diterima oleh pihak desa.",
    },
    {
      q: "Apa saja lampiran yang diperlukan untuk Surat Keterangan Tidak Mampu?",
      a: "Lampiran yang diperlukan adalah fotokopi KTP, KK, dan surat pernyataan dari ketua RT/RW.",
    },
    {
      q: "Bagaimana cara mengambil surat yang sudah selesai?",
      a: "Setelah surat selesai, Anda akan mendapatkan notifikasi. Silakan ambil surat langsung di Kantor Desa Gedung Harapan pada jam kerja.",
    },
  ]

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-blue-500 rounded-lg flex items-center justify-center">
              <Zap className="w-6 h-6 text-white" />
            </div>
            <div className="hidden sm:block">
              <h1 className="text-lg font-bold text-gray-900">Balai Digital Desa</h1>
              <p className="text-xs text-gray-500">Gedung Harapan</p>
            </div>
          </div>

          <button onClick={() => setMobileMenuOpen(!mobileMenuOpen)} className="sm:hidden">
            {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>

          <nav className="hidden sm:flex items-center space-x-4">
            {isAdmin && (
              <button
                onClick={() => onNavigate("adminPanel")}
                className="px-4 py-2 text-blue-600 font-medium hover:bg-blue-50 rounded"
              >
                Admin Panel
              </button>
            )}
            <button onClick={onLogout} className="px-4 py-2 bg-red-100 text-red-600 rounded hover:bg-red-200">
              Keluar
            </button>
          </nav>
        </div>

        {/* Mobile menu */}
        {mobileMenuOpen && (
          <div className="sm:hidden border-t border-gray-200 p-4 space-y-2">
            {isAdmin && (
              <button
                onClick={() => {
                  onNavigate("adminPanel")
                  setMobileMenuOpen(false)
                }}
                className="w-full px-4 py-2 text-blue-600 font-medium hover:bg-blue-50 rounded text-left"
              >
                Admin Panel
              </button>
            )}
            <button onClick={onLogout} className="w-full px-4 py-2 bg-red-100 text-red-600 rounded hover:bg-red-200">
              Keluar
            </button>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 py-8">
        {/* Welcome */}
        <div className="bg-white rounded-lg shadow p-6 mb-8">
          <h2 className="text-2xl font-bold text-gray-900">Selamat Datang, {user.displayName || "Pengguna"}</h2>
          <p className="text-gray-600 mt-2">{user.email}</p>
        </div>

        {/* Surat Section */}
        <div className="bg-white rounded-lg shadow p-6 mb-8">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-xl font-bold text-gray-900">Surat Diajukan</h3>
            <button
              onClick={() => {
                onSelectSurat("")
                onNavigate("pilihSurat")
              }}
              className="bg-green-500 hover:bg-green-600 text-white px-4 py-2 rounded font-medium"
            >
              + Ajukan
            </button>
          </div>

          {suratList.length === 0 ? (
            <div className="text-center py-8">
              <p className="text-red-600 font-medium">Belum ada data</p>
            </div>
          ) : (
            <div className="space-y-4">
              {suratList.map((surat) => (
                <div key={surat.id} className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="font-semibold text-gray-900">{surat.jenisSurat}</p>
                      <p className="text-sm text-gray-600">NIK: {surat.nik}</p>
                      <p className="text-xs text-gray-500 mt-2">
                        {new Date(surat.timestamp?.toDate?.() || new Date()).toLocaleDateString("id-ID")}
                      </p>
                    </div>
                    <span
                      className={`px-3 py-1 rounded-full text-sm font-medium ${
                        surat.status === "Selesai"
                          ? "bg-green-100 text-green-700"
                          : surat.status === "Ditolak"
                            ? "bg-red-100 text-red-700"
                            : surat.status === "Diproses"
                              ? "bg-yellow-100 text-yellow-700"
                              : "bg-blue-100 text-blue-700"
                      }`}
                    >
                      {surat.status}
                    </span>
                  </div>
                  {surat.catatanAdmin && (
                    <p className="text-sm text-gray-600 mt-3 p-2 bg-gray-50 rounded">
                      <strong>Catatan:</strong> {surat.catatanAdmin}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Laporan Section */}
        <div className="bg-white rounded-lg shadow p-6 mb-8">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-xl font-bold text-gray-900">Laporan Pengaduan</h3>
            <button
              onClick={() => onNavigate("formLaporan")}
              className="bg-green-500 hover:bg-green-600 text-white px-4 py-2 rounded font-medium"
            >
              + Ajukan
            </button>
          </div>

          {laporanList.length === 0 ? (
            <div className="text-center py-8">
              <p className="text-red-600 font-medium">Belum ada data</p>
            </div>
          ) : (
            <div className="space-y-4">
              {laporanList.map((laporan) => (
                <div key={laporan.id} className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="font-semibold text-gray-900">{laporan.judulLaporan}</p>
                      <p className="text-sm text-gray-600 mt-1">{laporan.deskripsiPengaduan.substring(0, 100)}...</p>
                      <p className="text-xs text-gray-500 mt-2">
                        {new Date(laporan.timestamp?.toDate?.() || new Date()).toLocaleDateString("id-ID")}
                      </p>
                    </div>
                    <span
                      className={`px-3 py-1 rounded-full text-sm font-medium whitespace-nowrap ml-4 ${
                        laporan.status === "Selesai"
                          ? "bg-green-100 text-green-700"
                          : laporan.status === "Ditolak"
                            ? "bg-red-100 text-red-700"
                            : laporan.status === "Diproses"
                              ? "bg-yellow-100 text-yellow-700"
                              : "bg-blue-100 text-blue-700"
                      }`}
                    >
                      {laporan.status}
                    </span>
                  </div>
                  {laporan.catatanAdmin && (
                    <p className="text-sm text-gray-600 mt-3 p-2 bg-gray-50 rounded">
                      <strong>Catatan:</strong> {laporan.catatanAdmin}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* FAQ Section */}
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-xl font-bold text-gray-900 mb-6">Pertanyaan Umum (FAQ)</h3>
          <div className="space-y-3">
            {faqItems.map((item, index) => (
              <div key={index} className="border border-gray-200 rounded-lg overflow-hidden">
                <button
                  onClick={() => setFaqOpen(faqOpen === index ? null : index)}
                  className="w-full px-4 py-3 flex items-center justify-between hover:bg-gray-50"
                >
                  <span className="font-medium text-gray-900 text-left">{item.q}</span>
                  <ChevronDown
                    className={`w-5 h-5 text-gray-600 transition-transform ${faqOpen === index ? "rotate-180" : ""}`}
                  />
                </button>
                {faqOpen === index && (
                  <div className="px-4 py-3 bg-gray-50 border-t border-gray-200">
                    <p className="text-gray-700">{item.a}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  )
}

// ============= PILIH SURAT PAGE =============
function PilihSuratPage({
  user,
  onNavigate,
  onSelectSurat,
}: {
  user: User
  onNavigate: (page: string) => void
  onSelectSurat: (type: string) => void
}) {
  const suratTypes = [
    {
      id: "Domisili",
      title: "Surat Keterangan Domisili",
      description: "Untuk membuktikan tempat tinggal resmi Anda di desa ini.",
    },
    {
      id: "Tidak Mampu",
      title: "Surat Keterangan Tidak Mampu",
      description: "Untuk keperluan bantuan sosial dan program pemerintah lainnya.",
    },
    {
      id: "Kematian",
      title: "Surat Keterangan Kematian",
      description: "Untuk proses administrasi setelah terjadinya kematian.",
    },
    {
      id: "Usaha",
      title: "Surat Keterangan Usaha",
      description: "Untuk keperluan perizinan usaha dan NPWP.",
    },
  ]

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 py-4 flex items-center space-x-4">
          <button onClick={() => onNavigate("dashboard")} className="text-gray-600 hover:text-gray-900">
            ← Kembali
          </button>
          <h1 className="text-2xl font-bold text-gray-900">Pilih Jenis Surat</h1>
        </div>
      </header>

      {/* Content */}
      <main className="max-w-4xl mx-auto px-4 py-8">
        <div className="grid md:grid-cols-2 gap-6">
          {suratTypes.map((surat) => (
            <div key={surat.id} className="bg-white rounded-lg shadow hover:shadow-lg transition p-6">
              <h3 className="text-lg font-bold text-gray-900 mb-2">{surat.title}</h3>
              <p className="text-gray-600 mb-4">{surat.description}</p>
              <button
                onClick={() => {
                  onSelectSurat(surat.id)
                  onNavigate("formSurat")
                }}
                className="w-full bg-green-500 hover:bg-green-600 text-white py-2 rounded font-medium"
              >
                Pilih
              </button>
            </div>
          ))}
        </div>
      </main>
    </div>
  )
}

// ============= FORM SURAT PAGE =============
function FormSuratPage({
  user,
  suratType,
  onNavigate,
  storage,
  db,
}: {
  user: User
  suratType: string
  onNavigate: (page: string) => void
  storage: any
  db: any
}) {
  const [formData, setFormData] = useState<Partial<SuratData>>({
    namaLengkap: "",
    nik: "",
    nomorKK: "",
    alamat: "",
    nomorWhatsApp: "",
    jenisKelamin: "",
    tempatTanggalLahir: "",
    statusPerkawinan: "",
    agama: "",
    pekerjaan: "",
    alamatTempatTinggal: "",
    waktuMeninggal: "",
    tempatMeninggal: "",
    penyebabKematian: "",
    lokasiPemakaman: "",
    deskripsiUsaha: "",
  })

  const [files, setFiles] = useState<File[]>([])
  const [uploading, setUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [submitted, setSubmitted] = useState(false)

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }))
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      setFiles(Array.from(e.target.files))
    }
  }

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (e.dataTransfer.files) {
      setFiles(Array.from(e.dataTransfer.files))
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    // Validasi
    if (!formData.namaLengkap || !formData.nik || !formData.nomorKK || !formData.alamat || !formData.nomorWhatsApp) {
      alert("Silakan isi semua field yang wajib")
      return
    }

    setUploading(true)

    try {
      // Upload files
      const lampiranUrls: string[] = []
      for (let i = 0; i < files.length; i++) {
        const file = files[i]
        const timestamp = Date.now()
        const storageRef = ref(storage, `lampiran/${user.uid}/${timestamp}_${file.name}`)
        await uploadBytes(storageRef, file)
        const downloadURL = await getDownloadURL(storageRef)
        lampiranUrls.push(downloadURL)
        setUploadProgress(Math.round(((i + 1) / files.length) * 100))
      }

      // Save to Firestore
      const suratDataToSave: SuratData = {
        userId: user.uid,
        userEmail: user.email || "",
        userName: user.displayName || "",
        jenisSurat: suratType,
        lampiranUrls,
        status: "Diajukan",
        timestamp: serverTimestamp(),
        ...formData,
      } as SuratData

      await addDoc(collection(db, "surat_pengajuan"), suratDataToSave)

      setSubmitted(true)
      setTimeout(() => {
        onNavigate("dashboard")
      }, 2000)
    } catch (error) {
      console.error("Error submitting form:", error)
      alert("Gagal mengirim formulir. Silakan coba lagi.")
      setUploading(false)
    }
  }

  if (submitted) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-lg shadow-lg p-8 text-center max-w-md">
          <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <Zap className="w-8 h-8 text-green-600" />
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Berhasil!</h2>
          <p className="text-gray-600">Surat Anda telah berhasil diajukan. Kami akan memproses dalam 2-3 hari kerja.</p>
          <p className="text-sm text-gray-500 mt-4">Mengalihkan ke dashboard...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center space-x-4">
          <button onClick={() => onNavigate("pilihSurat")} className="text-gray-600 hover:text-gray-900">
            ← Kembali
          </button>
          <h1 className="text-2xl font-bold text-gray-900">Formulir {suratType}</h1>
        </div>
      </header>

      {/* Form */}
      <main className="max-w-4xl mx-auto px-4 py-8">
        <form onSubmit={handleSubmit} className="bg-white rounded-lg shadow p-6 space-y-6">
          {/* Common Fields */}
          <div>
            <h3 className="text-lg font-bold text-gray-900 mb-4">Informasi Pribadi</h3>
            <div className="space-y-4">
              <input
                type="text"
                name="namaLengkap"
                placeholder="Nama Lengkap *"
                value={formData.namaLengkap}
                onChange={handleInputChange}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <input
                type="text"
                name="nik"
                placeholder="NIK (16 digit) *"
                value={formData.nik}
                onChange={handleInputChange}
                maxLength={16}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <input
                type="text"
                name="nomorKK"
                placeholder="Nomor Kartu Keluarga *"
                value={formData.nomorKK}
                onChange={handleInputChange}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <textarea
                name="alamat"
                placeholder="Alamat Lengkap *"
                value={formData.alamat}
                onChange={handleInputChange}
                rows={3}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <input
                type="tel"
                name="nomorWhatsApp"
                placeholder="Nomor WhatsApp *"
                value={formData.nomorWhatsApp}
                onChange={handleInputChange}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          {/* Specific Fields */}
          {(suratType === "Domisili" || suratType === "Tidak Mampu") && (
            <div>
              <h3 className="text-lg font-bold text-gray-900 mb-4">Informasi Tambahan</h3>
              <div className="space-y-4">
                <input
                  type="text"
                  name="jenisKelamin"
                  placeholder="Jenis Kelamin"
                  value={formData.jenisKelamin}
                  onChange={handleInputChange}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <input
                  type="text"
                  name="tempatTanggalLahir"
                  placeholder="Tempat & Tanggal Lahir"
                  value={formData.tempatTanggalLahir}
                  onChange={handleInputChange}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <input
                  type="text"
                  name="pekerjaan"
                  placeholder="Pekerjaan"
                  value={formData.pekerjaan}
                  onChange={handleInputChange}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              {suratType === "Domisili" && (
                <div className="space-y-4 mt-4">
                  <input
                    type="text"
                    name="statusPerkawinan"
                    placeholder="Status Perkawinan"
                    value={formData.statusPerkawinan}
                    onChange={handleInputChange}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <input
                    type="text"
                    name="agama"
                    placeholder="Agama"
                    value={formData.agama}
                    onChange={handleInputChange}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              )}
            </div>
          )}

          {suratType === "Kematian" && (
            <div>
              <h3 className="text-lg font-bold text-gray-900 mb-4">Informasi Kematian</h3>
              <div className="space-y-4">
                <input
                  type="text"
                  name="jenisKelamin"
                  placeholder="Jenis Kelamin"
                  value={formData.jenisKelamin}
                  onChange={handleInputChange}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <input
                  type="text"
                  name="tempatTanggalLahir"
                  placeholder="Tempat & Tanggal Lahir"
                  value={formData.tempatTanggalLahir}
                  onChange={handleInputChange}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <input
                  type="text"
                  name="alamatTempatTinggal"
                  placeholder="Alamat Tempat Tinggal"
                  value={formData.alamatTempatTinggal}
                  onChange={handleInputChange}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <input
                  type="text"
                  name="waktuMeninggal"
                  placeholder="Waktu Meninggal"
                  value={formData.waktuMeninggal}
                  onChange={handleInputChange}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <input
                  type="text"
                  name="tempatMeninggal"
                  placeholder="Tempat Meninggal"
                  value={formData.tempatMeninggal}
                  onChange={handleInputChange}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <textarea
                  name="penyebabKematian"
                  placeholder="Penyebab Kematian"
                  value={formData.penyebabKematian}
                  onChange={handleInputChange}
                  rows={2}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <input
                  type="text"
                  name="lokasiPemakaman"
                  placeholder="Lokasi Pemakaman"
                  value={formData.lokasiPemakaman}
                  onChange={handleInputChange}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
          )}

          {suratType === "Usaha" && (
            <div>
              <h3 className="text-lg font-bold text-gray-900 mb-4">Informasi Usaha</h3>
              <div className="space-y-4">
                <input
                  type="text"
                  name="tempatTanggalLahir"
                  placeholder="Tempat & Tanggal Lahir"
                  value={formData.tempatTanggalLahir}
                  onChange={handleInputChange}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <input
                  type="text"
                  name="agama"
                  placeholder="Agama"
                  value={formData.agama}
                  onChange={handleInputChange}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <input
                  type="text"
                  name="statusPerkawinan"
                  placeholder="Status Perkawinan"
                  value={formData.statusPerkawinan}
                  onChange={handleInputChange}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <input
                  type="text"
                  name="pekerjaan"
                  placeholder="Jenis Pekerjaan/Usaha"
                  value={formData.pekerjaan}
                  onChange={handleInputChange}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <textarea
                  name="deskripsiUsaha"
                  placeholder="Deskripsikan usaha Anda"
                  value={formData.deskripsiUsaha}
                  onChange={handleInputChange}
                  rows={3}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
          )}

          {/* File Upload */}
          <div>
            <h3 className="text-lg font-bold text-gray-900 mb-4">Lampiran Dokumen</h3>
            <div
              onDragOver={handleDragOver}
              onDrop={handleDrop}
              className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center cursor-pointer hover:border-blue-500 transition"
            >
              <Upload className="w-8 h-8 text-gray-400 mx-auto mb-2" />
              <p className="text-gray-600 font-medium">Drag & drop file di sini</p>
              <p className="text-sm text-gray-500 mb-3">atau</p>
              <input type="file" multiple onChange={handleFileChange} className="hidden" id="fileInput" />
              <label
                htmlFor="fileInput"
                className="inline-block bg-blue-500 text-white px-4 py-2 rounded cursor-pointer hover:bg-blue-600"
              >
                Pilih File
              </label>
            </div>

            {files.length > 0 && (
              <div className="mt-4 space-y-2">
                {files.map((file, index) => (
                  <div key={index} className="flex items-center justify-between bg-gray-50 p-3 rounded">
                    <span className="text-sm text-gray-700">{file.name}</span>
                    <button
                      type="button"
                      onClick={() => setFiles(files.filter((_, i) => i !== index))}
                      className="text-red-600 hover:text-red-700"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {uploading && (
              <div className="mt-4">
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div
                    className="bg-blue-500 h-2 rounded-full transition"
                    style={{ width: `${uploadProgress}%` }}
                  ></div>
                </div>
                <p className="text-sm text-gray-600 mt-2">{uploadProgress}% terupload</p>
              </div>
            )}
          </div>

          {/* Buttons */}
          <div className="flex gap-4">
            <button
              type="button"
              onClick={() => onNavigate("pilihSurat")}
              className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={uploading}
              className="flex-1 bg-blue-500 hover:bg-blue-600 disabled:bg-gray-400 text-white px-4 py-2 rounded-lg font-medium"
            >
              {uploading ? "Mengirim..." : "Ajukan"}
            </button>
          </div>
        </form>
      </main>
    </div>
  )
}

// ============= FORM LAPORAN PAGE =============
function FormLaporanPage({
  user,
  onNavigate,
  storage,
  db,
}: {
  user: User
  onNavigate: (page: string) => void
  storage: any
  db: any
}) {
  const [formData, setFormData] = useState({
    judulLaporan: "",
    deskripsiPengaduan: "",
  })

  const [files, setFiles] = useState<File[]>([])
  const [uploading, setUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [submitted, setSubmitted] = useState(false)

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }))
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      setFiles(Array.from(e.target.files))
    }
  }

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (e.dataTransfer.files) {
      setFiles(Array.from(e.dataTransfer.files))
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!formData.judulLaporan || !formData.deskripsiPengaduan) {
      alert("Silakan isi semua field yang wajib")
      return
    }

    setUploading(true)

    try {
      const lampiranUrls: string[] = []
      for (let i = 0; i < files.length; i++) {
        const file = files[i]
        const timestamp = Date.now()
        const storageRef = ref(storage, `laporan/${user.uid}/${timestamp}_${file.name}`)
        await uploadBytes(storageRef, file)
        const downloadURL = await getDownloadURL(storageRef)
        lampiranUrls.push(downloadURL)
        setUploadProgress(Math.round(((i + 1) / files.length) * 100))
      }

      const laporanDataToSave: LaporanData = {
        userId: user.uid,
        userEmail: user.email || "",
        userName: user.displayName || "",
        judulLaporan: formData.judulLaporan,
        deskripsiPengaduan: formData.deskripsiPengaduan,
        lampiranUrls,
        status: "Diajukan",
        timestamp: serverTimestamp(),
      }

      await addDoc(collection(db, "laporan_pengaduan"), laporanDataToSave)

      setSubmitted(true)
      setTimeout(() => {
        onNavigate("dashboard")
      }, 2000)
    } catch (error) {
      console.error("Error submitting form:", error)
      alert("Gagal mengirim laporan. Silakan coba lagi.")
      setUploading(false)
    }
  }

  if (submitted) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-lg shadow-lg p-8 text-center max-w-md">
          <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <Zap className="w-8 h-8 text-green-600" />
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Berhasil!</h2>
          <p className="text-gray-600">Laporan Anda telah berhasil diajukan. Terima kasih atas masukan Anda.</p>
          <p className="text-sm text-gray-500 mt-4">Mengalihkan ke dashboard...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center space-x-4">
          <button onClick={() => onNavigate("dashboard")} className="text-gray-600 hover:text-gray-900">
            ← Kembali
          </button>
          <h1 className="text-2xl font-bold text-gray-900">Laporan Pengaduan</h1>
        </div>
      </header>

      {/* Form */}
      <main className="max-w-4xl mx-auto px-4 py-8">
        <form onSubmit={handleSubmit} className="bg-white rounded-lg shadow p-6 space-y-6">
          <div className="space-y-4">
            <input
              type="text"
              name="judulLaporan"
              placeholder="Judul Laporan *"
              value={formData.judulLaporan}
              onChange={handleInputChange}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <textarea
              name="deskripsiPengaduan"
              placeholder="Deskripsi Pengaduan *"
              value={formData.deskripsiPengaduan}
              onChange={handleInputChange}
              rows={5}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* File Upload */}
          <div>
            <h3 className="text-lg font-bold text-gray-900 mb-4">Lampiran (Opsional)</h3>
            <div
              onDragOver={handleDragOver}
              onDrop={handleDrop}
              className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center cursor-pointer hover:border-blue-500 transition"
            >
              <Upload className="w-8 h-8 text-gray-400 mx-auto mb-2" />
              <p className="text-gray-600 font-medium">Drag & drop file di sini</p>
              <p className="text-sm text-gray-500 mb-3">atau</p>
              <input type="file" multiple onChange={handleFileChange} className="hidden" id="fileInput" />
              <label
                htmlFor="fileInput"
                className="inline-block bg-blue-500 text-white px-4 py-2 rounded cursor-pointer hover:bg-blue-600"
              >
                Pilih File
              </label>
            </div>

            {files.length > 0 && (
              <div className="mt-4 space-y-2">
                {files.map((file, index) => (
                  <div key={index} className="flex items-center justify-between bg-gray-50 p-3 rounded">
                    <span className="text-sm text-gray-700">{file.name}</span>
                    <button
                      type="button"
                      onClick={() => setFiles(files.filter((_, i) => i !== index))}
                      className="text-red-600 hover:text-red-700"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {uploading && (
              <div className="mt-4">
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div
                    className="bg-blue-500 h-2 rounded-full transition"
                    style={{ width: `${uploadProgress}%` }}
                  ></div>
                </div>
                <p className="text-sm text-gray-600 mt-2">{uploadProgress}% terupload</p>
              </div>
            )}
          </div>

          {/* Buttons */}
          <div className="flex gap-4">
            <button
              type="button"
              onClick={() => onNavigate("dashboard")}
              className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={uploading}
              className="flex-1 bg-blue-500 hover:bg-blue-600 disabled:bg-gray-400 text-white px-4 py-2 rounded-lg font-medium"
            >
              {uploading ? "Mengirim..." : "Ajukan"}
            </button>
          </div>
        </form>
      </main>
    </div>
  )
}

// ============= ADMIN PANEL PAGE =============
function AdminPanelPage({
  user,
  db,
  onNavigate,
}: {
  user: User
  db: any
  onNavigate: (page: string) => void
}) {
  const [tabActive, setTabActive] = useState<"surat" | "laporan">("surat")
  const [suratList, setSuratList] = useState<SuratData[]>([])
  const [laporanList, setLaporanList] = useState<LaporanData[]>([])
  const [selectedItem, setSelectedItem] = useState<SuratData | LaporanData | null>(null)
  const [editStatus, setEditStatus] = useState("")
  const [editCatatan, setEditCatatan] = useState("")
  const [updating, setUpdating] = useState(false)

  useEffect(() => {
    // Load semua surat (admin melihat semua)
    const q = query(collection(db, "surat_pengajuan"))
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      })) as SuratData[]
      setSuratList(data)
    })
    return () => unsubscribe()
  }, [])

  useEffect(() => {
    // Load semua laporan (admin melihat semua)
    const q = query(collection(db, "laporan_pengaduan"))
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      })) as LaporanData[]
      setLaporanList(data)
    })
    return () => unsubscribe()
  }, [])

  const handleSelectItem = (item: SuratData | LaporanData) => {
    setSelectedItem(item)
    setEditStatus(item.status)
    setEditCatatan(item.catatanAdmin || "")
  }

  const handleUpdateStatus = async () => {
    if (!selectedItem || !selectedItem.id) return

    setUpdating(true)
    try {
      const collectionName = "jenisSurat" in selectedItem ? "surat_pengajuan" : "laporan_pengaduan"
      const docRef = doc(db, collectionName, selectedItem.id)

      await updateDoc(docRef, {
        status: editStatus,
        catatanAdmin: editCatatan,
      })

      setSelectedItem(null)
    } catch (error) {
      console.error("Error updating:", error)
      alert("Gagal memperbarui status")
    } finally {
      setUpdating(false)
    }
  }

  const handleDelete = async () => {
    if (!selectedItem || !selectedItem.id) return

    if (!window.confirm("Yakin ingin menghapus?")) return

    try {
      const collectionName = "jenisSurat" in selectedItem ? "surat_pengajuan" : "laporan_pengaduan"
      const docRef = doc(db, collectionName, selectedItem.id)
      await deleteDoc(docRef)
      setSelectedItem(null)
    } catch (error) {
      console.error("Error deleting:", error)
      alert("Gagal menghapus")
    }
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 py-4 flex items-center justify-between">
          <h1 className="text-2xl font-bold text-gray-900">Admin Panel</h1>
          <button onClick={() => onNavigate("dashboard")} className="text-gray-600 hover:text-gray-900">
            ← Dashboard
          </button>
        </div>
      </header>

      {/* Content */}
      <main className="max-w-7xl mx-auto px-4 py-8">
        <div className="grid md:grid-cols-3 gap-8">
          {/* Left - List */}
          <div className="md:col-span-2">
            <div className="bg-white rounded-lg shadow">
              {/* Tabs */}
              <div className="flex border-b border-gray-200">
                <button
                  onClick={() => setTabActive("surat")}
                  className={`flex-1 py-4 px-4 text-center font-medium ${
                    tabActive === "surat"
                      ? "border-b-2 border-blue-500 text-blue-600"
                      : "text-gray-600 hover:text-gray-900"
                  }`}
                >
                  Surat Pengajuan ({suratList.length})
                </button>
                <button
                  onClick={() => setTabActive("laporan")}
                  className={`flex-1 py-4 px-4 text-center font-medium ${
                    tabActive === "laporan"
                      ? "border-b-2 border-blue-500 text-blue-600"
                      : "text-gray-600 hover:text-gray-900"
                  }`}
                >
                  Laporan Pengaduan ({laporanList.length})
                </button>
              </div>

              {/* List */}
              <div className="divide-y divide-gray-200 max-h-96 overflow-y-auto">
                {tabActive === "surat" &&
                  suratList.map((surat) => (
                    <button
                      key={surat.id}
                      onClick={() => handleSelectItem(surat)}
                      className={`w-full text-left p-4 hover:bg-gray-50 transition ${
                        selectedItem?.id === surat.id ? "bg-blue-50" : ""
                      }`}
                    >
                      <div className="flex items-start justify-between">
                        <div>
                          <p className="font-semibold text-gray-900">{surat.jenisSurat}</p>
                          <p className="text-sm text-gray-600">{surat.userName}</p>
                          <p className="text-xs text-gray-500 mt-1">{surat.nik}</p>
                        </div>
                        <span
                          className={`px-2 py-1 rounded text-xs font-medium ${
                            surat.status === "Selesai"
                              ? "bg-green-100 text-green-700"
                              : surat.status === "Ditolak"
                                ? "bg-red-100 text-red-700"
                                : surat.status === "Diproses"
                                  ? "bg-yellow-100 text-yellow-700"
                                  : "bg-blue-100 text-blue-700"
                          }`}
                        >
                          {surat.status}
                        </span>
                      </div>
                    </button>
                  ))}

                {tabActive === "laporan" &&
                  laporanList.map((laporan) => (
                    <button
                      key={laporan.id}
                      onClick={() => handleSelectItem(laporan)}
                      className={`w-full text-left p-4 hover:bg-gray-50 transition ${
                        selectedItem?.id === laporan.id ? "bg-blue-50" : ""
                      }`}
                    >
                      <div className="flex items-start justify-between">
                        <div>
                          <p className="font-semibold text-gray-900">{laporan.judulLaporan}</p>
                          <p className="text-sm text-gray-600">{laporan.userName}</p>
                          <p className="text-xs text-gray-500 mt-1">{laporan.deskripsiPengaduan.substring(0, 50)}...</p>
                        </div>
                        <span
                          className={`px-2 py-1 rounded text-xs font-medium whitespace-nowrap ml-2 ${
                            laporan.status === "Selesai"
                              ? "bg-green-100 text-green-700"
                              : laporan.status === "Ditolak"
                                ? "bg-red-100 text-red-700"
                                : laporan.status === "Diproses"
                                  ? "bg-yellow-100 text-yellow-700"
                                  : "bg-blue-100 text-blue-700"
                          }`}
                        >
                          {laporan.status}
                        </span>
                      </div>
                    </button>
                  ))}
              </div>
            </div>
          </div>

          {/* Right - Detail & Edit */}
          {selectedItem && (
            <div className="bg-white rounded-lg shadow p-6">
              <h3 className="text-lg font-bold text-gray-900 mb-4">Detail</h3>

              {/* Detail Section */}
              <div className="space-y-3 mb-6 pb-6 border-b border-gray-200">
                <div>
                  <p className="text-xs text-gray-500 font-semibold">NAMA</p>
                  <p className="text-gray-900">{selectedItem.userName}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 font-semibold">EMAIL</p>
                  <p className="text-gray-900 break-all">{selectedItem.userEmail}</p>
                </div>
                {"jenisSurat" in selectedItem && (
                  <>
                    <div>
                      <p className="text-xs text-gray-500 font-semibold">JENIS SURAT</p>
                      <p className="text-gray-900">{selectedItem.jenisSurat}</p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-500 font-semibold">NIK</p>
                      <p className="text-gray-900">{selectedItem.nik}</p>
                    </div>
                  </>
                )}
                {"judulLaporan" in selectedItem && (
                  <div>
                    <p className="text-xs text-gray-500 font-semibold">JUDUL LAPORAN</p>
                    <p className="text-gray-900">{selectedItem.judulLaporan}</p>
                  </div>
                )}
                <div>
                  <p className="text-xs text-gray-500 font-semibold">TANGGAL</p>
                  <p className="text-gray-900">
                    {new Date(selectedItem.timestamp?.toDate?.() || new Date()).toLocaleDateString("id-ID")}
                  </p>
                </div>
                {selectedItem.lampiranUrls && selectedItem.lampiranUrls.length > 0 && (
                  <div>
                    <p className="text-xs text-gray-500 font-semibold mb-2">LAMPIRAN</p>
                    <div className="space-y-1">
                      {selectedItem.lampiranUrls.map((url, index) => (
                        <a
                          key={index}
                          href={url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="block text-sm text-blue-600 hover:underline break-all"
                        >
                          File {index + 1} →
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Edit Section */}
              <div className="space-y-4 mb-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Status</label>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option>Diajukan</option>
                    <option>Diproses</option>
                    <option>Selesai</option>
                    <option>Ditolak</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Catatan Admin</label>
                  <textarea
                    value={editCatatan}
                    onChange={(e) => setEditCatatan(e.target.value)}
                    rows={3}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              {/* Buttons */}
              <div className="flex gap-2">
                <button
                  onClick={handleUpdateStatus}
                  disabled={updating}
                  className="flex-1 bg-blue-500 hover:bg-blue-600 disabled:bg-gray-400 text-white py-2 rounded font-medium"
                >
                  {updating ? "Menyimpan..." : "Simpan"}
                </button>
                <button
                  onClick={handleDelete}
                  className="px-4 py-2 bg-red-100 text-red-600 hover:bg-red-200 rounded font-medium"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
