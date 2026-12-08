import type { Database } from "@/integrations/supabase/types";
import { brl, dateTime, orderStatusLabels } from "@/lib/format";

export type OrderStatus = Database["public"]["Enums"]["order_status"];

const tone: Record<OrderStatus, string> = {
  pending_payment: "bg-warning text-foreground",
  paid: "bg-success text-primary-foreground",
  preparing: "bg-secondary text-secondary-foreground",
  shipped: "bg-foreground text-background",
  delivered: "bg-success text-primary-foreground",
  cancelled: "bg-muted text-muted-foreground line-through",
};

export function StatusBadge({ status }: { status: OrderStatus }) {
  return <span className={`inline-block rounded-sm px-2 py-0.5 text-xs font-semibold ${tone[status]}`}>{orderStatusLabels[status]}</span>;
}

type Item = { id: string; product_name: string; color_name: string; unit_price: number; quantity: number };

export function OrderItems({ items, subtotal, shipping, total, discount = 0, coupon, shippingMode }: {
  items: Item[]; subtotal: number; shipping: number; total: number; discount?: number; coupon?: string | null; shippingMode?: string;
}) {
  return (
    <div className="border bg-card">
      <table className="w-full text-sm">
        <thead className="bg-muted text-left text-xs uppercase tracking-wider">
          <tr><th className="p-3">Produto</th><th className="p-3">Qtd.</th><th className="p-3 text-right">Valor</th></tr>
        </thead>
        <tbody className="divide-y">
          {items.map((i) => (
            <tr key={i.id}>
              <td className="p-3">{i.product_name} <span className="text-muted-foreground">— {i.color_name}</span></td>
              <td className="p-3">{i.quantity} × {brl(i.unit_price)}</td>
              <td className="p-3 text-right">{brl(Number(i.unit_price) * i.quantity)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="space-y-1 border-t p-3 text-sm">
        <div className="flex justify-between"><span>Subtotal</span><span>{brl(subtotal)}</span></div>
        {Number(discount) > 0 && (
          <div className="flex justify-between text-success"><span>Desconto{coupon ? ` (${coupon})` : ""}</span><span>− {brl(discount)}</span></div>
        )}
        <div className="flex justify-between"><span>Frete</span><span>{shippingLabel(shippingMode, shipping)}</span></div>
        <div className="flex justify-between font-display text-2xl"><span>Total</span><span>{brl(total)}</span></div>
      </div>
    </div>
  );
}

type Event = { id: string; status: OrderStatus; note: string | null; created_at: string };

export function OrderTimeline({ events }: { events: Event[] }) {
  return (
    <ol className="space-y-3 border-l-2 border-foreground pl-4">
      {events.map((e) => (
        <li key={e.id} className="text-sm">
          <p className="font-semibold">{orderStatusLabels[e.status]}</p>
          <p className="text-xs text-muted-foreground">{dateTime(e.created_at)}</p>
          {e.note && <p className="mt-0.5 text-muted-foreground">{e.note}</p>}
        </li>
      ))}
    </ol>
  );
}

type Address = { street: string; address_number: string; complement: string | null; district: string | null; city: string; state: string; cep: string };

export function AddressBlock({ o }: { o: Address }) {
  return (
    <p className="text-sm leading-relaxed">
      {o.street}, {o.address_number}{o.complement ? ` — ${o.complement}` : ""}<br />
      {o.district ? `${o.district} · ` : ""}{o.city}/{o.state}<br />
      CEP {o.cep}
    </p>
  );
}

export function shippingLabel(mode: string | undefined, cost: number | string) {
  if (Number(cost) > 0) return brl(cost);
  return mode === "free" || mode === "fixed" ? "Grátis" : "A combinar";
}
