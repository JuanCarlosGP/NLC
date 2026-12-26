import { useThemeId } from "@/lib/appearance/use-theme-id";
import { createStyles } from "@/lib/appearance/density";
import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { Text, TextInput } from "@/components/ui/themed-text";
import { Star } from "lucide-react-native";
import { BottomSheet } from "@/components/layout/bottom-sheet";
import { SheetScrollView } from "@/components/layout/sheet-scroll-view";
import { useI18n } from "@/lib/i18n/context";
import { dueNextWeek, dueToday, dueTomorrow, parseIsoDate } from "@/lib/productivity/dates";
import { useActiveProjects, useProductivity } from "@/lib/productivity/productivity-context";
import { INBOX_PROJECT_ID, projectDisplayName } from "@/lib/productivity/types";
import { triggerUiHaptic } from "@/lib/ui-haptics";
import { colors, fonts, type } from "@/lib/theme";

export function TaskComposerSheet({
  open,
  onOpenChange,
  defaultProjectId,
  defaultDue = "none",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultProjectId?: string | null;
  defaultDue?: "none" | "today" | "tomorrow";
}) {
  useThemeId();
  const { t } = useI18n();
  return (
    <BottomSheet
      open={open}
      onOpenChange={onOpenChange}
      accessibilityCloseLabel={t("focus.closeNewTask")}
      viewportRatio={0.72}
    >
      <TaskComposerBody
        open={open}
        defaultProjectId={defaultProjectId}
        defaultDue={defaultDue}
        onDone={() => onOpenChange(false)}
      />
    </BottomSheet>
  );
}

function TaskComposerBody({
  open,
  defaultProjectId,
  defaultDue,
  onDone,
}: {
  open: boolean;
  defaultProjectId?: string | null;
  defaultDue: "none" | "today" | "tomorrow";
  onDone: () => void;
}) {
  useThemeId();
  const { t } = useI18n();
  const { createTask, updateTask } = useProductivity();
  const projects = useActiveProjects();
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [projectId, setProjectId] = useState(defaultProjectId || INBOX_PROJECT_ID);
  const [due, setDue] = useState<"none" | "today" | "tomorrow" | "nextWeek" | "custom">(defaultDue);
  const [customDate, setCustomDate] = useState("");
  const [starred, setStarred] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTitle("");
    setNotes("");
    setProjectId(defaultProjectId || INBOX_PROJECT_ID);
    setDue(defaultDue);
    setCustomDate("");
    setStarred(false);
    setBusy(false);
  }, [defaultDue, defaultProjectId, open]);

  const resolvedDueAt =
    due === "today"
      ? dueToday()
      : due === "tomorrow"
        ? dueTomorrow()
        : due === "nextWeek"
          ? dueNextWeek()
          : due === "custom"
            ? parseIsoDate(customDate)
            : null;

  async function submit() {
    if (!title.trim() || busy) return;
    setBusy(true);
    try {
      const created = await createTask({
        title,
        notes,
        projectId,
        dueAt: resolvedDueAt,
      });
      if (starred) {
        await updateTask(created.id, { starred: true });
      }
      triggerUiHaptic();
      onDone();
    } finally {
      setBusy(false);
    }
  }

  return (
    <SheetScrollView style={styles.scroll} contentContainerStyle={styles.content}>
      <Text style={type.sectionTitle}>{t("focus.newTask")}</Text>
      <TextInput
        value={title}
        onChangeText={setTitle}
        placeholder={t("focus.title")}
        placeholderTextColor={colors.muted}
        autoFocus
        style={styles.input}
        onSubmitEditing={() => void submit()}
        returnKeyType="done"
      />
      <TextInput
        value={notes}
        onChangeText={setNotes}
        placeholder={t("focus.notesOptional")}
        placeholderTextColor={colors.muted}
        multiline
        style={[styles.input, styles.notes]}
      />
      <Text style={type.label}>{t("focus.project")}</Text>
      <View style={styles.chips}>
        {projects.map((project) => {
          const active = project.id === projectId;
          return (
            <Pressable
              key={project.id}
              onPress={() => {
                triggerUiHaptic();
                setProjectId(project.id);
              }}
              style={[styles.chip, active && styles.chipOn]}
            >
              <View style={[styles.dot, { backgroundColor: project.color }]} />
              <Text style={[styles.chipLabel, active && styles.chipLabelOn]}>{projectDisplayName(project)}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={type.label}>{t("focus.date")}</Text>
      <View style={styles.chips}>
        {(
          [
            ["none", t("dates.noDate")],
            ["today", t("dates.today")],
            ["tomorrow", t("dates.tomorrow")],
            ["nextWeek", t("focus.nextWeek")],
          ] as const
        ).map(([id, label]) => {
          const active = due === id;
          return (
            <Pressable
              key={id}
              onPress={() => {
                triggerUiHaptic();
                setDue(id);
              }}
              style={[styles.chip, active && styles.chipOn]}
            >
              <Text style={[styles.chipLabel, active && styles.chipLabelOn]}>{label}</Text>
            </Pressable>
          );
        })}
        <Pressable
          onPress={() => {
            triggerUiHaptic();
            setStarred((value) => !value);
          }}
          style={[styles.chip, starred && styles.chipOn]}
        >
          <Star
            size={14}
            color={starred ? colors.void : colors.accent}
            fill={starred ? colors.void : "transparent"}
            strokeWidth={1.8}
          />
          <Text style={[styles.chipLabel, starred && styles.chipLabelOn]}>{t("focus.star")}</Text>
        </Pressable>
      </View>
      <TextInput
        value={customDate}
        onChangeText={(value) => {
          setCustomDate(value);
          if (parseIsoDate(value) != null) setDue("custom");
        }}
        placeholder={t("focus.customDate")}
        placeholderTextColor={colors.muted}
        style={styles.input}
      />
      <Pressable
        accessibilityRole="button"
        disabled={!title.trim() || busy}
        onPress={() => void submit()}
        style={({ pressed }) => [
          styles.submit,
          { opacity: !title.trim() || busy ? 0.4 : pressed ? 0.86 : 1 },
        ]}
      >
        <Text style={styles.submitText}>{busy ? "…" : t("common.create")}</Text>
      </Pressable>
    </SheetScrollView>
  );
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
    minHeight: 72,
    textAlignVertical: "top",
  },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderColor: colors.rule,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: colors.sheet,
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
  dot: {
    width: 8,
    height: 8,
    borderRadius: 999,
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
}));
