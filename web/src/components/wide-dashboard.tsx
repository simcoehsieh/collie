import type { ReactNode } from "react";

import { HostChip } from "@/components/host-chip";
import { SectionHeader } from "@/components/section-header";
import { StatusCounts } from "@/components/status-counts";
import { ListGroup } from "@/components/ui/list-group";
import { t } from "@/lib/i18n";
import type { WorkspaceGroup } from "@/lib/pane-groups";
import { worstTriage } from "@/lib/triage";
import type { AgentView } from "@/lib/types";
import { runsIntoColumns, SPACE_GAP_X, SPACE_GAP_Y } from "@/lib/wide-dashboard";

/** The heading's mark: blocked when a session inside needs you, as the phone's heading. */
function urgentMark(panes: readonly AgentView[]): "blocked" | undefined {
  return worstTriage(panes) === "needs" ? "blocked" : undefined;
}

/** Equal tracks can contract below their longest pane name. */
function columnTemplate(columns: number): string {
  return `repeat(${columns}, minmax(0, 1fr))`;
}

/** A workspace owns its heading and its list of pane actions. */
export function WideSpace({ group, id, trailing, children }: { group: WorkspaceGroup; id: string; trailing?: ReactNode; children: ReactNode }) {
  return (
    <section data-space={group.key} id={id} aria-labelledby={`${id}-heading`} className="@container/dashboard-space flex min-w-0 scroll-mt-4 flex-col overflow-hidden rounded-lg border border-border bg-card">
      <SectionHeader
        id={`${id}-heading`}
        label={group.heading ?? group.label}
        fade={group.key}
        tone="strong"
        mark={urgentMark(group.panes)}
        className="min-h-12 border-b border-border px-4"
        trailing={
          <>
            <StatusCounts panes={group.panes} className="shrink-0 text-[11px] text-muted-foreground" />
            {trailing}
          </>
        }
      />
      <ListGroup className="rounded-none border-0 shadow-none">{children}</ListGroup>
    </section>
  );
}

/** The live workspace list has one fluid column. A long run can share a row when its container allows it. */
export function SpaceGrid({ columns, children }: { columns: number; children: ReactNode }) {
  return (
    <div data-slot="wide-rows" className="grid grid-cols-1 items-start" style={{ gridTemplateColumns: columns === 1 ? undefined : columnTemplate(columns), columnGap: SPACE_GAP_X, rowGap: SPACE_GAP_Y }}>
      {children}
    </div>
  );
}

/** One machine's Spaces under its name. The name is the chip's own rule: nothing on a solo list. */
export function MachineRun({ host, children }: { host: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      {host !== "" && (
        <div data-slot="wide-machine" className="flex items-center empty:hidden">
          <HostChip host={host} />
        </div>
      )}
      {children}
    </div>
  );
}

/**
 * One list of rows across the grid, read down the first column, then the next: the Pinned group, and the one
 * ranked list of Activity and Cache order. Each column is one fluid list group.
 */
export function ListColumns({ rows, columns, renderRow }: { rows: readonly AgentView[]; columns: number; renderRow: (pane: AgentView) => ReactNode }) {
  return (
    <div className="grid items-start" style={{ gridTemplateColumns: columnTemplate(Math.min(rows.length, columns)), gap: SPACE_GAP_X }}>
      {runsIntoColumns(rows, columns).map((run, i) => (
        <div key={i} className="min-w-0">
          <ListGroup>{run.map(renderRow)}</ListGroup>
        </div>
      ))}
    </div>
  );
}

/**
 * The band above the grid: a card for each session that needs you or finished unseen, with its question.
 * The cards stand on the grid's own column edges (the same column gap as the Spaces under them). The caller opens and closes it through `Collapse` and draws each card. The band's own bottom air is
 * inside, so it moves with the band.
 */
export function WaitingBand({ count, columns, children }: { count: number; columns: number; children: ReactNode }) {
  return (
    <section data-slot="wide-waiting" className="flex flex-col gap-2 pb-5">
      <SectionHeader label={t("status.section.needsYou")} count={count} tone="strong" mark="blocked" className="min-h-7" />
      <div className="grid items-start" style={{ gridTemplateColumns: columnTemplate(Math.min(count, columns)), columnGap: SPACE_GAP_X, rowGap: SPACE_GAP_X / 2 }}>
        {children}
      </div>
    </section>
  );
}
