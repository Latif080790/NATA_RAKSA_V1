# ADR-003: Offline-First Field PWA Sync & Split Completion Contract

- **Status:** Accepted
- **Date:** 2026-12-29
- **Context:** Teknisi lapangan di area dapur/gudang outlet Bali sering mengalami sinyal 4G lemah dan Kepala Outlet tidak selalu berada di tempat saat pekerjaan selesai.
- **Decision:**
  1. Antrean offline memakai state deterministik `draft_local -> queued -> uploading -> uploaded -> acknowledged / failed_retryable` dengan `client_operation_id` (UUID) dan `media_upload_id` unik; item hanya dihapus setelah server mengembalikan `200 OK`.
  2. Kredensial/refresh token dilarang keras disimpan di IndexedDB/localStorage offline queue.
  3. Foto dikompresi `<= 400 KB` (maks 1600px) dengan hash `SHA-256`; `server_received_at` menjadi timestamp resmi.
  4. Aksi **"Selesai Kerjakan (Simpan Bukti)"** dipisahkan tegas dari **"Minta TTD Outlet"** (`SIGNED`/`DEFERRED`/`REFUSED`).
- **Consequences:** Teknisi tidak terblokir menunggu tanda tangan atau sinyal, dan retry jaringan tidak pernah menggandakan tiket/foto.
