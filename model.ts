export type Place = "shop" | "godown";
export type Product = {
  id: string;
  name: string;
  brand: string;
  category: string;
  variant: string;
  sku: string;
  unit: "pack" | "piece" | "kg" | "L";
  pack: string;
  buy: number;
  sell: number;
  min: number;
  archived: boolean;
};
export type Batch = {
  id: string;
  pid: string;
  lot: string;
  mfg: string;
  expiry: string;
  cost: number;
  sid: string;
  shop: number;
  godown: number;
};
export type Kind =
  | "opening"
  | "purchase"
  | "sale"
  | "transfer"
  | "in"
  | "out"
  | "correction"
  | "damage"
  | "expiry"
  | "dead";
export type Move = {
  id: string;
  bid: string;
  kind: Kind;
  place: Place;
  qty: number;
  price: number;
  at: string;
  note: string;
  op: string;
};
export type Supplier = {
  id: string;
  name: string;
  phone: string;
  address: string;
  products: string[];
  payments: string[];
  rating: number;
  review: string;
  notes: string;
  delivery: string;
};
export type Quote = {
  id: string;
  sid: string;
  pid: string;
  date: string;
  qty: number;
  unit: string;
  amount: number;
  grade: string;
  moq: number;
  fee: number | null;
  available: number | null;
  terms: string;
};
export type Line = { pid: string; qty: number; cost: number; received: number };
export type Order = {
  id: string;
  sid: string;
  lines: Line[];
  date: string;
  expected: string;
  confirmed: boolean;
  cancelled: boolean;
};
export type Receipt = {
  id: string;
  oid: string;
  bid: string;
  qty: number;
  at: string;
};
export type Data = {
  products: Product[];
  batches: Batch[];
  moves: Move[];
  suppliers: Supplier[];
  quotes: Quote[];
  orders: Order[];
  receipts: Receipt[];
};
export type Nav = {
  page: string;
  id?: string;
  pid?: string;
  sid?: string;
  qty?: number;
};
export type T = (en: string, te: string) => string;
export type Props = {
  d: Data;
  t: T;
  nav: Nav;
  go: (n: Nav) => void;
  back: () => void;
  save: (fn: (draft: Data) => void, msg?: string, next?: Nav) => void;
  busy: boolean;
};
