import { View, Text, Pressable, Alert } from "react-native";
import Feather from "@expo/vector-icons/Feather";
import Svg, { Path, Circle, Rect, G } from "react-native-svg";
import type { Props, Nav } from "./model";
import { money, metrics, available, round } from "./domain";
import { Button, Card, C, Section, Hint, Item, Row, font, s } from "./ui";
import { csv } from "./device";
function Basket() {
  return (
    <Svg width={112} height={114} viewBox="0 0 132 132">
      <Circle cx={66} cy={70} r={59} fill="#22634E" />
      <G rotation={-13} origin="35,50">
        <Rect x={25} y={16} width={16} height={24} rx={4} fill="#FAEDC6" />
        <Rect x={19} y={32} width={28} height={58} rx={10} fill="#F9D579" />
        <Rect x={18} y={48} width={30} height={21} fill="#FFF3CF" />
        <Rect x={24} y={14} width={18} height={8} rx={2} fill="#E9905D" />
      </G>
      <Path
        d="M60 65 Q33 39 53 30 Q60 4 76 19 Q97 9 90 34 Q108 43 77 69"
        fill="#A5CF78"
      />
      <Path
        d="M70 70 L73 27 M72 47 L59 33 M72 53 L86 37"
        stroke="#367653"
        strokeWidth={3}
        fill="none"
      />
      <G rotation={24} origin="100,55">
        <Rect x={89} y={14} width={24} height={75} rx={12} fill="#F6BF65" />
        <Path
          d="M89 27l13 5M89 39l13 5M89 51l13 5"
          stroke="#D98D46"
          strokeWidth={4}
        />
      </G>
      <Circle cx={50} cy={63} r={18} fill="#F07B55" />
      <Path d="M50 48Q40 29 33 40Q36 50 50 48" fill="#85B763" />
      <Path
        d="M14 63H118L107 109Q106 115 99 115H33Q26 115 25 109Z"
        fill="#F6C77C"
      />
      <Rect x={9} y={59} width={114} height={12} rx={6} fill="#FFE1A3" />
      <Path
        d="M44 83l3 20M66 83v20M88 83l-3 20"
        stroke="#C08342"
        strokeWidth={7}
        strokeLinecap="round"
      />
    </Svg>
  );
}
type Icon = React.ComponentProps<typeof Feather>["name"];
export function Home({ d, go, t, nav }: Props) {
  const a = metrics(d),
    report = nav.page === "reports";
  const tile = (
    icon: Icon,
    label: string,
    next: Nav,
    color: string,
    bg: string,
  ) => (
    <Pressable
      key={label}
      onPress={() => go(next)}
      style={({ pressed }) => ({
        flex: 1,
        gap: 7,
        alignItems: "center",
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <View style={{ padding: 14, backgroundColor: bg, borderRadius: 18 }}>
        <Feather name={icon} size={23} color={color} />
      </View>
      <Text
        style={{ ...font(7), fontSize: 13, color: C.ink, textAlign: "center" }}
      >
        {label}
      </Text>
    </Pressable>
  );
  const stat = (label: string, n: number, next: Nav, color = C.ink) => (
    <Pressable
      key={label}
      onPress={() => go(next)}
      style={{ flex: 1, gap: 4, paddingVertical: 5 }}
    >
      <Text style={{ ...font(8), fontSize: 25, color }}>{n}</Text>
      <Hint>{label}</Hint>
    </Pressable>
  );
  const recent = d.moves
    .slice()
    .reverse()
    .filter((m) => m.kind !== "transfer" || m.qty > 0)
    .slice(0, 4);
  const kinds = {
    opening: t("Opening", "ప్రారంభం"),
    purchase: t("Purchase", "కొనుగోలు"),
    sale: t("Sale", "అమ్మకం"),
    transfer: t("Transfer", "బదిలీ"),
    in: t("Inward", "జమ"),
    out: t("Outward", "తీసివేత"),
    damage: t("Damage", "నష్టం"),
    expiry: t("Expiry", "గడువు"),
    dead: t("Dead stock", "అమ్మలేని నిల్వ"),
    correction: t("Correction", "సవరణ"),
  };
  async function exportReport() {
    const rows = [
      [
        "SKU",
        "Brand",
        "Product",
        "Variant",
        "Pack",
        "Unit",
        "Batch",
        "Shop physical",
        "Godown physical",
        "Expiry",
        "Cost INR",
        "Total sellable product",
      ],
    ];
    for (const p of d.products) {
      const bs = d.batches.filter((b) => b.pid === p.id);
      for (const b of bs.length ? bs : [null])
        rows.push([
          p.sku,
          p.brand,
          p.name,
          p.variant,
          p.pack,
          p.unit,
          b?.lot || "",
          String(b?.shop || 0),
          String(b?.godown || 0),
          b?.expiry || "",
          String(b?.cost ?? ""),
          String(available(d, p.id)),
        ]);
    }
    try {
      await csv(
        "\uFEFF" +
          rows
            .map((r) =>
              r
                .map(
                  (v) =>
                    '"' +
                    (/^[\s]*[=+@-]/.test(v) ? "'" : "") +
                    v.replace(/"/g, '""') +
                    '"',
                )
                .join(","),
            )
            .join("\r\n"),
      );
    } catch {
      Alert.alert(t("Export failed", "ఎగుమతి విఫలమైంది"));
    }
  }
  return (
    <>
      {!report && (
        <>
          <View
            style={{
              borderRadius: 25,
              backgroundColor: C.green,
              padding: 19,
              gap: 16,
            }}
          >
            <View style={s.row}>
              <View style={{ flex: 1, gap: 5 }}>
                <Text style={{ color: "#D3E6D9", ...font(6), fontSize: 14 }}>
                  {t("Sellable stock at cost", "అమ్మదగిన నిల్వ విలువ")}
                </Text>
                <Text
                  adjustsFontSizeToFit
                  numberOfLines={1}
                  style={{
                    ...font(8),
                    fontSize: 30,
                    color: "white",
                    letterSpacing: -1,
                  }}
                >
                  {money(a.value)}
                </Text>
                <Text style={{ color: "#D3E6D9", fontSize: 14 }}>
                  {a.stock} / {a.total}{" "}
                  {t("products in stock", "రకాలు అందుబాటులో")}
                </Text>
              </View>
              <Basket />
            </View>
            <Pressable
              onPress={() => go({ page: "check" })}
              style={({ pressed }) => [
                s.row,
                {
                  padding: 14,
                  borderRadius: 15,
                  backgroundColor: pressed ? "#F4BB56" : C.gold,
                },
              ]}
            >
              <Feather name="search" size={21} color={C.ink} />
              <Text style={{ flex: 1, ...font(8), fontSize: 16, color: C.ink }}>
                {t("Check customer request", "కస్టమర్‌కు సరిపడా ఉందా?")}
              </Text>
              <Feather name="arrow-right" size={21} color={C.ink} />
            </Pressable>
          </View>
          <View style={[s.row, { marginVertical: 6 }]}>
            {tile(
              "shopping-bag",
              t("Purchase", "కొనుగోలు"),
              { page: "move", id: "purchase" },
              C.green,
              "#D7EADB",
            )}
            {tile(
              "tag",
              t("Sale", "అమ్మకం"),
              { page: "move", id: "sale" },
              "#904E29",
              "#F9E4CF",
            )}
            {tile(
              "repeat",
              t("Transfer", "బదిలీ"),
              { page: "move", id: "transfer" },
              "#345C87",
              "#DEEAF4",
            )}
            {tile(
              "bar-chart-2",
              t("Price Match", "ధర పోలిక"),
              {
                page: "compare",
                pid: d.products.find((p) => p.id === "ginger")?.id,
              },
              "#685189",
              "#EAE3F3",
            )}
          </View>
        </>
      )}
      <Section>{t("Stock overview", "నిల్వ వివరాలు")}</Section>
      <Card>
        <View style={s.row}>
          {stat(t("Products", "సరుకులు"), a.total, { page: "inventory" })}
          {stat(
            t("Low stock", "తక్కువ నిల్వ"),
            a.low,
            { page: "inventory", id: "low" },
            "#A16413",
          )}
          {stat(
            t("Out of stock", "నిల్వ లేదు"),
            a.out,
            { page: "inventory", id: "out" },
            C.red,
          )}
        </View>
        <View style={{ height: 1, backgroundColor: C.line }} />
        <View style={s.row}>
          {stat(
            t("Due today", "ఈ రోజు గడువు"),
            a.due,
            { page: "expiry", id: "today" },
            "#A16413",
          )}
          {stat(t("Next 7 days", "7 రోజుల్లో"), a.week, {
            page: "expiry",
            id: "7",
          })}
          {stat(
            t("Expired", "గడువు దాటినవి"),
            a.expired,
            { page: "expiry", id: "expired" },
            C.red,
          )}
        </View>
        {report && (
          <>
            <Row
              label={t("Purchase value", "కొనుగోలు విలువ")}
              value={money(a.value)}
            />
            {(["pack", "piece", "kg", "L"] as const).map((u) => (
              <Row
                key={u}
                label={
                  t("Available", "అందుబాటులో") +
                  " · " +
                  (t("en", "te") === "en"
                    ? u
                    : { pack: "ప్యాకెట్లు", piece: "విడివి", kg: "కిలోలు", L: "లీటర్లు" }[
                        u
                      ])
                }
                value={String(
                  round(
                    d.products
                      .filter((p) => p.unit === u)
                      .reduce((n, p) => n + available(d, p.id), 0),
                  ),
                )}
              />
            ))}
          </>
        )}
      </Card>
      <Item
        title={t("Pending orders", "పెండింగ్ ఆర్డర్లు")}
        right={String(a.pending)}
        onPress={() => go({ page: "orders" })}
      />
      <Item
        title={t("Losses this month", "ఈ నెల నష్టాలు")}
        right={money(a.loss)}
        onPress={() => go({ page: "movements", id: "loss" })}
      />
      {report && (
        <>
          <Section>{t("This month", "ఈ నెల")}</Section>
          <Card>
            <Row
              label={t("Expiry loss", "గడువు నష్టం")}
              value={money(a.expiryLoss)}
            />
            <Row label={t("Recorded sales", "అమ్మకాలు")} value={money(a.sales)} />
            <Row
              label={t("Gross profit", "స్థూల లాభం")}
              value={money(a.profit)}
            />
            <Row
              label={t("Gross margin", "స్థూల మార్జిన్")}
              value={a.margin === null ? "—" : a.margin + "%"}
            />
            <Hint>
              {t(
                "Sales less batch costs, before expenses.",
                "ఖర్చులకు ముందు అమ్మకాల నుండి బ్యాచ్ ధర తీసివేత.",
              )}
            </Hint>
          </Card>
          <Item
            title={t("Inventory by product", "సరుకుల వారీగా నిల్వ")}
            onPress={() => go({ page: "inventory" })}
          />
          <Item
            title={t("Expiry report", "గడువు నివేదిక")}
            onPress={() => go({ page: "expiry" })}
          />
          <Item
            title={t("Supplier comparison", "సరఫరాదారుల పోలిక")}
            onPress={() => go({ page: "compare" })}
          />
          <Button
            title={t("Export stock & expiry CSV", "నిల్వ, గడువు CSV ఎగుమతి")}
            onPress={exportReport}
          />
        </>
      )}
      <Section>{t("Recent activity", "ఇటీవలి లావాదేవీలు")}</Section>
      {!recent.length && (
        <Hint>
          {t("Record opening stock to begin.", "ప్రారంభ నిల్వ నమోదు చేయండి.")}
        </Hint>
      )}
      {recent.map((m) => {
        const b = d.batches.find((b) => b.id === m.bid)!,
          p = d.products.find((p) => p.id === b.pid)!;
        return (
          <Item
            key={m.id}
            title={p.name}
            subtitle={
              kinds[m.kind] +
              " · " +
              (m.place === "shop" ? t("Shop", "దుకాణం") : t("Godown", "గోడౌన్"))
            }
            right={(m.qty > 0 ? "+" : "") + m.qty + " " + p.unit}
            onPress={() => go({ page: "product", id: p.id })}
          />
        );
      })}
      <Button
        secondary
        title={t("All stock movements", "అన్ని లావాదేవీలు")}
        onPress={() => go({ page: "movements" })}
      />
    </>
  );
}
