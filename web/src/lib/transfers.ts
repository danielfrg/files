// What transfers look like, and what they change. No DOM in here.
import { nameOf } from "../apps/files/history";
import type { Change } from "./changes";
import { formatCount, formatDate, formatSize } from "./format";
import type { Transfer } from "./types";

/** How much was copied at a time in milliseconds. */
export type Sample = { at: number; bytes: number };

/** Before this, the speed says little. */
const MIN_MS = 3000;
/** The speed is that of the last minute: a disk or a network is never steady. */
const SPEED_MS = 60_000;
const SAMPLE_MS = 900;

export function isActive({ status }: Transfer): boolean {
  return status === "waiting" || status === "running" || status === "stopping" || status === "asking";
}

export function titleOf({ kind, name, count, target }: Transfer): string {
  if (kind === "erase") return `Delete ${formatCount(count)} for good`;
  return `${{ copy: "Copy", move: "Move", upload: "Upload" }[kind]} ${count === 1 ? name : formatCount(count)} to ${nameOf(target)}`;
}

/** How far it is, and which token started it. */
export function detailOf(transfer: Transfer, left?: number): string {
  const far = farOf(transfer, left);
  return transfer.token ? `${far}, by ${transfer.token}` : far;
}

function farOf(transfer: Transfer, left?: number): string {
  const { status, planned, conflicts, failed, skipped, total_files, total_bytes, done_bytes, finished } = transfer;
  switch (status) {
    case "waiting":
      return "Waiting";
    case "stopping":
      return "Stopping";
    case "asking":
      return conflicts === 1 ? "1 file already exists" : `${conflicts.toLocaleString("en")} files already exist`;
    case "cancelled":
      return "Cancelled";
    case "failed":
      return `${failed.toLocaleString("en")} of ${formatCount(Math.max(total_files, failed))} failed`;
    case "done":
      return ["Done", skipped > 0 && `${skipped.toLocaleString("en")} skipped`, formatDate(finished)].filter(Boolean).join(", ");
    case "running": {
      if (!planned) return "Getting ready";
      const far =
        total_bytes > 0 ? `${formatSize(done_bytes)} of ${formatSize(total_bytes)}` : `${handled(transfer).toLocaleString("en")} of ${formatCount(total_files)}`;
      return left === undefined ? far : `${far}, ${formatLeft(left)}`;
    }
  }
}

function formatLeft(seconds: number): string {
  if (seconds < 60) return "less than a minute left";
  const minutes = seconds < 600 ? Math.round(seconds / 60) : Math.round(seconds / 300) * 5;
  if (minutes < 60) return `${minutes} ${minutes === 1 ? "minute" : "minutes"} left`;
  const hours = Math.round(minutes / 60);
  return `${hours} ${hours === 1 ? "hour" : "hours"} left`;
}

function handled({ done_files, skipped, failed }: Transfer): number {
  return done_files + skipped + failed;
}

/** From 0 to 1. Undefined when it can't be known. */
export function fractionOf(transfer: Transfer): number | undefined {
  const { planned, total_files, total_bytes, done_bytes } = transfer;
  if (!planned || total_files === 0) return undefined;
  return Math.min(1, total_bytes > 0 ? done_bytes / total_bytes : handled(transfer) / total_files);
}

/** Adds `next`, in place of the last one when that came quickly after the one before. */
export function sampled(samples: Sample[], next: Sample): Sample[] {
  const [before, last] = samples.slice(-2);
  const isQuick = before && last && last.at - before.at < SAMPLE_MS;
  return [...(isQuick ? samples.slice(0, -1) : samples), next].filter(({ at }) => at >= next.at - SPEED_MS);
}

export function secondsLeft({ total_bytes, done_bytes }: Transfer, samples: Sample[]): number | undefined {
  const first = samples[0];
  const last = samples.at(-1);
  if (!first || !last || last.at - first.at < MIN_MS || last.bytes <= first.bytes) return undefined;
  const perSecond = ((last.bytes - first.bytes) * 1000) / (last.at - first.at);
  return Math.max(0, total_bytes - done_bytes) / perSecond;
}

/** What is different in the folders since `before`. */
export function changesOf(before: Transfer[], after: Transfer[]): Change[] {
  const old = new Map(before.map((transfer) => [transfer.id, transfer]));
  return after.flatMap((now) => {
    const then = old.get(now.id);
    const hasEnded = !isActive(now) && (!then || isActive(then));
    if (!hasEnded && now.done_files === (then?.done_files ?? 0)) return [];
    const folders = now.kind === "erase" ? [] : now.kind === "move" ? [now.target, now.origin] : [now.target];
    // What was replaced is in the trash.
    return [{ folders, paths: folders, trash: now.kind === "erase" || hasEnded }];
  });
}
