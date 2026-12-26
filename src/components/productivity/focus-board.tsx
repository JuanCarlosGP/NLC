import { useThemeId } from "@/lib/appearance/use-theme-id";
import { createStyles } from "@/lib/appearance/density";
import { useMemo, useState } from "react";
import { Pressable, ScrollView, useWindowDimensions, View } from "react-native";
import { Text, TextInput } from "@/components/ui/themed-text";
import { useRouter } from "expo-router";
import { Plus, Search } from "lucide-react-native";
import { TaskComposerSheet } from "@/components/productivity/task-composer-sheet";
import { TaskRow } from "@/components/productivity/task-row";
import { Screen } from "@/components/ui/screen";
import { useI18n } from "@/lib/i18n/context";
import { taskHref } from "@/lib/library/href";
import { isDueToday, isOverdue } from "@/lib/productivity/dates";
import { useActiveProjects, useProductivity, useVisibleTasks } from "@/lib/productivity/productivity-context";
import { useTaskActions } from "@/lib/productivity/task-actions-context";
import { INBOX_PROJECT_ID, projectDisplayName, STATUS_LABEL, TASK_STATUSES, type TaskStatus } from "@/lib/productivity/types";
import { triggerUiHaptic } from "@/lib/ui-haptics";
import { colors, fonts, layout, type } from "@/lib/theme";

type SpecialFilter = "all" | "starred" | "overdue" | "today";

export function FocusBoard() {
  useThemeId();
  const { t } = useI18n();
  const router = useRouter();
  const projects = useActiveProjects();
  const tasks = useVisibleTasks();
  const { createTask, updateTask } = useProductivity();
  const { openTaskActions } = useTaskActions();
  const { width } = useWindowDimensions();
  const [filter, setFilter] = useState<string | null>(null);
  const [special, setSpecial] = useState<SpecialFilter>("all");
  const [query, setQuery] = useState("");
  const [quickTitle, setQuickTitle] = useState("");
  const [adding, setAdding] = useState(false);
  const [composeOpen, setComposeOpen] = useState(false);
  const wide = width >= 900;
  const columnWidth = Math.min(300, Math.max(240, width * 0.72));

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tasks.filter((task) => {
      if (filter && task.projectId !== filter) return false;
      if (special === "starred" && !task.starred) return false;
      if (special === "overdue" && !isOverdue(task.dueAt, task.status)) return false;
      if (special === "today" && !isDueToday(task.dueAt) && !isOverdue(task.dueAt, task.status)) return false;
      if (q && !task.title.toLowerCase().includes(q) && !task.notes.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [filter, query, special, tasks]);

  const byStatus = useMemo(() => {
    const groups: Record<TaskStatus, typeof visible> = { todo: [], doing: [], done: [] };
    for (const task of visible) groups[task.status].push(task);
    return groups;
  }, [visible]);

  async function submitQuick() {
    const clean = quickTitle.trim();
    if (!clean || adding) return;
    setAdding(true);
    try {
      const created = await createTask({
        title: clean,
        projectId: filter || INBOX_PROJECT_ID,
        dueAt: special === "today" ? Date.now() : null,
      });
      if (special === "starred") {
        await updateTask(created.id, { starred: true });
      }
      setQuickTitle("");
      triggerUiHaptic();
    } finally {
      setAdding(false);
    }
  }

  return (
    <>
      <Screen scroll={false}>
        <View style={styles.header}>
          <Text style={[type.pageTitle, styles.title]}>{t("chrome.library")}</Text>
          <Pressable
            accessibilityLabel={t("focus.newTask")}
            onPress={() => {
              triggerUiHaptic();
              setComposeOpen(true);
            }}
            style={({ pressed }) => [styles.iconBtn, { opacity: pressed ? 0.7 : 1 }]}
          >
            <Plus size={24} color={colors.ink} strokeWidth={1.8} />
          </Pressable>
        </View>

        <View style={styles.controls}>
          <View style={styles.searchWrap}>
            <Search size={16} color={colors.muted} strokeWidth={1.8} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder={t("focus.searchPlaceholder")}
              placeholderTextColor={colors.muted}
              style={styles.searchInput}
            />
          </View>
          <View style={styles.quickWrap}>
            <TextInput
              value={quickTitle}
              onChangeText={setQuickTitle}
              onSubmitEditing={() => void submitQuick()}
              placeholder={t("focus.quickAdd")}
              placeholderTextColor={colors.muted}
              returnKeyType="done"
              style={styles.quickInput}
            />
          </View>
        </View>

        <ScrollView
          horizontal
          nestedScrollEnabled
          showsHorizontalScrollIndicator={false}
          style={styles.tabsScroll}
          contentContainerStyle={styles.tabs}
        >
          {(
            [
              ["all", t("focus.all")],
              ["today", t("focus.today")],
              ["starred", t("focus.starred")],
              ["overdue", t("focus.overdue")],
            ] as const
          ).map(([id, label]) => {
            const active = special === id && filter == null;
            return (
              <Pressable
                key={id}
                onPress={() => {
                  setSpecial(id);
                  setFilter(null);
                }}
                style={[styles.tab, active && styles.tabActive]}
              >
                <Text style={[styles.tabLabel, active && styles.tabLabelActive]}>{label}</Text>
              </Pressable>
            );
          })}
          {projects.map((project) => {
            const active = filter === project.id;
            return (
              <Pressable
                key={project.id}
                onPress={() => setFilter((prev) => (prev === project.id ? null : project.id))}
                style={[styles.tab, active && styles.tabActive]}
              >
                <View style={[styles.dot, { backgroundColor: project.color }]} />
                <Text style={[styles.tabLabel, active && styles.tabLabelActive]}>{projectDisplayName(project)}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <ScrollView
          horizontal={!wide}
          nestedScrollEnabled
          showsHorizontalScrollIndicator={false}
          style={styles.board}
          contentContainerStyle={wide ? styles.boardContentWide : styles.boardContent}
        >
          {TASK_STATUSES.map((status) => (
            <View
              key={status}
              style={[styles.column, wide ? styles.columnWide : { width: columnWidth }]}
            >
              <View style={styles.columnHead}>
                <Text style={type.label}>{STATUS_LABEL[status]}</Text>
                <Text style={styles.count}>{byStatus[status].length}</Text>
              </View>
              <ScrollView
                nestedScrollEnabled
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.cards}
              >
                {byStatus[status].map((task) => (
                  <TaskRow
                    key={task.id}
                    task={task}
                    compact
                    project={projects.find((project) => project.id === task.projectId)}
                    onPress={() => router.push(taskHref(task.id))}
                    onLongPress={() => openTaskActions(task)}
                  />
                ))}
                {!byStatus[status].length ? (
                  <Text style={styles.empty}>{t("focus.emptyBoard")}</Text>
                ) : null}
              </ScrollView>
            </View>
          ))}
        </ScrollView>
      </Screen>
      <TaskComposerSheet
        open={composeOpen}
        onOpenChange={setComposeOpen}
        defaultProjectId={filter}
      />
    </>
  );
}

const styles = createStyles(() => ({
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingTop: 4,
  },
  title: { flex: 1 },
  iconBtn: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  controls: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    paddingBottom: 4,
  },
  searchWrap: {
    flex: 1,
    minWidth: 160,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderWidth: 1,
    borderColor: colors.rule,
    backgroundColor: colors.sheet,
    borderRadius: 8,
    paddingHorizontal: 10,
  },
  searchInput: {
    flex: 1,
    color: colors.ink,
    fontFamily: fonts.sans,
    fontSize: 14,
    paddingVertical: 8,
  },
  quickWrap: {
    flex: 1,
    minWidth: 180,
  },
  quickInput: {
    borderWidth: 1,
    borderColor: colors.rule,
    backgroundColor: colors.sheetRaised,
    color: colors.ink,
    fontFamily: fonts.sans,
    fontSize: 14,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  tabsScroll: {
    marginHorizontal: -layout.screenPad,
    flexGrow: 0,
    flexShrink: 0,
  },
  tabs: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingLeft: layout.screenPad,
    paddingRight: layout.screenPad + 28,
    paddingBottom: 8,
  },
  tab: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderColor: colors.rule,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: colors.sheet,
    flexShrink: 0,
  },
  tabActive: {
    backgroundColor: colors.ink,
    borderColor: colors.ink,
  },
  tabLabel: { fontFamily: fonts.sansMedium, fontSize: 13, color: colors.inkSoft },
  tabLabelActive: { color: colors.void },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 999,
  },
  board: {
    flex: 1,
    marginHorizontal: -layout.screenPad,
  },
  boardContent: {
    paddingHorizontal: layout.screenPad,
    gap: 10,
    paddingBottom: 8,
  },
  boardContentWide: {
    flex: 1,
    flexDirection: "row",
    paddingHorizontal: layout.screenPad,
    gap: 12,
    paddingBottom: 8,
  },
  column: {
    backgroundColor: colors.sheet,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.rule,
    padding: 10,
    maxHeight: "100%",
  },
  columnWide: {
    flex: 1,
    minWidth: 220,
  },
  columnHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 4,
    paddingBottom: 8,
  },
  count: {
    fontFamily: fonts.sansMedium,
    fontSize: 12,
    color: colors.muted,
  },
  cards: {
    gap: 8,
    paddingBottom: 12,
  },
  empty: {
    ...type.meta,
    paddingHorizontal: 4,
    paddingVertical: 8,
  },
}));
