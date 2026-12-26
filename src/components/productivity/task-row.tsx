import { useThemeId } from "@/lib/appearance/use-theme-id";
import { createStyles } from "@/lib/appearance/density";
import { Platform, Pressable, View } from "react-native";
import { Text } from "@/components/ui/themed-text";
import { Check, MoreHorizontal, Star } from "lucide-react-native";
import { formatDue, isOverdue } from "@/lib/productivity/dates";
import { useI18n } from "@/lib/i18n/context";
import { useProductivity } from "@/lib/productivity/productivity-context";
import { projectDisplayName, type ProdProject, type ProdTask } from "@/lib/productivity/types";
import { triggerSelectionUiHaptic, triggerUiHaptic } from "@/lib/ui-haptics";
import { colors, fonts, layout } from "@/lib/theme";


export function TaskRow({
  task,
  project,
  compact,
  onPress,
  onLongPress,
}: {
  task: ProdTask;
  project?: ProdProject | null;
  compact?: boolean;
  onPress: () => void;
  onLongPress?: () => void;
}) {
  useThemeId();
  const { t } = useI18n();
  const { updateTask } = useProductivity();
  const overdue = isOverdue(task.dueAt, task.status);
  const due = task.dueAt != null ? formatDue(task.dueAt) : null;
  const projectLabel = project ? projectDisplayName(project) : null;
  const subtitle = [projectLabel, due].filter(Boolean).join(" · ");
  const done = task.status === "done";
  const doing = task.status === "doing";
  const accent = project?.color ?? colors.ruleLight;

  return (
    <Pressable
      accessibilityRole="button"
      android_ripple={{ color: colors.ripple }}
      delayLongPress={350}
      onPress={() => {
        triggerSelectionUiHaptic();
        onPress();
      }}
      onLongPress={
        onLongPress
          ? () => {
              triggerSelectionUiHaptic();
              onLongPress();
            }
          : undefined
      }
      style={({ pressed }) => [
        compact ? styles.card : styles.row,
        Platform.OS !== "android" && pressed ? styles.pressed : null,
      ]}
    >
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: done }}
        accessibilityLabel={done ? t("focus.markTodo") : t("focus.markDone")}
        hitSlop={8}
        onPress={(event) => {
          event.stopPropagation?.();
          triggerUiHaptic();
          void updateTask(task.id, { status: done ? "todo" : "done" });
        }}
        style={[
          styles.check,
          { borderColor: done ? colors.accent : accent },
          done && styles.checkDone,
        ]}
      >
        {done ? (
          <Check size={12} color={colors.accentText} strokeWidth={2.6} />
        ) : doing ? (
          <View style={[styles.doingDot, { backgroundColor: accent }]} />
        ) : null}
      </Pressable>

      <View style={styles.meta}>
        <Text style={[styles.title, done && styles.titleDone]} numberOfLines={2}>
          {task.title}
        </Text>
        {!compact && task.notes.trim() ? (
          <Text style={styles.notes} numberOfLines={1}>
            {task.notes.trim()}
          </Text>
        ) : null}
        {subtitle ? (
          <Text style={[styles.sub, overdue && styles.subOverdue]} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>

      <View style={styles.actions}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={task.starred ? t("focus.unstar") : t("focus.star")}
          hitSlop={6}
          onPress={(event) => {
            event.stopPropagation?.();
            triggerSelectionUiHaptic();
            void updateTask(task.id, { starred: !task.starred });
          }}
          style={({ pressed }) => [styles.actionBtn, { opacity: pressed ? 0.6 : task.starred ? 1 : 0.45 }]}
        >
          <Star
            color={task.starred ? colors.accent : colors.muted}
            fill={task.starred ? colors.accent : "transparent"}
            size={15}
            strokeWidth={1.8}
          />
        </Pressable>
        {onLongPress ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("focus.moreOptions")}
            hitSlop={6}
            onPress={(event) => {
              event.stopPropagation?.();
              triggerSelectionUiHaptic();
              onLongPress();
            }}
            style={({ pressed }) => [styles.actionBtn, { opacity: pressed ? 0.6 : 0.7 }]}
          >
            <MoreHorizontal color={colors.muted} size={16} strokeWidth={1.8} />
          </Pressable>
        ) : null}
      </View>
    </Pressable>
  );
}

const taskListStyleSheet = createStyles(() => ({ item: {
  marginHorizontal: -layout.screenPad,
} }));
export function taskListStyle() { return taskListStyleSheet.item; }

const styles = createStyles(() => ({
  row: {
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 10,
    paddingHorizontal: layout.screenPad,
    overflow: "hidden",
  },
  card: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: colors.sheetRaised,
  },
  pressed: { opacity: 0.8 },
  check: {
    width: 20,
    height: 20,
    borderRadius: 999,
    borderWidth: 1.8,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
    flexShrink: 0,
  },
  checkDone: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  doingDot: {
    width: 8,
    height: 8,
    borderRadius: 999,
  },
  meta: { flex: 1, gap: 2, minWidth: 0 },
  title: { fontFamily: fonts.sansMedium, fontSize: 15, color: colors.ink },
  titleDone: { color: colors.muted, textDecorationLine: "line-through" },
  notes: { fontFamily: fonts.sans, fontSize: 12, color: colors.inkSoft },
  sub: { fontFamily: fonts.sans, fontSize: 12, color: colors.muted },
  subOverdue: { color: colors.danger },
  actions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    flexShrink: 0,
  },
  actionBtn: {
    width: 28,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
  },
}));
