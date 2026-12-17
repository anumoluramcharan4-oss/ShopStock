import { day, move, receive, today, uid } from "./domain";
import type { Data, Product } from "./model";
const catalogue: [
  string,
  string,
  string,
  Product["unit"],
  string,
  number,
  number,
][] = [
  ["Oats", "Quaker", "Breakfast", "pack", "500 g", 78, 95],
  ["Ginger", "", "Produce", "kg", "Loose", 75, 110],
  ["Atta", "Aashirvaad", "Staples", "pack", "5 kg", 230, 265],
  ["Rice", "Sona Masoori", "Staples", "kg", "Loose", 52, 65],
  ["Sugar", "", "Staples", "kg", "Loose", 41, 48],
  ["Sunflower oil", "Fortune", "Oils", "pack", "1 L", 125, 149],
  ["Coconut oil", "Parachute", "Oils", "pack", "500 ml", 155, 185],
  ["Milk", "Heritage", "Dairy", "pack", "500 ml", 27, 30],
  ["Biscuits", "Britannia", "Snacks", "pack", "200 g", 35, 45],
  ["Garlic", "", "Produce", "kg", "Loose", 160, 199],
  ["Onions", "", "Produce", "kg", "Loose", 26, 35],
  ["Groundnuts", "", "Staples", "kg", "Loose", 110, 140],
  ["Tea powder", "Tata", "Beverages", "pack", "250 g", 110, 135],
  ["Coffee", "Bru", "Beverages", "pack", "100 g", 160, 195],
  ["Turmeric", "Everest", "Spices", "pack", "100 g", 25, 35],
  ["Chilli powder", "MTR", "Spices", "pack", "100 g", 30, 40],
  ["Cumin", "", "Spices", "kg", "Loose", 330, 410],
  ["Toor dal", "", "Staples", "kg", "Loose", 125, 155],
  ["Moong dal", "", "Staples", "kg", "Loose", 102, 120],
  ["Chana dal", "", "Staples", "kg", "Loose", 75, 98],
  ["Ghee", "Amul", "Dairy", "pack", "500 ml", 300, 350],
  ["Curd", "Heritage", "Dairy", "pack", "400 g", 29, 36],
  ["Rock salt", "Tata", "Staples", "pack", "1 kg", 20, 26],
  ["Mustard seeds", "", "Spices", "kg", "Loose", 88, 120],
  ["Rava", "", "Staples", "kg", "Loose", 37, 50],
  ["Poha", "", "Breakfast", "kg", "Loose", 52, 66],
  ["Bread", "Modern", "Bakery", "pack", "400 g", 35, 45],
  ["Soap", "Santoor", "Home", "piece", "100 g", 29, 38],
  ["Detergent", "Surf Excel", "Home", "pack", "1 kg", 105, 125],
  ["Sesame oil", "", "Oils", "L", "Loose", 260, 320],
];
export function seed() {
  const d: Data = {
    products: [],
    suppliers: [],
    moves: [],
    orders: [],
    batches: [],
    receipts: [],
    quotes: [],
  };
  d.suppliers = [
    "A · Annapurna Traders",
    "B · Bhavani Foods",
    "C · Chaitanya Wholesale",
    "D · Deccan Dairy",
    "E · Eastern Stores",
  ].map((name, i) => ({
    id: "s" + i,
    name,
    phone: "000000000" + (i + 1),
    address: ["Guntur", "Vijayawada", "Tenali", "Mangalagiri", "Ongole"][i],
    products: [],
    payments: i === 0 ? ["UPI"] : i === 2 ? ["Cash"] : ["Cash", "UPI"],
    rating: [4, 5, 3, 4, 5][i],
    review: i === 1 ? "Consistent quality" : "",
    notes: "",
    delivery: "Next day",
  }));
  catalogue.forEach(([name, brand, category, unit, pack, buy, sell], i) => {
    const pid = name.toLowerCase(),
      sid = "s" + (i % 5),
      min = 5;
    d.products.push({
      id: pid,
      name,
      brand,
      category,
      unit,
      pack,
      buy,
      sell,
      sku: "SS-" + (101 + i),
      min,
      variant: "",
      archived: false,
    });
    const suppliers = i < 2 ? d.suppliers.slice(0, 3) : [d.suppliers[i % 5]];
    for (const [j, s] of suppliers.entries()) {
      s.products.push(pid);
      const qty = i === 1 ? [20, 10, 20][j] : i === 0 ? 12 : 1;
      const amount = i === 1 ? [1600, 750, 1400][j] : (buy + j) * qty;
      for (const age of [370, 35, 3])
        d.quotes.push({
          id: uid(),
          pid,
          sid: s.id,
          amount: amount + (age === 3 ? 0 : age === 35 ? 2 : -3) * qty,
          qty,
          unit,
          date: day(-age),
          grade: i === 1 && j === 2 ? "B" : "A",
          fee: 0,
          available: 50,
          terms: "Next day",
          moq: qty,
        });
    }
    if ([11, 22].includes(i)) return;
    const expiry =
      unit === "kg" || i === 27
        ? ""
        : day(
            i === 7 ? 0 : i === 21 ? 4 : i === 26 ? -1 : i === 8 ? 14 : 60 + i,
          );
    move(d, {
      kind: "opening",
      pid,
      sid,
      place: "shop",
      qty: i === 0 ? 30 : i % 6 === 0 ? 3 : 12 + i,
      expiry,
      lot: "A" + (120 + i),
    });
    if (i === 0 || i % 4 === 1)
      move(d, {
        kind: "opening",
        pid,
        sid,
        place: "godown",
        qty: i === 0 ? 8 : 20,
        expiry,
        lot: "B" + (120 + i),
      });
  });
  move(d, {
    kind: "opening",
    pid: "biscuits",
    place: "shop",
    expiry: day(-2),
    qty: 4,
    lot: "B119",
  });
  move(d, { kind: "expiry", pid: "biscuits", qty: 4, place: "shop" });
  d.orders.push(
    {
      id: uid(),
      sid: "s3",
      date: day(-2),
      expected: today(),
      confirmed: true,
      cancelled: false,
      lines: [{ pid: "milk", qty: 15, cost: 27, received: 0 }],
    },
    {
      id: uid(),
      sid: "s2",
      date: today(),
      expected: day(2),
      confirmed: true,
      cancelled: false,
      lines: [{ pid: "atta", qty: 20, cost: 230, received: 0 }],
    },
  );
  receive(d, d.orders[0].id, "milk", 15, "shop", "M-02", today(), day(3));
  move(d, { kind: "transfer", place: "godown", qty: 2, pid: "ginger" });
  move(d, { kind: "sale", place: "shop", qty: 1.25, pid: "ginger" });
  move(d, { kind: "sale", place: "shop", qty: 3, pid: "milk" });
  return d;
}
