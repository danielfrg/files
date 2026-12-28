import { prepareDownload } from "../lib/api";
import { failed } from "./notices";

/** The browser saves these: a file as it is, and anything else as a zip. */
export async function download(paths: string[]): Promise<void> {
  try {
    const link = document.createElement("a");
    link.href = await prepareDownload(paths);
    link.download = "";
    link.click();
  } catch (error) {
    failed("Nothing downloaded", error);
  }
}
