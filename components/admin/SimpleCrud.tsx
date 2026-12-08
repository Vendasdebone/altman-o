import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export type Field = { key: string; label: string; required?: boolean; type?: string };
type Row = Record<string, unknown> & { id: string };

/** Generic list + dialog editor for simple staff-managed tables. */
export function SimpleCrud({
  queryKey, fields, load, save, remove, columns,
}: {
  queryKey: string;
  fields: Field[];
  load: () => Promise<Row[]>;
  save: (get: (key: string) => string | null, id?: string) => Promise<void>;
  remove: (id: string) => Promise<void>;
  columns: string[];
}) {
  const qc = useQueryClient();
  const { data = [], isLoading } = useQuery({ queryKey: [queryKey], queryFn: load });
  const [editing, setEditing] = useState<Row | null | "new">(null);
  const [values, setValues] = useState<Record<string, string>>({});

  const open = (row: Row | "new") => {
    setEditing(row);
    setValues(Object.fromEntries(fields.map((f) => [f.key, row === "new" ? "" : String(row[f.key] ?? "")])));
  };

  const saveM = useMutation({
    mutationFn: () =>
      save((k) => values[k]?.trim() || null, editing && editing !== "new" ? editing.id : undefined),
    onSuccess: () => { toast.success("Salvo."); setEditing(null); qc.invalidateQueries({ queryKey: [queryKey] }); },
    onError: (e: Error) => toast.error(e.message),
  });
  const delM = useMutation({
    mutationFn: remove,
    onSuccess: () => { toast.success("Excluído."); qc.invalidateQueries({ queryKey: [queryKey] }); },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <>
      <div className="mb-4 flex justify-end"><Button onClick={() => open("new")}>Novo</Button></div>
      <div className="border bg-card">
        {isLoading ? <p className="p-4 text-sm text-muted-foreground">Carregando...</p> :
         data.length === 0 ? <p className="p-6 text-sm text-muted-foreground">Nenhum registro ainda.</p> : (
          <table className="w-full text-sm">
            <thead className="bg-muted text-left text-xs uppercase tracking-wider">
              <tr>{columns.map((c) => <th key={c} className="p-3">{fields.find((f) => f.key === c)?.label}</th>)}<th className="w-24" /></tr>
            </thead>
            <tbody className="divide-y">
              {data.map((r) => (
                <tr key={r.id}>
                  {columns.map((c) => <td key={c} className="p-3">{String(r[c] ?? "—")}</td>)}
                  <td className="p-2 text-right">
                    <Button size="icon" variant="ghost" onClick={() => open(r)} aria-label="Editar"><Pencil className="h-4 w-4" /></Button>
                    <Button size="icon" variant="ghost" aria-label="Excluir"
                      onClick={() => confirm("Excluir este registro?") && delM.mutate(r.id)}><Trash2 className="h-4 w-4" /></Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <Dialog open={editing !== null} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editing === "new" ? "Novo registro" : "Editar"}</DialogTitle></DialogHeader>
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); saveM.mutate(); }}>
            {fields.map((f) => (
              <div key={f.key} className="space-y-1.5">
                <Label>{f.label}</Label>
                <Input type={f.type ?? "text"} required={f.required} value={values[f.key] ?? ""}
                  onChange={(e) => setValues({ ...values, [f.key]: e.target.value })} />
              </div>
            ))}
            <Button type="submit" className="w-full" disabled={saveM.isPending}>Salvar</Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
