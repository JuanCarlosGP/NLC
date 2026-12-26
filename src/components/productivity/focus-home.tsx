import { useThemeId } from "@/lib/appearance/use-theme-id";
import { createStyles, densityData } from "@/lib/appearance/density";
import { useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { Text, TextInput } from "@/components/ui/themed-text";
import { useRouter } from "expo-router";
import { Plus } from "lucide-react-native";
import { LadybugMark } from "@/components/brand/ladybug-mark";
import { ZoneSwitch } from "@/components/layout/zone-switch";
import { ShortcutCard } from "@/components/home/shortcut-card";
import { TaskComposerSheet } from "@/components/productivity/task-composer-sheet";
import { TaskRow, taskListStyle } from "@/components/productivity/task-row";
import { Screen } from "@/components/ui/screen";
import { useI18n } from "@/lib/i18n/context";
import { taskHref } from "@/lib/library/href";
import { isDueToday, isOverdue } from "@/lib/productivity/dates";
import { useActiveProjects, useProductivity, useVisibleTasks } from "@/lib/productivity/productivity-context";
import { useTaskActions } from "@/lib/productivity/task-actions-context";
import { useReminders } from "@/lib/reminders/reminders-context";
import { INBOX_PROJECT_ID } from "@/lib/productivity/types";
import { triggerUiHaptic } from "@/lib/ui-haptics";
import { colors, fonts, type } from "@/lib/theme";

export function FocusHome() {
  useThemeId();
  const { t } = useI18n();
  const router = useRouter();
  const projects = useActiveProjects();
  const tasks = useVisibleTasks();
  const { createTask } = useProductivity();
  const { reminders } = useReminders();
  const { openTaskActions } = useTaskActions();
  const [quickTitle, setQuickTitle] = useState("");
  const [adding, setAdding] = useState(false);
  const [composeOpen, setComposeOpen] = useState(false);
  const [showDone, setShowDone] = useState(false);

  const overdue = useMemo(
    () => tasks.filter((task) => isOverdue(task.dueAt, task.status)),
    [tasks],
  );
  const doing = useMemo(
    () => tasks.filter((task) => task.status === "doing" && !isOverdue(task.dueAt, task.status)),
    [tasks],
  );
  const upcoming = useMemo(
    () =>
      tasks
        .filter((task) => {
          if (task.status === "done" || task.status === "doing" || isOverdue(task.dueAt, task.status)) return false;
          return task.projectId === INBOX_PROJECT_ID || task.dueAt != null;
        })
        .sort((a, b) => {
          if (a.starred !== b.starred) return a.starred ? -1 : 1;
          if (a.dueAt != null && b.dueAt != null) return a.dueAt - b.dueAt;
          if (a.dueAt != null) return -1;
          if (b.dueAt != null) return 1;
          return a.sort - b.sort;
        }),
    [tasks],
  );
  const done = useMemo(() => tasks.filter((task) => task.status === "done").slice(0, 12), [tasks]);

  const todayCount = useMemo(
    () => tasks.filter((task) => task.status !== "done" && (isDueToday(task.dueAt) || isOverdue(task.dueAt, task.status))).length,
    [tasks],
  );
  const inboxCount = useMemo(
    () => tasks.filter((task) => task.projectId === INBOX_PROJECT_ID && task.status !== "done").length,
    [tasks],
  );
  const activeReminderCount = useMemo(
    () => reminders.filter((r) => r.enabled).length,
    [reminders],
  );

  async function submitQuick() {
    const clean = quickTitle.trim();
    if (!clean || adding) return;
    setAdding(true);
    try {
      await createTask({ title: clean, projectId: INBOX_PROJECT_ID });
      setQuickTitle("");
      triggerUiHaptic();
    } finally {
      setAdding(false);
    }
  }

  function projectOf(projectId: string) {
    return projects.find((project) => project.id === projectId);
  }

  return (
    <>
      <Screen>
        <View style={styles.hero} {...densityData("zone-hero")}>
          <LadybugMark />
          <ZoneSwitch />
        </View>

        <View style={styles.quickBar}>
          <TextInput
            value={quickTitle}
            onChangeText={setQuickTitle}
            onSubmitEditing={() => void submitQuick()}
            placeholder={t("focus.quickAdd")}
            placeholderTextColor={colors.muted}
            returnKeyType="done"
            style={styles.quickInput}
          />
          <Pressable
            accessibilityLabel={t("focus.newTask")}
            onPress={() => {
              triggerUiHaptic();
              if (quickTitle.trim()) void submitQuick();
              else setComposeOpen(true);
            }}
            style={({ pressed }) => [styles.quickBtn, { opacity: pressed ? 0.75 : 1 }]}
          >
            <Plus size={20} color={colors.accentText} strokeWidth={2} />
          </Pressable>
        </View>

        <View style={styles.shortcuts}>
          <ShortcutCard
            id="focus-today"
            title={todayCount ? `${t("focus.today")} (${todayCount})` : t("focus.today")}
            focus="today"
            onPress={() => router.push("/focus/today")}
          />
          <ShortcutCard
            id="focus-inbox"
            title={inboxCount ? `${t("focus.inbox")} (${inboxCount})` : t("focus.inbox")}
            focus="inbox"
            onPress={() => router.push("/focus/inbox")}
          />
          <ShortcutCard
            id="focus-projects"
            title={projects.length ? `${t("projects.title")} (${projects.length})` : t("projects.title")}
            focus="projects"
            onPress={() => router.push("/projects")}
          />
          <ShortcutCard
            id="focus-reminders"
            title={activeReminderCount ? `${t("focus.reminders")} (${activeReminderCount})` : t("focus.reminders")}
            focus="reminders"
            onPress={() => router.push("/focus/reminders")}
          />
        </View>

        {overdue.length ? (
          <View style={styles.section}>
            <Text style={[type.sectionTitle, styles.overdueTitle]}>{t("focus.overdue")}</Text>
            <View style={taskListStyle()}>
              {overdue.map((task) => (
                <TaskRow
                  key={task.id}
                  task={task}
                  project={projectOf(task.projectId)}
                  onPress={() => router.push(taskHref(task.id))}
                  onLongPress={() => openTaskActions(task)}
                />
              ))}
            </View>
          </View>
        ) : null}

        {doing.length ? (
          <View style={styles.section}>
            <Text style={type.sectionTitle}>{t("focus.inProgress")}</Text>
            <View style={taskListStyle()}>
              {doing.map((task) => (
                <TaskRow
                  key={task.id}
                  task={task}
                  project={projectOf(task.projectId)}
                  onPress={() => router.push(taskHref(task.id))}
                  onLongPress={() => openTaskActions(task)}
                />
              ))}
            </View>
          </View>
        ) : null}

        {upcoming.length ? (
          <View style={styles.section}>
            <Text style={type.sectionTitle}>{t("focus.upcoming")}</Text>
            <View style={taskListStyle()}>
              {upcoming.map((task) => (
                <TaskRow
                  key={task.id}
                  task={task}
                  project={projectOf(task.projectId)}
                  onPress={() => router.push(taskHref(task.id))}
                  onLongPress={() => openTaskActions(task)}
                />
              ))}
            </View>
          </View>
        ) : null}

        {!overdue.length && !doing.length && !upcoming.length ? (
          <Text style={type.body}>{t("focus.emptyHomeHint")}</Text>
        ) : null}

        {done.length ? (
          <View style={styles.section}>
            <Pressable onPress={() => setShowDone((v) => !v)} style={styles.doneToggle}>
              <Text style={styles.doneToggleText}>
                {showDone ? t("focus.hideDone") : `${t("focus.showDone")} (${done.length})`}
              </Text>
            </Pressable>
            {showDone ? (
              <View style={taskListStyle()}>
                {done.map((task) => (
                  <TaskRow
                    key={task.id}
                    task={task}
                    project={projectOf(task.projectId)}
                    onPress={() => router.push(taskHref(task.id))}
                    onLongPress={() => openTaskActions(task)}
                  />
                ))}
              </View>
            ) : null}
          </View>
        ) : null}
      </Screen>
      <TaskComposerSheet open={composeOpen} onOpenChange={setComposeOpen} />
    </>
  );
}

const styles = createStyles(() => ({
  hero: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingTop: 8,
    paddingBottom: 4,
  },
  quickBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  quickInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.rule,
    backgroundColor: colors.sheetRaised,
    color: colors.ink,
    fontFamily: fonts.sans,
    fontSize: 15,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
  },
  quickBtn: {
    width: 42,
    height: 42,
    borderRadius: 10,
    backgroundColor: colors.accent,
    alignItems: "center",
    justifyContent: "center",
  },
  shortcuts: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  section: { gap: 8 },
  overdueTitle: { color: colors.danger },
  doneToggle: {
    paddingVertical: 6,
    alignSelf: "flex-start",
  },
  doneToggleText: {
    fontFamily: fonts.sansMedium,
    fontSize: 13,
    color: colors.muted,
  },
}));
