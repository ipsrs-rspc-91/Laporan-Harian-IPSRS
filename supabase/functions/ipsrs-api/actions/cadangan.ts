// Bagian dari fungsi server ipsrs-api: cadangan manual data oleh KA IPSRS (06-12-2026).
// Aksi: apiGetBackupStatus, apiExportBackupTable, apiRecordBackupDone
// Masa simpan resmi data 10 tahun (keputusan KA IPSRS 06-12-2026). Cadangan diunduh KA IPSRS
// lalu disimpan di hardisk eksternal atau Google Drive.
import { fetchAllPages } from "../lib/util.ts";
import { audit } from "../lib/audit.ts";
import { NOT_HANDLED } from "../lib/dispatch.ts";

// Tabel yang ikut dicadangkan dan kolom urutannya (agar pembacaan per halaman stabil).
// Tabel rahasia Reset, percobaan login/Reset, dan sesi pemulihan sengaja tidak ikut.
export const BACKUP_TABLES: Record<string, string> = {
  reports: "report_id",
  report_history: "history_id",
  audit_log: "audit_id",
  staff: "staff_id",
  // Audit ulang 12-12-2026: nama login petugas (41 baris) dulu tidak ikut dicadangkan, sehingga pemulihan dari cadangan
  // membuat petugas tidak bisa login dengan nama panggilannya. Tabel percobaan login/Reset dan sesi pemulihan tetap
  // tidak ikut karena hanya catatan sementara keamanan.
  staff_login_alias: "alias",
  master_data: "id",
  master_item_review_queue: "review_id",
  access_settings: "key",
  edit_permissions: "permission_id",
  lhi_block_history: "history_id",
  lhi_discipline_incidents: "incident_id",
  lhi_discipline_notifications: "notification_id",
  lhi_discipline_obligations: "obligation_id",
  lhi_obligation_events: "event_id",
  modul_uji: "kode",
  modul_uji_error: "error_id",
  // Audit 16-12-2026: angka LVMDP dari laporan Cek List Utilitas lama (dipakai Grafik Cek List) ikut dicadangkan.
  lvmdp_pengukuran: "report_id",
};
export const BACKUP_SETTING_KEY = "CADANGAN_MANUAL_TERAKHIR";
export const BACKUP_INTERVAL_DAYS = 30;
const SECRET_KEY_RE = /HASH|SECRET|TOKEN|PASSWORD/i;

function daysSince(iso: string) {
  const t = Date.parse(iso || "");
  return Number.isFinite(t) ? Math.floor((Date.now() - t) / 86400000) : null;
}

export async function handleCadangan(a: string, d: any, s: any, db: any, _ctx: any, _req?: Request): Promise<any> {
  if (a !== "apiGetBackupStatus" && a !== "apiExportBackupTable" && a !== "apiRecordBackupDone") return NOT_HANDLED;
  if (s.role !== "KA_IPSRS") return { ok: false, msg: "Hanya KA IPSRS yang dapat mencadangkan data." };

  if (a === "apiGetBackupStatus") {
    const { data, error } = await db.from("access_settings").select("value").eq("key", BACKUP_SETTING_KEY).maybeSingle();
    if (error) throw error;
    const last = String(data?.value || "");
    const days = daysSince(last);
    return {
      ok: true,
      last_backup_at: last || null,
      days_since: days,
      interval_days: BACKUP_INTERVAL_DAYS,
      due: days === null || days >= BACKUP_INTERVAL_DAYS,
      tables: Object.keys(BACKUP_TABLES),
    };
  }

  if (a === "apiExportBackupTable") {
    const table = String(d.table || "");
    const orderBy = BACKUP_TABLES[table];
    if (!orderBy) return { ok: false, msg: "Tabel tidak termasuk daftar cadangan." };
    let rows = await fetchAllPages(() => db.from(table).select("*").order(orderBy, { ascending: true }));
    if (table === "access_settings") rows = rows.filter((r: any) => !SECRET_KEY_RE.test(String(r.key || "")));
    return { ok: true, table, count: rows.length, rows };
  }

  // apiRecordBackupDone
  const now = new Date().toISOString();
  const counts = d && typeof d.counts === "object" && d.counts ? d.counts : {};
  const total = Object.values(counts).reduce((x: number, y: any) => x + (Number(y) || 0), 0);
  const { error } = await db.from("access_settings").upsert(
    { key: BACKUP_SETTING_KEY, value: now, updated_at: now, updated_by_staff_id: s.staff_id, updated_by_name: s.nama },
    { onConflict: "key" },
  );
  if (error) throw error;
  await audit(db, s, "BACKUP_MANUAL", null as any, "Cadangan manual diunduh: " + total + " baris dari " + Object.keys(counts).length + " tabel", {});
  return { ok: true, last_backup_at: now };
}
