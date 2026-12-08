import { describe, expect, it } from "vitest";
import { catalogSearch, filterCatalog } from "./catalog";

const products = [
  { id: "promo", price: 100, promoPrice: 80, status: "available", inStock: true },
  { id: "regular", price: 90, promoPrice: null, status: "available", inStock: true },
  { id: "zero", price: 70, promoPrice: null, status: "available", inStock: false },
  { id: "soon", price: 110, promoPrice: null, status: "coming_soon", inStock: true },
  { id: "sold", price: 120, promoPrice: null, status: "sold_out", inStock: true },
];
describe("catalog filters", () => {
  it("uses current promotional price and inclusive bounds", () => {
    expect(filterCatalog(products, { minimo: 80, maximo: 90 }).map(p => p.id)).toEqual(["promo", "regular"]);
  });
  it("in-stock requires available status and actual stock", () => {
    expect(filterCatalog(products, { disponibilidade: "em-estoque" }).map(p => p.id)).toEqual(["promo", "regular"]);
  });
  it("coming soon excludes stockless available products", () => {
    expect(filterCatalog(products, { disponibilidade: "em-breve" }).map(p => p.id)).toEqual(["soon"]);
  });
  it("sold-out includes available products with zero stock", () => {
    expect(filterCatalog(products, { disponibilidade: "esgotado" }).map(p => p.id)).toEqual(["zero", "sold"]);
  });
  it("promotion filter selects only discounted items", () => {
    expect(filterCatalog(products, { promocao: "sim" }).map(p => p.id)).toEqual(["promo"]);
  });
  it("sorts by actual sale price", () => {
    expect(filterCatalog(products, { ordem: "menor-preco", disponibilidade: "em-estoque" }).map(p => p.id)).toEqual(["promo", "regular"]);
  });
  it("validates URL filters and discards negative or malformed amounts", () => {
    expect(catalogSearch.parse({ minimo: "80", maximo: "90" })).toEqual({ minimo: 80, maximo: 90 });
    expect(catalogSearch.parse({ minimo: -1, maximo: "abc" }).minimo).toBeUndefined();
    expect(catalogSearch.parse({ minimo: -1, maximo: "abc" }).maximo).toBeUndefined();
  });
});