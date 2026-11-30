"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { quickAddSale } from "@/app/actions";

type Brand = { id: string; name: string; default_commission: number };
type Rate = { brand_id: string; month_start: string; commission_rate: number };

function brazilToday() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
}

export function QuickAddSale() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [rates, setRates] = useState<Rate[]>([]);
  const [brandId, setBrandId] = useState("");
  const [soldAt, setSoldAt] = useState(brazilToday);
  const [rateOverride, setRateOverride] = useState("");
  const [isReturn, setIsReturn] = useState(false);
  const [error, setError] = useState("");
  const [loadingBrands, setLoadingBrands] = useState(false);
  const [isPending, startTransition] = useTransition();
  const submitLock = useRef(false);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    async function loadBrands() {
      setLoadingBrands(true);
      const supabase = createClient();
      const [{ data: brandRows, error: brandError }, { data: rateRows, error: rateError }] = await Promise.all([
        supabase.from("brands").select("id,name,default_commission").order("name"),
        supabase.from("brand_commissions").select("brand_id,month_start,commission_rate"),
      ]);
      if (cancelled) return;
      if (brandError || rateError) {
        setError("Não foi possível carregar as marcas. Tente novamente.");
        setLoadingBrands(false);
        return;
      }
      setBrands((brandRows ?? []) as Brand[]);
      setRates((rateRows ?? []) as Rate[]);
      setLoadingBrands(false);
    }
    void loadBrands();
    return () => { cancelled = true; };
  }, [open]);

  const suggestedRate = useMemo(() => {
    if (!brandId) return "";
    const monthStart = soldAt.slice(0, 7) + "-01";
    const current = rates.find((item) => item.brand_id === brandId && item.month_start === monthStart);
    const brand = brands.find((item) => item.id === brandId);
    return String(current?.commission_rate ?? brand?.default_commission ?? "");
  }, [brandId, soldAt, brands, rates]);

  function close() {
    if (isPending) return;
    setOpen(false);
    setError("");
    setBrandId("");
    setSoldAt(brazilToday());
    setRateOverride("");
    setIsReturn(false);
  }

  function submit(formData: FormData) {
    if (submitLock.current) return;
    submitLock.current = true;
    setError("");
    startTransition(async () => {
      try {
        const result = await quickAddSale(formData);
        if (!result.success) {
          setError(result.message);
          submitLock.current = false;
          return;
        }
        setOpen(false);
        setBrandId("");
        setSoldAt(brazilToday());
        setRateOverride("");
        setIsReturn(false);
        router.refresh();
      } catch {
        setError("Não foi possível salvar a venda. Tente novamente.");
        submitLock.current = false;
      }
    });
  }

  return (
    <>
      <button type="button" onClick={() => { setError(""); setOpen(true); }} className="inline-flex items-center gap-2 rounded-xl bg-[#26372c] px-4 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-[#34483a]">
        <Plus size={16} /> Nova venda
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#172019]/55 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) close(); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="quick-add-title" className="w-full max-w-lg rounded-2xl border border-[#e4e4dd] bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div><p className="text-xs font-semibold uppercase tracking-[.16em] text-[#8b958a]">Registro rápido</p><h2 id="quick-add-title" className="mt-1 text-xl font-semibold text-[#202720]">Adicionar venda</h2></div>
              <button type="button" onClick={close} disabled={isPending} aria-label="Fechar" className="rounded-lg p-2 text-[#7b857c] hover:bg-[#f4f5f0]"><X size={18}/></button>
            </div>
            {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
            {loadingBrands ? (
              <p className="mt-6 text-sm text-[#737d73]">Carregando marcas...</p>
            ) : brands.length === 0 ? (
              <p className="mt-6 text-sm text-[#737d73]">Nenhuma marca cadastrada. Cadastre uma marca antes de registrar uma venda.</p>
            ) : (
              <form action={submit} className="mt-5 space-y-4">
                <label className="block text-sm font-medium text-[#39443b]">Marca
                  <select name="brand_id" required value={brandId} onChange={(event) => setBrandId(event.target.value)} className="mt-1.5 h-11 w-full rounded-xl border border-[#dedfd7] bg-white px-3 text-sm">
                    <option value="">Selecione uma marca</option>
                    {brands.map((brand) => <option key={brand.id} value={brand.id}>{brand.name}</option>)}
                  </select>
                </label>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block text-sm font-medium text-[#39443b]">Valor da venda (R$)
                    <input name="sale_amount" type="number" min="0.01" step="0.01" required placeholder="0,00" className="mt-1.5 h-11 w-full rounded-xl border border-[#dedfd7] px-3 text-sm"/>
                  </label>
                  <label className="block text-sm font-medium text-[#39443b]">Data da venda
                    <input name="sold_at" type="date" required value={soldAt} onChange={(event) => { setSoldAt(event.target.value); setRateOverride(""); }} className="mt-1.5 h-11 w-full rounded-xl border border-[#dedfd7] px-3 text-sm"/>
                  </label>
                </div>
                <label className="block text-sm font-medium text-[#39443b]">Comissão (%)
                  <input name="commission_rate" type="number" min="0" max="100" step="0.01" required value={rateOverride === "" ? suggestedRate : rateOverride} onChange={(event) => setRateOverride(event.target.value)} className="mt-1.5 h-11 w-full rounded-xl border border-[#dedfd7] px-3 text-sm"/>
                  <span className="mt-1 block text-xs font-normal text-[#8a928a]">Taxa vigente para a marca e o mês selecionado. Pode ser ajustada.</span>
                </label>
                <label className="flex items-start gap-2 rounded-xl bg-[#f8f7f2] p-3 text-sm text-[#596459]">
                  <input type="checkbox" name="is_return" checked={isReturn} onChange={(event) => setIsReturn(event.target.checked)} className="mt-0.5 h-4 w-4"/>
                  <span><strong className="block font-medium">Registrar como devolução</strong><span className="text-xs text-[#8a928a]">O registro fica no histórico, mas não entra nos totais financeiros.</span></span>
                </label>
                <div className="flex justify-end gap-2 border-t border-[#efefe9] pt-4">
                  <button type="button" onClick={close} disabled={isPending} className="rounded-xl border border-[#dedfd7] px-4 py-2.5 text-sm text-[#596459]">Cancelar</button>
                  <button type="submit" disabled={isPending || !brandId} className="rounded-xl bg-[#26372c] px-5 py-2.5 text-sm font-medium text-white disabled:opacity-50">{isPending ? "Salvando..." : "Salvar venda"}</button>
                </div>
              </form>
            )}
          </section>
        </div>
      )}
    </>
  );
}
