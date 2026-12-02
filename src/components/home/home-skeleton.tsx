import { useThemeId } from "@/lib/appearance/use-theme-id";
import { createStyles } from "@/lib/appearance/density";
import { Platform, StyleSheet, View, type DimensionValue } from "react-native";
import { CoverRail } from "@/components/home/cover-rail";
import { Bone } from "@/components/ui/skeleton";
import { colors } from "@/lib/theme";

const HOME_TRACKS = 8;
const coverCell = (Platform.OS === "web" ? "var(--nlc-cover-rail-cell, 210px)" : 168) as DimensionValue;

export function HomeListSkeleton({ grid }: { grid: boolean }) {
  useThemeId();
  return (
    <View style={styles.block}>
      <View style={styles.sortBar}>
        <Bone style={styles.sortLabel} />
        <Bone style={styles.sortIcon} />
      </View>
      {grid ? (
        <CoverRail>
          {Array.from({ length: HOME_TRACKS }, (_, index) => (
            <View key={`tile-${index}`} style={styles.cell}>
              <Bone style={styles.tileCover} />
              <Bone style={styles.tileTitle} />
              <Bone style={styles.tileSub} />
            </View>
          ))}
        </CoverRail>
      ) : (
        <View>
          {Array.from({ length: HOME_TRACKS }, (_, index) => (
            <View key={`row-${index}`} style={styles.row}>
              <Bone style={styles.rowNum} />
              <View style={styles.rowMeta}>
                <Bone style={styles.rowTitle} />
                <Bone style={styles.rowSub} />
              </View>
              <Bone style={styles.rowTime} />
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = createStyles(() => ({
  block: { gap: 18 },
  sortBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 4,
  },
  sortLabel: { height: 12, width: 92 },
  sortIcon: { width: 18, height: 18, borderRadius: 4 },
  cell: {
    width: coverCell,
    flexGrow: 0,
    flexShrink: 0,
    paddingHorizontal: 6,
    paddingBottom: 18,
    gap: 8,
  },
  tileCover: { width: "100%", aspectRatio: 1, borderRadius: 4 },
  tileTitle: { height: 10, width: "82%" },
  tileSub: { height: 8, width: "54%" },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 11,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.rule,
  },
  rowNum: { width: 16, height: 10, marginHorizontal: 4 },
  rowMeta: { flex: 1, gap: 6 },
  rowTitle: { height: 12, width: "62%" },
  rowSub: { height: 9, width: "38%" },
  rowTime: { width: 28, height: 9 },
}));
