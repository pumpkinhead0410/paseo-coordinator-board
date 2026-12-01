import { defineSettings } from "@getpaseo/plugin";
import type { ReactNode } from "react";
import { Text, View } from "react-native";
import { z } from "zod";
import { Button, SessionChip, type Theme } from "./controls";
import { useBoardLanguage } from "./language";
import type { Card } from "./model";
import type { RemoteGroup } from "./remote-running";

const mode = z.enum(["projects", "running"]);
export type ProgressView = z.infer<typeof mode> | "review";
export const progressPreference = defineSettings({
  id: "session-progress-view", scope: "device", version: 1,
  schema: z.object({ mode: mode.default("projects") }),
});

type Props = {
  cards: Card[]; peers: RemoteGroup[]; peersLoading: boolean; hostLabel: string;
  projectName: (id: string) => string; open?: (id: string) => void; openRemote?: (host: string, id: string) => void;
  reviewCount: number; view: ProgressView; onSelect: (view: ProgressView) => void; saving: boolean; saveFailed: boolean;
  theme: Theme; children: ReactNode;
};

export function SessionProgress({ cards, peers, peersLoading, hostLabel, projectName, open, openRemote, reviewCount, view, onSelect, saving, saveFailed, theme, children }: Props) {
  const { t } = useBoardLanguage();
  const c = theme.colors;
  const local = cards.filter(card => card.lane === "running");
  const count = local.length + peers.reduce((sum, group) => sum + group.rows.length, 0);
  const failed = peers.filter(group => group.failed);
  const rows = view === "running" ? [
    ...local.map(({ session }) => ({
      id: session.id, host: null, hostLabel, title: session.title, projectId: session.projectId, at: session.activityAt,
    })),
    ...peers.flatMap(({ host, rows }) => rows.map(row => ({
      id: row.sessionId, host: host.serverId, hostLabel: host.label, title: row.title, projectId: row.projectId, at: row.activityAt,
    }))),
  ].sort((a, b) => (Date.parse(b.at ?? "") || 0) - (Date.parse(a.at ?? "") || 0)
    || a.title.localeCompare(b.title) || (a.host ?? "").localeCompare(b.host ?? "") || a.id.localeCompare(b.id)) : [];

  return <View style={{ gap: 12 }}>
    <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
      <Text accessibilityRole="header" style={{ fontSize: 19, fontWeight: "700", color: c.foreground }}>{t("세션 현황", "Session status")}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 5 }}>
        <Button theme={theme} label={t("프로젝트별", "By project")} selected={view === "projects"} disabled={saving} onPress={() => onSelect("projects")} />
        <Button theme={theme} label={t(`확인할 세션 · ${reviewCount}`, `To review · ${reviewCount}`)} selected={view === "review"} onPress={() => onSelect("review")} />
        <Button theme={theme} label={t(`진행 중 모아보기 · ${count}`, `All running · ${count}`)} selected={view === "running"} disabled={saving} onPress={() => onSelect("running")} />
      </View>
    </View>
    {saveFailed && <Text style={{ color: c.statusWarning }}>{t("현재 보기를 이 기기에 저장하지 못했습니다.", "Could not save this view on this device.")}</Text>}
    {view === "review" && <Text style={{ color: c.foregroundMuted }}>
      {t("카드에서 확인할 내용을 읽고, ‘세션에서 확인’으로 대화를 여세요. 확인한 뒤 ‘확인했어요’를 누르면 이 기기의 확인 대기에서 내려갑니다.", "Read what needs review on the card and open the conversation to check it. Choose ‘Mark as reviewed’ to remove it from this device’s review list.")}
    </Text>}
    {view !== "running" ? children : <>
      {rows.length > 0 && <View style={{ backgroundColor: c.surface1, borderColor: c.border, borderWidth: 1, borderRadius: 8, paddingHorizontal: 12 }}>
        {rows.map((row, index) => {
          const title = row.title || t(`세션 ${row.id.slice(0, 8)}`, `Session ${row.id.slice(0, 8)}`);
          const project = projectName(row.projectId);
          const target = row.host;
          const visit = target === null ? open && (() => open(row.id)) : openRemote && (() => openRemote(target, row.id));
          return <View key={JSON.stringify([target, row.id])} style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 9, borderTopWidth: index ? 1 : 0, borderColor: c.border }}>
            <View style={{ flex: 1, gap: 3 }}>
              <Text selectable style={{ fontSize: 14, fontWeight: "600", color: c.foreground }}>{title}</Text>
              <Text selectable style={{ fontSize: 12, color: c.foregroundMuted }}>{project} · {row.hostLabel}</Text>
            </View>
            {visit && <SessionChip theme={theme} label={t("세션 열기", "Open session")}
              accessibilityLabel={t(`세션 열기 · ${title}`, `Open session · ${title}`) + " · " + project + " · " + row.hostLabel} onPress={visit} />}
          </View>;
        })}
      </View>}
      {peersLoading && <Text style={{ color: c.foregroundMuted }}>{t("다른 호스트의 세션을 확인하고 있습니다.", "Checking sessions on other hosts.")}</Text>}
      {!count && !peersLoading && !failed.length && <Text style={{ color: c.foregroundMuted }}>{t("선택한 프로젝트에 진행 중인 세션이 없습니다.", "No running sessions in the selected projects.")}</Text>}
      {failed.map(({ host }) => <Text key={host.serverId} style={{ color: c.statusWarning }}>{t(`${host.label} · 진행 중인 세션 조회 실패`, `${host.label} · Could not load running sessions`)}</Text>)}
    </>}
  </View>;
}
