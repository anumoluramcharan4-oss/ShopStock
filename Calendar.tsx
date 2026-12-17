import { useState } from "react";
import { Modal, Pressable, Text, View, StyleSheet } from "react-native";
import Feather from "@expo/vector-icons/Feather";
import { today, validDate } from "./domain";
export function Calendar({
  label,
  value,
  onChangeText,
  te,
}: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  te: boolean;
}) {
  const initial = () =>
    new Date(
      (validDate(value) ? value : today()).slice(0, 7) + "-01T00:00:00Z",
    );
  const [open, set] = useState(false),
    [cursor, view] = useState(initial);
  const choose = (iso: string) => {
    set(false);
    onChangeText(iso);
  };
  const shift = (n: number) =>
    view(
      new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth() + n, 1)),
    );
  const days = new Date(
    Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth() + 1, 0),
  ).getUTCDate();
  const weekday = cursor.getUTCDay();
  const color = "#10513E";
  const title = label.replace(/\s*•?\s*YYYY-MM-DD/, "");
  const button = {
    padding: 12,
    borderRadius: 12,
    backgroundColor: "#E1EFDF",
    minHeight: 46,
    justifyContent: "center" as const,
  };
  return (
    <View style={{ gap: 7 }}>
      <Text style={{ fontFamily: "Manrope7", color: "#152E27", fontSize: 16 }}>
        {title}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={title}
        onPress={() => {
          view(initial());
          set(true);
        }}
        style={{
          flexDirection: "row",
          gap: 12,
          borderWidth: 1,
          borderColor: "#C9D6CD",
          backgroundColor: "white",
          padding: 14,
          borderRadius: 13,
        }}
      >
        <Feather name="calendar" size={20} color={color} />
        <Text style={{ fontSize: 16, color: value ? color : "#64776E" }}>
          {value
            ? value.split("-").reverse().join("/")
            : te
              ? "తేదీ ఎంచుకోండి"
              : "Select date"}
        </Text>
      </Pressable>
      <Modal
        transparent
        visible={open}
        onRequestClose={() => set(false)}
        animationType="fade"
      >
        <View
          style={{
            flex: 1,
            backgroundColor: "#071E1866",
            alignItems: "center",
            justifyContent: "center",
            padding: 10,
          }}
        >
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => set(false)}
          />
          <View
            style={{
              backgroundColor: "white",
              borderRadius: 24,
              width: "100%",
              maxWidth: 430,
              padding: 16,
              gap: 12,
            }}
          >
            <View style={styles.line}>
              <Text style={{ fontSize: 17, fontFamily: "Manrope7", flex: 1 }}>
                {title}
              </Text>
              <Pressable onPress={() => set(false)} hitSlop={10}>
                <Feather name="x" size={24} />
              </Pressable>
            </View>
            <View style={styles.line}>
              {[-12, -1, 0, 1, 12].map((n) =>
                n === 0 ? (
                  <Text
                    key="date"
                    style={{ fontSize: 18, fontFamily: "Manrope8", color }}
                  >
                    {cursor.toLocaleDateString(te ? "te-IN" : "en-IN", {
                      month: "short",
                      year: "numeric",
                      timeZone: "UTC",
                    })}
                  </Text>
                ) : (
                  <Pressable
                    key={n}
                    style={button}
                    accessibilityLabel={String(n)}
                    onPress={() => shift(n)}
                  >
                    <Feather
                      name={
                        n === 12
                          ? "chevrons-right"
                          : n === 1
                            ? "chevron-right"
                            : n === -1
                              ? "chevron-left"
                              : "chevrons-left"
                      }
                      size={16}
                      color={color}
                    />
                  </Pressable>
                ),
              )}
            </View>
            <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
              {(te
                ? ["ఆది", "సోమ", "మం", "బుధ", "గురు", "శుక్ర", "శని"]
                : ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"]
              ).map((w) => (
                <Text
                  key={w}
                  style={{
                    width: "14.28%",
                    textAlign: "center",
                    color,
                    fontSize: 13,
                    paddingBottom: 6,
                  }}
                >
                  {w}
                </Text>
              ))}
              {Array.from({ length: days + weekday }, (_, i) => {
                const n = i - weekday + 1,
                  iso =
                    cursor.toISOString().slice(0, 8) +
                    String(n).padStart(2, "0");
                return (
                  <Pressable
                    key={i}
                    disabled={n < 1}
                    onPress={() => choose(iso)}
                    style={{
                      height: 45,
                      width: "14.28%",
                      alignItems: "center",
                      justifyContent: "center",
                      borderRadius: 18,
                      backgroundColor:
                        iso === value
                          ? color
                          : iso === today()
                            ? "#FAE9BA"
                            : "transparent",
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 16,
                        color: iso === value ? "white" : color,
                      }}
                    >
                      {n > 0 ? n : ""}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <View style={styles.line}>
              <Pressable style={button} onPress={() => choose("")}>
                <Text>{te ? "తొలగించు" : "Clear"}</Text>
              </Pressable>
              <Pressable style={button} onPress={() => choose(today())}>
                <Text>{te ? "ఈ రోజు" : "Today"}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}
const styles = StyleSheet.create({
  line: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
});
