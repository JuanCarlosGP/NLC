import { useThemeId } from "@/lib/appearance/use-theme-id";
import { createStyles } from "@/lib/appearance/density";
import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { Text, TextInput } from "@/components/ui/themed-text";
import { BottomSheet } from "@/components/layout/bottom-sheet";
import { SheetScrollView } from "@/components/layout/sheet-scroll-view";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useI18n } from "@/lib/i18n/context";
import { dueToday, dueTomorrow, startOfDay } from "@/lib/productivity/dates";
import { useReminders } from "@/lib/reminders/reminders-context";
import {
  WEEKDAYS,
  WEEKDAY_IDS,
  decodeWeekdays,
  encodeWeekdays,
  formatReminderTime,
  type ProdReminder,
  type ReminderFrequency,
} from "@/lib/reminders/types";
import { triggerUiHaptic } from "@/lib/ui-haptics";
import { colors, fonts, type } from "@/lib/theme";

export function ReminderComposerSheet({
  open,
  onOpenChange,
  reminder,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  reminder?: ProdReminder | null;
}) {
  useThemeId();
  const { t } = useI18n();
  return (
    <BottomSheet
      open={open}
      onOpenChange={onOpenChange}
      accessibilityCloseLabel={t("reminders.closeReminder")}
      viewportRatio={0.82}
    >
      <ReminderComposerBody open={open} reminder={reminder ?? null} onDone={() => onOpenChange(false)} />
    </BottomSheet>
  );
}

function ReminderComposerBody({
  open,
  reminder,
  onDone,
}: {
  open: boolean;
  reminder: ProdReminder | null;
  onDone: () => void;
}) {
  useThemeId();
  const { t } = useI18n();
  const { createReminder, updateReminder, deleteReminder } = useReminders();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [hour, setHour] = useState(9);
  const [minute, setMinute] = useState(0);
  const [timeText, setTimeText] = useState("09:00");
  const [isOnce, setIsOnce] = useState(false);
  const [days, setDays] = useState<number[]>([...WEEKDAY_IDS]);
  const [onceDay, setOnceDay] = useState<"today" | "tomorrow">("today");
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTitle(reminder?.title ?? "");
    setBody(reminder?.body ?? "");
    const nextHour = reminder?.hour ?? 9;
    const nextMinute = reminder?.minute ?? 0;
    setHour(nextHour);
    setMinute(nextMinute);
    setTimeText(formatReminderTime(nextHour, nextMinute));
    const once = reminder?.frequency === "once";
    setIsOnce(once);
    setDays(
      reminder && !once
        ? decodeWeekdays(reminder.frequency, reminder.weekday)
        : [...WEEKDAY_IDS],
    );
    setOnceDay(reminder?.onceAt != null && reminder.onceAt >= dueTomorrow() ? "tomorrow" : "today");
    setBusy(false);
    setConfirmDelete(false);
  }, [open, reminder]);

  function toggleDay(dayId: number) {
    triggerUiHaptic();
    setIsOnce(false);
    setDays((prev) =>
      prev.includes(dayId)
        ? prev.filter((d) => d !== dayId)
        : WEEKDAY_IDS.filter((id) => id === dayId || prev.includes(id)),
    );
  }

  function stepTime(delta: number) {
    triggerUiHaptic();
    const total = hour * 60 + minute + delta;
    const wrapped = ((total % (24 * 60)) + 24 * 60) % (24 * 60);
    const nextHour = Math.floor(wrapped / 60);
    const nextMinute = wrapped % 60;
    setHour(nextHour);
    setMinute(nextMinute);
    setTimeText(formatReminderTime(nextHour, nextMinute));
  }

  function handleTimeChange(value: string) {
    setTimeText(value);
    const m = value.trim().match(/^([01]?\d|2[0-3]):([0-5]\d)$/);
    if (m) {
      setHour(Number(m[1]));
      setMinute(Number(m[2]));
    }
  }

  async function submit() {
    if (!title.trim() || busy) return;
    setBusy(true);
    try {
      const effectiveOnce = isOnce || days.length === 0;
      let frequency: ReminderFrequency = "daily";
      let weekday: number | null = null;
      let onceAt: number | null = null;

      if (effectiveOnce) {
        frequency = "once";
        onceAt = resolveOnceAt(onceDay, hour, minute);
      } else if (days.length === 7) {
        frequency = "daily";
      } else if (days.length === 5 && [2, 3, 4, 5, 6].every((d) => days.includes(d))) {
        frequency = "weekdays";
      } else if (days.length === 1) {
        frequency = "weekly";
        weekday = days[0]!;
      } else {
        frequency = "weekly";
        weekday = encodeWeekdays(days);
      }

      const payload = {
        title,
        body,
        hour,
        minute,
        frequency,
        weekday,
        onceAt,
        enabled: reminder?.enabled ?? true,
      };
      if (reminder) await updateReminder(reminder.id, payload);
      else await createReminder(payload);
      triggerUiHaptic();
      onDone();
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <SheetScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        <Text style={type.sectionTitle}>{reminder ? t("reminders.editTitle") : t("reminders.newTitle")}</Text>
        <TextInput
          value={title}
          onChangeText={setTitle}
          placeholder={t("reminders.notificationPlaceholder")}
          placeholderTextColor={colors.muted}
          autoFocus={!reminder}
          style={styles.input}
          returnKeyType="next"
        />
        <TextInput
          value={body}
          onChangeText={setBody}
          placeholder={t("reminders.extraPlaceholder")}
          placeholderTextColor={colors.muted}
          multiline
          style={[styles.input, styles.notes]}
        />

        <Text style={[type.label, styles.centerLabel]}>{t("reminders.day")}</Text>
        <View style={styles.daysRow}>
          {WEEKDAYS.map((day) => {
            const active = !isOnce && days.includes(day.id);
            return (
              <Pressable
                key={day.id}
                onPress={() => toggleDay(day.id)}
                style={({ pressed }) => [
                  styles.dayChip,
                  active && styles.dayChipOn,
                  { opacity: pressed ? 0.8 : 1 },
                ]}
              >
                <Text style={[styles.dayChipLabel, active && styles.dayChipLabelOn]}>{day.label}</Text>
              </Pressable>
            );
          })}
        </View>
        <View style={styles.centeredChips}>
          <Pressable
            onPress={() => {
              triggerUiHaptic();
              setIsOnce((prev) => !prev);
            }}
            style={[styles.chip, (isOnce || days.length === 0) && styles.chipOn]}
          >
            <Text style={[styles.chipLabel, (isOnce || days.length === 0) && styles.chipLabelOn]}>
              {t("reminders.once")}
            </Text>
          </Pressable>
        </View>

        {isOnce || days.length === 0 ? (
          <>
            <Text style={[type.label, styles.centerLabel]}>{t("reminders.when")}</Text>
            <View style={styles.centeredChips}>
              {(
                [
                  ["today", t("dates.today")],
                  ["tomorrow", t("dates.tomorrow")],
                ] as const
              ).map(([id, label]) => (
                <Pressable
                  key={id}
                  onPress={() => {
                    triggerUiHaptic();
                    setOnceDay(id);
                  }}
                  style={[styles.chip, onceDay === id && styles.chipOn]}
                >
                  <Text style={[styles.chipLabel, onceDay === id && styles.chipLabelOn]}>{label}</Text>
                </Pressable>
              ))}
            </View>
          </>
        ) : null}

        <Text style={[type.label, styles.centerLabel]}>{t("reminders.time")}</Text>
        <View style={styles.timeRow}>
          <Pressable
            accessibilityLabel={t("reminders.minus15")}
            onPress={() => stepTime(-15)}
            style={({ pressed }) => [styles.step, { opacity: pressed ? 0.7 : 1 }]}
          >
            <Text style={styles.stepText}>−</Text>
          </Pressable>
          <TextInput
            value={timeText}
            onChangeText={handleTimeChange}
            onBlur={() => setTimeText(formatReminderTime(hour, minute))}
            accessibilityLabel={t("reminders.time")}
            keyboardType="numbers-and-punctuation"
            maxLength={5}
            style={styles.time}
          />
          <Pressable
            accessibilityLabel={t("reminders.plus15")}
            onPress={() => stepTime(15)}
            style={({ pressed }) => [styles.step, { opacity: pressed ? 0.7 : 1 }]}
          >
            <Text style={styles.stepText}>+</Text>
          </Pressable>
        </View>

        <Pressable
          accessibilityRole="button"
          disabled={!title.trim() || busy}
          onPress={() => void submit()}
          style={({ pressed }) => [
            styles.submit,
            { opacity: !title.trim() || busy ? 0.4 : pressed ? 0.86 : 1 },
          ]}
        >
          <Text style={styles.submitText}>{busy ? "…" : reminder ? t("common.save") : t("common.create")}</Text>
        </Pressable>
        {reminder ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => setConfirmDelete(true)}
            style={({ pressed }) => [styles.deleteBtn, { opacity: pressed ? 0.8 : 1 }]}
          >
            <Text style={styles.deleteText}>{t("common.delete")}</Text>
          </Pressable>
        ) : null}
      </SheetScrollView>
      <ConfirmDialog
        open={confirmDelete}
        title={t("reminders.deleteConfirmTitle")}
        message={t("reminders.deleteConfirmMessage")}
        confirmLabel={t("common.delete")}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          if (!reminder) return;
          void deleteReminder(reminder.id).then(() => {
            setConfirmDelete(false);
            onDone();
          });
        }}
      />
    </>
  );
}

function resolveOnceAt(day: "today" | "tomorrow", hour: number, minute: number): number {
  const base = day === "tomorrow" ? dueTomorrow() : dueToday();
  const when = new Date(base);
  when.setHours(hour, minute, 0, 0);
  if (when.getTime() <= Date.now() + 5_000) return dueTomorrow();
  return startOfDay(when.getTime());
}

const styles = createStyles(() => ({
  scroll: { flex: 1 },
  content: {
    paddingHorizontal: 20,
    paddingBottom: 28,
    gap: 12,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.rule,
    backgroundColor: colors.sheetRaised,
    color: colors.ink,
    fontFamily: fonts.sans,
    fontSize: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 8,
  },
  notes: {
    minHeight: 64,
    textAlignVertical: "top",
  },
  centerLabel: {
    textAlign: "center",
    marginTop: 4,
  },
  daysRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 8,
  },
  centeredChips: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 8,
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.rule,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: colors.sheet,
  },
  dayChip: {
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.rule,
    borderRadius: 999,
    backgroundColor: colors.sheetRaised,
  },
  dayChipOn: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  dayChipLabel: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 13,
    color: colors.inkSoft,
  },
  dayChipLabelOn: {
    color: colors.accentText,
  },
  chipOn: {
    backgroundColor: colors.ink,
    borderColor: colors.ink,
  },
  chipLabel: {
    fontFamily: fonts.sansMedium,
    fontSize: 13,
    color: colors.inkSoft,
  },
  chipLabelOn: { color: colors.void },
  timeRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
  },
  time: {
    fontFamily: fonts.serif,
    fontSize: 36,
    lineHeight: 42,
    color: colors.ink,
    minWidth: 120,
    textAlign: "center",
  },
  step: {
    width: 44,
    height: 44,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.sheetRaised,
    borderWidth: 1,
    borderColor: colors.rule,
  },
  stepText: {
    fontFamily: fonts.sansMedium,
    fontSize: 22,
    color: colors.ink,
  },
  submit: {
    marginTop: 8,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.accent,
    borderRadius: 10,
    paddingVertical: 13,
  },
  submitText: {
    fontFamily: fonts.sansMedium,
    fontSize: 15,
    color: colors.accentText,
  },
  deleteBtn: {
    alignItems: "center",
    paddingVertical: 10,
  },
  deleteText: {
    fontFamily: fonts.sansMedium,
    fontSize: 14,
    color: colors.danger,
  },
}));
