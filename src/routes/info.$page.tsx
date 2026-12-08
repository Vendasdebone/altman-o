import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { StoreShell } from "@/components/store/StoreShell";
import { infoPages, type InfoPage } from "@/components/store/useStoreSettings";
import { getStoreSettings } from "@/lib/store.functions";

export const Route = createFileRoute("/info/$page")({
  loader: async ({ params }) => {
    if (!(params.page in infoPages)) throw notFound();
    const key = params.page as InfoPage;
    const settings = await getStoreSettings();
    return { title: infoPages[key].title, content: settings?.[infoPages[key].field]?.trim() ?? "" };
  },
  head: ({ loaderData }) => {
    const title = `${loaderData?.title ?? "Informações"} — ALTMan`;
    const description = loaderData?.content ? loaderData.content.slice(0, 155) : "Informações da loja ALTMan.";
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "article" },
        { name: "twitter:card", content: "summary" },
      ],
    };
  },
  notFoundComponent: () => (
    <StoreShell>
      <div className="py-24 text-center">
        <p className="font-display text-3xl">Página não encontrada</p>
        <Link to="/loja" className="mt-4 inline-block text-primary">Ir para a loja</Link>
      </div>
    </StoreShell>
  ),
  component: InfoPageView,
});

function InfoPageView() {
  const { title, content } = Route.useLoaderData();
  return (
    <StoreShell>
      <article className="mx-auto max-w-3xl px-4 py-12 md:px-6">
        <h1 className="border-b-2 border-foreground pb-4 text-6xl leading-none">{title}</h1>
        {content ? (
          <div className="mt-8 whitespace-pre-line leading-relaxed">{content}</div>
        ) : (
          <p className="mt-8 text-muted-foreground">Este conteúdo ainda não foi publicado pela loja.</p>
        )}
      </article>
    </StoreShell>
  );
}
