import { useState } from "react";
import { Alert, Linking, View } from "react-native";
import { Decimal } from "decimal.js";
import {
  Button,
  Card,
  Choice,
  Field,
  Hint,
  Item,
  Label,
  Row,
  Section,
  Title,
} from "./ui";
import {
  money,
  num,
  receive,
  round,
  status,
  today,
  uid,
  validDate,
} from "./domain";
import type { Props, Product, Quote, Supplier, Order, Place, T } from "./model";
import {
  asBase,
  compare,
  current,
  delta,
  key,
  quoteUnits,
  recent,
  unitRate,
} from "./quotes";

const format = (s: string) => s.slice(0, 10).split("-").reverse().join("/");

const valid = (n: number, places = 2) =>
  Number.isFinite(n) && n >= 0 && n < 1e9 && new Decimal(n).dp() <= places;
const units = (u: string) => (u === "pack" || u === "piece" ? 0 : 3);
const displayUnit = (u: string, t: T) =>
  ({
    pack: t("pack", "ప్యాకెట్"),
    piece: t("piece", "విడిది"),
    kg: t("kg", "కిలో"),
    L: t("L", "లీటరు"),
    g: t("g", "గ్రా"),
    ml: t("ml", "మి.లీ"),
  })[u] ?? u;
const name = (p: Product) =>
  [p.name, p.brand, p.variant, p.pack].filter(Boolean).join(" · ");
const options = (list: string[]) =>
  list.map((value) => ({ label: value, value }));
const paid = (v: string, t: T) =>
  ({
    Cash: t("Cash", "నగదు"),
    Credit: t("Credit", "అరువు"),
    Card: t("Card", "కార్డు"),
  })[v] ?? v;
const rating = (s: Supplier, t: T) =>
  [
    s.rating ? "★ " + s.rating + "/5" : t("Unrated", "రేటింగ్ లేదు"),
    s.delivery,
    s.payments.map((v) => paid(v, t)).join(", "),
  ]
    .filter(Boolean)
    .join("  ·  ");
function tools({ d, t, go }: Props) {
  const suppliers = d.suppliers.map((s) => ({ label: s.name, value: s.id }));
  const products = d.products
    .filter((p) => !p.archived)
    .map((p) => ({ label: name(p), value: p.id }));
  const supplier = (id: string) => d.suppliers.find((x) => x.id === id)!;
  const product = (id: string) => d.products.find((x) => x.id === id)!;
  const tag = (o: Order) =>
    ({
      pending: t("Pending", "పెండింగ్"),
      partial: t("Part received", "కొంత అందింది"),
      completed: t("Completed", "పూర్తయింది"),
      cancelled: t("Cancelled", "రద్దయింది"),
    })[status(o)];
  const arrival = (o: Order) =>
    [
      o.confirmed ? t("Confirmed", "నిర్ధారించారు") : t("Unconfirmed", "నిర్ధారణ కాలేదు"),
      format(o.expected),
    ]
      .filter(Boolean)
      .join(" · ");
  const orderItem = (o: Order) => (
    <Item
      key={o.id}
      title={supplier(o.sid).name}
      subtitle={[
        format(o.date),
        o.lines
          .map((l) => product(l.pid).name + " " + l.received + "/" + l.qty)
          .join(", "),
        arrival(o),
      ].join(" • ")}
      right={tag(o)}
      onPress={() => go({ page: "order", id: o.id })}
    />
  );
  const need = !suppliers.length ? (
    <Button
      title={t("Add a supplier first", "ముందు సరఫరాదారుని చేర్చండి")}
      onPress={() => go({ page: "editSupplier" })}
    />
  ) : !products.length ? (
    <Button
      title={t("Add a product first", "ముందు సరుకు చేర్చండి")}
      onPress={() => go({ page: "editProduct" })}
    />
  ) : null;
  return {
    suppliers,
    products,
    supplier,
    product,
    tag,
    arrival,
    orderItem,
    need,
  };
}

export default function Procurement(props: Props) {
  const { d, t, go, nav } = props;
  const { supplier, product, orderItem } = tools(props);
  const [filter, set] = useState("");
  switch (nav.page) {
    case "editSupplier":
      return <Edit {...props} />;
    case "quote":
      return <AddQuote {...props} />;
    case "history":
    case "compare":
      return <Rates {...props} />;
    case "newOrder":
      return <NewOrder {...props} />;
    case "receive":
    case "order":
      return <Details {...props} />;
    case "orders": {
      const list = d.orders
        .filter(
          (o) =>
            (!nav.sid || o.sid === nav.sid) &&
            (!nav.pid || o.lines.some((l) => l.pid === nav.pid)) &&
            (!filter || status(o) === filter),
        )
        .reverse();
      return (
        <>
          <Button
            title={t("New purchase order", "కొత్త కొనుగోలు ఆర్డర్")}
            onPress={() => go({ ...nav, page: "newOrder" })}
          />
          <Choice
            label={t("Status", "స్థితి")}
            options={["", "pending", "partial", "completed", "cancelled"].map(
              (value, i) => ({
                value,
                label: [
                  t("All", "అన్నీ"),
                  t("Pending", "పెండింగ్"),
                  t("Partial", "పాక్షికం"),
                  t("Completed", "పూర్తి"),
                  t("Cancelled", "రద్దు"),
                ][i],
              }),
            )}
            value={filter}
            onChange={set}
          />
          {list.length ? (
            list.map(orderItem)
          ) : (
            <Hint>{t("No orders here", "ఆర్డర్లు లేవు")}</Hint>
          )}
        </>
      );
    }
    case "supplier": {
      const s = supplier(nav.id ?? nav.sid ?? "");
      if (!s)
        return <Hint>{t("Supplier unavailable", "సరఫరాదారు అందుబాటులో లేరు")}</Hint>;
      const purchases = d.moves
        .filter(
          (m) =>
            m.kind === "purchase" &&
            d.batches.find((b) => b.id === m.bid)?.sid === s.id,
        )
        .reverse();
      return (
        <>
          <Card>
            <Title>{s.name}</Title>
            <Label>{rating(s, t)}</Label>
            <Hint>{s.address || "—"}</Hint>
            <Button
              title={t("Call ", "ఫోన్ ") + s.phone}
              onPress={() =>
                Linking.openURL("tel:" + s.phone.replace(/[^+0-9]/g, "")).catch(
                  () =>
                    Alert.alert(
                      t("Unable to open dialer", "ఫోన్ తెరవలేకపోయాము"),
                      s.phone,
                    ),
                )
              }
            />
            <Button
              secondary
              title={t("Edit supplier", "వివరాలు మార్చండి")}
              onPress={() => go({ page: "editSupplier", id: s.id })}
            />
          </Card>
          <Button
            title={t("Add quotation", "కొటేషన్ చేర్చండి")}
            onPress={() => go({ page: "quote", sid: s.id })}
          />
          <Button
            secondary
            title={t("New purchase order", "కొత్త ఆర్డర్")}
            onPress={() => go({ page: "newOrder", sid: s.id })}
          />
          <Button
            secondary
            title={t("All orders", "అన్ని ఆర్డర్లు")}
            onPress={() => go({ page: "orders", sid: s.id })}
          />
          <Section>{t("Products & latest prices", "సరుకులు, తాజా ధరలు")}</Section>
          {!s.products.length && (
            <Hint>{t("No products linked", "సరుకులు జత చేయలేదు")}</Hint>
          )}
          {s.products.map((id) => {
            const p = product(id);
            const qs = current(d.quotes, id).filter((q) => q.sid === s.id);
            return (
              <Item
                key={id}
                title={name(p)}
                subtitle={
                  qs
                    .map(
                      (q) =>
                        q.grade +
                        " · " +
                        money(unitRate(q, p).toNumber()) +
                        "/" +
                        displayUnit(p.unit, t) +
                        " · " +
                        format(q.date),
                    )
                    .join("\n") || t("No quotation", "కొటేషన్ లేదు")
                }
                onPress={() => go({ page: "history", pid: id, sid: s.id })}
              />
            );
          })}
          <Section>{t("Private feedback", "వ్యక్తిగత అభిప్రాయం")}</Section>
          <Card>
            <Row label={t("Review", "సమీక్ష")} value={s.review || "—"} />
            <Row label={t("Quality", "నాణ్యత")} value={s.notes || "—"} />
          </Card>
          <Section>{t("Purchase history", "కొనుగోళ్ల చరిత్ర")}</Section>
          {!purchases.length && (
            <Hint>{t("No purchases yet", "ఇంకా కొనలేదు")}</Hint>
          )}
          {purchases.map((m) => {
            const b = d.batches.find((x) => x.id === m.bid)!;
            const p = product(b.pid);
            return (
              <Item
                key={m.id}
                title={name(p)}
                subtitle={
                  format(new Date(Date.parse(m.at) + 19800000).toISOString()) +
                  " · " +
                  m.qty +
                  " " +
                  displayUnit(p.unit, t) +
                  " × " +
                  money(b.cost)
                }
                right={money(new Decimal(b.cost).times(m.qty).toNumber())}
              />
            );
          })}
        </>
      );
    }
    default: {
      const rows = d.suppliers.filter((s) =>
        key(
          [s.name, s.phone, ...s.products.map((id) => name(product(id)))].join(
            " ",
          ),
        ).includes(key(filter)),
      );
      return (
        <>
          <Button
            title={t("Price Match", "ధరల పోలిక")}
            onPress={() => go({ page: "compare" })}
          />
          <Button
            secondary
            title={t("Purchase orders", "కొనుగోలు ఆర్డర్లు")}
            onPress={() => go({ page: "orders" })}
          />
          <Button
            secondary
            title={t("Add supplier", "సరఫరాదారుని చేర్చండి")}
            onPress={() => go({ page: "editSupplier" })}
          />
          <Field
            label={t(
              "Find by name, phone or product",
              "పేరు, ఫోన్ లేదా సరుకుతో వెతకండి",
            )}
            value={filter}
            onChangeText={set}
          />
          {!rows.length && (
            <Hint>{t("No suppliers found", "సరఫరాదారులు లేరు")}</Hint>
          )}
          {rows.map((s) => (
            <Item
              key={s.id}
              title={s.name}
              subtitle={rating(s, t)}
              right={s.phone}
              onPress={() => go({ page: "supplier", id: s.id })}
            />
          ))}
        </>
      );
    }
  }
}
function Edit(props: Props) {
  const { nav, t, d, save, busy } = props;
  const [s, set] = useState<Supplier>(
    () =>
      d.suppliers.find((x) => x.id === nav.id) ?? {
        id: uid(),
        name: "",
        phone: "",
        address: "",
        review: "",
        notes: "",
        rating: 0,
        delivery: "",
        products: nav.pid ? [nav.pid] : [],
        payments: [],
      },
  );
  const { products, product } = tools(props);
  const update = (changes: Partial<Supplier>) => set({ ...s, ...changes });
  const toggle = (list: string[], v: string) =>
    list.includes(v) ? list.filter((i) => i !== v) : [...list, v];
  const input = (
    field: "name" | "phone" | "address" | "delivery" | "review" | "notes",
    label: string,
  ) => (
    <Field
      label={label}
      value={s[field]}
      onChangeText={(v) => update({ [field]: v })}
    />
  );
  function submit() {
    if (!s.name.trim() || !/^\+?\d{7,15}$/.test(s.phone.replace(/[() -]/g, "")))
      return Alert.alert(
        t(
          "Enter a supplier name and valid phone number",
          "పేరు, సరైన ఫోన్ నంబర్ ఇవ్వండి",
        ),
      );
    save(
      (x) => {
        const i = x.suppliers.findIndex((y) => y.id === s.id);
        if (i < 0) x.suppliers.push(s);
        else x.suppliers[i] = s;
      },
      undefined,
      { page: "supplier", id: s.id },
    );
  }
  return (
    <>
      {input("name", t("Supplier name", "సరఫరాదారు పేరు"))}
      {input("phone", t("Phone", "ఫోన్"))}
      {input("address", t("Address", "చిరునామా"))}
      {input("delivery", t("Delivery time", "డెలివరీ సమయం"))}
      <Section>
        {t("Payments • tap to toggle", "చెల్లింపులు • నొక్కి ఎంచుకోండి")}
      </Section>
      {["Cash", "UPI", "Card", "Credit"].map((v) => (
        <Button
          key={v}
          secondary={!s.payments.includes(v)}
          title={(s.payments.includes(v) ? "✓ " : "") + paid(v, t)}
          onPress={() => update({ payments: toggle(s.payments, v) })}
        />
      ))}
      <Choice
        label={t("Rating out of 5", "5 లో రేటింగ్")}
        value={String(s.rating)}
        onChange={(v) => update({ rating: Number(v) })}
        options={options(["0", "1", "2", "3", "4", "5"])}
      />
      {input("review", t("Private review", "వ్యక్తిగత సమీక్ష"))}
      {input("notes", t("Quality notes", "నాణ్యత గమనికలు"))}
      {!!products.length && (
        <Choice
          label={t("Link or unlink a product", "సరుకు జతచేయండి లేదా తొలగించండి")}
          value=""
          onChange={(v) => update({ products: toggle(s.products, v) })}
          options={products.map((o) => ({
            ...o,
            label: (s.products.includes(o.value) ? "✓ " : "") + o.label,
          }))}
        />
      )}
      <Hint>
        {s.products.map((id) => name(product(id))).join(", ") ||
          t(
            "Quotes also link products automatically",
            "కొటేషన్లతో సరుకులు స్వయంగా జత అవుతాయి",
          )}
      </Hint>
      <Button
        title={t("Save supplier", "సరఫరాదారుని సేవ్ చేయండి")}
        disabled={busy}
        onPress={submit}
      />
    </>
  );
}

// Favor existing supplier-product links when opening an order or quote.
function preselect({ d, nav }: Props) {
  const active = d.products.filter((p) => !p.archived);
  const pid =
    active.find((p) => p.id === nav.pid)?.id ||
    active.find((p) =>
      d.suppliers.find((s) => s.id === nav.sid)?.products.includes(p.id),
    )?.id ||
    active[0]?.id;
  const sid =
    d.suppliers.find((s) => s.id === nav.sid)?.id ||
    d.suppliers.find((s) => s.products.includes(pid))?.id ||
    d.suppliers[0]?.id;
  return { pid, sid };
}
function AddQuote(props: Props) {
  const { d, t, busy, save } = props;
  const { suppliers, products, supplier, product, need } = tools(props);
  const [sid, setSid] = useState(() => preselect(props).sid);
  const [pid, setPid] = useState(() => preselect(props).pid);
  const p = product(pid);
  const last = recent(d.quotes, pid).find((q) => q.sid === sid);
  const [unit, setUnit] = useState(last?.unit || p?.unit);
  const [values, set] = useState({
    qty: "",
    amount: "",
    date: today(),
    grade: last?.grade || "",
    moq: "",
    available: "",
    fee: "",
    terms: last?.terms || supplier(sid)?.delivery || "",
  });
  if (need) return need;
  const field = (k: keyof typeof values, label: string, numeric = false) => (
    <Field
      label={label}
      value={values[k]}
      numeric={numeric}
      onChangeText={(v) => set({ ...values, [k]: v })}
    />
  );
  function change(nextPid: string, nextSid: string) {
    const q = recent(d.quotes, nextPid).find((q) => q.sid === nextSid);
    setPid(nextPid);
    setSid(nextSid);
    setUnit(q?.unit || product(nextPid).unit);
    set({
      ...values,
      qty: "",
      amount: "",
      grade: q?.grade || "",
      moq: "",
      available: "",
      fee: "",
      terms: q?.terms || supplier(nextSid).delivery,
    });
  }
  function submit() {
    const q: Quote = {
      id: uid(),
      sid,
      pid,
      unit,
      date: values.date,
      grade: values.grade.trim(),
      terms: values.terms.trim(),
      qty: num(values.qty),
      amount: num(values.amount),
      moq: values.moq ? num(values.moq) : 0,
      available: values.available ? num(values.available) : null,
      fee: values.fee ? num(values.fee) : null,
    };
    if (!validDate(q.date) || q.date > today() || !q.grade)
      return Alert.alert(
        t(
          "Enter grade or pack and a valid date through today",
          "గ్రేడ్ లేదా ప్యాక్, నేటి వరకు సరైన తేదీ ఇవ్వండి",
        ),
      );
    if (
      !valid(q.qty, ["g", "ml"].includes(unit) ? 0 : units(unit)) ||
      !q.qty ||
      !valid(q.moq, units(p.unit)) ||
      (q.available !== null && !valid(q.available, units(p.unit))) ||
      !valid(q.amount) ||
      !q.amount ||
      (q.fee !== null && !valid(q.fee))
    )
      return Alert.alert(
        t(
          "Check quantity, price and delivery fee",
          "పరిమాణం, ధర, డెలివరీ రుసుము సరిచూడండి",
        ),
      );
    save(
      (x) => {
        x.quotes.push(q);
        const s = x.suppliers.find((v) => v.id === sid)!;
        if (!s.products.includes(pid)) s.products.push(pid);
      },
      undefined,
      { page: "compare", pid, sid, id: q.id },
    );
  }
  return (
    <>
      <Choice
        label={t("Supplier", "సరఫరాదారు")}
        value={sid}
        options={suppliers}
        onChange={(v) => change(pid, v)}
      />
      <Choice
        label={t("Product", "సరుకు")}
        value={pid}
        options={products}
        onChange={(v) => change(v, sid)}
      />
      {field(
        "grade",
        t("Grade or exact branded pack", "గ్రేడ్ లేదా ఖచ్చితమైన బ్రాండెడ్ ప్యాక్"),
      )}
      {field("qty", t("Quantity per offer", "కొటేషన్ పరిమాణం"), true)}
      <Choice
        label={t("Unit", "ప్రమాణం")}
        value={unit}
        onChange={setUnit}
        options={options(quoteUnits(p.unit)).map((o) => ({
          ...o,
          label: displayUnit(o.value, t),
        }))}
      />
      {field(
        "amount",
        t("Total quote excluding delivery ₹", "డెలివరీ లేకుండా మొత్తం ధర ₹"),
        true,
      )}
      {field("date", t("Quote date • YYYY-MM-DD", "కొటేషన్ తేదీ • YYYY-MM-DD"))}
      {field(
        "moq",
        t("Minimum order", "కనీస ఆర్డర్") + " · " + displayUnit(p.unit, t),
        true,
      )}
      {field(
        "available",
        t("Supplier stock if known", "తెలిస్తే సరఫరాదారు నిల్వ") +
          " · " +
          displayUnit(p.unit, t),
        true,
      )}
      {field("terms", t("Delivery terms", "డెలివరీ నిబంధనలు"))}
      {field(
        "fee",
        t(
          "Order delivery ₹ • 0 if included, blank if unknown",
          "డెలివరీ ₹ • ధరలో ఉంటే 0, తెలియకపోతే ఖాళీ",
        ),
        true,
      )}
      <Button
        title={t("Save new quotation", "కొత్త కొటేషన్ సేవ్ చేయండి")}
        onPress={submit}
        disabled={busy}
      />
    </>
  );
}

function Rates(props: Props) {
  const { t, nav, d, go } = props;
  const { product, supplier, products, need } = tools(props);
  const history = nav.page === "history";
  const [pid, setPid] = useState(
    nav.pid ||
      products.find((o) => o.value === "ginger")?.value ||
      products[0]?.value,
  );
  const [sid, setSid] = useState(nav.sid || "");
  const [grade, setGrade] = useState(
    d.quotes.find((q) => q.id === nav.id)?.grade || "",
  );
  const [terms, setTerms] = useState("");
  const defaultQty = (id: string) => {
    const list = current(d.quotes, id);
    const p = product(id);
    if (!p || !list.length) return 1;
    return Math.max(
      1,
      ...list.map((q) => Math.max(asBase(q, p).toNumber(), q.moq)),
    );
  };
  const [quantity, setQuantity] = useState(String(nav.qty ?? defaultQty(pid)));
  const p = product(pid);
  if (!p) return need;
  const latest = current(d.quotes, pid);
  const distinct = (a: string[]) =>
    Array.from(new Map(a.map((x) => [key(x), x])).values());
  const grades = distinct(latest.map((q) => q.grade));
  const target =
    grades.find((g) => key(g) === key(grade)) ||
    grades.find((g) => key(g) === "a") ||
    grades[0] ||
    "";
  const deliveries = distinct(
    latest
      .filter((q) => key(q.grade) === key(target))
      .map((q) => q.terms)
      .filter(Boolean),
  );
  const delivery =
    deliveries.find((v) => key(v) === key(terms)) || deliveries[0] || "";
  const qty = num(quantity);
  const validQty = valid(qty, units(p.unit)) && qty > 0;
  const rows = validQty ? compare(d.quotes, p, qty, target, delivery) : [];
  const best = rows.find((r) => r.lowest);
  const higher = rows.find((r) => !!r.saving);
  const note: Record<string, string> = {
    grade: t("Different grade or pack", "వేరే గ్రేడ్ లేదా ప్యాక్"),
    terms: t("Different or unknown delivery terms", "వేరు లేదా తెలియని డెలివరీ నిబంధనలు"),
    fee: t("Confirm delivery fee", "డెలివరీ రుసుము నిర్ధారించండి"),
    short: t("Recorded availability too low", "సరిపడా నిల్వ లేదు"),
    excess: t("Larger lot or minimum required", "ఎక్కువ పరిమాణం కొనాలి"),
  };
  const header = (
    <>
      <Choice
        label={t("Product", "సరుకు")}
        options={products}
        value={pid}
        onChange={(v) => {
          setPid(v);
          setSid("");
          setQuantity(String(defaultQty(v)));
          setGrade("");
          setTerms("");
        }}
      />
      {!p.archived && (
        <Button
          secondary
          title={t("Add quotation", "కొటేషన్ చేర్చండి")}
          onPress={() => go({ page: "quote", pid, sid })}
        />
      )}
      {!latest.length && (
        <Hint>
          {t("No quotations yet for this product", "ఈ సరుకుకు కొటేషన్లు లేవు")}
        </Hint>
      )}
    </>
  );
  if (history) {
    const historyRows = recent(d.quotes, pid).filter(
      (q) => !sid || q.sid === sid,
    );
    const latestGrade = historyRows[0]?.grade;
    const sample = sid
      ? historyRows
          .filter((q) => key(q.grade) === key(latestGrade))
          .slice(0, 6)
          .reverse()
      : [];
    const peak = sample.reduce(
      (m, q) => Math.max(m, unitRate(q, p).toNumber()),
      0,
    );
    const trend = (q: Quote, old: Quote) => {
      const change = delta(q, old, p);
      return (
        (change.diff === 0 ? "＝ " : change.diff > 0 ? "↑ " : "↓ ") +
        money(Math.abs(change.diff)) +
        " (" +
        change.percent +
        "%)"
      );
    };
    return (
      <>
        {header}
        <Choice
          label={t("Supplier", "సరఫరాదారు")}
          value={sid}
          options={[
            { value: "", label: t("All", "అందరూ") },
            ...tools(props).suppliers,
          ]}
          onChange={setSid}
        />
        <Hint>
          {t(
            "Changes compare the same supplier and grade before delivery fees.",
            "అదే సరఫరాదారు, గ్రేడ్ ధరల మార్పులు. డెలివరీ రుసుము మినహాయింపు.",
          )}
        </Hint>
        {sample.length > 1 && (
          <Card>
            <Label>
              {t("Recent unit prices", "ఇటీవలి యూనిట్ ధరలు")} · {latestGrade}
            </Label>
            {sample.map((q) => {
              const rate = unitRate(q, p).toNumber();
              return (
                <View key={q.id} style={{ gap: 5 }}>
                  <Row
                    label={format(q.date)}
                    value={money(rate) + " / " + displayUnit(p.unit, t)}
                  />
                  <View
                    style={{
                      height: 6,
                      backgroundColor: "#EDF1EA",
                      borderRadius: 3,
                    }}
                  >
                    <View
                      style={{
                        height: 6,
                        borderRadius: 3,
                        backgroundColor: "#206449",
                        width: `${(rate / peak) * 100}%`,
                      }}
                    />
                  </View>
                </View>
              );
            })}
          </Card>
        )}
        {!!latest.length && !historyRows.length && (
          <Hint>
            {t("No quotes from this supplier", "ఈ సరఫరాదారు కొటేషన్లు లేవు")}
          </Hint>
        )}
        {historyRows.map((q, i) => {
          const previous = historyRows
            .slice(i + 1)
            .filter((x) => x.sid === q.sid && key(q.grade) === key(x.grade));
          const dt = new Date(q.date);
          const month = new Date(
            Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth() - 1, 1),
          )
            .toISOString()
            .slice(0, 7);
          const comparisons = [
            [t("Previous quote", "గత కొటేషన్"), previous[0]],
            [
              t("Previous month", "గత నెల"),
              previous.find((x) => x.date.startsWith(month)),
            ],
            [
              t("Year ago", "గత సంవత్సరం"),
              previous.find((x) =>
                x.date.startsWith(
                  String(dt.getUTCFullYear() - 1) + q.date.slice(4, 7),
                ),
              ),
            ],
          ] as const;
          return (
            <Card key={q.id}>
              <Label>
                {supplier(q.sid).name} · {q.grade} · {format(q.date)}
              </Label>
              <Title>
                {money(unitRate(q, p).toNumber())}/{displayUnit(p.unit, t)}
              </Title>
              <Hint>
                {money(q.amount)} / {q.qty} {displayUnit(q.unit, t)} ·{" "}
                {q.terms || "—"} · {q.fee === null ? "?" : money(q.fee)}
              </Hint>
              {comparisons.map(([label, old]) =>
                old ? (
                  <Row
                    key={label}
                    label={label + " · " + format(old.date)}
                    value={trend(q, old)}
                  />
                ) : null,
              )}
            </Card>
          );
        })}
      </>
    );
  }
  return (
    <>
      {header}
      {!!latest.length && (
        <>
          <Field
            label={
              t("Required quantity", "కావాల్సిన పరిమాణం") +
              " · " +
              displayUnit(p.unit, t)
            }
            numeric
            value={quantity}
            onChangeText={setQuantity}
          />
          <Choice
            label={t("Grade or pack", "గ్రేడ్ లేదా ప్యాక్")}
            options={options(grades)}
            value={target}
            onChange={(v) => {
              setGrade(v);
              setTerms("");
            }}
          />
          {!!delivery && (
            <Choice
              label={t("Delivery terms", "డెలివరీ నిబంధనలు")}
              options={options(deliveries)}
              value={delivery}
              onChange={setTerms}
            />
          )}
          {!validQty ? (
            <Hint>
              {t("Enter a valid positive quantity", "సరైన పరిమాణం ఇవ్వండి")}
            </Hint>
          ) : best ? (
            <Card>
              <Hint>{t("Lowest comparable cost", "సరిపోలే అతి తక్కువ ఖర్చు")}</Hint>
              <Title>
                {supplier(best.q.sid).name} · {money(best.total.toNumber())}
              </Title>
              {higher && (
                <Label>
                  {t("Potential savings ", "ఆదా అవకాశం ") +
                    money(higher.saving!) +
                    t(" vs ", " • ") +
                    supplier(higher.q.sid).name}
                </Label>
              )}
              <Hint>
                {t(
                  "Includes recorded delivery fee. Confirm price and availability before ordering.",
                  "డెలివరీతో కలిపి. ఆర్డర్ చేసే ముందు ధర, నిల్వ నిర్ధారించండి.",
                )}
              </Hint>
            </Card>
          ) : (
            <Hint>
              {t("No equivalent offers confirmed", "సరిసమాన కొటేషన్లు లేవు")}
            </Hint>
          )}
          <Button
            secondary
            title={t("Price history", "ధరల చరిత్ర")}
            onPress={() => go({ page: "history", pid })}
          />
          {rows.map((r) => {
            const q = r.q,
              s = supplier(q.sid);
            return (
              <Card key={q.id}>
                <Label>
                  {s.name} · {q.grade}
                </Label>
                <Hint>{rating(s, t)}</Hint>
                <Title>
                  {money(r.rate.toNumber())}/{displayUnit(p.unit, t)}
                </Title>
                <Hint>
                  {format(q.date)} · {money(q.amount)} / {q.qty}{" "}
                  {displayUnit(q.unit, t)}
                </Hint>
                <Row
                  label={t("Minimum order", "కనీస ఆర్డర్")}
                  value={q.moq + " " + displayUnit(p.unit, t)}
                />
                <Row
                  label={t("Reported stock", "తెలిపిన నిల్వ")}
                  value={
                    q.available === null
                      ? t("Unknown", "తెలియదు")
                      : q.available + " " + displayUnit(p.unit, t)
                  }
                />
                <Row
                  label={q.terms || t("Delivery unknown", "డెలివరీ తెలియదు")}
                  value={
                    q.fee === null
                      ? t("Fee unknown", "రుసుము తెలియదు")
                      : money(q.fee)
                  }
                />
                <Row
                  label={
                    r.packs.toString() +
                    " × " +
                    q.qty +
                    " " +
                    displayUnit(q.unit, t)
                  }
                  value={
                    money(r.total.toNumber()) + (q.fee === null ? " + ?" : "")
                  }
                />
                <Label>
                  {r.reason
                    ? note[r.reason]
                    : r.lowest
                      ? t("✓ Lowest comparable price", "✓ సరిపోలే కనిష్ఠ ధర")
                      : t("Extra cost ", "అదనపు ఖర్చు ") + money(r.saving!)}
                </Label>
                {!p.archived && r.reason !== "short" && (
                  <Button
                    secondary={!r.lowest}
                    title={t("Choose supplier", "సరఫరాదారుని ఎంచుకోండి")}
                    onPress={() =>
                      go({
                        page: "newOrder",
                        pid,
                        sid: s.id,
                        qty: r.orderQty.toNumber(),
                        id: q.id,
                      })
                    }
                  />
                )}
                <Button
                  secondary
                  title={t("Contact & reviews", "ఫోన్, సమీక్షలు")}
                  onPress={() => go({ page: "supplier", id: s.id })}
                />
              </Card>
            );
          })}
        </>
      )}
    </>
  );
}

function NewOrder(props: Props) {
  const { d, t, nav, busy, save } = props;
  const { products, suppliers, need, product } = tools(props);
  const quote = d.quotes.find((q) => q.id === nav.id);
  const [sid, setSid] = useState(() => preselect(props).sid);
  const [date, setDate] = useState("");
  const [confirmed, confirm] = useState("no");
  const [lines, set] = useState(() => {
    const pid = preselect(props).pid;
    return [
      {
        pid,
        qty: nav.qty ? String(nav.qty) : "",
        cost: quote
          ? String(unitRate(quote, product(pid)).toDecimalPlaces(6).toNumber())
          : String(product(pid)?.buy ?? ""),
      },
    ];
  });
  if (need) return need;
  const canAdd = products.find((p) => !lines.some((l) => l.pid === p.value));
  const validated = lines.map((l) => ({
    pid: l.pid,
    qty: num(l.qty),
    cost: num(l.cost),
    received: 0,
  }));
  const good = validated.every(
    (l) =>
      valid(l.qty, units(product(l.pid).unit)) &&
      l.qty > 0 &&
      l.qty <= 1e8 &&
      valid(l.cost, 6) &&
      l.cost > 0,
  );
  function submit() {
    if (!good)
      return Alert.alert(
        t("Check quantities and unit costs", "పరిమాణాలు, ధరలు సరిచూడండి"),
      );
    if (
      (date && (!validDate(date) || date < today())) ||
      (!date && confirmed === "yes")
    )
      return Alert.alert(
        t(
          "Enter a valid delivery date from today",
          "నేటి నుండి సరైన డెలివరీ తేదీ ఇవ్వండి",
        ),
      );
    const order: Order = {
      id: uid(),
      sid,
      date: today(),
      expected: date,
      confirmed: confirmed === "yes",
      cancelled: false,
      lines: validated,
    };
    save(
      (x) => {
        x.orders.push(order);
        const s = x.suppliers.find((v) => v.id === sid)!;
        for (const l of order.lines)
          if (!s.products.includes(l.pid)) s.products.push(l.pid);
      },
      t("Order saved • stock unchanged", "ఆర్డర్ సేవ్ అయింది • నిల్వ మారలేదు"),
      { page: "order", id: order.id },
    );
  }
  return (
    <>
      <Choice
        label={t("Supplier", "సరఫరాదారు")}
        options={suppliers}
        value={sid}
        onChange={(v) => {
          setSid(v);
          set(lines.map((l) => ({ ...l, cost: "" })));
          confirm("no");
        }}
      />
      <Hint>{rating(tools(props).supplier(sid), t)}</Hint>
      {quote && sid === quote.sid && lines[0].pid === quote.pid && (
        <Hint>
          {[
            quote.grade,
            format(quote.date),
            quote.terms,
            t("Delivery extra", "డెలివరీ అదనం") +
              " " +
              (quote.fee === null ? "?" : money(quote.fee)),
          ].join(" • ")}
        </Hint>
      )}
      {lines.map((line, i) => {
        const update = (v: Partial<typeof line>) =>
          set(lines.map((l, j) => (i === j ? { ...l, ...v } : l)));
        const p = product(line.pid);
        return (
          <Card key={i}>
            <Choice
              label={t("Product", "సరుకు") + " " + (i + 1)}
              value={line.pid}
              options={products.filter(
                (o) => !lines.some((l, j) => j !== i && l.pid === o.value),
              )}
              onChange={(pid) =>
                update({ pid, qty: "", cost: String(product(pid).buy) })
              }
            />
            {!tools(props).supplier(sid).products.includes(p.id) && (
              <Hint>
                {t(
                  "This item will be linked to the supplier.",
                  "ఈ సరుకును సరఫరాదారుకు జత చేస్తాము.",
                )}
              </Hint>
            )}
            <Field
              label={
                t("Order quantity", "ఆర్డర్ పరిమాణం") +
                " · " +
                displayUnit(p.unit, t)
              }
              numeric
              value={line.qty}
              onChangeText={(qty) => update({ qty })}
            />
            <Field
              label={
                t("Agreed cost", "అంగీకరించిన ధర") + " ₹/" + displayUnit(p.unit, t)
              }
              numeric
              value={line.cost}
              onChangeText={(cost) => update({ cost })}
            />
            {lines.length > 1 && (
              <Button
                secondary
                title={t("Remove line", "తొలగించండి")}
                onPress={() => set(lines.filter((_, j) => j !== i))}
              />
            )}
          </Card>
        );
      })}
      {canAdd && (
        <Button
          secondary
          title={t("Add another product", "మరో సరుకు చేర్చండి")}
          onPress={() =>
            set([
              ...lines,
              {
                pid: canAdd.value,
                qty: "",
                cost: String(product(canAdd.value).buy),
              },
            ])
          }
        />
      )}
      {good && (
        <Row
          label={t("Goods total", "సరుకుల మొత్తం")}
          value={money(
            validated
              .reduce(
                (a, l) => a.plus(new Decimal(l.qty).times(l.cost)),
                new Decimal(0),
              )
              .toNumber(),
          )}
        />
      )}
      <Field
        label={t(
          "Expected date if known • YYYY-MM-DD",
          "తెలిస్తే డెలివరీ తేదీ • YYYY-MM-DD",
        )}
        value={date}
        onChangeText={setDate}
      />
      <Choice
        label={t("Delivery confirmed?", "డెలివరీ నిర్ధారించారా?")}
        value={confirmed}
        options={[
          { value: "no", label: t("No", "లేదు") },
          { value: "yes", label: t("Yes", "అవును") },
        ]}
        onChange={confirm}
      />
      <Hint>
        {t(
          "Records an order here. Call the supplier to place it.",
          "ఇక్కడ నమోదు అవుతుంది. ఆర్డర్ కోసం ఫోన్ చేయండి.",
        )}
      </Hint>
      <Button
        title={t("Create purchase order", "ఆర్డర్ సృష్టించండి")}
        onPress={submit}
        disabled={busy}
      />
    </>
  );
}

function Details(props: Props) {
  const { nav, t, d, go, save, busy } = props;
  const { supplier, product, arrival, tag } = tools(props);
  const o = d.orders.find((v) => v.id === nav.id);
  const [place, setPlace] = useState<Place>("shop");
  const [qty, setQty] = useState("");
  const [lot, setLot] = useState("");
  const [mfg, setMfg] = useState("");
  const [expiry, setExpiry] = useState("");
  const [change, edit] = useState(false);
  const [date, setDate] = useState(o?.expected || "");
  if (!o) return <Hint>{t("Order unavailable", "ఆర్డర్ లేదు")}</Hint>;
  const next = { page: "order", id: o.id };
  const open = ["pending", "partial"].includes(status(o));
  const warning = t(
    "Cancel the outstanding balance? Received stock stays unchanged.",
    "మిగిలిన ఆర్డర్ రద్దు చేయాలా? అందిన నిల్వ మారదు.",
  );
  const confirm = (title: string, action: string, fn: () => void) =>
    Alert.alert(title, undefined, [
      { text: t("Back", "వెనక్కి"), style: "cancel" },
      { text: action, onPress: fn },
    ]);
  const title = (
    <Card>
      <Title>{supplier(o.sid).name}</Title>
      <Label>
        {tag(o)} · {format(o.date)}
      </Label>
      <Hint>{arrival(o)}</Hint>
    </Card>
  );
  if (nav.page === "receive") {
    const line = o.lines.find((l) => l.pid === nav.pid);
    if (!line || !open)
      return <Hint>{t("No open order line", "పెండింగ్ సరుకు లేదు")}</Hint>;
    const p = product(line.pid);
    const balance = round(line.qty - line.received);
    function submit() {
      const n = num(qty);
      if (!n || !valid(n, units(p.unit)) || n > balance)
        return Alert.alert(
          t("Enter a quantity within the balance", "మిగిలిన పరిమాణం వరకు ఇవ్వండి"),
        );
      if (
        (mfg && (!validDate(mfg) || mfg > today())) ||
        (expiry && (!validDate(expiry) || expiry < today()))
      )
        return Alert.alert(
          t("Check manufacture and expiry dates", "తయారీ, గడువు తేదీలు సరిచూడండి"),
        );
      confirm(
        t("Receive ", "స్వీకరించాలా? ") +
          n +
          " " +
          displayUnit(p.unit, t) +
          " · " +
          name(p) +
          "?",
        t("Receive", "స్వీకరించండి"),
        () =>
          save(
            (x) => receive(x, next.id, p.id, n, place, lot, mfg, expiry),
            t("Stock updated", "నిల్వ నవీకరించారు"),
            next,
          ),
      );
    }
    return (
      <>
        {title}
        <Label>
          {name(p)} · {money(line.cost)}/{displayUnit(p.unit, t)}
        </Label>
        <Row
          label={t("Outstanding", "రావలసినది")}
          value={balance + " " + displayUnit(p.unit, t)}
        />
        <Field
          label={t("Received now • one batch", "ఇప్పుడు అందినది • ఒక బ్యాచ్")}
          value={qty}
          numeric
          onChangeText={setQty}
        />
        <Choice
          label={t("Destination", "గమ్యం")}
          value={place}
          options={[
            { value: "shop", label: t("Shop", "దుకాణం") },
            { value: "godown", label: t("Godown", "గోడౌన్") },
          ]}
          onChange={(v) => setPlace(v as Place)}
        />
        <Field
          label={t(
            "Batch number • blank for automatic",
            "బ్యాచ్ నంబర్ • ఖాళీగా ఉంటే స్వయంచాలకం",
          )}
          value={lot}
          onChangeText={setLot}
        />
        <Field
          label={t(
            "Manufactured • optional YYYY-MM-DD",
            "తయారీ • ఐచ్ఛికం YYYY-MM-DD",
          )}
          value={mfg}
          onChangeText={setMfg}
        />
        <Field
          label={t("Expiry • if applicable YYYY-MM-DD", "గడువు ఉంటే YYYY-MM-DD")}
          value={expiry}
          onChangeText={setExpiry}
        />
        <Button
          title={t("Record receipt", "స్వీకరణ నమోదు")}
          onPress={submit}
          disabled={busy}
        />
      </>
    );
  }
  return (
    <>
      {title}
      {o.lines.map((l) => {
        const p = product(l.pid);
        return (
          <Card key={l.pid}>
            <Label>
              {name(p)} · {money(l.cost)}/{displayUnit(p.unit, t)}
            </Label>
            <Row
              label={t("Received / ordered", "అందినవి / ఆర్డర్")}
              value={l.received + " / " + l.qty + " " + displayUnit(p.unit, t)}
            />
            {open && l.qty > l.received && (
              <>
                <Row
                  label={t("Outstanding", "రావలసినది")}
                  value={
                    round(l.qty - l.received) + " " + displayUnit(p.unit, t)
                  }
                />
                <Button
                  title={t("Receive goods", "సరుకులు స్వీకరించండి")}
                  onPress={() => go({ page: "receive", id: o.id, pid: p.id })}
                />
              </>
            )}
            <Button
              secondary
              title={t("View inventory", "నిల్వ చూడండి")}
              onPress={() => go({ page: "product", id: p.id, pid: p.id })}
            />
          </Card>
        );
      })}
      {d.receipts
        .filter((r) => r.oid === o.id)
        .map((r) => {
          const b = d.batches.find((x) => x.id === r.bid)!;
          return (
            <Row
              key={r.id}
              label={product(b.pid).name + " • " + b.lot}
              value={
                "+" +
                r.qty +
                " · " +
                format(new Date(Date.parse(r.at) + 19800000).toISOString())
              }
            />
          );
        })}
      <Button
        secondary
        title={t("Contact supplier", "సరఫరాదారు వివరాలు")}
        onPress={() => go({ page: "supplier", id: o.sid })}
      />
      {open && (
        <>
          {change ? (
            <>
              <Field
                label={t(
                  "Confirmed date • YYYY-MM-DD",
                  "నిర్ధారిత తేదీ • YYYY-MM-DD",
                )}
                value={date}
                onChangeText={setDate}
              />
              <Button
                title={t("Confirm date", "తేదీ నిర్ధారించండి")}
                disabled={busy}
                onPress={() => {
                  if (!validDate(date) || date < today())
                    return Alert.alert(
                      t("Enter today or a future date", "నేటి లేదా తదుపరి తేదీ ఇవ్వండి"),
                    );
                  save(
                    (x) => {
                      const order = x.orders.find((v) => v.id === o.id)!;
                      order.expected = date;
                      order.confirmed = true;
                    },
                    undefined,
                    next,
                  );
                }}
              />
            </>
          ) : (
            <Button
              secondary
              title={t("Confirm delivery date", "డెలివరీ తేదీ నిర్ధారించండి")}
              onPress={() => edit(true)}
            />
          )}
          <Button
            danger
            title={t("Cancel outstanding order", "మిగిలిన ఆర్డర్ రద్దు")}
            disabled={busy}
            onPress={() =>
              confirm(warning, t("Cancel order", "రద్దు చేయండి"), () =>
                save(
                  (x) => {
                    x.orders.find((v) => v.id === o.id)!.cancelled = true;
                  },
                  undefined,
                  next,
                ),
              )
            }
          />
        </>
      )}
    </>
  );
}
