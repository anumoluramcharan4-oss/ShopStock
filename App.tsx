import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  BackHandler,
  Modal,
  Pressable,
  ScrollView,
  Text,
  View,
  StatusBar,
  AppState,
  Platform,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import Feather from "@expo/vector-icons/Feather";
import { useFonts } from "expo-font";
import { Manrope_600SemiBold as Manrope6 } from "@expo-google-fonts/manrope/600SemiBold";
import { Manrope_700Bold as Manrope7 } from "@expo-google-fonts/manrope/700Bold";
import { Manrope_800ExtraBold as Manrope8 } from "@expo-google-fonts/manrope/800ExtraBold";
import { NotoSansTelugu_600SemiBold as Telugu } from "@expo-google-fonts/noto-sans-telugu/600SemiBold";
import {
  C,
  s,
  font,
  Button,
  Title,
  Hint,
  Field,
  Language,
  Card,
  Item,
  Label,
} from "./ui";
import { get, put } from "./device";
import { read, commit, client, demo, type Snapshot } from "./repository";
import { seed } from "./seed";
import { today } from "./domain";
import type { Nav, Props, T } from "./model";
import Inventory from "./Inventory";
import Procurement from "./Procurement";
import { Home } from "./Home";
const root = { page: "home" };
type Icon = React.ComponentProps<typeof Feather>["name"];
const tabs: [string, Icon][] = [
  ["home", "home"],
  ["inventory", "package"],
  ["suppliers", "truck"],
  ["reports", "bar-chart-2"],
  ["more", "menu"],
];
function names(t: T): Record<string, string> {
  return {
    home: t("Home", "హోమ్"),
    inventory: t("Inventory", "నిల్వ"),
    suppliers: t("Suppliers", "సరఫరా"),
    reports: t("Reports", "నివేదికలు"),
    more: t("More", "మరిన్ని"),
    check: t("Customer request", "కస్టమర్ అవసరం"),
    product: t("Product", "సరుకు"),
    editProduct: t("Product details", "సరుకు వివరాలు"),
    move: t("Record stock", "నిల్వ నమోదు"),
    expiry: t("Expiry tracker", "గడువు వివరాలు"),
    movements: t("Stock movements", "లావాదేవీలు"),
    supplier: t("Supplier", "సరఫరాదారు"),
    editSupplier: t("Supplier details", "సరఫరాదారు వివరాలు"),
    quote: t("Add quote", "ధర నమోదు"),
    compare: t("Price Match", "ధర పోలిక"),
    history: t("Price history", "ధరల చరిత్ర"),
    orders: t("Purchase orders", "కొనుగోలు ఆర్డర్లు"),
    order: t("Order details", "ఆర్డర్ వివరాలు"),
    newOrder: t("New order", "కొత్త ఆర్డర్"),
    receive: t("Receive goods", "సరుకు స్వీకరణ"),
  };
}
function Session({ changeLang }: { changeLang: (v: boolean) => void }) {
  const [fonts, fontError] = useFonts({
    Manrope6,
    Manrope7,
    Manrope8,
    Telugu,
    ...Feather.font,
  });
  const [te, language] = useState(() => get("lang") === "te");
  const [snap, set] = useState<Snapshot | null>(null),
    [loading, load] = useState(true),
    [busy, wait] = useState(false),
    [warning, warn] = useState(""),
    [toast, notify] = useState("");
  const [stack, route] = useState<Nav[]>([root]),
    [quick, show] = useState(false);
  const [email, emailSet] = useState(""),
    [password, passwordSet] = useState(""),
    [otp, otpSet] = useState(""),
    [reset, resetSet] = useState(false);
  const lock = useRef(false);
  const nav = stack[stack.length - 1],
    page = nav.page;
  const t: T = (a, b) => (te ? b : a);
  const titles = names(t);
  const toggle = () => {
    put("lang", te ? "en" : "te");
    language(!te);
    changeLang(!te);
  };
  const back = () => {
    if (!lock.current) route((p) => (p.length > 1 ? p.slice(0, -1) : [root]));
  };
  const go = (n: Nav) => {
    show(false);
    notify("");
    if (!lock.current) route((p) => [...p, n]);
  };
  const start = async () => {
    try {
      if (!demo && !client) throw Error("Configuration");
      if (
        demo
          ? get("signed") === "1"
          : !!(await client!.auth.getSession()).data.session
      )
        set(await read());
    } catch {
      warn(
        demo
          ? t("Could not open demo data", "నమూనా తెరవలేకపోయాం")
          : t(
              "Check network, configuration and owner access.",
              "ఇంటర్నెట్, అమరికలు, యజమాని ఖాతా తనిఖీ చేయండి.",
            ),
      );
    } finally {
      load(false);
    }
  };
  useEffect(() => {
    void Promise.resolve().then(start);
    const auth = client?.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") {
        set(null);
        route([root]);
        show(false);
      }
    });
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") client?.auth.startAutoRefresh();
      else client?.auth.stopAutoRefresh();
    });
    return () => {
      auth?.data.subscription.unsubscribe();
      sub.remove();
    };
    // Initial hydration runs once per mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => notify(""), 2700);
    return () => clearTimeout(timer);
  }, [toast]);
  useEffect(() => {
    if (Platform.OS !== "android") return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (page === "home" && !busy) return false;
      back();
      return true;
    });
    return () => sub.remove();
  }, [page, busy]);
  const run = async (fn: () => Promise<void>) => {
    if (lock.current) return;
    lock.current = true;
    wait(true);
    warn("");
    try {
      await fn();
    } catch (e) {
      const msg = e instanceof Error ? e.message : "";
      const errors: Record<string, string> = {
        Network: t(
          "Check your connection and refresh before retrying.",
          "ఇంటర్నెట్ తనిఖీ చేసి మళ్లీ లోడ్ చేయండి.",
        ),
        Conflict: t(
          "Stock changed. Refresh before retrying.",
          "నిల్వ మారింది. మళ్లీ లోడ్ చేయండి.",
        ),
        Owner: t("Owner access required", "యజమాని ఖాతా అవసరం"),
        Invalid: t(
          "Check the values and remaining stock.",
          "వివరాలు, నిల్వ తనిఖీ చేయండి.",
        ),
        "Insufficient stock": t("Insufficient stock", "నిల్వ సరిపోదు"),
        "Invalid quantity": t("Check the quantity", "పరిమాణం తనిఖీ చేయండి"),
        "No eligible batch": t("No eligible batch", "సరైన బ్యాచ్ లేదు"),
      };
      warn(
        errors[msg] ||
          t(
            "Unable to complete. Check your details and connection.",
            "వివరాలు, ఇంటర్నెట్ తనిఖీ చేసి మళ్లీ ప్రయత్నించండి.",
          ),
      );
    } finally {
      lock.current = false;
      wait(false);
    }
  };
  const enter = () =>
    run(async () => {
      if (demo) put("signed", "1");
      else {
        if (!client) throw Error();
        if (reset) {
          const { error } = await client.auth.verifyOtp({
            email: email.trim(),
            token: otp.trim(),
            type: "recovery",
          });
          if (error) throw error;
          const r = await client.auth.updateUser({ password });
          if (r.error) throw r.error;
        } else {
          const { error } = await client.auth.signInWithPassword({
            email: email.trim(),
            password,
          });
          if (error) throw error;
        }
      }
      passwordSet("");
      otpSet("");
      resetSet(false);
      set(await read());
    });
  const logout = () =>
    run(async () => {
      if (client) {
        const { error } = await client.auth.signOut({ scope: "local" });
        if (error) throw error;
      }
      put("signed", "0");
      set(null);
      route([root]);
      emailSet("");
    });
  const save: Props["save"] = (fn, msg, next) =>
    run(async () => {
      if (!snap) return;
      const data = JSON.parse(JSON.stringify(snap.data));
      fn(data);
      const updated = await commit(snap, data);
      set(updated);
      route((p) => {
        const prev = p.slice(0, -1);
        if (!next) return prev.length ? prev : [root];
        if (tabs.some(([key]) => key === next.page)) return [next];
        if (prev.at(-1)?.page === next.page && prev.at(-1)?.id === next.id)
          prev.pop();
        return [...prev, next];
      });
      notify(msg || t("Saved", "నమోదైంది"));
    });
  const switcher = (
    <Pressable
      accessibilityRole="button"
      onPress={toggle}
      style={{
        minHeight: 44,
        justifyContent: "center",
        paddingHorizontal: 12,
        backgroundColor: C.light,
        borderRadius: 16,
      }}
    >
      <Text
        style={{
          color: C.green,
          ...(te ? font(7) : { fontFamily: "Telugu" }),
          fontSize: 15,
        }}
      >
        {te ? "English" : "తెలుగు"}
      </Text>
    </Pressable>
  );
  if (loading || (!fonts && !fontError))
    return (
      <ActivityIndicator style={{ flex: 1 }} color={C.green} size="large" />
    );
  const error = warning ? (
    <Pressable
      onPress={() => warn("")}
      style={{ backgroundColor: "#FDE8DB", padding: 14, borderRadius: 12 }}
    >
      <Text style={{ color: C.red, fontSize: 16 }}>{warning} ×</Text>
    </Pressable>
  ) : null;
  if (!snap)
    return (
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          flexGrow: 1,
          padding: 24,
          justifyContent: "center",
          gap: 18,
        }}
      >
        <View style={s.row}>
          <View
            style={{ padding: 15, backgroundColor: C.green, borderRadius: 21 }}
          >
            <Feather name="shopping-bag" size={31} color={C.gold} />
          </View>
          {switcher}
        </View>
        <Text
          style={{
            ...font(8),
            fontSize: 39,
            letterSpacing: -1.6,
            color: C.ink,
          }}
        >
          Shop Stock
        </Text>
        <Title>
          {reset
            ? t("Reset password", "పాస్‌వర్డ్ మార్చండి")
            : t("Owner sign in", "యజమాని లాగిన్")}
        </Title>
        {error}
        {demo ? (
          <Card>
            <Label>{t("Demo Shop · BRAVE", "నమూనా దుకాణం · BRAVE")}</Label>
            <Hint>
              {t(
                "Explore 30 products and 5 fictional suppliers. Changes stay on this device. Use sample data only.",
                "30 సరుకులు, 5 నమూనా సరఫరాదారులు. మార్పులు ఈ పరికరంలో ఉంటాయి. నిజమైన వివరాలు వాడకండి.",
              )}
            </Hint>
          </Card>
        ) : (
          <>
            <Field
              label={t("Owner email", "యజమాని ఇమెయిల్")}
              value={email}
              onChangeText={emailSet}
              autoCapitalize="none"
            />
            {reset && (
              <Field
                label={t("Recovery code from email", "ఇమెయిల్‌లో కోడ్")}
                value={otp}
                numeric
                onChangeText={otpSet}
              />
            )}
            <Field
              label={
                reset
                  ? t("New password", "కొత్త పాస్‌వర్డ్")
                  : t("Password", "పాస్‌వర్డ్")
              }
              value={password}
              onChangeText={passwordSet}
              secret
            />
          </>
        )}
        <Button
          disabled={busy || (!demo && (!email.trim() || !password || !client))}
          title={
            busy
              ? "…"
              : demo
                ? t("Enter demo as owner", "నమూనా దుకాణం తెరవండి")
                : reset
                  ? t("Update password", "పాస్‌వర్డ్ మార్చండి")
                  : t("Sign in", "లాగిన్")
          }
          onPress={enter}
        />
        {!demo && (
          <Button
            secondary
            disabled={busy || !client}
            title={
              reset
                ? t("Back to login", "లాగిన్‌కు తిరిగి")
                : t("Email recovery code", "రికవరీ కోడ్ పంపండి")
            }
            onPress={() =>
              run(async () => {
                if (!reset) {
                  const { error } = await client!.auth.resetPasswordForEmail(
                    email.trim(),
                  );
                  if (error) throw error;
                }
                passwordSet("");
                resetSet(!reset);
              })
            }
          />
        )}
      </ScrollView>
    );
  const props: Props = { d: snap.data, t, nav, go, back, save, busy };
  const actions: [Icon, string, Nav][] = [
    [
      "shopping-bag",
      t("Add purchase", "కొనుగోలు"),
      { page: "move", id: "purchase" },
    ],
    ["tag", t("Record sale", "అమ్మకం"), { page: "move", id: "sale" }],
    ["repeat", t("Transfer stock", "బదిలీ"), { page: "move", id: "transfer" }],
    ["search", titles.check, { page: "check" }],
    ["edit-3", titles.quote, { page: "quote" }],
  ];
  const refresh = () =>
    run(async () => {
      set(await read());
      route([root]);
      notify(t("Updated", "తాజా వివరాలు"));
    });
  return (
    <>
      <View style={[s.row, { paddingHorizontal: 18, paddingVertical: 10 }]}>
        {stack.length > 1 && (
          <Pressable onPress={back} hitSlop={10} accessibilityLabel="Back">
            <Feather name="arrow-left" size={25} color={C.ink} />
          </Pressable>
        )}
        <View style={{ flex: 1 }}>
          <Text
            style={{
              ...font(7),
              fontSize: 12,
              color: C.green,
              letterSpacing: 0.5,
            }}
          >
            {demo ? t("DEMO SHOP", "నమూనా దుకాణం") : "SHOP STOCK"}
            {page === "home"
              ? "   /   " + today().split("-").reverse().join(" · ")
              : ""}
          </Text>
          <Title>{page === "home" ? "Shop Stock" : titles[page]}</Title>
        </View>
        {switcher}
        <Pressable
          accessibilityLabel={t("Quick actions", "త్వరిత చర్యలు")}
          onPress={() => show(true)}
          style={{ backgroundColor: C.green, padding: 11, borderRadius: 15 }}
        >
          <Feather name="plus" size={22} color="white" />
        </Pressable>
      </View>
      {error}
      {warning && !demo && (
        <Button
          secondary
          title={t("Refresh from server", "మళ్లీ లోడ్ చేయండి")}
          onPress={refresh}
        />
      )}
      <ScrollView
        key={JSON.stringify(nav)}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: 17,
          paddingTop: 6,
          paddingBottom: 40,
          gap: 12,
        }}
      >
        {page === "home" || page === "reports" ? (
          <Home {...props} />
        ) : page === "more" ? (
          <>
            <Card>
              <Title>
                {demo
                  ? t("Demo Shop", "నమూనా దుకాణం")
                  : t("Shop owner", "దుకాణ యజమాని")}
              </Title>
              <Hint>
                {demo
                  ? t("Sample data saved on this device", "నమూనా ఈ పరికరంలో ఉంది")
                  : t("Private online shop", "వ్యక్తిగత ఆన్‌లైన్ దుకాణం")}
              </Hint>
            </Card>
            <Item
              title={t("Language", "భాష")}
              right={te ? "తెలుగు" : "English"}
              onPress={toggle}
            />
            <Item
              title={titles.orders}
              onPress={() => go({ page: "orders" })}
            />
            <Item
              title={titles.history}
              onPress={() => go({ page: "history" })}
            />
            <Item
              title={titles.movements}
              onPress={() => go({ page: "movements" })}
            />
            {demo ? (
              <Button
                secondary
                title={t("Reset sample data", "నమూనాను రీసెట్ చేయండి")}
                onPress={() =>
                  Alert.alert(
                    t("Reset demo shop?", "నమూనా రీసెట్ చేయాలా?"),
                    t("All demo changes will be lost.", "అన్ని మార్పులు పోతాయి."),
                    [
                      { text: t("Cancel", "రద్దు"), style: "cancel" },
                      {
                        text: t("Reset", "రీసెట్"),
                        style: "destructive",
                        onPress: () =>
                          save(
                            (d) => Object.assign(d, seed()),
                            undefined,
                            root,
                          ),
                      },
                    ],
                  )
                }
              />
            ) : (
              <Button
                secondary
                title={t("Refresh records", "తాజా వివరాలు")}
                onPress={refresh}
              />
            )}
            <Button danger title={t("Sign out", "లాగౌట్")} onPress={logout} />
          </>
        ) : [
            "inventory",
            "product",
            "editProduct",
            "check",
            "move",
            "expiry",
            "movements",
          ].includes(page) ? (
          <Inventory {...props} />
        ) : (
          <Procurement {...props} />
        )}
      </ScrollView>
      {!!toast && (
        <View style={{ padding: 12, backgroundColor: C.green }}>
          <Text style={{ color: "white", textAlign: "center" }}>{toast}</Text>
        </View>
      )}
      <View
        style={{
          flexDirection: "row",
          backgroundColor: "white",
          borderTopWidth: 1,
          borderTopColor: C.line,
          paddingVertical: 8,
        }}
      >
        {tabs.map(([key, icon]) => {
          const active = stack[0].page === key;
          return (
            <Pressable
              key={key}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              onPress={() => {
                if (!busy) {
                  route([{ page: key }]);
                  notify("");
                  warn("");
                }
              }}
              style={{ flex: 1, alignItems: "center", gap: 4 }}
            >
              <View
                style={{
                  paddingVertical: 5,
                  paddingHorizontal: 16,
                  backgroundColor: active ? C.light : "transparent",
                  borderRadius: 18,
                }}
              >
                <Feather
                  name={icon}
                  size={21}
                  color={active ? C.green : C.muted}
                />
              </View>
              <Text
                style={{
                  ...font(active ? 8 : 6),
                  fontSize: 12,
                  color: active ? C.green : C.muted,
                }}
              >
                {titles[key]}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <Modal
        transparent
        visible={quick}
        animationType="fade"
        onRequestClose={() => show(false)}
      >
        <View style={s.veil}>
          <Pressable
            style={{ position: "absolute", inset: 0 }}
            onPress={() => show(false)}
          />
          <View style={s.sheet}>
            <View style={s.row}>
              <Title>{t("Quick actions", "త్వరిత చర్యలు")}</Title>
              <Pressable hitSlop={12} onPress={() => show(false)}>
                <Feather name="x" size={24} />
              </Pressable>
            </View>
            {actions.map(([icon, label, next]) => (
              <Pressable
                key={label}
                style={[
                  s.row,
                  { padding: 14, backgroundColor: "white", borderRadius: 15 },
                ]}
                onPress={() => go(next)}
              >
                <Feather name={icon} size={22} color={C.green} />
                <View style={{ flex: 1 }}>
                  <Label>{label}</Label>
                </View>
                <Feather name="arrow-right" size={18} />
              </Pressable>
            ))}
          </View>
        </View>
      </Modal>
      {busy && (
        <View
          style={{
            position: "absolute",
            inset: 0,
            backgroundColor: "#FFFFFF66",
            justifyContent: "center",
          }}
        >
          <ActivityIndicator color={C.green} />
        </View>
      )}
    </>
  );
}
export default function App() {
  const [te, setTe] = useState(() => get("lang") === "te");
  return (
    <SafeAreaProvider style={{ backgroundColor: "#E7ECE5" }}>
      <StatusBar barStyle="dark-content" />
      <SafeAreaView
        style={{
          alignSelf: "center",
          flex: 1,
          width: "100%",
          maxWidth: 540,
          backgroundColor: C.bg,
        }}
      >
        <Language.Provider value={te}>
          <Session changeLang={setTe} />
        </Language.Provider>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
