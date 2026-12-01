import { densityData } from "@/lib/appearance/density";
import { useEffect, useRef, type ReactNode } from "react";
import { Platform, ScrollView, type StyleProp, type ViewStyle } from "react-native";

const content = {
  flexDirection: "row" as const,
  alignItems: "flex-start" as const,
  paddingRight: 12,
};

export function CoverRail({
  children,
  style,
  role = "cover-rail",
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  role?: string;
}) {
  const ref = useRef<ScrollView>(null);
  useEffect(() => {
    if (Platform.OS !== "web") return;
    const node = scrollNode(ref.current);
    if (!node) return;
    const onWheel = (event: WheelEvent) => {
      if (node.scrollWidth <= node.clientWidth + 1) return;
      if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
      const next = node.scrollLeft + event.deltaY;
      const max = node.scrollWidth - node.clientWidth;
      if (next < 0 || next > max) return;
      node.scrollLeft = next;
      event.preventDefault();
    };
    node.addEventListener("wheel", onWheel, { passive: false });
    return () => node.removeEventListener("wheel", onWheel);
  }, []);
  return (
    <ScrollView
      ref={ref}
      horizontal
      nestedScrollEnabled
      showsHorizontalScrollIndicator
      style={style}
      contentContainerStyle={content}
      {...densityData(role)}
    >
      {children}
    </ScrollView>
  );
}

function scrollNode(value: ScrollView | null): HTMLElement | null {
  if (!value) return null;
  const withNode = value as ScrollView & { getScrollableNode?: () => HTMLElement };
  if (typeof withNode.getScrollableNode === "function") return withNode.getScrollableNode();
  return null;
}
