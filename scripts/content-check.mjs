import { createServer } from "vite";

const release = process.argv.includes("--release");
const server = await createServer({ server: { middlewareMode: true }, appType: "custom", logLevel: "error" });
let code = 0;
try {
  const { contentProblems, coverageReport, unapprovedServedItems, unapprovedGuides } = await server.ssrLoadModule("/src/content-check.ts");
  const { isServed } = await server.ssrLoadModule("/src/strokes/served.ts");
  const problems = contentProblems();
  console.log(coverageReport());
  if (problems.length) {
    console.error(`\n${problems.length} content problem(s):`);
    for (const problem of problems) console.error(`  ${problem}`);
    code = 1;
  } else {
    console.log("\ncontent:check ok");
  }
  if (release) {
    const unapproved = unapprovedServedItems();
    if (unapproved.length) {
      console.error(`\nrelease check: ${unapproved.length} served item(s) are not approved:`);
      for (const id of unapproved) console.error(`  ${id}`);
      code = 1;
    } else {
      console.log("release check ok: every served item is approved");
    }
    const guides = unapprovedGuides();
    if (guides.length) {
      const served = guides.filter(isServed);
      console.error(`\nrelease check: ${guides.length} guide(s) are not approved:`);
      console.error(`  served (${served.length}): ${served.join(" ") || "none"}`);
      console.error(`  unserved (${guides.length - served.length}): ${guides.filter((k) => !isServed(k)).join(" ") || "none"}`);
      code = 1;
    } else {
      console.log("release check ok: every registered guide is approved");
    }
  }
} finally {
  await server.close();
}
process.exitCode = code;
