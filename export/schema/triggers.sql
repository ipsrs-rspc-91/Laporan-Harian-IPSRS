-- Trigger schema public
-- Diekspor otomatis dari produksi Supabase (tcrmlhfsroyhaxdfwyll) oleh scripts/export-production-schema.mjs.
-- Referensi struktur; perubahan tetap dibuat melalui supabase/migrations.

CREATE TRIGGER trg_lhi_block_history_guard BEFORE DELETE OR UPDATE ON public.lhi_block_history FOR EACH ROW EXECUTE FUNCTION lhi_append_only_guard();
CREATE TRIGGER trg_lhi_obligation_events_append_only BEFORE DELETE OR UPDATE ON public.lhi_obligation_events FOR EACH ROW EXECUTE FUNCTION lhi_append_only_guard();
CREATE TRIGGER prevent_duplicate_master_item_before_write BEFORE INSERT OR UPDATE OF name, parent_id, data_type ON public.master_data FOR EACH ROW EXECUTE FUNCTION prevent_duplicate_master_item();
CREATE TRIGGER trg_lock_kategori_master BEFORE INSERT OR DELETE OR UPDATE ON public.master_data FOR EACH ROW EXECUTE FUNCTION prevent_kategori_master_mutation();
CREATE TRIGGER trg_master_data_updated_at BEFORE UPDATE ON public.master_data FOR EACH ROW EXECUTE FUNCTION set_master_data_updated_at();
CREATE TRIGGER trg_queue_new_master_item_for_review AFTER INSERT ON public.master_data FOR EACH ROW EXECUTE FUNCTION queue_new_master_item_for_review();
CREATE TRIGGER trg_validate_master_data_parent BEFORE INSERT OR UPDATE ON public.master_data FOR EACH ROW EXECUTE FUNCTION validate_master_data_parent();
CREATE TRIGGER trg_enforce_final_report_kategori BEFORE INSERT OR UPDATE OF kategori ON public.reports FOR EACH ROW EXECUTE FUNCTION enforce_final_report_kategori();
CREATE TRIGGER trg_guard_report_item_required BEFORE INSERT OR UPDATE OF item ON public.reports FOR EACH ROW EXECUTE FUNCTION guard_report_item_required();
CREATE TRIGGER trg_protect_report_identity BEFORE UPDATE ON public.reports FOR EACH ROW EXECUTE FUNCTION private.protect_report_identity();
CREATE TRIGGER trg_reports_immutable_staff_id BEFORE UPDATE OF staff_id ON public.reports FOR EACH ROW EXECUTE FUNCTION private.prevent_report_owner_change();
CREATE TRIGGER trg_reports_server_created_at BEFORE INSERT ON public.reports FOR EACH ROW EXECUTE FUNCTION set_report_created_at();
CREATE TRIGGER trg_reports_updated_at BEFORE UPDATE ON public.reports FOR EACH ROW EXECUTE FUNCTION set_reports_updated_at();
CREATE TRIGGER trg_lhi_guard_discipline_reset_at BEFORE UPDATE OF lhi_discipline_reset_at ON public.staff FOR EACH ROW EXECUTE FUNCTION lhi_guard_discipline_reset_at();
CREATE TRIGGER trg_lhi_on_staff_reactivated BEFORE UPDATE OF status ON public.staff FOR EACH ROW EXECUTE FUNCTION lhi_on_staff_reactivated();
CREATE TRIGGER trg_staff_updated_at BEFORE UPDATE ON public.staff FOR EACH ROW EXECUTE FUNCTION set_staff_updated_at();
