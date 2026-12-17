import React, { useState, type ReactNode } from "react";
import {
  View,
  Text,
  Pressable,
  TextInput,
  Modal,
  ScrollView,
  StyleSheet,
  Platform,
  Alert,
} from "react-native";
import { Calendar } from "./Calendar";
import Feather from "@expo/vector-icons/Feather";
export const C = {
  bg: "#F7F7F0",
  ink: "#152E27",
  green: "#10513E",
  light: "#E1EFDF",
  muted: "#506860",
  line: "#E4E9E1",
  red: "#A9402D",
  gold: "#F5CE76",
};
export const font = (n = 6) => ({ fontFamily: "Manrope" + n });
export const Language = React.createContext(false);
type Kids = { children: ReactNode };
export function Card({ children }: Kids) {
  return <View style={s.card}>{children}</View>;
}
export function Title({ children }: Kids) {
  return <Text style={s.title}>{children}</Text>;
}
export function Section({ children }: Kids) {
  return <Text style={s.section}>{children}</Text>;
}
export function Label({ children }: Kids) {
  return <Text style={s.label}>{children}</Text>;
}
export function Hint({ children }: Kids) {
  return <Text style={s.hint}>{children}</Text>;
}
export function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={s.row}>
      <Text style={[s.hint, { flex: 1 }]}>{label}</Text>
      <Text style={[s.label, { flexShrink: 1, textAlign: "right" }]}>
        {value}
      </Text>
    </View>
  );
}
export function Button({
  title,
  onPress,
  secondary,
  danger,
  disabled,
}: {
  title: string;
  onPress: () => void;
  secondary?: boolean;
  danger?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        s.btn,
        {
          backgroundColor: danger ? "#FFE9E2" : secondary ? C.light : C.green,
          opacity: disabled ? 0.45 : pressed ? 0.7 : 1,
        },
      ]}
    >
      <Text
        style={[
          s.label,
          {
            textAlign: "center",
            color: danger ? C.red : secondary ? C.green : "white",
          },
        ]}
      >
        {title}
      </Text>
    </Pressable>
  );
}
export function Field({
  label,
  value,
  onChangeText,
  numeric,
  placeholder,
  secret,
  autoCapitalize,
}: {
  label: string;
  value: string;
  onChangeText: (s: string) => void;
  numeric?: boolean;
  placeholder?: string;
  secret?: boolean;
  autoCapitalize?: "none" | "sentences";
}) {
  const te = React.useContext(Language);
  if (placeholder === "YYYY-MM-DD" || label.includes("YYYY-MM-DD"))
    return <Calendar {...{ label, value, onChangeText, te }} />;
  return (
    <View style={{ gap: 6 }}>
      <Label>{label}</Label>
      <TextInput
        accessibilityLabel={label}
        style={s.input}
        value={value}
        secureTextEntry={secret}
        autoCapitalize={autoCapitalize}
        placeholder={placeholder}
        placeholderTextColor="#6A7A72"
        onChangeText={onChangeText}
        keyboardType={numeric ? "decimal-pad" : "default"}
      />
    </View>
  );
}
export function Choice({
  label,
  options,
  onChange,
  value,
}: {
  label: string;
  options: { label: string; value: string }[];
  onChange: (v: string) => void;
  value: string;
}) {
  const [open, set] = useState(false),
    [term, search] = useState("");
  const te = React.useContext(Language);
  const visible = options.filter((o) =>
    o.label.toLowerCase().includes(term.trim().toLowerCase()),
  );
  const close = () => {
    set(false);
    search("");
  };
  return (
    <View style={{ gap: 6 }}>
      <Label>{label}</Label>
      {options.length > 0 &&
      options.length <= 3 &&
      options.every((o) => o.label.length < 19) ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
          {options.map((o) => (
            <Pressable
              accessibilityRole="button"
              onPress={() => onChange(o.value)}
              key={o.value}
              style={[
                s.btn,
                {
                  flexGrow: 1,
                  backgroundColor: value === o.value ? C.green : "white",
                  borderWidth: 1,
                  borderColor: C.line,
                },
              ]}
            >
              <Text
                style={[
                  s.label,
                  { color: value === o.value ? "white" : C.ink },
                ]}
              >
                {o.label}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : (
        <Pressable style={[s.input, s.row]} onPress={() => set(true)}>
          <Text style={[s.label, { flex: 1 }]}>
            {options.find((o) => o.value === value)?.label ||
              (te ? "ఎంచుకోండి" : "Select")}
          </Text>
          <Feather name="chevron-down" color={C.green} size={18} />
        </Pressable>
      )}
      <Modal
        visible={open}
        onRequestClose={close}
        transparent
        animationType="fade"
      >
        <View style={s.veil}>
          <Pressable style={StyleSheet.absoluteFill} onPress={close} />
          <View style={s.sheet}>
            <View style={s.row}>
              <Title>{label}</Title>
              <Pressable hitSlop={12} onPress={close}>
                <Feather name="x" size={24} />
              </Pressable>
            </View>
            {options.length > 6 && (
              <TextInput
                placeholder={te ? "వెతకండి" : "Search"}
                style={s.input}
                value={term}
                onChangeText={search}
              />
            )}
            <ScrollView keyboardShouldPersistTaps="handled">
              {!visible.length && (
                <Hint>{te ? "ఫలితాలు లేవు" : "No results"}</Hint>
              )}
              {visible.map((o) => (
                <Item
                  key={o.value}
                  title={o.label}
                  right={o.value === value ? "✓" : ""}
                  onPress={() => {
                    onChange(o.value);
                    close();
                  }}
                />
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}
export function Item({
  title,
  subtitle,
  right,
  onPress,
}: {
  title: string;
  subtitle?: string;
  right?: string;
  onPress?: () => void;
}) {
  return (
    <Pressable
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [
        s.row,
        {
          backgroundColor: pressed ? C.light : "white",
          paddingHorizontal: 14,
          paddingVertical: 13,
          minHeight: 56,
          borderRadius: 15,
        },
      ]}
    >
      <View style={{ flex: 1, gap: 3 }}>
        <Label>{title}</Label>
        {!!subtitle && <Hint>{subtitle}</Hint>}
      </View>
      {!!right && (
        <Text
          style={[
            s.label,
            { maxWidth: "44%", textAlign: "right", color: C.green },
          ]}
        >
          {right}
        </Text>
      )}
      {!!onPress && <Feather name="chevron-right" size={18} color={C.muted} />}
    </Pressable>
  );
}
// React Native Web does not implement Android's Alert buttons.
if (Platform.OS === "web")
  Alert.alert = (title, message, buttons) => {
    const body = [title, message].filter(Boolean).join("\n");
    if (!buttons?.length) {
      window.alert(body);
      return;
    }
    const actions = buttons.filter((b) => b.style !== "cancel");
    if (actions.length <= 1) {
      if (window.confirm(body)) actions[0]?.onPress?.();
      return;
    }
    const choice = window.prompt(
      body + "\n" + actions.map((b, i) => i + 1 + ". " + b.text).join("\n"),
    );
    if (choice) actions[Number(choice) - 1]?.onPress?.();
  };
export const s = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  card: {
    padding: 17,
    gap: 12,
    borderRadius: 20,
    backgroundColor: "white",
    borderWidth: 1,
    borderColor: C.line,
  },
  title: {
    ...font(8),
    fontSize: 23,
    color: C.ink,
    flexShrink: 1,
    letterSpacing: -0.5,
  },
  section: {
    ...font(8),
    fontSize: 19,
    color: C.ink,
    marginTop: 7,
    letterSpacing: -0.35,
  },
  label: { ...font(7), fontSize: 16, color: C.ink },
  hint: { fontSize: 14, lineHeight: 21, color: C.muted },
  btn: {
    borderRadius: 15,
    paddingHorizontal: 14,
    paddingVertical: 13,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 50,
  },
  input: {
    fontSize: 17,
    color: C.ink,
    backgroundColor: "white",
    paddingVertical: 12,
    paddingHorizontal: 14,
    minHeight: 52,
    borderWidth: 1,
    borderColor: "#C9D6CD",
    borderRadius: 13,
  },
  veil: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "#071E1866",
    alignItems: "center",
  },
  sheet: {
    width: "100%",
    maxWidth: 560,
    backgroundColor: C.bg,
    padding: 20,
    paddingBottom: 38,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    maxHeight: "87%",
    gap: 12,
  },
});
