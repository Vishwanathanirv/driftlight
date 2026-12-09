import type { Save } from "./save";

export interface ShopItem {
  id: string;
  kind: "supply" | "livery";
  name: string;
  text: string;
  cost: number;
  /** Livery colour. */
  color?: string;
}

/** Things to spend shine on besides the Workshop upgrades. Supplies are used at once; liveries are kept and worn. */
export const SHOP: readonly ShopItem[] = [
  { id: "hull", kind: "supply", name: "Hull Patch", text: "Restores your Aegis at once.", cost: 40 },
  { id: "flask", kind: "supply", name: "Gust Flask", text: "Fills the gust meter.", cost: 25 },
  { id: "sun", kind: "livery", name: "Sunrise", text: "Gold wings and scarf.", cost: 60, color: "#ffcf5a" },
  { id: "mint", kind: "livery", name: "Mint", text: "Cool green wings and scarf.", cost: 60, color: "#6dffc2" },
  { id: "rose", kind: "livery", name: "Rose", text: "Pink wings and scarf.", cost: 60, color: "#ff7ab8" },
  { id: "violet", kind: "livery", name: "Violet", text: "Deep violet wings and scarf.", cost: 60, color: "#a98aff" },
  { id: "ember", kind: "livery", name: "Ember", text: "Hot orange wings and scarf.", cost: 60, color: "#ff7a3a" },
  { id: "frost", kind: "livery", name: "Frost", text: "Ice-white wings and scarf.", cost: 60, color: "#d8f4ff" },
];

export const itemOf = (id: string): ShopItem | undefined => SHOP.find((s) => s.id === id);

/** Buy or equip. Returns what happened. Supplies are not stored; the caller applies them on "bought". */
export function transact(save: Save, id: string): "bought" | "worn" | "off" | "poor" | "none" {
  const it = itemOf(id);
  if (!it) return "none";
  if (it.kind === "livery") {
    if (save.shop.own.includes(id)) {
      save.shop.use = save.shop.use === id ? "" : id;
      return save.shop.use === id ? "worn" : "off";
    }
    if (save.shine < it.cost) return "poor";
    save.shine -= it.cost;
    save.shop.own.push(id);
    save.shop.use = id;
    return "bought";
  }
  if (save.shine < it.cost) return "poor";
  save.shine -= it.cost;
  return "bought";
}

/** The colour of the livery being worn, if any. */
export const liveryColor = (save: Save): string | null => {
  const it = save.shop.use ? itemOf(save.shop.use) : undefined;
  return it?.color ?? null;
};
