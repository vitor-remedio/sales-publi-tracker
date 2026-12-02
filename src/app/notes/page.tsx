import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/app-shell";
import { createNote, updateNote } from "@/app/actions";


function formatDate(value: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "America/Sao_Paulo",
  }).format(new Date(value));
}

async function NotesContent({
  searchParams,
}: {
  searchParams: Promise<{ brand?: string; edit?: string; success?: string; error?: string }>;
}) {
  const params = await searchParams;
  const db = await createClient();

  const [{ data: brands }, { data: notes, error }] = await Promise.all([
    db.from("brands").select("id,name").order("name"),
    (() => {
      let query = db
        .from("notes")
        .select("id,brand_id,title,content,created_at,updated_at,brands(name)")
        .order("updated_at", { ascending: false });
      if (params.brand === "none") return query.is("brand_id", null);
      if (params.brand) return query.eq("brand_id", params.brand);
      return query;
    })(),
  ]);

  const activeBrand = params.brand ?? "all";

  return (
    <AppShell active="/notes">
      <div className="mb-8 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-sm text-[#7b857c]">Seu espaço pessoal</p>
          <h1 className="mt-1 text-3xl font-semibold">Anotações</h1>
          <p className="mt-2 max-w-2xl text-sm text-[#7b857c]">
            Um espaço livre para registrar ideias, informações e tudo que você quiser guardar.
          </p>
        </div>
        <a href="#nova-nota" className="inline-flex w-fit items-center rounded-xl bg-[#26372c] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[#1f2d24]">
          + Nova nota
        </a>
      </div>

      {params.success && (
        <p role="status" className="mb-5 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">
          {params.success === "created" ? "Nota criada." : "Nota atualizada."}
        </p>
      )}
      {params.error && (
        <p role="alert" className="mb-5 rounded-xl bg-red-50 p-3 text-sm text-red-700">
          Não foi possível salvar a nota. Confira os dados e tente novamente.
        </p>
      )}
      {error && (
        <p role="alert" className="mb-5 rounded-xl bg-red-50 p-3 text-sm text-red-700">
          Não foi possível carregar suas anotações.
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-[220px_minmax(0,1fr)]">
        <aside className="h-fit rounded-2xl border border-[#e4e4dd] bg-white p-3">
          <p className="px-3 pb-2 pt-2 text-[10px] font-semibold uppercase tracking-[.18em] text-[#9aa09a]">Filtrar por marca</p>
          <div className="space-y-1">
            <a href="/notes" className={`block rounded-xl px-3 py-2.5 text-sm transition ${activeBrand === "all" ? "bg-[#edf1ed] font-medium text-[#26372c]" : "text-[#687168] hover:bg-[#f6f6f2]"}`}>Todas as notas</a>
            <a href="/notes?brand=none" className={`block rounded-xl px-3 py-2.5 text-sm transition ${activeBrand === "none" ? "bg-[#edf1ed] font-medium text-[#26372c]" : "text-[#687168] hover:bg-[#f6f6f2]"}`}>Sem marca</a>
            {(brands ?? []).map((brand) => (
              <a key={brand.id} href={`/notes?brand=${brand.id}`} className={`block rounded-xl px-3 py-2.5 text-sm transition ${activeBrand === brand.id ? "bg-[#edf1ed] font-medium text-[#26372c]" : "text-[#687168] hover:bg-[#f6f6f2]"}`}>
                {brand.name}
              </a>
            ))}
          </div>
        </aside>

        <div className="min-w-0 space-y-4">
          <section id="nova-nota" className="scroll-mt-6 rounded-2xl border border-[#e4e4dd] bg-white p-5">
            <div className="mb-4">
              <h2 className="font-semibold">Nova nota</h2>
              <p className="mt-1 text-xs text-[#8a928a]">O conteúdo é texto livre e pode ter o tamanho que você precisar.</p>
            </div>
            <form action={createNote} className="space-y-3">
              <input type="hidden" name="return_brand" value={activeBrand === "all" ? "" : activeBrand} />
              <input name="title" placeholder="Título da nota" className="w-full rounded-xl border border-[#dedfd7] bg-[#fafaf7] px-4 py-3 text-sm outline-none transition focus:border-[#aeb8af] focus:bg-white" />
              <textarea name="content" placeholder="Comece a escrever..." rows={8} className="w-full resize-y rounded-xl border border-[#dedfd7] bg-[#fafaf7] px-4 py-3 text-sm leading-6 outline-none transition focus:border-[#aeb8af] focus:bg-white" />
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <select name="brand_id" defaultValue="" className="rounded-xl border border-[#dedfd7] bg-white px-3 py-2.5 text-sm text-[#4f584f]">
                  <option value="">Sem marca vinculada</option>
                  {(brands ?? []).map((brand) => <option key={brand.id} value={brand.id}>{brand.name}</option>)}
                </select>
                <button className="rounded-xl bg-[#26372c] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#1f2d24]">Salvar nota</button>
              </div>
            </form>
          </section>

          {(notes ?? []).length ? (
            <div className="space-y-4">
              {(notes ?? []).map((note) => {
                const brand = note.brands as unknown as { name: string } | null;
                const isEditing = params.edit === note.id;
                return (
                  <article key={note.id} className="rounded-2xl border border-[#e4e4dd] bg-white">
                    {isEditing ? (
                      <form action={updateNote} className="space-y-4 p-5">
                        <input type="hidden" name="note_id" value={note.id} />
                        <input type="hidden" name="return_brand" value={activeBrand === "all" ? "" : activeBrand} />
                        <input name="title" defaultValue={note.title} placeholder="Título da nota" className="w-full rounded-xl border border-[#dedfd7] px-4 py-3 text-sm font-medium outline-none focus:border-[#aeb8af]" />
                        <textarea name="content" defaultValue={note.content} rows={14} className="w-full resize-y rounded-xl border border-[#dedfd7] px-4 py-3 text-sm leading-6 outline-none focus:border-[#aeb8af]" />
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                          <select name="brand_id" defaultValue={note.brand_id ?? ""} className="rounded-xl border border-[#dedfd7] bg-white px-3 py-2.5 text-sm text-[#4f584f]">
                            <option value="">Sem marca vinculada</option>
                            {(brands ?? []).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                          </select>
                          <div className="flex gap-2">
                            <a href={activeBrand === "all" ? "/notes" : `/notes?brand=${activeBrand}`} className="rounded-xl border border-[#dedfd7] px-4 py-2.5 text-sm text-[#5f675f]">Cancelar</a>
                            <button className="rounded-xl bg-[#26372c] px-4 py-2.5 text-sm font-medium text-white">Salvar alterações</button>
                          </div>
                        </div>
                      </form>
                    ) : (
                      <div className="p-5">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <h2 className="break-words text-lg font-semibold">{note.title || "Sem título"}</h2>
                              {brand && <span className="rounded-full bg-[#edf1ed] px-2.5 py-1 text-[11px] font-medium text-[#536056]">{brand.name}</span>}
                            </div>
                            <p className="mt-1 text-xs text-[#9aa09a]">Atualizada em {formatDate(note.updated_at)}</p>
                          </div>
                          <a href={`/notes?edit=${note.id}${activeBrand !== "all" ? `&brand=${activeBrand}` : ""}`} className="shrink-0 rounded-lg border border-[#dedfd7] px-3 py-2 text-xs text-[#5f675f]">Editar</a>
                        </div>
                        <div className="mt-5 whitespace-pre-wrap break-words text-sm leading-7 text-[#454d46]">
                          {note.content || <span className="italic text-[#9aa09a]">Nota sem conteúdo.</span>}
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          ) : (
            <section className="rounded-2xl border border-dashed border-[#d8d9d1] bg-white px-5 py-16 text-center">
              <h2 className="font-semibold">Nenhuma nota encontrada</h2>
              <p className="mt-2 text-sm text-[#8a928a]">{activeBrand === "all" ? "Crie sua primeira anotação acima." : "Não há notas para este filtro."}</p>
            </section>
          )}
        </div>
      </div>
    </AppShell>
  );
}


export default function NotesPage({
  searchParams,
}: {
  searchParams: Promise<{ brand?: string; edit?: string; success?: string; error?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-sm text-[#7b857c]" role="status">
          Carregando anotações...
        </div>
      }
    >
      <NotesContent searchParams={searchParams} />
    </Suspense>
  );
}
