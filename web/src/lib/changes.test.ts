import { expect, test } from "vitest";
import { announce, listen } from "./changes";

test("everyone who listens hears of a change, until they stop", () => {
  const heard: string[] = [];
  const stop = listen((change) => heard.push(`a ${change.folders}`));
  const stopOther = listen((change) => heard.push(`b ${change.folders}`));
  announce({ folders: ["/x"] });
  stop();
  announce({ folders: ["/y"] });
  stopOther();
  announce({ folders: ["/z"] });
  expect(heard).toEqual(["a /x", "b /x", "b /y"]);
});
