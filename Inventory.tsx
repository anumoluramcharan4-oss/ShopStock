import { useState } from "react";
import { Alert, Linking, Pressable, Text, View } from "react-native";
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
  day,
  available,
  expired,
  validDate,
  money,
  move,
  num,
  round,
  shortage,
  status,
  today,
  uid,
} from "./domain";
import { recent } from "./quotes";
import type { Batch, Data, Kind, Place, Product, Props, T } from "./model";

const units: Product["unit"][] = ["pack", "piece", "kg", "L"];
const unit = (u: Product["unit"], t: T) =>
  ({
    pack: t("packs", "ప్యాకెట్లు"),
    piece: t("pieces", "విడివి"),
    kg: t("kg", "కిలోలు"),
    L: t("L", "లీటర్లు"),
  })[u];
const kindNames = (t: T): Record<Kind, string> => ({
  opening: t("Opening stock", "ప్రారంభ నిల్వ"),
  purchase: t("Purchase", "కొనుగోలు"),
  sale: t("Sale", "అమ్మకం"),
  transfer: t("Transfer", "బదిలీ"),
  in: t("Stock in", "సరుకు జమ"),
  out: t("Stock out", "సరుకు తీసివేత"),
  correction: t("Correct count", "లెక్క సవరణ"),
  damage: t("Damage", "పాడైన సరుకు"),
  expiry: t("Remove expired stock", "గడువు ముగిసిన సరుకు తొలగించండి"),
  dead: t("Dead stock", "అమ్మలేని సరుకు"),
});
const places = (t: T) => ({
  shop: t("Shop", "దుకాణం"),
  godown: t("Godown", "గోడౌన్"),
});
const options = (labels: Record<string, string>) =>
  Object.entries(labels).map(([value, label]) => ({ value, label }));
const name = (p: Product) =>
  [p.brand, p.name, p.variant, p.pack].filter(Boolean).join(" · ");
const fmt = (date: string) => date.slice(0, 10).split("-").reverse().join("/");
const timestamp = (at: string) => {
  const date = new Date(Date.parse(at) + 330 * 60000);
  if (!Number.isFinite(+date)) return at;
  const s = date.toISOString();
  return fmt(s) + " · " + s.substring(11, 16) + " IST";
};
const days = (b: Batch) =>
  Math.round((Date.parse(b.expiry) - Date.parse(today())) / 86400000);
function shelfLife(b: Batch, t: T) {
  if (!b.expiry) return t("No expiry", "గడువు లేదు");
  const n = days(b);
  return (
    fmt(b.expiry) +
    " · " +
    (n < 0
      ? t("Expired", "గడువు ముగిసింది")
      : n === 0
        ? t("Expires today", "నేడే చివరి రోజు")
        : t(n + " days left", "ఇంకా " + n + " రోజులు"))
  );
}
const batches = (d: Data, pid: string) =>
  d.batches
    .filter((b) => b.pid === pid)
    .sort((a, b) => (a.expiry || "9999").localeCompare(b.expiry || "9999"));
const openOrders = (d: Data, pid: string) =>
  d.orders.filter(
    (o) =>
      ["partial", "pending"].includes(status(o)) &&
      o.lines.some((l) => l.pid === pid && l.received < l.qty),
  );
function match(p: Product, s: string) {
  return [name(p), p.sku, p.category]
    .join(" ")
    .toLowerCase()
    .includes(s.trim().toLowerCase());
}
const qtyOK = (n: number, u: Product["unit"]) =>
  Number.isFinite(n) &&
  n >= 0 &&
  n <= 100000000 &&
  (["kg", "L"].includes(u) ? round(n) === n : Number.isInteger(n));
const priceOK = (n: number) =>
  Number.isFinite(n) && n >= 0 && n <= 999999999 && Number(n.toFixed(2)) === n;
function confirm(t: T, title: string, body: string, action: () => void) {
  Alert.alert(title, body, [
    { text: t("Cancel", "రద్దు"), style: "cancel" },
    { text: t("Confirm", "నిర్ధారించండి"), onPress: action },
  ]);
}
function dial(phone: string, t: T) {
  const digits = phone.replace(/[^+\d]/g, "");
  if (!digits) return;
  Linking.openURL("tel:" + digits).catch(() =>
    Alert.alert(t("Cannot open the dialler", "ఫోన్ తెరవలేకపోయాం"), phone),
  );
}
function Picker({
  d,
  t,
  id,
  select,
  go,
}: Pick<Props, "d" | "t" | "go"> & {
  id: string;
  select: (id: string) => void;
}) {
  const ps = d.products.filter((p) => !p.archived);
  if (!ps.length)
    return (
      <Button
        title={t("Add a product", "వస్తువును చేర్చండి")}
        onPress={() => go({ page: "editProduct" })}
      />
    );
  return (
    <Choice
      label={t("Product", "వస్తువు")}
      value={id}
      options={ps.map((p) => ({ value: p.id, label: name(p) + " · " + p.sku }))}
      onChange={select}
    />
  );
}
function List({ d, t, go, nav }: Props) {
  const [query, search] = useState("");
  const [filter, set] = useState(nav.id || "all");
  const ps = d.products
    .filter((p) => p.archived === (filter === "archived") && match(p, query))
    .filter((p) => {
      const n = available(d, p.id);
      return filter === "out"
        ? n === 0
        : filter === "low"
          ? n > 0 && n <= p.min
          : true;
    })
    .sort((a, b) => a.name.localeCompare(b.name));
  return (
    <>
      <Field
        label={t("Search stock", "నిల్వ వెతకండి")}
        placeholder={t(
          "Name, brand, category or SKU",
          "పేరు, బ్రాండ్, వర్గం లేదా SKU",
        )}
        value={query}
        onChangeText={search}
      />
      <Choice
        label={t("Show", "చూపించు")}
        options={options({
          all: t("All", "అన్నీ"),
          low: t("Low", "తక్కువ"),
          out: t("Out", "లేవు"),
          archived: t("Archived", "దాచినవి"),
        })}
        value={filter}
        onChange={set}
      />
      <Button
        title={t("+ Add product", "+ వస్తువు చేర్చండి")}
        onPress={() => go({ page: "editProduct" })}
      />
      <Button
        secondary
        title={t("Expiry & batches", "గడువులు, బ్యాచ్‌లు")}
        onPress={() => go({ page: "expiry" })}
      />
      <Section>
        {t("Products", "వస్తువులు")} · {ps.length}
      </Section>
      {!ps.length && (
        <Hint>{t("No products match this view", "ఈ జాబితాలో వస్తువులు లేవు")}</Hint>
      )}
      {ps.map((p) => {
        const s = available(d, p.id, "shop"),
          g = available(d, p.id, "godown"),
          n = round(s + g);
        return (
          <Item
            key={p.id}
            title={name(p)}
            subtitle={
              t("Shop ", "దుకాణం ") +
              s +
              t("   ·   Godown ", "   ·   గోడౌన్ ") +
              g +
              "   ·   " +
              money(p.sell)
            }
            right={
              n === 0
                ? t("Out", "లేదు")
                : n + " " + unit(p.unit, t) + (n <= p.min ? " ↓" : "")
            }
            onPress={() => go({ page: "product", id: p.id })}
          />
        );
      })}
    </>
  );
}
function Edit({ nav, d, t, save, busy }: Props) {
  const old = d.products.find((p) => p.id === nav.id);
  const [v, set] = useState(() => ({
    name: old?.name ?? "",
    brand: old?.brand ?? "",
    variant: old?.variant ?? "",
    sku: old?.sku ?? "",
    category: old?.category ?? "",
    unit: old?.unit ?? "pack",
    pack: old?.pack ?? "",
    buy: String(old?.buy ?? ""),
    sell: String(old?.sell ?? ""),
    min: String(old?.min ?? "0"),
  }));
  const [sids, map] = useState(() =>
    d.suppliers
      .filter((s) => old && s.products.includes(old.id))
      .map((s) => s.id),
  );
  const field = (k: keyof typeof v, label: string, numeric = false) => (
    <Field
      label={label}
      value={v[k]}
      numeric={numeric}
      onChangeText={(s) => set({ ...v, [k]: s })}
    />
  );
  function submit() {
    const id = old?.id || uid();
    const p: Product = {
      id,
      archived: old?.archived ?? false,
      name: v.name.trim(),
      brand: v.brand.trim(),
      category: v.category.trim(),
      sku: v.sku.trim().toUpperCase() || "SKU-" + id.slice(-8).toUpperCase(),
      variant: v.variant.trim(),
      unit: v.unit,
      pack: v.pack.trim(),
      buy: num(v.buy),
      sell: num(v.sell),
      min: num(v.min),
    };
    if (!p.name)
      return Alert.alert(t("Enter the product name", "వస్తువు పేరు నమోదు చేయండి"));
    if (
      d.products.some(
        (a) => a.id !== id && a.sku.toUpperCase() === p.sku.toUpperCase(),
      )
    )
      return Alert.alert(t("SKU already exists", "ఈ SKU ఇప్పటికే ఉంది"));
    if (!priceOK(p.sell) || !priceOK(p.buy))
      return Alert.alert(
        t(
          "Enter both prices in rupees, up to two decimals",
          "రెండు ధరలను రూపాయల్లో రెండు దశాంశాల వరకు నమోదు చేయండి",
        ),
      );
    if (!qtyOK(p.min, p.unit))
      return Alert.alert(
        t("Check minimum quantity and unit", "కనీస పరిమాణం, యూనిట్ చూడండి"),
      );
    save(
      (draft) => {
        if (old)
          draft.products[draft.products.findIndex((x) => x.id === id)] = p;
        else draft.products.push(p);
        for (const s of draft.suppliers) {
          s.products = s.products.filter((pid) => pid !== id);
          if (sids.includes(s.id)) s.products.push(id);
        }
      },
      t("Product saved", "వస్తువు భద్రపరచబడింది"),
      { page: "product", id },
    );
  }
  return (
    <>
      {field("name", t("Product name *", "వస్తువు పేరు *"))}
      {field("brand", t("Brand", "బ్రాండ్"))}
      {field("category", t("Category", "వర్గం"))}
      {field("variant", t("Variant", "రకం"))}
      {field("sku", t("SKU · generated if blank", "SKU · ఖాళీగా ఉంటే తయారవుతుంది"))}
      {old ? (
        <Row label={t("Stock unit", "యూనిట్")} value={unit(v.unit, t)} />
      ) : (
        <Choice
          label={t("Stock unit", "యూనిట్")}
          options={units.map((value) => ({ value, label: unit(value, t) }))}
          value={v.unit}
          onChange={(s) => set({ ...v, unit: s as Product["unit"] })}
        />
      )}
      {field("pack", t("Pack size, e.g. 500 g", "ప్యాక్ పరిమాణం, ఉదా. 500 గ్రా"))}
      {field(
        "buy",
        t("Purchase price per unit ₹ *", "యూనిట్ కొనుగోలు ధర ₹ *"),
        true,
      )}
      {field(
        "sell",
        t("Selling price per unit ₹ *", "యూనిట్ అమ్మకం ధర ₹ *"),
        true,
      )}
      {field("min", t("Minimum stock *", "కనీస నిల్వ *"), true)}
      <Section>{t("Suppliers", "సరఫరాదారులు")}</Section>
      {d.suppliers.length === 0 && (
        <Hint>
          {t("Add suppliers later in Suppliers", "సరఫరాదారులను తర్వాత చేర్చవచ్చు")}
        </Hint>
      )}
      {d.suppliers.map((s) => (
        <Pressable
          key={s.id}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: sids.includes(s.id) }}
          style={{ minHeight: 48, justifyContent: "center" }}
          onPress={() =>
            map(
              sids.includes(s.id)
                ? sids.filter((i) => i !== s.id)
                : [...sids, s.id],
            )
          }
        >
          <Label>
            {sids.includes(s.id) ? "☑  " : "☐  "}
            {s.name}
          </Label>
        </Pressable>
      ))}
      <Button
        title={t("Save product", "భద్రపరచండి")}
        onPress={submit}
        disabled={busy}
      />
    </>
  );
}
function Details({ d, t, go, nav, save, busy }: Props) {
  const p = d.products.find((p) => p.id === nav.id);
  if (!p) return <Hint>{t("Product unavailable", "వస్తువు దొరకలేదు")}</Hint>;
  const bs = batches(d, p.id);
  const act = (id: Kind) => (
    <Button
      key={id}
      secondary
      title={kindNames(t)[id]}
      onPress={() => go({ page: "move", id, pid: p.id })}
    />
  );
  const archive = () => {
    if (
      !p.archived &&
      (bs.some((b) => b.shop + b.godown > 0) || openOrders(d, p.id).length)
    )
      return Alert.alert(
        t(
          "Clear remaining stock and open orders first",
          "ముందుగా మిగిలిన నిల్వ, ఆర్డర్లను పూర్తి చేయండి",
        ),
      );
    confirm(
      t,
      p.archived
        ? t("Restore product?", "మళ్ళీ చూపించాలా?")
        : t("Archive product?", "వస్తువు దాచాలా?"),
      name(p),
      () =>
        save(
          (a) => {
            a.products.find((x) => x.id === p.id)!.archived = !p.archived;
          },
          undefined,
          { page: "inventory" },
        ),
    );
  };
  return (
    <>
      <Title>{name(p)}</Title>
      <Hint>
        {[p.category, p.sku, unit(p.unit, t)].filter(Boolean).join(" · ")}
      </Hint>
      <Card>
        <Row
          label={t("Shop", "దుకాణం")}
          value={String(available(d, p.id, "shop"))}
        />
        <Row
          label={t("Godown", "గోడౌన్")}
          value={String(available(d, p.id, "godown"))}
        />
        <Row label={t("Minimum stock", "కనీస నిల్వ")} value={String(p.min)} />
        <Row
          label={t("Buy / sell", "కొనుగోలు / అమ్మకం")}
          value={money(p.buy) + " / " + money(p.sell)}
        />
      </Card>
      {!p.archived && (
        <>
          <Button
            title={t("Check customer requirement", "కస్టమర్ అవసరం చూడండి")}
            onPress={() => go({ page: "check", pid: p.id })}
          />
          {bs.length ? (
            <ChoiceActions t={t} act={act} />
          ) : (
            <>
              {act("opening")}
              {act("purchase")}
              {act("in")}
            </>
          )}
          <Button
            secondary
            title={t("Edit product", "వివరాలు మార్చండి")}
            onPress={() => go({ page: "editProduct", id: p.id })}
          />
          <Button
            secondary
            title={t("Price Match", "ధరలు పోల్చండి")}
            onPress={() => go({ page: "compare", pid: p.id })}
          />
        </>
      )}
      <Button
        secondary
        title={t("Stock movements", "నిల్వ మార్పులు")}
        onPress={() => go({ page: "movements", pid: p.id })}
      />
      <Section>{t("Suppliers", "సరఫరాదారులు")}</Section>
      {!d.suppliers.some((s) => s.products.includes(p.id)) && (
        <Hint>{t("No linked suppliers", "సరఫరాదారులు లేరు")}</Hint>
      )}
      {d.suppliers
        .filter((s) => s.products.includes(p.id))
        .map((s) => (
          <Item
            key={s.id}
            title={s.name}
            subtitle={s.phone}
            onPress={() => go({ page: "supplier", id: s.id })}
          />
        ))}
      <Section>
        {t("Batches", "బ్యాచ్‌లు")} · {bs.length}
      </Section>
      {bs.map((b) => (
        <Card key={b.id}>
          <Label>
            {b.lot || "—"} · {money(b.cost)}
          </Label>
          <Hint>
            {shelfLife(b, t)}
            {b.mfg ? " · " + t("Made ", "తయారీ ") + fmt(b.mfg) : ""}
          </Hint>
          <Row
            label={t("Shop / godown", "దుకాణం / గోడౌన్")}
            value={b.shop + " / " + b.godown}
          />
          {expired(b) && b.shop + b.godown > 0 && (
            <Button
              secondary
              title={kindNames(t).expiry}
              onPress={() =>
                go({ page: "move", id: "expiry", pid: p.id, sid: b.id })
              }
            />
          )}
        </Card>
      ))}
      <Button
        secondary
        disabled={busy}
        title={
          p.archived
            ? t("Restore product", "తిరిగి చేర్చు")
            : t("Archive product", "వస్తువు దాచు")
        }
        onPress={archive}
      />
    </>
  );
}
function ChoiceActions({
  act,
  t,
}: {
  act: (k: Kind) => React.ReactNode;
  t: T;
}) {
  const [more, setMore] = useState(false);
  return (
    <>
      {act("purchase")}
      {act("sale")}
      {act("transfer")}
      <Button
        secondary
        title={
          more
            ? t("Fewer actions", "తక్కువ ఎంపికలు")
            : t(
                "Opening, correction & other actions",
                "ప్రారంభ నిల్వ, సవరణ, ఇతర ఎంపికలు",
              )
        }
        onPress={() => setMore(!more)}
      />
      {more &&
        (
          [
            "opening",
            "in",
            "out",
            "correction",
            "damage",
            "expiry",
            "dead",
          ] as Kind[]
        ).map(act)}
    </>
  );
}
function Check({ d, t, nav, go, busy, save }: Props) {
  const [id, pick] = useState(
    nav.pid ||
      (process.env.EXPO_PUBLIC_MODE === "demo" &&
        d.products.find((p) => !p.archived && p.id === "oats")?.id) ||
      "",
  );
  const p = d.products.find((p) => p.id === id && !p.archived);
  const [s, change] = useState(
    String(
      nav.qty ??
        (process.env.EXPO_PUBLIC_MODE === "demo" && p?.id === "oats" ? 50 : ""),
    ),
  );
  const n = num(s);
  const result = p && qtyOK(n, p.unit) && n > 0 ? shortage(d, id, n) : null;
  const picker = (
    <Picker
      id={id}
      d={d}
      t={t}
      go={go}
      select={(pid) => {
        if (pid !== id) change("");
        pick(pid);
      }}
    />
  );
  if (!p) return picker;
  const u = unit(p.unit, t);
  const bs = new Map(batches(d, id).map((b) => [b.id, b]));
  const ms = d.moves.filter((m) => bs.has(m.bid)).reverse();
  const orders = openOrders(d, id);
  const quotes = recent(d.quotes, id);
  const linked = d.suppliers.filter(
    (s) =>
      s.products.includes(id) ||
      quotes.some((q) => q.sid === s.id) ||
      orders.some((o) => o.sid === s.id),
  );
  const latest = ms.find((m) => m.kind === "purchase");
  const pending = round(
    orders.reduce(
      (a, o) =>
        a +
        o.lines
          .filter((l) => l.pid === id)
          .reduce((v, l) => v + l.qty - l.received, 0),
      0,
    ),
  );
  const unconfirmed = t("Unconfirmed", "నిర్ధారణ లేదు");
  function transfer(qty: number) {
    confirm(
      t,
      t("Transfer from godown?", "గోడౌన్ నుండి బదిలీ చేయాలా?"),
      qty +
        " " +
        u +
        " · " +
        name(p!) +
        "\n" +
        t(
          "Record only after moving the goods.",
          "సరుకు తరలించిన తర్వాతే నమోదు చేయండి.",
        ),
      () =>
        save(
          (draft) => {
            move(draft, { kind: "transfer", pid: id, place: "godown", qty });
          },
          t("Transferred to shop", "దుకాణానికి బదిలీ అయింది"),
          { page: "check", pid: id, qty: n },
        ),
    );
  }
  return (
    <>
      {picker}
      <Field
        label={t("Requested", "అడిగిన పరిమాణం") + " · " + u}
        numeric
        value={s}
        onChangeText={change}
      />
      {!result ? (
        <Hint>
          {t(
            "Enter a positive quantity in the selected unit",
            "ఎంపిక చేసిన యూనిట్‌లో సరైన పరిమాణం నమోదు చేయండి",
          )}
        </Hint>
      ) : (
        <>
          <View
            style={{
              backgroundColor: "#164735",
              padding: 20,
              borderRadius: 20,
              gap: 6,
            }}
          >
            <Text style={{ fontSize: 16, color: "#ECF8D8", fontWeight: "600" }}>
              {t("Available immediately", "వెంటనే అందుబాటులో")}
            </Text>
            <Text style={{ fontSize: 40, fontWeight: "700", color: "white" }}>
              {result.shop} <Text style={{ fontSize: 17 }}>{u}</Text>
            </Text>
            <Text style={{ color: "white", fontSize: 16 }}>
              {t("Requested", "అడిగినవి")} {n} · {t("Shortage", "కొరత")}{" "}
              {result.shortage}
            </Text>
          </View>
          <Card>
            <Row
              label={t("Available in godown", "గోడౌన్‌లో అందుబాటులో")}
              value={String(result.godown)}
            />
            <Row
              label={t("Suggested transfer", "సూచించిన బదిలీ")}
              value={String(result.transfer)}
            />
            <Row
              label={t("Still needed after transfer", "బదిలీ తర్వాత కావలసినవి")}
              value={String(result.order)}
            />
            {result.transfer > 0 && (
              <Button
                disabled={busy}
                title={t(
                  "Transfer " + result.transfer + " to shop",
                  result.transfer + " దుకాణానికి బదిలీ చేయండి",
                )}
                onPress={() => transfer(result.transfer)}
              />
            )}
          </Card>
        </>
      )}
      <Hint>
        {t("Last stock update", "చివరి నిల్వ మార్పు")} ·{" "}
        {ms[0] ? timestamp(ms[0].at) : t("No movements", "మార్పులు లేవు")}
      </Hint>
      <Row
        label={
          latest
            ? t("Last purchase per unit", "చివరి కొనుగోలు ధర")
            : t("Recorded unit cost", "నమోదు చేసిన కొనుగోలు ధర")
        }
        value={money(latest?.price ?? p.buy)}
      />
      <Section>
        {t("On order", "ఆర్డర్‌లో ఉన్నాయి")} · {pending} {u}
      </Section>
      <Hint>
        {t(
          "These quantities are not available until received.",
          "సరుకు అందే వరకు నిల్వలో లెక్కించం.",
        )}
      </Hint>
      {orders.map((o) => (
        <Item
          key={o.id}
          title={d.suppliers.find((a) => a.id === o.sid)?.name || "—"}
          subtitle={
            o.confirmed && o.expected
              ? t("Confirmed ", "నిర్ధారించిన తేదీ ") + fmt(o.expected)
              : unconfirmed + (o.expected ? " · " + fmt(o.expected) : "")
          }
          right={
            String(
              round(
                o.lines
                  .filter((l) => l.pid === id)
                  .reduce((v, l) => v + l.qty - l.received, 0),
              ),
            ) +
            " " +
            u
          }
          onPress={() => go({ page: "order", id: o.id })}
        />
      ))}
      <Button
        title={t("Compare suppliers", "సరఫరాదారులను పోల్చండి")}
        onPress={() =>
          go({ page: "compare", pid: id, qty: result?.order || undefined })
        }
      />
      <Button
        secondary
        title={t("Create purchase order", "కొనుగోలు ఆర్డర్ ఇవ్వండి")}
        onPress={() =>
          go({ page: "newOrder", pid: id, qty: result?.order || undefined })
        }
      />
      <Section>{t("Supplier contacts", "సరఫరాదారుల వివరాలు")}</Section>
      {!linked.length && (
        <Hint>{t("No suppliers linked yet", "సరఫరాదారులు ఇంకా లేరు")}</Hint>
      )}
      {linked.map((a) => {
        const q = quotes.find((q) => q.sid === a.id);
        const buy = ms.find(
          (m) => m.kind === "purchase" && bs.get(m.bid)?.sid === a.id,
        );
        return (
          <Card key={a.id}>
            <Item
              title={a.name}
              subtitle={a.phone}
              right={a.rating ? a.rating + " ★" : ""}
              onPress={() => go({ page: "supplier", id: a.id })}
            />
            <Row
              label={t("Last purchase", "చివరి కొనుగోలు ధర")}
              value={buy ? money(buy.price) : "—"}
            />
            {q && (
              <Hint>
                {t("Quote", "ధర")} · {fmt(q.date)} · {money(q.amount)} / {q.qty}{" "}
                {q.unit} · {q.grade}
              </Hint>
            )}
            <Row
              label={t("Reported availability", "తెలిపిన నిల్వ")}
              value={
                q && q.available !== null ? q.available + " " + u : unconfirmed
              }
            />
            {!!a.phone && (
              <Button
                secondary
                title={t("Call ", "కాల్ ") + a.phone}
                onPress={() => dial(a.phone, t)}
              />
            )}
          </Card>
        );
      })}
    </>
  );
}
function MovementForm({ d, t, go, nav, busy, save }: Props) {
  const [kind, choose] = useState<Kind>((nav.id as Kind) || "purchase");
  const [pid, pick] = useState(nav.pid || "");
  const p = d.products.find((p) => p.id === pid && !p.archived);
  const [bid, batch] = useState(kind === "expiry" ? nav.sid || "" : "");
  const [sid, supplier] = useState(kind === "purchase" ? nav.sid || "" : "");
  const [place, locate] = useState<Place>(
    (kind === "transfer" && nav.qty) ||
      (kind === "expiry" && bid && !d.batches.find((b) => b.id === bid)?.shop)
      ? "godown"
      : "shop",
  );
  const [quantity, change] = useState(String(nav.qty ?? ""));
  const [price, setPrice] = useState(
    p ? String(kind === "sale" ? p.sell : p.buy) : "",
  );
  const [lot, setLot] = useState(""),
    [mfg, setMfg] = useState(""),
    [expiry, setExpiry] = useState(""),
    [note, reason] = useState("");
  const [sign, direction] = useState("+");
  const incoming = ["opening", "purchase", "in"].includes(kind);
  const priced = incoming || kind === "sale";
  const transfer = kind === "transfer",
    correction = kind === "correction";
  const labels = kindNames(t);
  const allowed = batches(d, pid).filter(
    (b) =>
      (b[place] > 0 || correction) &&
      (kind === "expiry"
        ? expired(b)
        : ["sale", "transfer", "out"].includes(kind)
          ? !expired(b)
          : true),
  );
  const stock = round(
    allowed
      .filter((b) => !bid || bid === b.id)
      .reduce((s, b) => s + b[place], 0),
  );
  const opposite = place === "shop" ? "godown" : "shop";
  const picker = (
    <Picker
      id={pid}
      d={d}
      t={t}
      go={go}
      select={(id) => {
        if (id === pid) return;
        pick(id);
        batch("");
        change("");
        supplier("");
        setLot("");
        setMfg("");
        setExpiry("");
        const a = d.products.find((x) => x.id === id)!;
        setPrice(String(kind === "sale" ? a.sell : a.buy));
      }}
    />
  );
  const heading = nav.id ? (
    <Title>{labels[kind]}</Title>
  ) : (
    <Choice
      label={t("Movement type", "మార్పు రకం")}
      options={options(labels)}
      value={kind}
      onChange={(k) => {
        choose(k as Kind);
        batch("");
        supplier("");
        setPrice(p ? String(k === "sale" ? p.sell : p.buy) : "");
      }}
    />
  );
  if (!p)
    return (
      <>
        {heading}
        {picker}
      </>
    );
  const u = unit(p.unit, t),
    loc = places(t);
  const qty = num(quantity),
    rate = num(price);
  function submit() {
    if (!p) return;
    if (!qtyOK(qty, p.unit) || qty <= 0 || qty > 1e8)
      return Alert.alert(
        t("Check quantity", "పరిమాణం చూడండి"),
        t(
          "Use whole packs or pieces, or up to 3 decimals for kg and litres.",
          "ప్యాకెట్లు లేదా విడివి పూర్ణ సంఖ్యలు, కిలోలు లేదా లీటర్లకు 3 దశాంశాల వరకు వాడండి.",
        ),
      );
    if (priced && !priceOK(rate))
      return Alert.alert(
        t("Check price · up to 2 decimals", "ధర చూడండి · రెండు దశాంశాల వరకు"),
      );
    if (kind === "purchase" && !sid)
      return Alert.alert(t("Choose a supplier", "సరఫరాదారుని ఎంచుకోండి"));
    if (
      incoming &&
      ((mfg && !validDate(mfg)) ||
        (expiry && !validDate(expiry)) ||
        mfg > today() ||
        (expiry && expiry < mfg))
    )
      return Alert.alert(
        t("Check batch dates · YYYY-MM-DD", "బ్యాచ్ తేదీలు చూడండి · YYYY-MM-DD"),
      );
    if (correction && (!bid || !note.trim()))
      return Alert.alert(
        t("Choose a batch and enter a reason", "బ్యాచ్ ఎంచుకుని కారణం తెలపండి"),
      );
    if (!incoming && !(correction && sign === "+") && qty > stock)
      return Alert.alert(
        t("Not enough eligible stock", "తగిన నిల్వ లేదు"),
        stock + " " + u,
      );
    const input = {
      kind,
      pid,
      place,
      qty: correction && sign === "-" ? -qty : qty,
      bid: incoming ? undefined : bid || undefined,
      cost: incoming ? rate : undefined,
      price: kind === "sale" ? rate : undefined,
      sid: incoming ? sid : undefined,
      lot,
      mfg,
      expiry,
      note: note.trim(),
    };
    const message = [
      name(p),
      loc[place] + (transfer ? " → " + loc[opposite] : ""),
      input.qty + " " + u + (priced ? " · " + money(rate) + " / " + u : ""),
      incoming && expiry && expiry < today()
        ? t(
            "Already expired. Excluded from sales.",
            "గడువు ముగిసింది. అమ్మకాలకు లేదు.",
          )
        : "",
    ]
      .filter(Boolean)
      .join("\n");
    confirm(t, labels[kind], message, () =>
      save(
        (draft) => {
          move(draft, input);
        },
        t("Stock updated", "నిల్వ మారింది"),
        { page: "product", id: pid },
      ),
    );
  }
  return (
    <>
      {heading}
      {picker}
      <Choice
        label={transfer ? t("From", "ఎక్కడి నుంచి") : t("Location", "ప్రదేశం")}
        value={place}
        options={options(loc)}
        onChange={(v) => {
          locate(v as Place);
          batch("");
        }}
      />
      {transfer && <Row label={t("To", "ఎక్కడికి")} value={loc[opposite]} />}
      {transfer && (
        <Row
          label={t("At destination", "గమ్యస్థానంలో నిల్వ")}
          value={available(d, pid, opposite) + " " + u}
        />
      )}
      {kind === "purchase" && (
        <>
          {openOrders(d, p.id).length > 0 && (
            <Button
              secondary
              title={t(
                "Delivery against an order? Receive here",
                "ఆర్డర్ సరుకా? ఇక్కడ నమోదు చేయండి",
              )}
              onPress={() => go({ page: "orders", pid })}
            />
          )}
          {d.suppliers.length ? (
            <Choice
              label={t("Supplier *", "సరఫరాదారు *")}
              options={d.suppliers.map((s) => ({ label: s.name, value: s.id }))}
              value={sid}
              onChange={supplier}
            />
          ) : (
            <Button
              title={t("Add supplier", "సరఫరాదారుని చేర్చండి")}
              onPress={() => go({ page: "editSupplier" })}
            />
          )}
        </>
      )}
      {!incoming && (
        <>
          {allowed.length > 0 ? (
            <Choice
              label={t("Batch", "బ్యాచ్")}
              options={[
                ...(!correction
                  ? [
                      {
                        label: t(
                          "Auto · earliest expiry first",
                          "ఆటో · తక్కువ గడువు ముందు",
                        ),
                        value: "",
                      },
                    ]
                  : []),
                ...allowed.map((b) => ({
                  label: b.lot + " · " + b[place] + " · " + shelfLife(b, t),
                  value: b.id,
                })),
              ]}
              value={bid}
              onChange={batch}
            />
          ) : (
            <Hint>
              {t("No eligible batches at this location", "ఇక్కడ తగిన బ్యాచ్‌లు లేవు")}
            </Hint>
          )}
          <Row
            label={t("Stock in selection", "ఎంపికలో నిల్వ")}
            value={stock + " " + u}
          />
        </>
      )}
      {correction && (
        <Choice
          label={t("Adjustment", "సవరణ")}
          options={options({
            "+": t("Increase by", "పెంచు"),
            "-": t("Decrease by", "తగ్గించు"),
          })}
          value={sign}
          onChange={direction}
        />
      )}
      <Field
        label={t("Quantity", "పరిమాణం") + " · " + u}
        value={quantity}
        onChangeText={change}
        numeric
      />
      {priced && (
        <Field
          label={
            (kind === "sale"
              ? t("Sale price", "అమ్మకం ధర")
              : t("Purchase cost", "కొనుగోలు ధర")) +
            " ₹ / " +
            u
          }
          value={price}
          onChangeText={setPrice}
          numeric
        />
      )}
      {incoming && (
        <>
          <Field
            label={t("Batch number · auto if blank", "బ్యాచ్ సంఖ్య · ఖాళీగా ఉంటే ఆటో")}
            value={lot}
            onChangeText={setLot}
          />
          <Field
            label={t("Manufactured · optional", "తయారీ తేదీ · ఐచ్ఛికం")}
            value={mfg}
            onChangeText={setMfg}
            placeholder="YYYY-MM-DD"
          />
          <Field
            label={t("Expiry · optional", "గడువు తేదీ · ఐచ్ఛికం")}
            value={expiry}
            onChangeText={setExpiry}
            placeholder="YYYY-MM-DD"
          />
        </>
      )}
      <Field
        label={correction ? t("Reason *", "కారణం *") : t("Notes", "గమనికలు")}
        value={note}
        onChangeText={reason}
      />
      <Button
        title={t("Record", "నమోదు చేయండి") + " · " + labels[kind]}
        onPress={submit}
        disabled={busy || (!incoming && !allowed.length)}
      />
    </>
  );
}
function Expiry({ d, t, nav, go }: Props) {
  const [filter, set] = useState(nav.id || "all");
  const [query, search] = useState("");
  const ps = new Map(d.products.map((p) => [p.id, p]));
  const list = d.batches
    .filter((b) => {
      if (
        !(b.shop + b.godown) ||
        !ps.has(b.pid) ||
        !match(ps.get(b.pid)!, query)
      )
        return false;
      const n = days(b);
      switch (filter) {
        case "expired":
          return n < 0;
        case "today":
          return n === 0;
        case "7":
        case "30":
          return n > 0 && n <= Number(filter);
        default:
          return true;
      }
    })
    .sort((a, b) => (a.expiry || "9999").localeCompare(b.expiry || "9999"));
  return (
    <>
      <Choice
        label={t("Expiry period", "గడువు వ్యవధి")}
        value={filter}
        onChange={set}
        options={options({
          all: t("All", "అన్నీ"),
          today: t("Today", "ఈ రోజు"),
          "7": t("Next 7 days", "రాబోయే 7 రోజులు"),
          "30": t("Next 30 days", "రాబోయే 30 రోజులు"),
          expired: t("Expired", "గడువు ముగిసింది"),
        })}
      />
      <Field
        label={t("Search products", "వస్తువులు వెతకండి")}
        value={query}
        onChangeText={search}
      />
      <Hint>
        {t(
          "Expired batches are excluded from sales. Record disposal once, after removal.",
          "గడువు ముగిసిన బ్యాచ్‌లు అమ్మకానికి లేవు. తీసివేసిన తర్వాత ఒకసారి నమోదు చేయండి.",
        )}
      </Hint>
      <Section>
        {t("Batches", "బ్యాచ్‌లు")} · {list.length}
      </Section>
      {!list.length && (
        <Hint>{t("No matching batches", "సరిపోలే బ్యాచ్‌లు లేవు")}</Hint>
      )}
      {list.map((b) => {
        const p = ps.get(b.pid)!;
        return (
          <Card key={b.id}>
            <Item
              title={name(p)}
              subtitle={b.lot + " · " + money(b.cost)}
              right={String(round(b.shop + b.godown)) + " " + unit(p.unit, t)}
              onPress={() => go({ page: "product", id: p.id })}
            />
            <Label>{shelfLife(b, t)}</Label>
            <Row
              label={t("Shop / godown", "దుకాణం / గోడౌన్")}
              value={b.shop + " / " + b.godown}
            />
            {expired(b) && (
              <Button
                secondary
                title={kindNames(t).expiry}
                onPress={() =>
                  go({ page: "move", id: "expiry", pid: b.pid, sid: b.id })
                }
              />
            )}
          </Card>
        );
      })}
    </>
  );
}
function Movements({ d, t, nav, go }: Props) {
  const [filter, set] = useState(nav.id || "all");
  const [query, search] = useState("");
  const [limit, more] = useState(30);
  const bs = new Map(d.batches.map((b) => [b.id, b]));
  const ps = new Map(d.products.map((p) => [p.id, p]));
  const labels = kindNames(t);
  const list = d.moves
    .filter((m) => {
      const b = bs.get(m.bid),
        p = b && ps.get(b.pid);
      return (
        p &&
        (!nav.pid || p.id === nav.pid) &&
        (filter === "all" ||
          filter === m.kind ||
          (filter === "loss" &&
            ["expiry", "damage", "dead"].includes(m.kind) &&
            day(0, Date.parse(m.at)).slice(0, 7) === today().slice(0, 7))) &&
        match(p, query)
      );
    })
    .reverse();
  return (
    <>
      {!nav.pid && (
        <Field
          label={t("Search products", "వస్తువులు వెతకండి")}
          value={query}
          onChangeText={search}
        />
      )}
      <Choice
        label={t("Type", "రకం")}
        value={filter}
        onChange={set}
        options={options({
          all: t("All", "అన్నీ"),
          loss: t("Losses this month", "ఈ నెల నష్టాలు"),
          ...labels,
        })}
      />
      <Section>
        {t("Movements", "మార్పులు")} · {list.length}
      </Section>
      {!list.length && (
        <Hint>{t("No matching transactions", "సరిపోలే లావాదేవీలు లేవు")}</Hint>
      )}
      {list.slice(0, limit).map((m) => {
        const b = bs.get(m.bid)!,
          p = ps.get(b.pid)!;
        return (
          <Card key={m.id}>
            <Item
              title={name(p)}
              subtitle={labels[m.kind] + " · " + places(t)[m.place]}
              right={(m.qty > 0 ? "+" : "") + m.qty + " " + unit(p.unit, t)}
              onPress={() => go({ page: "product", id: p.id })}
            />
            <Hint>
              {timestamp(m.at)} · {b.lot} · {money(m.price)} / {unit(p.unit, t)}
            </Hint>
            {!!m.note && <Hint>{m.note}</Hint>}
          </Card>
        );
      })}
      {limit < list.length && (
        <Button
          secondary
          title={t("Show more", "ఇంకా చూడండి")}
          onPress={() => more(limit + 30)}
        />
      )}
    </>
  );
}
export default function Inventory(props: Props) {
  switch (props.nav.page) {
    case "product":
      return <Details {...props} />;
    case "editProduct":
      return <Edit {...props} />;
    case "check":
      return <Check {...props} />;
    case "move":
      return <MovementForm {...props} />;
    case "expiry":
      return <Expiry {...props} />;
    case "movements":
      return <Movements {...props} />;
    default:
      return <List {...props} />;
  }
}
