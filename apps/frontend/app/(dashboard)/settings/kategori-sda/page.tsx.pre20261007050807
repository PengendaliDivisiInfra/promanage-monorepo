import { PageHeader } from "@/components/shared/page-header"
import { KategoriSdaManager } from "@/components/settings/KategoriSdaManager"
import { getKategoriSdaList } from "@/app/actions/kategori-sda"

export const dynamic = "force-dynamic"

export default async function KategoriSdaSettingsPage() {
  const list = await getKategoriSdaList()

  return (
    <div className="p-6 space-y-6">
      <PageHeader
        title="Kategori SDA"
        description="Kelola klasifikasi AHSP Bidang Sumber Daya Air sesuai SE DJBK No. 47/SE/Dk/2026."
      />
      <KategoriSdaManager initial={list} />
    </div>
  )
}