import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Copy, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { buildPixPayload } from "@/lib/pix";
import { brl } from "@/lib/format";
import { isPaymentExpired } from "@/lib/checkout";
import { whatsappLink } from "@/components/store/useStoreSettings";

export function PixBox({ receiver, amount, orderNumber, paymentDueAt, whatsapp }: { receiver: { pix_key: string; pix_name: string; pix_city: string }; amount: number; orderNumber: number; paymentDueAt: string | null; whatsapp?: string | null }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const timer = window.setInterval(() => setNow(Date.now()), 1000); return () => window.clearInterval(timer); }, []);
  const expired = isPaymentExpired(paymentDueAt, now);
  const deadline = paymentDueAt ? new Date(paymentDueAt) : null;
  const payload = amount > 0 && !expired && receiver.pix_key ? buildPixPayload({
    key: receiver.pix_key, name: receiver.pix_name, city: receiver.pix_city,
    amount, txid: `ALTMAN${orderNumber}`,
  }) : "";
  const [qr, setQr] = useState<{ payload: string; src: string } | null>(null);
  useEffect(() => {
    let active = true;
    if (payload) QRCode.toDataURL(payload, { margin: 1, width: 240 }).then((src) => { if (active) setQr({ payload, src }); }).catch(() => { if (active) setQr(null); });
    return () => { active = false; };
  }, [payload]);

  async function copy() {
    if (!payload || isPaymentExpired(paymentDueAt)) return;
    try {
      await navigator.clipboard.writeText(payload);
      toast.success("Código Pix copiado.");
    } catch {
      toast.error("Não foi possível copiar. Selecione o código e copie manualmente.");
    }
  }

  if (amount <= 0) return <p className="mb-8 border bg-card p-4 text-sm">Este pedido não possui valor a pagar. Nenhum Pix é necessário.</p>;
  if (expired) return <p role="alert" className="mb-8 border bg-card p-4 text-sm">O prazo de pagamento terminou. Não faça o Pix; entre em contato com a ALTMan se já pagou.</p>;
  if (!payload) return <p className="mb-8 border bg-card p-4 text-sm">Aguarde as informações de pagamento deste pedido.</p>;

  return (
    <div className="mb-8 grid gap-5 border-2 border-primary bg-accent p-5 sm:grid-cols-[200px_1fr]">
      {qr?.payload === payload ? <img src={qr.src} alt="QR Code Pix" className="h-[200px] w-[200px] bg-background p-2" /> : <div className="h-[200px] w-[200px] bg-background" />}
      <div className="space-y-3 text-sm">
        <p className="font-display text-3xl leading-none">Pague com Pix: {brl(amount)}</p>
        <p>Abra o app do seu banco, escolha Pix e leia o QR Code ou use o código copia e cola. Quem recebe: <strong>{receiver.pix_name}</strong>.</p>
        <textarea readOnly aria-label="Código Pix copia e cola" value={payload} rows={3}
          className="w-full resize-none break-all rounded-md border border-input bg-background p-2 font-mono text-xs" onFocus={(e) => e.target.select()} />
        <div className="flex flex-wrap gap-2">
          <Button type="button" onClick={copy}><Copy className="mr-1 h-4 w-4" /> Copiar código</Button>
          {whatsapp && (
            <Button type="button" variant="outline" asChild>
              <a href={whatsappLink(whatsapp, `Olá! Fiz o Pix do pedido #${orderNumber}. Segue o comprovante.`)} target="_blank" rel="noreferrer">
                <MessageCircle className="mr-1 h-4 w-4" /> Enviar comprovante
              </a>
            </Button>
          )}
        </div>
        {deadline && (
          <p className="font-semibold text-primary">
            Pague até {deadline.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}. Após esse prazo, pedidos sem confirmação podem ser cancelados na verificação de hora em hora.
          </p>
        )}
        <p className="text-xs text-muted-foreground">Seu pedido muda para "Pago" assim que a ALTMan confirmar o recebimento.</p>
      </div>
    </div>
  );
}
